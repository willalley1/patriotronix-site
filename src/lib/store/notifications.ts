import { site } from "@/lib/site";

import { loadAvailabilityMap } from "./availability";
import { allRows } from "./db";
import { orderConfirmationText, sendEmail, emailConfigured, shippingNotificationText } from "./email";
import type { StoreEnv } from "./env";
import { formatCents } from "./money";
import { getOrderWithItems } from "./orders";
import { readSettings } from "./settings";

export type OrderNotificationDownload = {
  downloadPath: string;
  expiresAt: number;
  maxDownloads: number;
};

/**
 * Buyer receipt and owner notice. Failures are swallowed on purpose: the
 * order is already committed and Stripe must not retry the webhook because
 * an email provider was down.
 */
export async function sendOrderNotifications(
  env: StoreEnv,
  db: D1Database,
  orderId: string,
  options: { digitalDownloads?: ReadonlyArray<OrderNotificationDownload> } = {},
): Promise<void> {
  const data = await getOrderWithItems(db, orderId);
  if (!data) {
    return;
  }
  const settings = await readSettings(db);
  const from = settings.from_email;
  const shortId = data.order.id.slice(0, 8).toUpperCase();
  const origin = (process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim() || "https://patriotronix.com").replace(
    /\/$/,
    "",
  );
  const lines = data.items.map((item) => ({
    title: item.title,
    qty: item.qty,
    unitPrice: formatCents(item.unit_price_cents),
  }));
  const buyerDownloads = (options.digitalDownloads ?? []).map((dl) => ({
    url: dl.downloadPath.startsWith("http") ? dl.downloadPath : `${origin}${dl.downloadPath}`,
    maxDownloads: dl.maxDownloads,
    expiresAtIso: new Date(dl.expiresAt).toISOString().slice(0, 16).replace("T", " ") + " UTC",
  }));
  const summary = orderConfirmationText({
    orderId: shortId,
    lines,
    subtotal: formatCents(data.order.subtotal_cents),
    shipping: formatCents(data.order.shipping_cents),
    tax: formatCents(data.order.tax_cents),
    total: formatCents(data.order.total_cents),
    digitalDownloads: buyerDownloads,
  });

  if (data.order.email) {
    await sendEmail(env, from, {
      to: data.order.email,
      subject: `Order ${shortId} confirmed`,
      text: summary,
    });
  }

  if (settings.owner_email) {
    const ownerSummary = orderConfirmationText({
      orderId: shortId,
      lines,
      subtotal: formatCents(data.order.subtotal_cents),
      shipping: formatCents(data.order.shipping_cents),
      tax: formatCents(data.order.tax_cents),
      total: formatCents(data.order.total_cents),
    });
    const dlNote =
      buyerDownloads.length > 0
        ? `\n\n(${buyerDownloads.length} signed digital download link${buyerDownloads.length === 1 ? "" : "s"} sent to buyer.)`
        : "";
    await sendEmail(env, from, {
      to: settings.owner_email,
      subject: `New order ${shortId} · ${formatCents(data.order.total_cents)}`,
      text: `A new order was paid.\n\n${ownerSummary}${dlNote}`,
    });
  }
}

/**
 * Send a branded buyer shipping notification when a supplier webhook reports
 * a shipment. Non-fatal by design so webhook processing always completes.
 */
export async function sendShippingNotification(
  env: StoreEnv,
  db: D1Database,
  input: {
    orderId: string;
    carrier?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
  },
): Promise<void> {
  const data = await getOrderWithItems(db, input.orderId);
  if (!data || !data.order.email) {
    return;
  }
  const settings = await readSettings(db);
  if (!emailConfigured(env, settings.from_email)) {
    return;
  }
  const shortId = data.order.id.slice(0, 8).toUpperCase();
  await sendEmail(env, settings.from_email, {
    to: data.order.email,
    subject: `Order ${shortId} shipped`,
    text: shippingNotificationText({
      orderId: shortId,
      carrier: input.carrier,
      trackingNumber: input.trackingNumber,
      trackingUrl: input.trackingUrl,
    }),
  });
}

type PendingNotifyRow = {
  id: string;
  email: string;
  variant_id: string;
  variant_title: string;
  variant_sku: string;
  product_title: string;
  product_handle: string;
};

export type RestockEmailMessage = {
  to: string;
  subject: string;
  text: string;
};

export function restockEmailMessage(input: {
  productTitle: string;
  variantTitle: string;
  productHandle: string;
  origin?: string;
}): RestockEmailMessage {
  const origin = (input.origin ?? "https://patriotronix.com").replace(/\/$/, "");
  const productUrl = `${origin}/store/products/${input.productHandle}`;
  const variantLabel =
    input.variantTitle && input.variantTitle !== "Default" ? ` (${input.variantTitle})` : "";
  return {
    to: "",
    subject: `${input.productTitle}${variantLabel} is back in stock`,
    text: [
      `${input.productTitle}${variantLabel} is available again.`,
      "",
      `View the listing: ${productUrl}`,
      "",
      "You asked for one restock email for this variant. No further messages will be sent for it.",
    ].join("\n"),
  };
}

/** Pending notify rows whose variants are currently available. */
export function pickAvailableNotifyRows(
  rows: ReadonlyArray<PendingNotifyRow>,
  availability: ReadonlyMap<string, { available: number }>,
): PendingNotifyRow[] {
  return rows.filter((row) => (availability.get(row.variant_id)?.available ?? 0) > 0);
}

/**
 * Send one email per waiting address when its variant is available again.
 * A failed send leaves notified_at empty so a later stock change can retry.
 */
export async function sendRestockAlerts(
  env: StoreEnv,
  db: D1Database,
  options: { limit?: number } = {},
): Promise<{ sent: number; pending: number }> {
  const settings = await readSettings(db);
  if (!emailConfigured(env, settings.from_email)) {
    return { sent: 0, pending: 0 };
  }

  const pending = await allRows<PendingNotifyRow>(
    db
      .prepare(
        `SELECT nr.id, nr.email, nr.variant_id, v.title AS variant_title, v.sku AS variant_sku,
                p.title AS product_title, p.handle AS product_handle
         FROM notify_requests nr
         JOIN variants v ON v.id = nr.variant_id
         JOIN products p ON p.id = v.product_id
         WHERE nr.notified_at IS NULL AND p.status = 'active'
         ORDER BY nr.created_at ASC
         LIMIT ?`,
      )
      .bind(options.limit ?? 100),
  );
  if (pending.length === 0) {
    return { sent: 0, pending: 0 };
  }

  const availability = await loadAvailabilityMap(
    db,
    pending.map((row) => row.variant_id),
  );
  const ready = pickAvailableNotifyRows(pending, availability);
  let sent = 0;
  const origin = process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim() || "https://patriotronix.com";

  for (const row of ready) {
    const message = restockEmailMessage({
      productTitle: row.product_title,
      variantTitle: row.variant_title,
      productHandle: row.product_handle,
      origin,
    });
    const result = await sendEmail(env, settings.from_email, {
      to: row.email,
      subject: message.subject,
      text: message.text,
      replyTo: site.mailboxes.support,
    });
    if (result.sent) {
      await db
        .prepare("UPDATE notify_requests SET notified_at = ? WHERE id = ? AND notified_at IS NULL")
        .bind(Date.now(), row.id)
        .run();
      sent += 1;
    }
  }
  return { sent, pending: Math.max(0, pending.length - sent) };
}
