import type { Metadata } from "next";
import Link from "next/link";

import LegalDocument from "@/components/legal/LegalDocument";
import { legalRobots } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "Store terms (draft)",
  description:
    "Draft terms of sale for the Patriotronix store: orders, pricing, Stripe checkout and tax, shipping, returns, warranty and defects.",
  alternates: { canonical: "/legal/store" },
  robots: legalRobots(),
};

export default function StoreTermsDraftPage() {
  return (
    <LegalDocument
      title="Terms of sale"
      summary="How orders work in the Patriotronix store, including pricing, tax, payment, shipping, returns, warranty and defective goods."
      current="/legal/store"
    >
      <p>
        <strong>DRAFT — PENDING COUNSEL.</strong> These terms apply to purchases from the
        Patriotronix store. The store is built and operated directly by Patriotronix as an
        in-house store. The seller is Will Alley, doing business as Patriotronix at{" "}
        3441 Price Ave, Cincinnati, OH 45205, US.
      </p>

      <h2>1. Products and availability</h2>
      <p>
        Products are offered subject to availability. Stock counts shown on the site come from the
        store&apos;s inventory register at request time. Adding an item to a cart does not reserve
        it until checkout holds stock. If an item becomes unavailable after you order, we will
        contact you and cancel and refund that item, or the order if it cannot be fulfilled. Bundle
        availability depends on the stock of each included component.
      </p>

      <h2>2. Prices, tax and payment</h2>
      <p>
        Prices are shown in US dollars. Shipping and applicable sales tax are calculated at
        checkout based on the delivery address and the items in the order. Tax is calculated by
        Stripe Tax; the jurisdictions where Patriotronix is registered are{" "}
        <strong>[TO CONFIRM: tax registrations]</strong>. Payment is processed by Stripe Checkout.
        We do not receive or store full card details. An order is accepted only when payment
        completes and the order is recorded as paid; a confirmation email is sent if email is
        configured. We may correct obvious pricing errors before accepting an order.{" "}
        <strong>[TO CONFIRM: pricing-error and cancellation wording.]</strong>
      </p>

      <h2>3. Shipping and delivery</h2>
      <p>
        Available shipping services and their prices are shown at checkout before payment.{" "}
        Orders ship within 3 to 7 business days to US addresses only. Flat-rate shipping is $4.99 for small electronics and $5.99 for apparel and prints, with free US shipping on orders over $75. We do not promise a delivery date on this site until a handling time is
        approved. Title and risk pass as stated in <strong>[TO CONFIRM: shipping terms]</strong>.
        Lithium batteries, radio-frequency devices and other regulated items may be restricted to
        ground shipping or excluded where required.{" "}
        <strong>[TO CONFIRM: product compliance and restriction list.]</strong>
      </p>

      <h2>4. Returns and cancellations</h2>
      <p>
        Returns are accepted within 30 days of delivery. The customer pays return shipping unless the item is defective or wrong. Print-on-demand items can be returned for defects or wrong items only. The earlier &ldquo;30-day returns&rdquo; text
        on marketing pages has been removed; no return window is promised until this section is
        approved and published. To request a return of an item you already purchased, contact the
        store through the <Link href="/contact">contact page</Link> with the order number.
      </p>

      <h2>5. Defective goods and warranty</h2>
      <p>
        Products may carry the manufacturer&apos;s warranty, where one exists.{" "}
        Electronics carry the manufacturer&apos;s warranty. Other items carry a 30-day warranty against defects. If an item arrives damaged, defective or not as described, contact us
        promptly and do not modify or resolder it before we respond. Nothing in these terms
        excludes rights you have under applicable consumer law.
      </p>

      <h2>6. Refunds and chargebacks</h2>
      <p>
        Approved refunds are issued to the original payment method through Stripe. Processing time
        depends on the bank or card issuer. Refunded stock is returned to inventory once the refund
        is recorded. Refunds are issued to the original payment method after the return is received. If you
        dispute a charge, please contact us first so we can look at the order.{" "}
        <strong>[TO CONFIRM: chargeback and payment-dispute process.]</strong>
      </p>

      <h2>7. Discount codes and bundles</h2>
      <p>
        Discount codes are valid while active, within any expiry, minimum subtotal and maximum-use
        limits stated by the store. A code is consumed once an order is paid and its use is
        released if the checkout is cancelled or expires. Codes have no cash value and cannot be
        combined unless the store says so. Bundle prices are set by the store and depend on the
        components listed on the product page.
      </p>

      <h2>8. Limits and governing law</h2>
      <p>
        These terms are governed by the laws of Ohio, subject to
        mandatory consumer protections where you live. Our liability for a product claim is limited
        as described in the <Link href="/legal/terms">website terms</Link> and{" "}
        <strong>[TO CONFIRM: limitations lawful in the destination state]</strong>. If a product is
        recalled or a safety issue is identified, we will contact affected buyers using the order
        contact details and follow applicable law.{" "}
        <strong>[TO CONFIRM: recall and safety-notice procedure.]</strong>
      </p>

      <h2>9. Contact</h2>
      <p>
        Store support: support@patriotronix.com or the{" "}
        <Link href="/contact">contact page</Link>. Include your order number and the variant SKU.
      </p>
    </LegalDocument>
  );
}
