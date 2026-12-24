import type { Metadata } from "next";
import Link from "next/link";

import LegalDocument from "@/components/legal/LegalDocument";
import { legalRobots } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "Accessibility statement (draft)",
  description:
    "Draft accessibility statement for patriotronix.com: WCAG 2.2 AA target, measures taken, known gaps and how to report a barrier.",
  alternates: { canonical: "/legal/accessibility" },
  robots: legalRobots(),
};

export default function AccessibilityDraftPage() {
  return (
    <LegalDocument
      title="Accessibility statement"
      summary="Our conformance target, the accessibility work built into this site, known gaps and how to report a barrier."
      current="/legal/accessibility"
    >
      <p>
        <strong>DRAFT — PENDING COUNSEL.</strong> Patriotronix aims to make this website usable by
        as many people as possible, including people who use keyboards, screen readers, zoom,
        voice control or reduced-motion settings.
      </p>

      <h2>1. Conformance target</h2>
      <p>
        The target is the Web Content Accessibility Guidelines (WCAG) 2.2 at Level AA for the
        public pages of this site. This is a target, not a claim of full conformance. The current
        audit status and any verified conformance level are{" "}
        <strong>[TO CONFIRM: audit date, auditor and conformance findings]</strong>.
      </p>

      <h2>2. What is built in</h2>
      <ul>
        <li>Semantic landmarks, one main content region, a skip link and one h1 per page.</li>
        <li>Visible gold focus outlines with an offset on interactive controls.</li>
        <li>Keyboard-operable navigation, mobile menu, command palette and forms.</li>
        <li>
          Status messages shown as text and colour, not colour alone, with ARIA live regions where
          content updates.
        </li>
        <li>
          Real label elements for form controls, with inline error text linked using
          <code>aria-describedby</code> and invalid fields marked with <code>aria-invalid</code>.
        </li>
        <li>
          Touch targets sized to at least 44 by 44 CSS pixels for primary controls, including the
          mobile capture bar, pagination and menu buttons.
        </li>
        <li>
          A reduced-motion rule that disables trace-draw, pulse, flow and smooth-scroll motion when
          the visitor requests reduced motion.
        </li>
        <li>
          Decorative graphics hidden from assistive technology and descriptive alternative text on
          product images and gallery images.
        </li>
        <li>
          The Signal Board demonstration carries a permanent text overlay and never relies on
          animation to communicate status.
        </li>
      </ul>

      <h2>3. Known gaps and third-party content</h2>
      <p>
        Known accessibility gaps and remediation dates are{" "}
        <strong>[TO CONFIRM: list of known issues and target dates]</strong>. Payment is handled on
        Stripe Checkout, and Cloudflare Turnstile and Cloudflare Access render their own
        third-party interfaces. We do not control those interfaces and cannot guarantee their
        accessibility, though we choose providers that publish accessibility information. PDF
        datasheets supplied by manufacturers may not be tagged for accessibility; if you need a
        specification in another format, contact us and we will try to help.
      </p>

      <h2>4. Feedback and response</h2>
      <p>
        If you meet a barrier, tell us the page, what you were trying to do and the browser or
        assistive technology you were using. Contact{" "}
        accessibility@patriotronix.com or Will Alley, doing business as Patriotronix, 3441 Price Ave, Cincinnati, OH 45205, US or use the{" "}
        <Link href="/contact">contact page</Link>. We will acknowledge the report{" "}
        <strong>[TO CONFIRM: response time commitment]</strong> and tell you what we can fix and
        when. If you are not satisfied with our response,{" "}
        <strong>[TO CONFIRM: escalation route]</strong>.
      </p>

      <h2>5. Ongoing review</h2>
      <p>
        Accessibility is checked when pages or components change, including keyboard flow, focus
        order, labels, contrast, status text, touch targets and reduced motion.{" "}
        <strong>[TO CONFIRM: review cadence and who owns accessibility.]</strong> Related:{" "}
        <Link href="/legal/terms">Website terms</Link> ·{" "}
        <Link href="/legal/privacy">Privacy policy</Link>.
      </p>
    </LegalDocument>
  );
}
