import { cookies } from "next/headers";

import { allRows } from "./db";
import {
  activeDiscountHolds,
  discountAmount,
  discountProblem,
  findDiscount,
} from "./discounts";
import {
  cartAvailabilityMap,
  explodeToStockUnits,
  getBundleComponentsMap,
} from "./availability";
import type { CartLine, CartView } from "./types";

const CART_COOKIE = "ptrx_cart";
const CART_MAX_AGE_S = 60 * 60 * 24 * 30;
export const RESERVATION_MS = 30 * 60 * 1000;

function emptyCart(): CartView {
  return {
    id: null,
    lines: [],
    subtotal_cents: 0,
    discount_code: null,
    discount_cents: 0,
    discount_problem: null,
  };
}

export async function readCartId(): Promise<string | null> {
  return (await cookies()).get(CART_COOKIE)?.value ?? null;
}

/** Create the cart row and cookie. Only call from a Server Action or Route Handler. */
export async function ensureCart(db: D1Database): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(CART_COOKIE)?.value;
  if (existing) {
    const row = await db
      .prepare("SELECT id FROM carts WHERE id = ?")
      .bind(existing)
      .first<{ id: string }>();
    if (row) {
      return existing;
    }
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  await db
    .prepare("INSERT INTO carts (id, created_at, updated_at) VALUES (?, ?, ?)")
    .bind(id, now, now)
    .run();
  jar.set(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CART_MAX_AGE_S,
  });
  return id;
}

function variantLabel(line: Pick<CartLine, "product_title" | "variant_title">): string {
  return line.variant_title === "Default"
    ? line.product_title
    : `${line.product_title} (${line.variant_title})`;
}

export async function getCart(db: D1Database): Promise<CartView> {
  const cartId = await readCartId();
  if (!cartId) {
    return emptyCart();
  }

  const cart = await db
    .prepare("SELECT id, discount_code FROM carts WHERE id = ?")
    .bind(cartId)
    .first<{ id: string; discount_code: string | null }>();
  if (!cart) {
    return emptyCart();
  }

  const lines = await allRows<CartLine>(
    db
      .prepare(
        `SELECT ci.variant_id, v.product_id, p.handle, p.title AS product_title,
                v.title AS variant_title, v.sku, v.price_cents, v.cost_cents, v.weight_g, ci.qty, v.stock,
                (SELECT COALESCE(SUM(r.qty), 0) FROM reservations r
                 WHERE r.variant_id = ci.variant_id AND r.cart_id <> ? AND r.expires_at > ?) AS reserved
         FROM cart_items ci
         JOIN variants v ON v.id = ci.variant_id
         JOIN products p ON p.id = v.product_id
         WHERE ci.cart_id = ?
         ORDER BY p.title, v.sort, v.title`,
      )
      .bind(cartId, Date.now(), cartId),
  );

  if (lines.length > 0) {
    const availability = await cartAvailabilityMap(
      db,
      lines.map((line) => line.variant_id),
      cartId,
    );
    for (const line of lines) {
      const entry = availability.get(line.variant_id);
      line.available = entry?.available ?? 0;
    }
  }

  const subtotal = lines.reduce((total, line) => total + line.price_cents * line.qty, 0);
  let discountCents = 0;
  let problem: string | null = null;

  if (cart.discount_code) {
    const discount = await findDiscount(db, cart.discount_code);
    const held = discount ? await activeDiscountHolds(db, discount.code) : 0;
    problem = discount
      ? discountProblem(discount, subtotal, Date.now(), held)
      : "That code no longer exists.";
    if (discount && !problem) {
      discountCents = discountAmount(discount, subtotal);
    }
  }

  return {
    id: cartId,
    lines,
    subtotal_cents: subtotal,
    discount_code: cart.discount_code,
    discount_cents: discountCents,
    discount_problem: problem,
  };
}

async function touchCart(db: D1Database, cartId: string): Promise<void> {
  // Any change to the cart invalidates the open Checkout Session: its line
  // items were built from the old contents.
  await db
    .prepare(
      `UPDATE carts SET updated_at = ?, checkout_session_id = NULL,
         checkout_started_at = NULL, checkout_order_id = NULL WHERE id = ?`,
    )
    .bind(Date.now(), cartId)
    .run();
}

export type CartCheckout = {
  session_id: string | null;
  started_at: number | null;
  order_id: string | null;
};

export async function getCartCheckout(db: D1Database, cartId: string): Promise<CartCheckout> {
  const row = await db
    .prepare(
      "SELECT checkout_session_id, checkout_started_at, checkout_order_id FROM carts WHERE id = ?",
    )
    .bind(cartId)
    .first<{
      checkout_session_id: string | null;
      checkout_started_at: number | null;
      checkout_order_id: string | null;
    }>();
  return {
    session_id: row?.checkout_session_id ?? null,
    started_at: row?.checkout_started_at ?? null,
    order_id: row?.checkout_order_id ?? null,
  };
}

export async function setCartCheckout(
  db: D1Database,
  cartId: string,
  sessionId: string,
  orderId: string,
): Promise<void> {
  await db
    .prepare(
      "UPDATE carts SET checkout_session_id = ?, checkout_started_at = ?, checkout_order_id = ? WHERE id = ?",
    )
    .bind(sessionId, Date.now(), orderId, cartId)
    .run();
}

export async function clearCartCheckout(db: D1Database, cartId: string): Promise<void> {
  await db
    .prepare(
      "UPDATE carts SET checkout_session_id = NULL, checkout_started_at = NULL, checkout_order_id = NULL WHERE id = ?",
    )
    .bind(cartId)
    .run();
}

export async function addToCart(db: D1Database, variantId: string, qty: number): Promise<void> {
  const quantity = Math.min(Math.max(Math.trunc(qty), 1), 99);
  const variant = await db
    .prepare("SELECT id FROM variants WHERE id = ? AND active = 1")
    .bind(variantId)
    .first<{ id: string }>();
  if (!variant) {
    throw new Error("That item is not available.");
  }

  const cartId = await ensureCart(db);
  await db
    .prepare(
      `INSERT INTO cart_items (cart_id, variant_id, qty) VALUES (?, ?, ?)
       ON CONFLICT(cart_id, variant_id) DO UPDATE SET qty = MIN(99, cart_items.qty + excluded.qty)`,
    )
    .bind(cartId, variantId, quantity)
    .run();
  await touchCart(db, cartId);
}

export async function setCartQty(db: D1Database, variantId: string, qty: number): Promise<void> {
  const cartId = await readCartId();
  if (!cartId) {
    return;
  }
  if (qty <= 0) {
    await db
      .prepare("DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?")
      .bind(cartId, variantId)
      .run();
  } else {
    await db
      .prepare("UPDATE cart_items SET qty = ? WHERE cart_id = ? AND variant_id = ?")
      .bind(Math.min(Math.trunc(qty), 99), cartId, variantId)
      .run();
  }
  await touchCart(db, cartId);
}

export async function removeCartItem(db: D1Database, variantId: string): Promise<void> {
  const cartId = await readCartId();
  if (!cartId) {
    return;
  }
  await db
    .prepare("DELETE FROM cart_items WHERE cart_id = ? AND variant_id = ?")
    .bind(cartId, variantId)
    .run();
  await touchCart(db, cartId);
}

export async function applyDiscountCode(db: D1Database, rawCode: string): Promise<string | null> {
  const cartId = await readCartId();
  if (!cartId) {
    return "Add something to the cart first.";
  }
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    await db.prepare("UPDATE carts SET discount_code = NULL WHERE id = ?").bind(cartId).run();
    return null;
  }
  const discount = await findDiscount(db, code);
  if (!discount) {
    return "That code does not exist.";
  }
  const cart = await getCart(db);
  const held = await activeDiscountHolds(db, code);
  const problem = discountProblem(discount, cart.subtotal_cents, Date.now(), held);
  if (problem) {
    return problem;
  }
  await db.prepare("UPDATE carts SET discount_code = ? WHERE id = ?").bind(code, cartId).run();
  return null;
}

export async function clearCart(db: D1Database, cartId: string): Promise<void> {
  await db.batch([
    db.prepare("DELETE FROM cart_items WHERE cart_id = ?").bind(cartId),
    db.prepare("DELETE FROM reservations WHERE cart_id = ?").bind(cartId),
    db.prepare("UPDATE carts SET discount_code = NULL WHERE id = ?").bind(cartId),
  ]);
}

/** Drop reservations whose checkout window has passed. Cheap and lazy, no cron needed. */
export async function releaseExpiredReservations(db: D1Database): Promise<void> {
  await db.prepare("DELETE FROM reservations WHERE expires_at <= ?").bind(Date.now()).run();
}

/**
 * Hold stock for this cart while Stripe Checkout is open. Own holds are
 * excluded from the availability check, bundles consume component stock, and
 * every shortage throws a customer-readable message.
 */
export async function reserveCart(db: D1Database, cartId: string): Promise<void> {
  await releaseExpiredReservations(db);
  const cart = await getCart(db);
  if (!cart.id || cart.lines.length === 0) {
    throw new Error("The cart is empty.");
  }

  const lineVariantIds = cart.lines.map((line) => line.variant_id);
  const componentsByBundle = await getBundleComponentsMap(db, lineVariantIds);
  const requiredUnits = await explodeToStockUnits(
    db,
    cart.lines.map((line) => ({ variant_id: line.variant_id, qty: line.qty })),
  );
  const componentIds = [...componentsByBundle.values()]
    .flat()
    .map((component) => component.component_variant_id);
  const availability = await cartAvailabilityMap(
    db,
    [...new Set([...lineVariantIds, ...Object.keys(Object.fromEntries(requiredUnits)), ...componentIds])],
    cartId,
  );

  // A bundle itself must be active even though its stock comes from components.
  for (const line of cart.lines) {
    const bundle = componentsByBundle.get(line.variant_id);
    const own = availability.get(line.variant_id);
    if (!own || own.active !== 1) {
      throw new Error(`${variantLabel(line)} is not available.`);
    }
    if (bundle && bundle.length > 0) {
      for (const component of bundle) {
        const entry = availability.get(component.component_variant_id);
        if (!entry || entry.active !== 1) {
          throw new Error(`${variantLabel(line)} is not available.`);
        }
      }
    }
  }

  const accumulated = new Map<string, number>();
  for (const line of cart.lines) {
    const bundle = componentsByBundle.get(line.variant_id);
    const units = new Map<string, number>();
    if (bundle && bundle.length > 0) {
      for (const component of bundle) {
        units.set(component.component_variant_id, component.qty * line.qty);
      }
    } else {
      units.set(line.variant_id, line.qty);
    }
    for (const [variantId, qty] of units) {
      const next = (accumulated.get(variantId) ?? 0) + qty;
      accumulated.set(variantId, next);
      const entry = availability.get(variantId);
      const available = entry?.available ?? 0;
      if (next > available) {
        const perLine =
          bundle && bundle.length > 0
            ? Math.min(
                ...bundle.map((component) => {
                  const componentEntry = availability.get(component.component_variant_id);
                  const total = accumulated.get(component.component_variant_id) ?? 0;
                  const prior = total - component.qty * line.qty;
                  const left = Math.max(0, (componentEntry?.available ?? 0) - prior);
                  return Math.floor(left / component.qty);
                }),
              )
            : Math.max(0, available - (next - qty));
        throw new Error(`${variantLabel(line)} has ${Math.max(0, perLine)} left.`);
      }
    }
  }

  const now = Date.now();
  const expires = now + RESERVATION_MS;
  const statements: D1PreparedStatement[] = [
    db.prepare("DELETE FROM reservations WHERE cart_id = ?").bind(cartId),
  ];

  for (const [variantId, qty] of requiredUnits) {
    statements.push(
      db
        .prepare(
          "INSERT INTO reservations (id, cart_id, variant_id, qty, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        )
        .bind(crypto.randomUUID(), cartId, variantId, qty, expires, now),
    );
  }

  await db.batch(statements);
}

export async function releaseReservations(db: D1Database, cartId: string): Promise<void> {
  await db.prepare("DELETE FROM reservations WHERE cart_id = ?").bind(cartId).run();
}
