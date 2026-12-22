import { allRows } from "./db";
import { formatCents, percentOff } from "./money";
import type { DiscountRow } from "./types";

export async function findDiscount(db: D1Database, code: string): Promise<DiscountRow | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  return db
    .prepare("SELECT * FROM discounts WHERE code = ?")
    .bind(normalized)
    .first<DiscountRow>();
}

/** Why this code cannot be used on this subtotal, or null when it is usable. */
export function discountProblem(
  discount: DiscountRow,
  subtotalCents: number,
  now = Date.now(),
  activeHolds = 0,
): string | null {
  if (discount.active !== 1) {
    return "That code is not active.";
  }
  if (discount.expires_at !== null && discount.expires_at <= now) {
    return "That code has expired.";
  }
  if (
    discount.max_uses !== null &&
    discount.used + Math.max(0, activeHolds) >= discount.max_uses
  ) {
    return "That code has been used up.";
  }
  if (subtotalCents < discount.min_subtotal_cents) {
    return `That code needs a subtotal of at least ${formatCents(discount.min_subtotal_cents)}.`;
  }
  return null;
}

export function discountAmount(discount: DiscountRow, subtotalCents: number): number {
  const raw =
    discount.kind === "percent" ? percentOff(subtotalCents, discount.value) : discount.value;
  return Math.min(Math.max(raw, 0), subtotalCents);
}

/** Count live holds so limited-use codes cannot be oversold. */
export async function activeDiscountHolds(
  db: D1Database,
  code: string,
  now = Date.now(),
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS c FROM discount_holds
       WHERE code = ? AND status = 'held' AND expires_at > ?`,
    )
    .bind(code.trim().toUpperCase(), now)
    .first<{ c: number }>();
  return row?.c ?? 0;
}

/**
 * Reserve one use of a discount for a pending order. The guarded INSERT is
 * the atomic check: if used + live holds would reach max_uses, no row is added.
 */
export async function holdDiscount(
  db: D1Database,
  code: string,
  orderId: string,
  expiresAt: number,
  now = Date.now(),
): Promise<boolean> {
  const normalized = code.trim().toUpperCase();
  if (!normalized || !orderId) {
    return false;
  }
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO discount_holds (order_id, code, status, expires_at, created_at)
       SELECT ?, code, 'held', ?, ?
       FROM discounts
       WHERE code = ? AND active = 1
         AND (expires_at IS NULL OR expires_at > ?)
         AND (max_uses IS NULL OR used + (
           SELECT COUNT(*) FROM discount_holds
           WHERE code = discounts.code AND status = 'held' AND expires_at > ?
         ) < max_uses)`,
    )
    .bind(orderId, expiresAt, now, normalized, now, now)
    .run();
  return ((result.meta.changes as number | undefined) ?? 0) > 0;
}

/** Consume a held discount once when the order is paid. Idempotent. */
export async function consumeDiscountHold(
  db: D1Database,
  orderId: string,
  now = Date.now(),
): Promise<boolean> {
  const order = await db
    .prepare("SELECT discount_code FROM orders WHERE id = ?")
    .bind(orderId)
    .first<{ discount_code: string | null }>();
  if (!order?.discount_code) {
    return false;
  }
  const code = order.discount_code.trim().toUpperCase();
  const hold = await db
    .prepare("SELECT status FROM discount_holds WHERE order_id = ?")
    .bind(orderId)
    .first<{ status: string }>();
  if (hold && hold.status !== "held") {
    return false;
  }
  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE discounts SET used = used + 1
         WHERE code = ? AND EXISTS (
           SELECT 1 FROM discount_holds WHERE order_id = ? AND code = discounts.code AND status = 'held'
         )`,
      )
      .bind(code, orderId),
    db
      .prepare(
        `UPDATE discount_holds SET status = 'used', settled_at = ?
         WHERE order_id = ? AND code = ? AND status = 'held'`,
      )
      .bind(now, orderId, code),
  ];
  const results = await db.batch(statements);
  return ((results[0]?.meta.changes as number | undefined) ?? 0) > 0;
}

/** Free the pending hold when an order is cancelled or expires. */
export async function releaseDiscountHold(
  db: D1Database,
  orderId: string,
  now = Date.now(),
): Promise<void> {
  await db
    .prepare(
      "UPDATE discount_holds SET status = 'released', settled_at = ? WHERE order_id = ? AND status = 'held'",
    )
    .bind(now, orderId)
    .run();
}

/** Release holds whose session expired past the 24-hour Stripe Checkout window. */
export async function releaseExpiredDiscountHolds(
  db: D1Database,
  now = Date.now(),
): Promise<number> {
  const result = await db
    .prepare(
      "UPDATE discount_holds SET status = 'released', settled_at = ? WHERE status = 'held' AND expires_at <= ?",
    )
    .bind(now, now)
    .run();
  return (result.meta.changes as number | undefined) ?? 0;
}

function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/**
 * Stripe coupon ids carry a fingerprint of the terms, so changing a discount
 * creates a new coupon instead of silently reusing stale terms.
 */
export function stripeCouponId(discount: DiscountRow): string {
  const code = discount.code.toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 18) || "code";
  const fingerprint = fnv1a(
    [
      discount.kind,
      discount.value,
      discount.min_subtotal_cents,
      discount.expires_at ?? "",
      discount.max_uses ?? "",
    ].join(":"),
  );
  return `ptrx-${code}-${fingerprint}`;
}

export async function listDiscounts(db: D1Database): Promise<DiscountRow[]> {
  return allRows(db.prepare("SELECT * FROM discounts ORDER BY created_at DESC"));
}
