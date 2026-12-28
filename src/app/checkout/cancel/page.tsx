import type { Metadata } from "next";
import Link from "next/link";

import styles from "@/components/store/store.module.css";
import { MailLink } from "@/components/MailLink";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Checkout cancelled",
  description: "Your Patriotronix checkout was cancelled. Your cart is unchanged.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/checkout/cancel" },
};

export default function CheckoutCancelPage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <p className={p.kicker}>CHECKOUT / CANCELLED</p>
          <h1 className={p.h1}>Checkout cancelled.</h1>
          <p className={p.lede}>
            No payment was taken for that checkout attempt, and your cart has not changed. Review
            it when you're ready and try again — or keep browsing.
          </p>
          <div className={p.ctas}>
            <Link href="/store/cart" className="btn btnPrimary">
              Return to your cart
            </Link>
            <Link href="/store" className="btn">
              Continue shopping
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.page} aria-label="Checkout cancelled help">
        <div className="container">
          <div className={styles.narrow}>
            <div className={styles.emptyState}>
              <h2 className={styles.emptyTitle}>Something go wrong at checkout?</h2>
              <p className={styles.emptyText}>
                If a card was declined or a page errored, your cart is still there. Try again from
                the cart, or email <MailLink to="billing" /> and we'll help work out what happened.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
