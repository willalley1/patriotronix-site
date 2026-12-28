import type { Metadata } from "next";
import Link from "next/link";

import styles from "@/components/store/store.module.css";
import { MailLink } from "@/components/MailLink";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Thank you",
  description: "Your Patriotronix checkout has completed.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/checkout/success" },
};

export default function CheckoutSuccessPage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <p className={p.kicker}>CHECKOUT / COMPLETE</p>
          <h1 className={p.h1}>Thank you.</h1>
          <p className={p.lede}>
            Thanks for your order. If you paid by card, keep the confirmation from checkout — the
            email address you entered there is the one we'll use for order updates.
          </p>
          <div className={p.ctas}>
            <Link href="/store" className="btn btnPrimary">
              Continue browsing
            </Link>
            <Link href="/contact" className="btn">
              Contact us
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.page} aria-label="What happens next">
        <div className="container">
          <div className={styles.narrow}>
            <h2 className={styles.sectionHead}>What happens next</h2>
            <ul className={p.list}>
              <li>Your order is recorded against the payment confirmation from checkout.</li>
              <li>
                Physical items are routed for fulfillment and we'll email tracking when each
                shipment leaves the warehouse.
              </li>
              <li>
                Digital downloads (when included) arrive immediately in your confirmation email as
                expiring, download-capped links.
              </li>
              <li>
                Questions about an order? Email <MailLink to="orders" /> from the address you used at
                checkout.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
