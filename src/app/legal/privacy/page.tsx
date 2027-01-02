import Link from "next/link";

import LegalDocument from "@/components/legal/LegalDocument";
import { MailLink } from "@/components/MailLink";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("legalPrivacy");

export default function PrivacyDraftPage() {
  return (
    <LegalDocument
      title="Privacy policy"
      summary="What this site and its in-house store collect, why it is collected, how long it is kept, who processes it, and how to exercise privacy rights."
      current="/legal/privacy"
    >
      <p>
        <strong>DRAFT — PENDING COUNSEL.</strong> This policy covers patriotronix.com and its
        subpages. It describes the stack that is actually built: this Next.js site on Cloudflare
        Workers, Cloudflare D1, Cloudflare R2, Stripe Checkout and Stripe Tax, Resend, Cloudflare
        Access, Cloudflare Turnstile, and Meridian&apos;s edge Worker for waitlist and contact
        submissions when those forms are switched on.
      </p>

      <h2>1. Who is responsible</h2>
      <p>
        The site is operated by Will Alley, doing business as Patriotronix, located at{" "}
        3441 Price Ave, Cincinnati, OH 45205, US. The legal jurisdiction for the
        entity is Ohio, United States (sole proprietorship). Privacy requests
        can be sent to <MailLink to="privacy" /> or to the
        published contact address on the <Link href="/contact">contact page</Link>.
      </p>

      <h2>2. What is collected</h2>
      <ul>
        <li>
          <strong>Store cart:</strong> an essential, HTTP-only cart identifier cookie (
          <code>ptrx_cart</code>) and the item quantities in Cloudflare D1. It keeps your cart
          between page loads and expires after 30 days.
        </li>
        <li>
          <strong>Checkout and orders:</strong> when checkout is open, Stripe Checkout collects
          payment details and the delivery address. This site does not receive or store full card
          numbers. It stores the order id, Stripe session and payment identifiers, email address,
          name and shipping address returned by Stripe, line items, prices, shipping, tax and
          discount amounts in D1. Stripe Tax calculates tax; tax registrations are{" "}
          <strong>[TO CONFIRM: registered tax jurisdictions]</strong>.
        </li>
        <li>
          <strong>Restock alerts:</strong> the email address and variant you ask to be notified
          about, stored in D1 until the alert is sent or the row is removed.
        </li>
        <li>
          <strong>Store product media:</strong> product images and datasheets are stored in
          Cloudflare R2 and served from this site.
        </li>
        <li>
          <strong>Waitlist (when switched on):</strong> email address, consent record, signup
          timestamps, confirmation and unsubscribe tokens, and optional notes. These are stored by
          Meridian&apos;s edge Worker, not in this site&apos;s D1 database.
        </li>
        <li>
          <strong>Contact form (when switched on):</strong> name (optional), email address,
          subject, message and submission timestamp. These are stored by Meridian&apos;s edge
          Worker, not in this site&apos;s D1 database, and emailed to our contact mailbox through
          Resend so we can reply.
        </li>
        <li>
          <strong>Cookieless analytics events:</strong> an allow-listed event name (for example
          product view or waitlist view), the page path, referrer hostname, and UTM source, medium
          and campaign tokens. No email address, name, message text, full URL or persistent
          identifier is stored. Analytics rows in D1 are deleted after 90 days.
        </li>
        <li>
          <strong>Optional blog audience measurement:</strong> when Metricool is enabled on the
          public blog only, its cookieless tracker receives the requested page URL, referrer
          (where available), IP address and browser viewport dimensions to measure visits and
          aggregate traffic. It does not assign persistent visitor identifiers.
        </li>
        <li>
          <strong>Abuse prevention:</strong> Cloudflare Turnstile tokens and a fixed-window rate
          limit keyed by a daily rotating hash of the connection IP address. The raw IP address is
          not stored in the rate-limit table. Server logs are kept by Cloudflare under its own
          terms and retention settings.
        </li>
        <li>
          <strong>Admin access:</strong> the store admin is protected by Cloudflare Access. Access
          identity and session data are handled by Cloudflare; the admin records the admin email
          against stock adjustments and order actions.
        </li>
        <li>
          <strong>Transactional email:</strong> order confirmations, shipping updates and restock
          alerts are sent through Resend from a verified sender address once one is configured.
        </li>
      </ul>

      <h2>3. Purposes and legal bases</h2>
      <p>
        We use the data to provide the site and store, process and deliver orders, calculate
        shipping and tax, send transactional messages and requested restock alerts, administer
        waitlist signups and enquiries, prevent abuse, maintain security and understand aggregate
        site usage. Depending on your location, the legal basis is performance of a contract
        (orders and requested alerts), consent (waitlist and any optional communications), our
        legitimate interests in operating and securing the site, or compliance with legal
        obligations (tax and accounting records). <strong>[TO CONFIRM: counsel&apos;s legal-basis
        wording for each jurisdiction served.]</strong>
      </p>

      <h2>4. Retention</h2>
      <ul>
        <li>Cart items and the cart cookie: 30 days from last update.</li>
        <li>Waitlist unconfirmed rows: purged after 30 days; confirmed rows remain until
          unsubscribe or deletion, then <strong>[TO CONFIRM: suppression/retention period]</strong>.
        </li>
        <li>Contact submissions: 24 months.</li>
        <li>Analytics events in D1: 90 days.</li>
        <li>Restock alert rows: until sent or removed; unsent rows are removed when the variant is
          archived or on request. <strong>[TO CONFIRM: exact unsent-row retention cap.]</strong>
        </li>
        <li>Order, tax and accounting records: <strong>[TO CONFIRM: statutory retention period by
          jurisdiction]</strong>.
        </li>
        <li>Rate-limit buckets: overwritten when the window resets; a daily hash prevents reuse
          across days.
        </li>
      </ul>

      <h2>5. Processors and recipients</h2>
      <p>
        We use Cloudflare for hosting, D1, R2, Access, Turnstile and cookieless Web
        Analytics; Stripe for Checkout and Tax; and Resend for transactional email. When enabled,
        Metricool processes blog audience measurement as described in section 2.
        Meridian&apos;s edge Worker receives waitlist and contact submissions when those forms are
        enabled and stores them in Meridian&apos;s D1 database. We do not sell personal information
        and do not share it for cross-context behavioural advertising. We may disclose information
        if required by law or to protect rights and safety. <strong>[TO CONFIRM: executed data
        processing agreements and whether any processor is outside the United States.]</strong>
      </p>

      <h2>6. Cookies and analytics</h2>
      <p>
        The only first-party cookie used by the store is the essential cart cookie described above.
        We do not use advertising pixels or tracking cookies, so there is no cookie banner. Page
        analytics use Cloudflare Web Analytics (cookieless) plus the first-party
        allow-listed event endpoint described in section 2, plus Metricool on the public blog when
        specifically enabled. See Metricool&apos;s <a href="https://metricool.com/privacy-policy/">privacy
        policy</a> for its processing details. Event tracking does not use cookies or
        persistent identifiers; first-touch attribution tokens are held in session storage for the
        browser session only.
      </p>

      <h2 id="ccpa">7. California and other privacy rights</h2>
      <p>
        Depending on your state or country of residence, you may have the right to know what
        personal information is collected, to request access or correction, to request deletion, to
        opt out of sale or sharing, and to use an authorised agent. We do not sell or share personal
        information as those terms are used by the California Consumer Privacy Act, as amended by
        the CPRA. To exercise a right, contact{" "}
        <MailLink to="privacy" />. We will verify your request
        using information you provide and will not discriminate against you for exercising a right.
        <strong> [TO CONFIRM: counsel&apos;s state-specific notice language and response
        deadlines.]</strong>
      </p>

      <h2>8. Security and international access</h2>
      <p>
        Data is stored in Cloudflare and processor infrastructure with access controls, encrypted
        transport and restricted admin access. No system is perfectly secure. The site is intended
        for visitors in the United States; if you access it from elsewhere, your data may be
        processed in the United States. <strong>[TO CONFIRM: cross-border transfer mechanism if
        non-US users are served.]</strong>
      </p>

      <h2>9. Children</h2>
      <p>
        The site is not directed to children under 13, and we do not knowingly collect personal
        information from children. Contact us if you believe a child has submitted information.
      </p>

      <h2>10. Changes and contact</h2>
      <p>
        We may update this policy. A revised version will show a new draft date and, after counsel
        approval, an effective date. Questions can be sent to{" "}
        <MailLink to="privacy" /> or the published address on the{" "}
        <Link href="/contact">contact page</Link>.
      </p>
      <p>
        Related documents: <Link href="/legal/terms">Website terms</Link> ·{" "}
        <Link href="/legal/store">Store terms</Link> ·{" "}
        <Link href="/legal/accessibility">Accessibility statement</Link> ·{" "}
        <Link href="/legal/meridian">Meridian disclosure</Link> ·{" "}
        <Link href="/legal/claims">Claims register</Link>.
      </p>
    </LegalDocument>
  );
}
