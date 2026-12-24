import { allRows, firstRow } from "@/lib/store/db";
import type { StoreEnv } from "@/lib/store/env";
import type {
  OrderRow,
  SupplierFulfillmentRow,
} from "@/lib/store/types";
import { issueDigitalEntitlements } from "./adapters/digital-r2";
import { mergeAdapterConfig, parseSupplierConfigJson } from "./config";
import { getSupplierAdapter } from "./registry";
import type {
  ShippingAddress,
  SupplierAdapter,
  SupplierAdapterKind,
  SupplierFulfillmentLineItem,
  SupplierFulfillmentRequest,
  SupplierFulfillmentResult,
  SupplierWebhookEvent,
} from "./types";

export type IssuedDigitalDownloadLink = {
  orderItemId: string;
  r2Key: string;
  token: string;
  downloadPath: string;
  expiresAt: number;
  maxDownloads: number;
};

export type DispatchOrderFulfillmentsResult = {
  fulfillments: SupplierFulfillmentRow[];
  digitalDownloads: IssuedDigitalDownloadLink[];
};

type JoinedOrderItemRow = {
  order_item_id: string;
  variant_id: string | null;
  sku: string;
  title: string;
  qty: number;
  unit_price_cents: number;
  unit_cost_cents: number;
  supplier_id: string | null;
  supplier_sku: string | null;
  supplier_variant_meta_json: string | null;
  is_digital: number | null;
  adapter_kind: SupplierAdapterKind | null;
  config_json: string | null;
};

function parseShippingAddress(raw: string | null): ShippingAddress | null {
  if (!raw || raw.trim().length === 0) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const addr = (
      obj.address && typeof obj.address === "object" && !Array.isArray(obj.address)
        ? (obj.address as Record<string, unknown>)
        : obj
    );
    const line1 = typeof addr.line1 === "string" ? addr.line1 : "";
    const city = typeof addr.city === "string" ? addr.city : "";
    const state = typeof addr.state === "string" ? addr.state : "";
    const postalCode =
      typeof addr.postalCode === "string"
        ? addr.postalCode
        : typeof addr.postal_code === "string"
          ? addr.postal_code
          : "";
    const country = typeof addr.country === "string" ? addr.country : "US";
    if (!line1 || !city || !postalCode) {
      return null;
    }
    return {
      name: typeof obj.name === "string" ? obj.name : typeof addr.name === "string" ? addr.name : "",
      line1,
      line2: typeof addr.line2 === "string" ? addr.line2 : undefined,
      city,
      state,
      postalCode,
      country,
      phone: typeof obj.phone === "string" ? obj.phone : undefined,
    };
  } catch {
    return null;
  }
}

function resolveGroupForItem(row: JoinedOrderItemRow): {
  groupKey: string;
  supplierId: string | null;
  adapterKind: SupplierAdapterKind;
  configJson: string;
} {
  if (row.supplier_id) {
    return {
      groupKey: row.supplier_id,
      supplierId: row.supplier_id,
      adapterKind: row.adapter_kind ?? "manual",
      configJson: row.config_json ?? "{}",
    };
  }
  if ((row.is_digital ?? 0) === 1) {
    return {
      groupKey: "__digital_r2__",
      supplierId: null,
      adapterKind: "digital-r2",
      configJson: "{}",
    };
  }
  return {
    groupKey: "__manual__",
    supplierId: null,
    adapterKind: "manual",
    configJson: "{}",
  };
}

function toLineItem(row: JoinedOrderItemRow): SupplierFulfillmentLineItem {
  return {
    orderItemId: row.order_item_id,
    variantId: row.variant_id,
    sku: row.sku,
    supplierSku: row.supplier_sku ?? row.sku,
    title: row.title,
    qty: row.qty,
    unitPriceCents: row.unit_price_cents,
    unitCostCents: row.unit_cost_cents,
    isDigital: (row.is_digital ?? 0) === 1,
    meta: parseSupplierConfigJson(row.supplier_variant_meta_json),
  };
}

async function loadJoinedOrderItems(
  db: D1Database,
  orderId: string,
): Promise<JoinedOrderItemRow[]> {
  return allRows<JoinedOrderItemRow>(
    db
      .prepare(
        `SELECT
           oi.id AS order_item_id,
           oi.variant_id,
           oi.sku,
           oi.title,
           oi.qty,
           oi.unit_price_cents,
           oi.unit_cost_cents,
           v.supplier_id,
           v.supplier_sku,
           v.supplier_variant_meta_json,
           v.is_digital,
           s.adapter_kind,
           s.config_json
         FROM order_items oi
         LEFT JOIN variants v ON v.id = oi.variant_id
         LEFT JOIN suppliers s ON s.id = v.supplier_id
         WHERE oi.order_id = ?
         ORDER BY oi.id ASC`,
      )
      .bind(orderId),
  );
}

async function syncOrderFulfillmentStatus(
  db: D1Database,
  orderId: string,
  trackingCarrier?: string | null,
  trackingNumber?: string | null,
): Promise<void> {
  const rows = await allRows<{ status: string }>(
    db
      .prepare("SELECT status FROM supplier_fulfillments WHERE order_id = ?")
      .bind(orderId),
  );
  if (rows.length === 0) {
    return;
  }
  const allComplete = rows.every(
    (row) => row.status === "shipped" || row.status === "delivered",
  );
  if (!allComplete) {
    return;
  }
  await db
    .prepare(
      `UPDATE orders
       SET status = 'fulfilled',
           fulfilled_at = COALESCE(fulfilled_at, ?),
           tracking_carrier = COALESCE(?, tracking_carrier),
           tracking_number = COALESCE(?, tracking_number)
       WHERE id = ? AND status IN ('paid', 'fulfilled')`,
    )
    .bind(Date.now(), trackingCarrier ?? null, trackingNumber ?? null, orderId)
    .run();
}

async function executeFulfillmentSubmission(
  env: StoreEnv,
  db: D1Database,
  row: SupplierFulfillmentRow,
  adapter: SupplierAdapter,
  config: Record<string, unknown>,
  order: OrderRow,
  items: SupplierFulfillmentLineItem[],
): Promise<{
  row: SupplierFulfillmentRow;
  digitalDownloads: IssuedDigitalDownloadLink[];
}> {
  const request: SupplierFulfillmentRequest = {
    orderId: order.id,
    fulfillmentId: row.id,
    idempotencyKey: row.idempotency_key,
    email: order.email,
    shippingAddress: parseShippingAddress(order.shipping_json),
    items,
    notes: order.notes || undefined,
  };

  let result: SupplierFulfillmentResult;
  const digitalDownloads: IssuedDigitalDownloadLink[] = [];

  try {
    if (adapter.kind === "digital-r2") {
      const issued = await issueDigitalEntitlements(env, config, request);
      if (!issued.ok) {
        result = { status: "failed", errorMessage: issued.errorMessage };
      } else {
        const now = Date.now();
        for (const entry of issued.entitlements) {
          const existing = await firstRow<{ id: string }>(
            db
              .prepare("SELECT id FROM digital_entitlements WHERE order_item_id = ?")
              .bind(entry.orderItemId),
          );
          if (!existing) {
            await db
              .prepare(
                `INSERT INTO digital_entitlements
                   (id, order_id, order_item_id, r2_key, token_hash, max_downloads, download_count, expires_at, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
              )
              .bind(
                crypto.randomUUID(),
                order.id,
                entry.orderItemId,
                entry.r2Key,
                entry.tokenHash,
                entry.maxDownloads,
                entry.expiresAt,
                now,
              )
              .run();
          }
          digitalDownloads.push({
            orderItemId: entry.orderItemId,
            r2Key: entry.r2Key,
            token: entry.token,
            downloadPath: `/api/downloads/${entry.token}`,
            expiresAt: entry.expiresAt,
            maxDownloads: entry.maxDownloads,
          });
        }
        result = {
          status: "delivered",
          rawPayload: {
            entitlements: issued.entitlements.map((entry) => ({
              orderItemId: entry.orderItemId,
              r2Key: entry.r2Key,
              tokenHash: entry.tokenHash,
              maxDownloads: entry.maxDownloads,
              expiresAt: entry.expiresAt,
            })),
          },
        };
      }
    } else {
      result = await adapter.submitFulfillment(env, config, request);
    }
  } catch (error) {
    result = {
      status: "failed",
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }

  const now = Date.now();
  const payloadJson =
    result.rawPayload !== undefined ? JSON.stringify(result.rawPayload) : row.payload_json;

  await db
    .prepare(
      `UPDATE supplier_fulfillments
       SET status = ?,
           external_order_id = COALESCE(?, external_order_id),
           tracking_carrier = COALESCE(?, tracking_carrier),
           tracking_number = COALESCE(?, tracking_number),
           tracking_url = COALESCE(?, tracking_url),
           error_message = ?,
           payload_json = ?,
           updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      result.status,
      result.externalOrderId ?? null,
      result.trackingCarrier ?? null,
      result.trackingNumber ?? null,
      result.trackingUrl ?? null,
      result.errorMessage ?? null,
      payloadJson,
      now,
      row.id,
    )
    .run();

  if (result.status === "shipped" || result.status === "delivered") {
    await syncOrderFulfillmentStatus(
      db,
      order.id,
      result.trackingCarrier ?? null,
      result.trackingNumber ?? null,
    );
  }

  const updated = await firstRow<SupplierFulfillmentRow>(
    db.prepare("SELECT * FROM supplier_fulfillments WHERE id = ?").bind(row.id),
  );

  return {
    row: updated ?? row,
    digitalDownloads,
  };
}

/**
 * Split a paid order into per-supplier `supplier_fulfillments` rows and
 * auto-submit any group whose adapter config has `auto_fulfill = true`.
 * Safe and idempotent across Stripe webhook retries.
 */
export async function dispatchOrderFulfillments(
  env: StoreEnv,
  db: D1Database,
  orderId: string,
): Promise<DispatchOrderFulfillmentsResult> {
  const order = await firstRow<OrderRow>(
    db.prepare("SELECT * FROM orders WHERE id = ?").bind(orderId),
  );
  if (!order) {
    return { fulfillments: [], digitalDownloads: [] };
  }

  const joinedItems = await loadJoinedOrderItems(db, orderId);
  if (joinedItems.length === 0) {
    return { fulfillments: [], digitalDownloads: [] };
  }

  const groups = new Map<
    string,
    {
      supplierId: string | null;
      adapterKind: SupplierAdapterKind;
      configJson: string;
      items: SupplierFulfillmentLineItem[];
    }
  >();

  for (const row of joinedItems) {
    const meta = resolveGroupForItem(row);
    const existing = groups.get(meta.groupKey);
    if (existing) {
      existing.items.push(toLineItem(row));
    } else {
      groups.set(meta.groupKey, {
        supplierId: meta.supplierId,
        adapterKind: meta.adapterKind,
        configJson: meta.configJson,
        items: [toLineItem(row)],
      });
    }
  }

  const fulfillments: SupplierFulfillmentRow[] = [];
  const digitalDownloads: IssuedDigitalDownloadLink[] = [];
  const now = Date.now();

  for (const [groupKey, group] of groups) {
    const idempotencyKey = `${orderId}:${groupKey}`;
    const newId = crypto.randomUUID();

    await db
      .prepare(
        `INSERT INTO supplier_fulfillments
           (id, order_id, supplier_id, adapter_kind, idempotency_key, status, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'awaiting_approval', '{}', ?, ?)
         ON CONFLICT(idempotency_key) DO NOTHING`,
      )
      .bind(newId, orderId, group.supplierId, group.adapterKind, idempotencyKey, now, now)
      .run();

    const row = await firstRow<SupplierFulfillmentRow>(
      db
        .prepare("SELECT * FROM supplier_fulfillments WHERE idempotency_key = ?")
        .bind(idempotencyKey),
    );
    if (!row) {
      continue;
    }

    // Idempotency: do not re-submit rows already submitted/in_production/shipped/delivered/cancelled.
    if (row.status !== "awaiting_approval" && row.status !== "failed") {
      fulfillments.push(row);
      continue;
    }

    const adapter = getSupplierAdapter(group.adapterKind);
    if (!adapter) {
      const failedAt = Date.now();
      const errorMessage = `Supplier adapter "${group.adapterKind}" is not registered.`;
      await db
        .prepare(
          "UPDATE supplier_fulfillments SET status = 'failed', error_message = ?, updated_at = ? WHERE id = ?",
        )
        .bind(errorMessage, failedAt, row.id)
        .run();
      fulfillments.push({
        ...row,
        status: "failed",
        error_message: errorMessage,
        updated_at: failedAt,
      });
      continue;
    }

    const config = mergeAdapterConfig(adapter, group.configJson);
    if (!config.auto_fulfill) {
      fulfillments.push(row);
      continue;
    }

    const submitted = await executeFulfillmentSubmission(
      env,
      db,
      row,
      adapter,
      config,
      order,
      group.items,
    );
    fulfillments.push(submitted.row);
    digitalDownloads.push(...submitted.digitalDownloads);
  }

  return { fulfillments, digitalDownloads };
}

async function loadFulfillmentContext(
  db: D1Database,
  fulfillmentId: string,
): Promise<{
  row: SupplierFulfillmentRow;
  order: OrderRow;
  adapter: SupplierAdapter;
  config: Record<string, unknown>;
  items: SupplierFulfillmentLineItem[];
}> {
  const row = await firstRow<SupplierFulfillmentRow>(
    db.prepare("SELECT * FROM supplier_fulfillments WHERE id = ?").bind(fulfillmentId),
  );
  if (!row) {
    throw new Error(`Fulfillment not found: ${fulfillmentId}`);
  }

  const order = await firstRow<OrderRow>(
    db.prepare("SELECT * FROM orders WHERE id = ?").bind(row.order_id),
  );
  if (!order) {
    throw new Error(`Order not found for fulfillment ${fulfillmentId}: ${row.order_id}`);
  }

  const adapter = getSupplierAdapter(row.adapter_kind);
  if (!adapter) {
    throw new Error(`Supplier adapter "${row.adapter_kind}" is not registered.`);
  }

  let configJson = "{}";
  if (row.supplier_id) {
    const supplier = await firstRow<{ config_json: string }>(
      db.prepare("SELECT config_json FROM suppliers WHERE id = ?").bind(row.supplier_id),
    );
    if (supplier) {
      configJson = supplier.config_json;
    }
  }

  const joined = await loadJoinedOrderItems(db, row.order_id);
  const matchingItems = joined
    .filter((item) => {
      const group = resolveGroupForItem(item);
      if (row.supplier_id) {
        return group.supplierId === row.supplier_id;
      }
      return group.supplierId === null && group.adapterKind === row.adapter_kind;
    })
    .map(toLineItem);

  return {
    row,
    order,
    adapter,
    config: mergeAdapterConfig(adapter, configJson),
    items: matchingItems,
  };
}

/** Approve an `awaiting_approval` fulfillment and submit it to its adapter. */
export async function approveAndSubmitFulfillment(
  env: StoreEnv,
  db: D1Database,
  fulfillmentId: string,
): Promise<SupplierFulfillmentRow> {
  const ctx = await loadFulfillmentContext(db, fulfillmentId);
  if (ctx.row.status === "cancelled") {
    throw new Error("Cannot approve a cancelled fulfillment.");
  }
  if (ctx.row.status !== "awaiting_approval") {
    return ctx.row;
  }

  const submitted = await executeFulfillmentSubmission(
    env,
    db,
    ctx.row,
    ctx.adapter,
    ctx.config,
    ctx.order,
    ctx.items,
  );
  return submitted.row;
}

/** Retry a `failed` (or `awaiting_approval`) fulfillment against its adapter. */
export async function retryFulfillment(
  env: StoreEnv,
  db: D1Database,
  fulfillmentId: string,
): Promise<SupplierFulfillmentRow> {
  const ctx = await loadFulfillmentContext(db, fulfillmentId);
  if (ctx.row.status !== "failed" && ctx.row.status !== "awaiting_approval") {
    throw new Error(`Fulfillment ${fulfillmentId} is in status "${ctx.row.status}" and cannot be retried.`);
  }

  const submitted = await executeFulfillmentSubmission(
    env,
    db,
    ctx.row,
    ctx.adapter,
    ctx.config,
    ctx.order,
    ctx.items,
  );
  return submitted.row;
}

/** List all `supplier_fulfillments` rows for an order. */
export async function listOrderFulfillments(
  db: D1Database,
  orderId: string,
): Promise<SupplierFulfillmentRow[]> {
  return allRows<SupplierFulfillmentRow>(
    db
      .prepare(
        "SELECT * FROM supplier_fulfillments WHERE order_id = ? ORDER BY created_at ASC, id ASC",
      )
      .bind(orderId),
  );
}

/**
 * Record an inbound supplier webhook event for idempotent deduplication.
 * Returns `deduplicated: true` if `(provider, external_event_id)` was already seen.
 */
export async function recordWebhookEvent(
  db: D1Database,
  provider: SupplierAdapterKind,
  externalEventId: string,
): Promise<{ id: string; deduplicated: boolean }> {
  const newId = crypto.randomUUID();
  const now = Date.now();
  const insertResult = await db
    .prepare(
      `INSERT INTO supplier_webhook_events (id, provider, external_event_id, received_at, status)
       VALUES (?, ?, ?, ?, 'received')
       ON CONFLICT(provider, external_event_id) DO NOTHING`,
    )
    .bind(newId, provider, externalEventId, now)
    .run();

  if ((insertResult.meta.changes ?? 0) > 0) {
    return { id: newId, deduplicated: false };
  }

  const existing = await firstRow<{ id: string }>(
    db
      .prepare(
        "SELECT id FROM supplier_webhook_events WHERE provider = ? AND external_event_id = ?",
      )
      .bind(provider, externalEventId),
  );
  return {
    id: existing?.id ?? newId,
    deduplicated: true,
  };
}

/** Apply a verified supplier webhook event to `supplier_fulfillments` and `orders`. */
export async function applySupplierWebhookEvent(
  db: D1Database,
  event: SupplierWebhookEvent,
): Promise<{ updated: boolean; fulfillmentId: string | null; orderId: string | null }> {
  let row: SupplierFulfillmentRow | null = null;

  if (event.fulfillmentId) {
    row = await firstRow<SupplierFulfillmentRow>(
      db
        .prepare("SELECT * FROM supplier_fulfillments WHERE id = ?")
        .bind(event.fulfillmentId),
    );
  }
  if (!row && event.externalOrderId) {
    row = await firstRow<SupplierFulfillmentRow>(
      db
        .prepare(
          "SELECT * FROM supplier_fulfillments WHERE adapter_kind = ? AND external_order_id = ?",
        )
        .bind(event.provider, event.externalOrderId),
    );
  }

  if (!row) {
    return { updated: false, fulfillmentId: null, orderId: null };
  }

  const now = Date.now();
  await db
    .prepare(
      `UPDATE supplier_fulfillments
       SET status = COALESCE(?, status),
           tracking_carrier = COALESCE(?, tracking_carrier),
           tracking_number = COALESCE(?, tracking_number),
           tracking_url = COALESCE(?, tracking_url),
           error_message = COALESCE(?, error_message),
           updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      event.status ?? null,
      event.trackingCarrier ?? null,
      event.trackingNumber ?? null,
      event.trackingUrl ?? null,
      event.errorMessage ?? null,
      now,
      row.id,
    )
    .run();

  await syncOrderFulfillmentStatus(
    db,
    row.order_id,
    event.trackingCarrier ?? null,
    event.trackingNumber ?? null,
  );

  return { updated: true, fulfillmentId: row.id, orderId: row.order_id };
}
