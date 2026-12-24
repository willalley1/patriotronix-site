import { explodeToStockUnits } from "./availability";
import { allRows, firstRow } from "./db";
import { consumeDiscountHold, releaseDiscountHold } from "./discounts";
import type { OrderItemRow, OrderRow } from "./types";

export type PendingOrderInput = {
  id: string;
  sessionId: string;
  cartId: string;
  email: string;
  name: string | null;
  shippingJson: string | null;
  discountCode?: string | null;
  totals: {
    subtotal: number;
    shipping: number;
    tax: number;
    discount: number;
    total: number;
    currency: string;
  };
  items: {
    variantId: string | null;
    sku: string;
    title: string;
    qty: number;
    unitPrice: number;
    unitCost: number;
  }[];
};

/** Snapshot the cart into a pending order before the buyer leaves for Stripe. */
export async function insertPendingOrder(db: D1Database, input: PendingOrderInput): Promise<void> {
  const now = Date.now();
  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO orders (id, stripe_session_id, cart_id, status, email, name, shipping_json,
           subtotal_cents, shipping_cents, tax_cents, discount_cents, total_cents, currency,
           discount_code, placed_at)
         VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.id,
        input.sessionId,
        input.cartId,
        input.email,
        input.name,
        input.shippingJson,
        input.totals.subtotal,
        input.totals.shipping,
        input.totals.tax,
        input.totals.discount,
        input.totals.total,
        input.totals.currency,
        input.discountCode?.trim().toUpperCase() || null,
        now,
      ),
  ];

  for (const item of input.items) {
    statements.push(
      db
        .prepare(
          `INSERT INTO order_items (id, order_id, variant_id, sku, title, qty, unit_price_cents, unit_cost_cents)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          crypto.randomUUID(),
          input.id,
          item.variantId,
          item.sku,
          item.title,
          item.qty,
          item.unitPrice,
          item.unitCost,
        ),
    );
  }

  await db.batch(statements);
}

export type PaidSessionInput = {
  sessionId: string;
  paymentIntent: string | null;
  email: string;
  name: string | null;
  shippingJson: string | null;
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  total: number;
  currency: string;
};

/**
 * Mark the pending order paid exactly once, then commit stock and consume its
 * discount hold. A Stripe retry finds status != pending and only retries
 * unfinished stock or discount work.
 */
export async function markOrderPaid(
  db: D1Database,
  input: PaidSessionInput,
): Promise<{ orderId: string | null; committed: boolean }> {
  const updated = await db
    .prepare(
      `UPDATE orders SET
         status = 'paid',
         stripe_payment_intent = COALESCE(stripe_payment_intent, ?),
         email = ?, name = COALESCE(?, name), shipping_json = COALESCE(?, shipping_json),
         subtotal_cents = ?, shipping_cents = ?, tax_cents = ?, discount_cents = ?,
         total_cents = ?, currency = ?
       WHERE stripe_session_id = ? AND status = 'pending'`,
    )
    .bind(
      input.paymentIntent,
      input.email,
      input.name,
      input.shippingJson,
      input.subtotal,
      input.shipping,
      input.tax,
      input.discount,
      input.total,
      input.currency,
      input.sessionId,
    )
    .run();

  const order = await firstRow<OrderRow>(
    db.prepare("SELECT * FROM orders WHERE stripe_session_id = ?").bind(input.sessionId),
  );
  if (!order) {
    return { orderId: null, committed: false };
  }

  await consumeDiscountHold(db, order.id);

  if ((updated.meta.changes ?? 0) === 0 && order.stock_committed === 1) {
    return { orderId: order.id, committed: false };
  }

  const committed = await commitStock(db, order.id);
  return { orderId: order.id, committed };
}

/**
 * Decrement stock and write the audit rows in one D1 batch. Bundles consume
 * their component stock. Guarded by stock_committed so a retry is a no-op.
 */
export async function commitStock(db: D1Database, orderId: string): Promise<boolean> {
  const order = await firstRow<{ id: string; cart_id: string | null; stock_committed: number }>(
    db.prepare("SELECT id, cart_id, stock_committed FROM orders WHERE id = ?").bind(orderId),
  );
  if (!order || order.stock_committed === 1) {
    return false;
  }

  const items = await allRows<OrderItemRow>(
    db.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(orderId),
  );
  const units = await explodeToStockUnits(
    db,
    items.map((item) => ({ variant_id: item.variant_id, qty: item.qty })),
  );
  const guard = "(SELECT stock_committed FROM orders WHERE id = ?) = 0";
  const now = Date.now();
  const statements: D1PreparedStatement[] = [];

  for (const [variantId, qty] of units) {
    statements.push(
      db
        .prepare(`UPDATE variants SET stock = stock - ? WHERE id = ? AND ${guard}`)
        .bind(qty, variantId, orderId),
      db
        .prepare(
          `INSERT INTO inventory_movements (id, variant_id, delta, reason, order_id, actor, created_at)
           SELECT ?, ?, ?, 'sale', ?, 'stripe', ? WHERE ${guard}`,
        )
        .bind(crypto.randomUUID(), variantId, -qty, orderId, now, orderId),
    );
  }

  // Cart cleanup first, the flag update last: its `changes` count is the
  // idempotency check the caller uses to decide whether to send emails.
  if (order.cart_id) {
    statements.push(
      db.prepare("DELETE FROM reservations WHERE cart_id = ?").bind(order.cart_id),
      db.prepare("DELETE FROM cart_items WHERE cart_id = ?").bind(order.cart_id),
      db
        .prepare(
          `UPDATE carts SET discount_code = NULL, checkout_session_id = NULL,
             checkout_started_at = NULL, checkout_order_id = NULL WHERE id = ?`,
        )
        .bind(order.cart_id),
    );
  }
  statements.push(
    db.prepare("UPDATE orders SET stock_committed = 1 WHERE id = ? AND stock_committed = 0").bind(orderId),
  );

  const results = await db.batch(statements);
  const last = results[results.length - 1];
  return ((last?.meta.changes as number | undefined) ?? 0) > 0;
}

/** The buyer left checkout: cancel the pending order and free its holds. */
export async function cancelPendingOrder(db: D1Database, sessionId: string): Promise<void> {
  const order = await firstRow<{ id: string; cart_id: string | null }>(
    db.prepare("SELECT id, cart_id FROM orders WHERE stripe_session_id = ?").bind(sessionId),
  );
  if (!order) {
    return;
  }
  const updated = await db
    .prepare("UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'")
    .bind(order.id)
    .run();
  if ((updated.meta.changes ?? 0) > 0) {
    await releaseDiscountHold(db, order.id);
    if (order.cart_id) {
      await db.prepare("DELETE FROM reservations WHERE cart_id = ?").bind(order.cart_id).run();
    }
  }
}

/** Return stock once for a refunded order. Bundles return component stock. */
export async function restockOrder(
  db: D1Database,
  orderId: string,
  actor: string,
): Promise<boolean> {
  const order = await firstRow<{ id: string; stock_committed: number; restocked: number }>(
    db.prepare("SELECT id, stock_committed, restocked FROM orders WHERE id = ?").bind(orderId),
  );
  if (!order || order.stock_committed !== 1 || order.restocked === 1) {
    return false;
  }

  const items = await allRows<OrderItemRow>(
    db.prepare("SELECT * FROM order_items WHERE order_id = ?").bind(orderId),
  );
  const units = await explodeToStockUnits(
    db,
    items.map((item) => ({ variant_id: item.variant_id, qty: item.qty })),
  );
  const guard = "(SELECT restocked FROM orders WHERE id = ?) = 0";
  const now = Date.now();
  const statements: D1PreparedStatement[] = [];

  for (const [variantId, qty] of units) {
    statements.push(
      db
        .prepare(`UPDATE variants SET stock = stock + ? WHERE id = ? AND ${guard}`)
        .bind(qty, variantId, orderId),
      db
        .prepare(
          `INSERT INTO inventory_movements (id, variant_id, delta, reason, order_id, actor, created_at)
           SELECT ?, ?, ?, 'refund', ?, ?, ? WHERE ${guard}`,
        )
        .bind(crypto.randomUUID(), variantId, qty, orderId, actor, now, orderId),
    );
  }

  statements.push(
    db
      .prepare(
        "UPDATE orders SET restocked = 1, status = 'refunded', refunded_at = ? WHERE id = ? AND restocked = 0",
      )
      .bind(now, orderId),
  );

  const results = await db.batch(statements);
  const last = results[results.length - 1];
  return ((last?.meta.changes as number | undefined) ?? 0) > 0;
}

export async function restockByPaymentIntent(
  db: D1Database,
  paymentIntent: string,
  actor: string,
): Promise<boolean> {
  const order = await firstRow<{ id: string }>(
    db.prepare("SELECT id FROM orders WHERE stripe_payment_intent = ?").bind(paymentIntent),
  );
  return order ? restockOrder(db, order.id, actor) : false;
}

export async function fulfilOrder(
  db: D1Database,
  orderId: string,
  carrier: string,
  tracking: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE orders SET status = 'fulfilled', fulfilled_at = ?, tracking_carrier = ?, tracking_number = ?
       WHERE id = ? AND status IN ('paid', 'fulfilled')`,
    )
    .bind(Date.now(), carrier, tracking, orderId)
    .run();
}

export async function listOrders(db: D1Database, limit = 100): Promise<OrderRow[]> {
  return allRows(db.prepare("SELECT * FROM orders ORDER BY placed_at DESC LIMIT ?").bind(limit));
}

export async function getOrderWithItems(
  db: D1Database,
  id: string,
): Promise<{ order: OrderRow; items: OrderItemRow[] } | null> {
  const order = await firstRow<OrderRow>(db.prepare("SELECT * FROM orders WHERE id = ?").bind(id));
  if (!order) {
    return null;
  }
  const items = await allRows<OrderItemRow>(
    db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY title").bind(id),
  );
  return { order, items };
}

/**
 * Create one purchase order per supplier for every supplier-fulfilled item on
 * an order that is not already on a PO. Returns the new PO ids.
 */
export async function createSupplierPurchaseOrders(
  db: D1Database,
  orderId: string,
): Promise<string[]> {
  const rows = await allRows<{
    order_item_id: string;
    qty: number;
    supplier_id: string;
    supplier_name: string;
  }>(
    db
      .prepare(
        `SELECT oi.id AS order_item_id, oi.qty, v.supplier_id, s.name AS supplier_name
         FROM order_items oi
         JOIN variants v ON v.id = oi.variant_id
         JOIN suppliers s ON s.id = v.supplier_id
         LEFT JOIN po_items pi ON pi.order_item_id = oi.id
         WHERE oi.order_id = ? AND v.fulfilment = 'supplier' AND pi.order_item_id IS NULL`,
      )
      .bind(orderId),
  );

  const bySupplier = new Map<string, { qty: number; orderItemId: string }[]>();
  for (const row of rows) {
    const list = bySupplier.get(row.supplier_id) ?? [];
    list.push({ qty: row.qty, orderItemId: row.order_item_id });
    bySupplier.set(row.supplier_id, list);
  }

  const now = Date.now();
  const poIds: string[] = [];
  for (const [supplierId, items] of bySupplier) {
    const poId = crypto.randomUUID();
    poIds.push(poId);
    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          "INSERT INTO purchase_orders (id, supplier_id, status, created_at) VALUES (?, ?, 'draft', ?)",
        )
        .bind(poId, supplierId, now),
    ];
    for (const item of items) {
      statements.push(
        db
          .prepare("INSERT INTO po_items (po_id, order_item_id, qty) VALUES (?, ?, ?)")
          .bind(poId, item.orderItemId, item.qty),
      );
    }
    await db.batch(statements);
  }
  return poIds;
}
