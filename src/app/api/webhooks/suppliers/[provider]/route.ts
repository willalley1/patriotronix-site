import { NextResponse } from "next/server";

import { firstRow } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import { sendShippingNotification } from "@/lib/store/notifications";
import type { SupplierRow } from "@/lib/store/types";
import { mergeAdapterConfig } from "@/lib/suppliers/config";
import {
  applySupplierWebhookEvent,
  recordWebhookEvent,
} from "@/lib/suppliers/fulfill";
import {
  getSupplierAdapter,
  isSupplierAdapterKind,
} from "@/lib/suppliers/registry";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status });
}

/**
 * Inbound supplier webhook handler.
 * Verifies provider-specific HMAC signatures against the raw request body,
 * deduplicates events in `supplier_webhook_events`, updates
 * `supplier_fulfillments` / `orders`, and sends non-fatal shipping notices.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> },
): Promise<NextResponse> {
  const { provider } = await params;
  if (!isSupplierAdapterKind(provider)) {
    return json({ error: "Unknown supplier provider." }, 404);
  }

  const adapter = getSupplierAdapter(provider);
  if (!adapter || !adapter.capabilities.webhooks) {
    return json({ error: "Supplier provider does not support webhooks." }, 404);
  }

  const rawBody = await request.text();
  const env = await getEnv();
  const db = env.DB;

  const url = new URL(request.url);
  const supplierId = url.searchParams.get("supplier_id")?.trim() ?? "";

  const supplierRow = supplierId
    ? await firstRow<SupplierRow>(
        db
          .prepare(
            "SELECT * FROM suppliers WHERE id = ? AND adapter_kind = ? AND webhook_enabled = 1 LIMIT 1",
          )
          .bind(supplierId, provider),
      )
    : await firstRow<SupplierRow>(
        db
          .prepare(
            "SELECT * FROM suppliers WHERE adapter_kind = ? AND webhook_enabled = 1 LIMIT 1",
          )
          .bind(provider),
      );

  if (!supplierRow) {
    return json({ error: "No webhook-enabled supplier configured for provider." }, 404);
  }

  const config = mergeAdapterConfig(adapter, supplierRow.config_json ?? "{}");
  const event = await adapter.verifyAndParseWebhook(
    env,
    config,
    rawBody,
    request.headers,
  );

  if (!event) {
    return json({ error: "Invalid webhook signature." }, 401);
  }

  if (!event.status) {
    return json({
      received: true,
      ignored: true,
      eventType: event.eventType,
    });
  }

  const dedup = await recordWebhookEvent(db, provider, event.externalEventId);
  if (dedup.deduplicated) {
    return json({
      received: true,
      deduplicated: true,
      eventId: event.externalEventId,
    });
  }

  try {
    const applied = await applySupplierWebhookEvent(db, event);
    const finalStatus = applied.updated ? "processed" : "ignored";
    await db
      .prepare(
        "UPDATE supplier_webhook_events SET status = ?, processed_at = ? WHERE id = ?",
      )
      .bind(finalStatus, Date.now(), dedup.id)
      .run();

    if (
      applied.updated &&
      applied.orderId &&
      event.status === "shipped" &&
      (event.trackingNumber || event.trackingUrl)
    ) {
      try {
        await sendShippingNotification(env, db, {
          orderId: applied.orderId,
          carrier: event.trackingCarrier ?? null,
          trackingNumber: event.trackingNumber ?? null,
          trackingUrl: event.trackingUrl ?? null,
        });
      } catch {
        // Non-fatal: webhook status update is already persisted.
      }
    }

    return json({
      received: true,
      processed: applied.updated,
      ignored: !applied.updated,
      fulfillmentId: applied.fulfillmentId,
      orderId: applied.orderId,
    });
  } catch (error) {
    const safeMessage =
      error instanceof Error ? error.message.slice(0, 200) : "Webhook processing failed.";
    await db
      .prepare(
        "UPDATE supplier_webhook_events SET status = 'failed', error_message = ?, processed_at = ? WHERE id = ?",
      )
      .bind(safeMessage, Date.now(), dedup.id)
      .run();

    return json({ error: "Failed to apply supplier webhook event." }, 500);
  }
}
