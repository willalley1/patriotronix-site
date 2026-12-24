import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import { sendOrderNotifications, sendRestockAlerts } from "@/lib/store/notifications";
import { cancelPendingOrder, markOrderPaid, restockByPaymentIntent } from "@/lib/store/orders";
import { getStripe, getStripeWebCrypto, webhookConfigured } from "@/lib/store/stripe";
import { dispatchOrderFulfillments } from "@/lib/suppliers/fulfill";

function json(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status });
}

/**
 * Stripe webhook. The signature is verified against the raw body before
 * anything is trusted. Handlers are idempotent: Stripe retries deliveries.
 * Source: https://docs.stripe.com/webhooks (checked 2026-12-10)
 */
export async function POST(request: Request): Promise<NextResponse> {
  const env = await getEnv();
  if (!webhookConfigured(env)) {
    return json({ error: "Webhook is not configured." }, 503);
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return json({ error: "Missing Stripe signature." }, 400);
  }

  const payload = await request.text();
  const stripe = await getStripe(env);
  const webCrypto = await getStripeWebCrypto();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      env.STRIPE_WEBHOOK_SECRET as string,
      undefined,
      webCrypto,
    );
  } catch {
    return json({ error: "Invalid signature." }, 400);
  }

  const db = await getDb();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.payment_status !== "paid") {
        break;
      }
      const shipping = session.collected_information?.shipping_details ?? null;
      const paymentIntent =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent?.id ?? null);

      const result = await markOrderPaid(db, {
        sessionId: session.id,
        paymentIntent,
        email: session.customer_details?.email ?? "",
        name: shipping?.name ?? session.customer_details?.name ?? null,
        shippingJson: shipping ? JSON.stringify(shipping) : null,
        subtotal: session.amount_subtotal ?? 0,
        shipping: session.shipping_cost?.amount_total ?? 0,
        tax: session.total_details?.amount_tax ?? 0,
        discount: session.total_details?.amount_discount ?? 0,
        total: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
      });

      // Only the delivery that actually committed stock dispatches and sends mail.
      // Dispatch first so issued digital-r2 download links are included in the buyer email.
      if (result.committed && result.orderId) {
        let digitalDownloads: { downloadPath: string; expiresAt: number; maxDownloads: number }[] =
          [];
        try {
          const dispatched = await dispatchOrderFulfillments(env, db, result.orderId);
          digitalDownloads = dispatched.digitalDownloads;
        } catch (error) {
          console.error(
            "[stripe-webhook] dispatchOrderFulfillments failed",
            result.orderId,
            error instanceof Error ? error.message : String(error),
          );
        }
        await sendOrderNotifications(env, db, result.orderId, { digitalDownloads });
      }
      break;
    }
    case "checkout.session.expired": {
      await cancelPendingOrder(db, event.data.object.id);
      break;
    }
    case "charge.refunded": {
      const charge = event.data.object;
      // A partial refund must not restock the whole order.
      if (charge.refunded && typeof charge.payment_intent === "string") {
        const restocked = await restockByPaymentIntent(db, charge.payment_intent, "stripe");
        if (restocked) {
          await sendRestockAlerts(env, db);
        }
      }
      break;
    }
    default:
      break;
  }

  return json({ received: true });
}
