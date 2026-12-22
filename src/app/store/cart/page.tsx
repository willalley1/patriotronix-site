import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { applyDiscountAction, removeItemAction } from "@/app/store/actions";
import { Price } from "@/components/store/Price";
import { QuantityForm } from "@/components/store/QuantityForm";
import styles from "@/components/store/store.module.css";
import { getCart } from "@/lib/store/cart";
import { getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import { formatCents } from "@/lib/store/money";
import { readSettings } from "@/lib/store/settings";
import { stripeConfigured } from "@/lib/store/stripe";
import { storeUrl } from "@/lib/store/urls";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Cart",
  description: "Your Patriotronix store cart.",
  robots: { index: false, follow: false },
  alternates: { canonical: storeUrl("/store/cart") },
};

type CartSearchParams = {
  error?: string | string[];
  cancelled?: string | string[];
  added?: string | string[];
  discount?: string | string[];
};

type CartPageProps = {
  searchParams: Promise<CartSearchParams>;
};

function firstValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function friendlyError(raw: string): string {
  const text = raw.trim().slice(0, 220);
  if (!text) {
    return "Something went wrong. Please review your cart and try again.";
  }
  switch (text.toLowerCase()) {
    case "checkout_failed":
    case "payment_failed":
    case "session_failed":
    case "stripe_error":
      return "Checkout could not be completed. Please review your cart and try again.";
    default:
      return text;
  }
}

export default async function CartPage({ searchParams }: CartPageProps) {
  await connection();

  const params = await searchParams;
  const errorParam = firstValue(params.error);
  const cancelledParam = firstValue(params.cancelled);
  const addedParam = firstValue(params.added);
  const discountParam = firstValue(params.discount);

  const db = await getDb();
  const env = await getEnv();
  const cart = await getCart(db);
  const settings = await readSettings(db);
  const paymentsConfigured = stripeConfigured(env);
  const checkoutOpen = paymentsConfigured && settings.checkout_enabled;

  const isEmpty = cart.lines.length === 0;
  const totalCents = cart.subtotal_cents - cart.discount_cents;
  const checkoutDisabled = isEmpty || !checkoutOpen;

  const errorMessage = errorParam !== undefined ? friendlyError(errorParam) : null;
  const cancelledMessage =
    cancelledParam !== undefined
      ? "Checkout was cancelled. Your cart has not changed — review it and try again when ready."
      : null;
  const addedMessage =
    addedParam === "1" || addedParam === "true" ? "Added to cart." : null;
  const discountMessage =
    discountParam === "applied"
      ? "Discount code applied."
      : discountParam === "removed"
        ? "Discount code removed."
        : null;

  const hasMessages = Boolean(
    errorMessage || cancelledMessage || addedMessage || discountMessage || cart.discount_problem,
  );

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <p className={p.kicker}>STORE / CART</p>
          <h1 className={p.h1}>Your cart.</h1>
          <p className={p.lede}>
            Quantities and prices are taken from the inventory register. Shipping and tax are
            calculated at checkout.
          </p>
        </div>
      </header>

      <section className={styles.page} aria-label="Cart">
        <div className="container">
          {hasMessages ? (
            <div className={styles.messageStack}>
              {errorMessage ? (
                <p className={styles.alert} role="alert">
                  {errorMessage}
                </p>
              ) : null}
              {cart.discount_problem ? (
                <p className={styles.alert} role="alert">
                  {cart.discount_problem}
                </p>
              ) : null}
              {cancelledMessage ? (
                <p className={styles.alert} role="alert">
                  {cancelledMessage}
                </p>
              ) : null}
              {addedMessage ? (
                <p className={styles.success} role="status">
                  {addedMessage}
                </p>
              ) : null}
              {discountMessage ? (
                <p className={styles.success} role="status">
                  {discountMessage}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className={styles.cartLayout}>
            <div>
              {isEmpty ? (
                <div className={styles.emptyState}>
                  <h2 className={styles.emptyTitle}>Your cart is empty.</h2>
                  <p className={styles.emptyText}>
                    Nothing has been added yet. Browse the collections and add a variant from its
                    product page.
                  </p>
                  <p>
                    <Link href="/store" className="btn btnPrimary">
                      Continue shopping
                    </Link>
                  </p>
                </div>
              ) : (
                <ul className={styles.cartLines} aria-label="Cart items">
                  {cart.lines.map((line) => {
                    const itemName = [
                      line.product_title,
                      line.variant_title !== "Default" ? line.variant_title : undefined,
                    ]
                      .filter(Boolean)
                      .join(" ");
                    const lineTotalCents = line.price_cents * line.qty;
                    const available = line.available ?? line.stock;
                    const overStock = line.qty > available;

                    return (
                      <li key={line.variant_id} className={styles.lineCard}>
                        <div className={styles.lineHead}>
                          <div>
                            <h2 className={styles.lineTitle}>
                              <Link href={`/store/products/${line.handle}`}>{line.product_title}</Link>
                            </h2>
                            <p className={styles.meta}>
                              {line.variant_title !== "Default" ? `${line.variant_title} · ` : null}
                              SKU {line.sku} · <Price cents={line.price_cents} />
                            </p>
                          </div>
                          <p className={styles.lineTotal}>{formatCents(lineTotalCents)}</p>
                        </div>

                        <div className={styles.lineControls}>
                          <QuantityForm variantId={line.variant_id} qty={line.qty} itemName={itemName} />

                          <form action={removeItemAction}>
                            <input type="hidden" name="variant_id" value={line.variant_id} />
                            <button
                              className={styles.removeButton}
                              type="submit"
                              aria-label={`Remove ${itemName} from cart`}
                            >
                              Remove
                            </button>
                          </form>
                        </div>

                        {overStock ? (
                          <p className={styles.lineWarning} role="alert">
                            {available <= 0
                              ? `${itemName} is currently sold out. Remove it or reduce the quantity.`
                              : `Only ${available} in stock for ${itemName}. Reduce the quantity before checkout.`}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}

              {!isEmpty ? (
                <p className={p.note}>
                  <Link href="/store">Continue shopping</Link>
                </p>
              ) : null}
            </div>

            <aside className={styles.summary} aria-label="Cart summary">
              <h2 className={styles.summaryTitle}>Summary</h2>

              <dl className={styles.totals}>
                <div className={styles.totalRow}>
                  <dt>Subtotal</dt>
                  <dd>{formatCents(cart.subtotal_cents)}</dd>
                </div>

                {cart.discount_cents > 0 ? (
                  <div className={styles.totalRow}>
                    <dt>
                      Discount{cart.discount_code ? ` (${cart.discount_code})` : ""}
                    </dt>
                    <dd>−{formatCents(cart.discount_cents)}</dd>
                  </div>
                ) : null}

                <div className={`${styles.totalRow} ${styles.grandTotal}`}>
                  <dt>Total before shipping and tax</dt>
                  <dd>{formatCents(totalCents)}</dd>
                </div>
              </dl>

              <p className={styles.note}>
                Shipping and tax are calculated at checkout, based on the delivery address and
                applicable rates there.
              </p>

              {cart.discount_code && !cart.discount_problem ? (
                <div className={styles.appliedCode}>
                  <span>
                    Code applied: <strong>{cart.discount_code}</strong>
                  </span>
                  <form action={applyDiscountAction}>
                    <input type="hidden" name="discount_code" value="" />
                    <button
                      className={styles.removeButton}
                      type="submit"
                      aria-label={`Remove discount code ${cart.discount_code}`}
                    >
                      Remove code
                    </button>
                  </form>
                </div>
              ) : (
                <form action={applyDiscountAction} className={styles.stackForm}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor="cart-discount-code">
                      Discount code
                    </label>
                    <input
                      className={styles.input}
                      id="cart-discount-code"
                      name="discount_code"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      defaultValue={cart.discount_code ?? ""}
                      aria-describedby="cart-discount-note"
                    />
                  </div>
                  <p className={styles.note} id="cart-discount-note">
                    Leave this empty and update to clear a code.
                  </p>
                  <button className="btn" type="submit">
                    Apply code
                  </button>
                </form>
              )}

              <form action="/api/checkout" method="post">
                <button
                  className={`btn btnPrimary ${styles.checkoutBtn}`}
                  type="submit"
                  disabled={checkoutDisabled}
                  aria-describedby="checkout-note"
                >
                  Proceed to checkout
                </button>
              </form>

              <p className={styles.note} id="checkout-note">
                {!paymentsConfigured
                  ? "Checkout is not available yet because payments are not configured. Your cart is saved — you can keep browsing, and checkout will open here once payments are configured."
                  : !settings.checkout_enabled
                    ? "Checkout is not open yet. Your cart is saved and checkout will open once the store enables it."
                    : isEmpty
                      ? "Add an item from a product page before checking out."
                      : "You'll confirm delivery and payment on the secure checkout page."}
              </p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}
