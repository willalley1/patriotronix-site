import type { Metadata } from "next";
import Link from "next/link";

import { Section } from "@/components/Section";
import { counselApprovedIndexing, legalRobots } from "@/lib/indexing";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Legal",
  description:
    "Draft legal documents for Patriotronix: privacy, terms, store terms, accessibility, Meridian disclosure and claims register. All pending counsel review.",
  alternates: { canonical: "/legal" },
  robots: legalRobots(),
};

const documents = [
  {
    href: "/legal/privacy",
    title: "Privacy policy",
    covers:
      "What the site and in-house store collect (cart cookie, orders, restock alerts, waitlist or contact submissions when enabled, cookieless analytics), purposes, retention, processors (Cloudflare D1/R2/Access/Turnstile, Stripe Checkout and Tax, Resend, Meridian's edge Worker) and CCPA/CPRA rights.",
  },
  {
    href: "/legal/terms",
    title: "Website terms",
    covers:
      "Acceptable use, intellectual property, disclaimers, limitation of liability and the governing law for use of this site.",
  },
  {
    href: "/legal/store",
    title: "Terms of sale",
    covers:
      "Offer and acceptance, pricing and Stripe Tax, shipping terms (handling time to be confirmed), returns, warranty, defective goods, refunds and chargebacks. The store is in-house.",
  },
  {
    href: "/legal/accessibility",
    title: "Accessibility statement",
    covers:
      "Conformance target (WCAG 2.2 AA), the accessibility work built into the site, known gaps, third-party checkout and verification interfaces, and the contact route for a barrier.",
  },
  {
    href: "/legal/meridian",
    title: "Meridian disclosure",
    covers:
      "Meridian is software, not a fund or advice. No custody, no customer funds, no performance figures before live. Public records are live-only and delayed at least 30 minutes, displayed verbatim. Signal Board stays illustrative on fixtures.",
  },
  {
    href: "/legal/claims",
    title: "Claims register",
    covers:
      "The claims policy and current register: every public claim, where it appears, its evidence, and whether it is verified, labelled placeholder or pending approval.",
  },
] as const;

export default function LegalPage() {
  const approved = counselApprovedIndexing();
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>{approved ? "LEGAL" : "LEGAL / DRAFTS"}</p>
            <h1 className={p.h1}>{approved ? "Legal documents." : "Nothing here is final yet."}</h1>
            <p className={p.lede}>
              {approved
                ? "These documents were approved through counsel review. The sign-off record (docs/launch/legal-signoff-record.md) names the reviewer, the approved versions and the effective dates."
                : "Complete working drafts are written and published here so the gaps are visible, but every document is still pending counsel review. Bracketed fields mark facts that are not yet confirmed. None of these documents is in force until approved with an effective date."}
            </p>
            <div className={p.ctas}>
              <Link href="/contact" className="btn">
                Ask a legal question
              </Link>
              <Link href="/legal/privacy#ccpa" className="btn btnPrimary">
                Do not sell or share my data
              </Link>
            </div>
          </div>

          <aside className={p.aside} aria-label="Legal status">
            <span className={p.asideTitle}>LEGAL / STATUS</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Documents</span>
                <span className={p.factValue}>
                  {approved ? "6 documents · approved" : "6 drafts · pending counsel"}
                </span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Counsel review</span>
                <span className={p.factValue}>{approved ? "Approved — see record" : "Pending"}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Indexing</span>
                <span className={p.factValue}>{approved ? "On" : "Off until sign-off"}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Effective date</span>
                <span className={p.factValue}>December 22, 2026</span>
              </div>
            </div>
            <p className={p.asideNote}>
              {approved
                ? "Legal and Meridian pages are indexable following counsel sign-off recorded in docs/launch/legal-signoff-record.md."
                : "Legal and Meridian pages stay noindex and out of the sitemap until counsel signs off."}{" "}
              The stack described is the one actually built: this site, Cloudflare D1, R2, Stripe
              Checkout/Tax, Resend, Cloudflare Access and Turnstile, and Meridian&apos;s edge Worker
              for waitlist/contact when enabled.
            </p>
          </aside>
        </div>
      </header>

      <Section
        index="01"
        name="DOCUMENTS"
        title="Six documents, one standard."
        lede="Each one is written to be read, not to survive a word-count contest. Open a draft to read the full working copy; bracketed fields show what still needs confirmation."
      >
        <div className={p.grid2}>
          {documents.map((document) => (
            <article key={document.href} id={document.href.split("/").pop()} className={p.card}>
              <span className={p.cardTag}>DRAFT — PENDING COUNSEL</span>
              <h2 className={p.cardTitle}>
                <Link href={document.href}>{document.title}</Link>
              </h2>
              <p className={p.cardText}>{document.covers}</p>
              <p className={p.note}>
                <Link href={document.href}>
                  Read the {document.title.toLowerCase()} draft →
                </Link>
              </p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        id="ccpa"
        index="02"
        name="PRIVACY RIGHTS"
        title="We do not sell or share personal information."
        lede="The site uses cookieless analytics and only the essential cart cookie in the store, so there is no cookie banner. The statement below is the current behaviour, not a promise about a future product."
      >
        <div className={p.grid2}>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>Today</h3>
            <ul className={p.list}>
              <li>
                Waitlist and contact forms are behind off-by-default flags; when closed, no
                addresses or messages are collected by this site.
              </li>
              <li>
                Store orders are stored in Cloudflare D1 only when checkout is configured and open;
                payment data stays with Stripe.
              </li>
              <li>
                No account system, no tracking cookies, no advertising pixels. No personal
                information is sold or shared for cross-context behavioural advertising.
              </li>
            </ul>
          </div>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>When collection starts</h3>
            <p className={p.panelText}>
              The{" "}
              <Link href="/legal/privacy">
                privacy policy draft
              </Link>{" "}
              names the categories collected, the purpose of each, the retention period and how to
              request access or deletion. Unconfirmed waitlist rows are purged after 30 days,
              contact submissions after 24 months, and cookieless analytics rows after 90 days.
            </p>
            <p className={p.note}>
              Requests go to the route named in the privacy draft once confirmed by counsel.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
