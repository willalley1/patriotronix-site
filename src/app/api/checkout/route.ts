import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";

import { recordServerEvent } from "@/lib/analytics";

import {
  clearCartCheckout,
  getCart,
  getCartCheckout,
  releaseReservations,
  reserveCart,
  RESERVATION_MS,
  setCartCheckout,
} from "@/lib/store/cart";
import { allRows, getDb } from "@/lib/store/db";
import {
  activeDiscountHolds,
  discountProblem,
  findDiscount,
  holdDiscount,
  stripeCouponId,
} from "@/lib/store/discounts";
import { getEnv } from "@/lib/store/env";
import { cancelPendingOrder, insertPendingOrder } from "@/lib/store/orders";
import { readSettings } from "@/lib/store/settings";
import { cartWeightG, shippingRatesForWeight } from "@/lib/store/shipping";
import { getStripe, siteOrigin, stripeConfigured } from "@/lib/store/stripe";
import type { DiscountRow } from "@/lib/store/types";

const DISCOUNT_HOLD_MS = 24 * 60 * 60 * 1000;
const FREE_SHIPPING_THRESHOLD_CENTS = 7500;

function backToCart(origin: string, message: string): NextResponse {
  const url = new URL("/store/cart", origin);
  url.searchParams.set("error", message);
  return NextResponse.redirect(url, 303);
}

async function ensureStripeCoupon(stripe: Stripe, discount: DiscountRow): Promise<string> {
  const id = stripeCouponId(discount);
  try {
    await stripe.coupons.retrieve(id);
    return id;
  } catch {
    // Not there yet; create it below.
  }
  try {
    await stripe.coupons.create({
      id,
      duration: "once",
      name: `Discount ${discount.code}`,
      ...(discount.kind === "percent"
        ? { percent_off: discount.value }
        : { amount_off: discount.value, currency: "usd" }),
    });
  } catch (error) {
    // A concurrent checkout may have created it first.
    const code = (error as { code?: string } | null)?.code;
    if (code !== "resource_already_exists") {
      throw error;
    }
  }
  return id;
}

/**
 * Start (or resume) a Stripe Checkout Session for the cart.
 * Source: https://docs.stripe.com/api/checkout/sessions/create (checked 2026-12-10)
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const origin = siteOrigin(request.nextUrl.origin);
  const env = await getEnv();
  const db = await getDb();

  if (!stripeConfigured(env)) {
    return backToCart(origin, "Checkout is not configured yet.");
  }
  const settings = await readSettings(db);
  if (!settings.checkout_enabled) {
    return backToCart(origin, "Checkout is not open yet.");
  }

  const cart = await getCart(db);
  if (!cart.id || cart.lines.length === 0) {
    return backToCart(origin, "Your cart is empty.");
  }

  const stripe = await getStripe(env);

  // Resume the open session while its stock hold is still valid; otherwise expire it.
  const pending = await getCartCheckout(db, cart.id);
  if (pending.session_id) {
    const fresh = pending.started_at !== null && Date.now() - pending.started_at < RESERVATION_MS;
    if (fresh) {
      try {
        const existing = await stripe.checkout.sessions.retrieve(pending.session_id);
        if (existing.status === "open" && existing.url) {
          try {
            await reserveCart(db, cart.id);
            return NextResponse.redirect(existing.url, 303);
          } catch (error) {
            try {
              await stripe.checkout.sessions.expire(pending.session_id);
            } catch {
              // Already expired or completed.
            }
            await clearCartCheckout(db, cart.id);
            return backToCart(
              origin,
              error instanceof Error ? error.message : "Some items are no longer available.",
            );
          }
        }
      } catch {
        // Fall through and start a new one.
      }
    } else {
      try {
        await stripe.checkout.sessions.expire(pending.session_id);
      } catch {
        // Already expired or completed.
      }
    }
    await clearCartCheckout(db, cart.id);
  }

  let linesForShipping = cart.lines;
  if (cart.lines.some((line) => line.is_digital === undefined)) {
    const ids = cart.lines.map((line) => line.variant_id);
    const placeholders = ids.map(() => "?").join(", ");
    const rows = await allRows<{ id: string; is_digital: number }>(
      db
        .prepare(`SELECT id, is_digital FROM variants WHERE id IN (${placeholders})`)
        .bind(...ids),
    );
    const digitalById = new Map(rows.map((row) => [row.id, row.is_digital]));
    linesForShipping = cart.lines.map((line) => ({
      ...line,
      is_digital: line.is_digital ?? digitalById.get(line.variant_id) ?? 0,
    }));
  }

  const physicalLines = linesForShipping.filter((line) => line.is_digital !== 1);
  const isDigitalOnlyCart = linesForShipping.every((line) => line.is_digital === 1);

  let rates: Awaited<ReturnType<typeof shippingRatesForWeight>> = [];
  if (!isDigitalOnlyCart) {
    rates = await shippingRatesForWeight(db, cartWeightG(physicalLines));
    if (rates.length === 0) {
      return backToCart(origin, "Shipping rates are not configured yet.");
    }
  }

  let couponId: string | null = null;
  if (cart.discount_code) {
    const discount = await findDiscount(db, cart.discount_code);
    const held = discount ? await activeDiscountHolds(db, discount.code) : 0;
    const problem = discount
      ? discountProblem(discount, cart.subtotal_cents, Date.now(), held)
      : "That code no longer exists.";
    if (!discount || problem) {
      return backToCart(origin, problem ?? "That code is not valid.");
    }
    couponId = await ensureStripeCoupon(stripe, discount);
  }

  try {
    await reserveCart(db, cart.id);
  } catch (error) {
    return backToCart(
      origin,
      error instanceof Error ? error.message : "Some items are no longer available.",
    );
  }

  const orderId = crypto.randomUUID();
  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = cart.lines.map((line) => ({
    quantity: line.qty,
    price_data: {
      currency: "usd",
      unit_amount: line.price_cents,
      product_data: {
        name:
          line.variant_title === "Default"
            ? line.product_title
            : `${line.product_title} · ${line.variant_title}`,
        ...(settings.tax_code ? { tax_code: settings.tax_code } : {}),
        metadata: { variant_id: line.variant_id, sku: line.sku },
      },
    },
  }));

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      automatic_tax: { enabled: true },
      ...(isDigitalOnlyCart
        ? {}
        : {
            shipping_address_collection: { allowed_countries: ["US"] },
            shipping_options: [
              ...(cart.subtotal_cents >= FREE_SHIPPING_THRESHOLD_CENTS
                ? [
                    {
                      shipping_rate_data: {
                        type: "fixed_amount" as const,
                        display_name: "Free US Shipping (Orders $75+)",
                        fixed_amount: { amount: 0, currency: "usd" },
                      },
                    },
                  ]
                : []),
              ...rates.map((rate) => ({
                shipping_rate_data: {
                  type: "fixed_amount" as const,
                  display_name: rate.label,
                  fixed_amount: { amount: rate.rate_cents, currency: "usd" },
                },
              })),
            ],
          }),
      ...(couponId ? { discounts: [{ coupon: couponId }] } : {}),
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/store/cart?cancelled=1`,
      metadata: { cart_id: cart.id, order_id: orderId },
      payment_intent_data: { metadata: { cart_id: cart.id, order_id: orderId } },
    });
  } catch {
    await releaseReservations(db, cart.id);
    return backToCart(origin, "Checkout could not start. Check the Stripe settings and try again.");
  }

  if (!session.url) {
    await releaseReservations(db, cart.id);
    return backToCart(origin, "Stripe did not return a checkout URL.");
  }

  try {
    await insertPendingOrder(db, {
      id: orderId,
      sessionId: session.id,
      cartId: cart.id,
      email: "",
      name: null,
      shippingJson: null,
      discountCode: cart.discount_code,
      totals: {
        subtotal: session.amount_subtotal ?? cart.subtotal_cents,
        shipping: session.shipping_cost?.amount_total ?? 0,
        tax: session.total_details?.amount_tax ?? 0,
        discount: session.total_details?.amount_discount ?? cart.discount_cents,
        total: session.amount_total ?? 0,
        currency: session.currency ?? "usd",
      },
      items: cart.lines.map((line) => ({
        variantId: line.variant_id,
        sku: line.sku,
        title:
          line.variant_title === "Default"
            ? line.product_title
            : `${line.product_title} · ${line.variant_title}`,
        qty: line.qty,
        unitPrice: line.price_cents,
        unitCost: line.cost_cents,
      })),
    });
  } catch {
    try {
      await stripe.checkout.sessions.expire(session.id);
    } catch {
      // Nothing else to do.
    }
    await releaseReservations(db, cart.id);
    return backToCart(origin, "The order could not be recorded. Nothing was charged.");
  }

  if (cart.discount_code) {
    const held = await holdDiscount(
      db,
      cart.discount_code,
      orderId,
      Date.now() + DISCOUNT_HOLD_MS,
    );
    if (!held) {
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch {
        // Already expired or completed.
      }
      await cancelPendingOrder(db, session.id);
      return backToCart(origin, "That discount code has been used up.");
    }
  }

  await setCartCheckout(db, cart.id, session.id, orderId);
  await recordServerEvent(db, "checkout_handoff", "/store/cart");
  return NextResponse.redirect(session.url, 303);
}
