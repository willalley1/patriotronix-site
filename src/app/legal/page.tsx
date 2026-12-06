import type { Metadata } from "next";
import Link from "next/link";

import { Section } from "@/components/Section";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Legal",
  description:
    "Privacy, terms, store terms, accessibility and the Meridian disclosure. All drafts pending counsel review.",
  alternates: { canonical: "/legal" },
  robots: { index: false, follow: true },
};

const documents = [
  {
    id: "privacy",
    title: "Privacy policy",
    covers:
      "What is collected (email addresses from the waitlist, order data through Shopify, form submissions), the purpose of each, retention periods, processors (Cloudflare, Shopify, the email provider) and CCPA/CPRA rights and request route.",
  },
  {
    id: "terms",
    title: "Website terms",
    covers:
      "Acceptable use, intellectual property, disclaimers, limitation of liability and the governing law for use of this site.",
  },
  {
    id: "store",
    title: "Terms of sale",
    covers:
      "Offer and acceptance, pricing and tax, shipping windows, the 30-day return policy, warranty, defective goods and chargebacks.",
  },
  {
    id: "accessibility",
    title: "Accessibility statement",
    covers:
      "Conformance target (WCAG 2.2 AA), known gaps, the contact route for an accessibility problem and the response commitment.",
  },
  {
    id: "meridian",
    title: "Meridian disclosure",
    covers:
      "Meridian is software, not a fund. No custody, no customer funds, no advice. Live-only public records with a minimum 30-minute delay, and the claims policy this site follows.",
  },
] as const;

export default function LegalPage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>LEGAL / DRAFTS</p>
            <h1 className={p.h1}>Nothing here is final yet.</h1>
            <p className={p.lede}>
              The site is being built before launch, and the legal documents are still with
              counsel. This page lists what each document will cover so the gaps are visible
              rather than hidden behind a broken link.
            </p>
            <div className={p.ctas}>
              <Link href="/contact" className="btn">
                Ask a legal question
              </Link>
              <a href="#ccpa" className="btn btnPrimary">
                Do not sell my data
              </a>
            </div>
          </div>

          <aside className={p.aside} aria-label="Legal status">
            <span className={p.asideTitle}>LEGAL / STATUS</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Documents</span>
                <span className={p.factValue}>5 · drafting</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Counsel review</span>
                <span className={p.factValue}>Pending</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Meridian page</span>
                <span className={p.factValue}>Not indexed until sign-off</span>
              </div>
            </div>
            <p className={p.asideNote}>
              Placeholder copy on the marketing pages is labelled. Legal text is different: it
              ships only when counsel has signed it off.
            </p>
          </aside>
        </div>
      </header>

      <Section
        index="01"
        name="DOCUMENTS"
        title="Five documents, one standard."
        lede="Each one is written to be read, not to survive a word-count contest. They will be published here as complete pages once approved."
      >
        <div className={p.grid2}>
          {documents.map((document) => (
            <article key={document.id} id={document.id} className={p.card}>
              <span className={p.cardTag}>DRAFT · PENDING COUNSEL</span>
              <h3 className={p.cardTitle}>{document.title}</h3>
              <p className={p.cardText}>{document.covers}</p>
              <p className={p.note}>Not published yet.</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        id="ccpa"
        index="02"
        name="PRIVACY RIGHTS"
        title="We do not sell or share personal information."
        lede="The site uses cookieless analytics, so there is no cookie banner. The statement below is the current behaviour, not a promise about a future product."
      >
        <div className={p.grid2}>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>Today</h3>
            <ul className={p.list}>
              <li>No waitlist addresses are collected: the form is not live.</li>
              <li>No account system, no tracking cookies, no advertising pixels.</li>
              <li>No personal information is sold or shared for cross-context behavioural advertising.</li>
            </ul>
          </div>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>When collection starts</h3>
            <p className={p.panelText}>
              The privacy policy will name the categories collected, the purpose of each, the
              retention period and how to request access or deletion. Unconfirmed waitlist rows are
              purged after 30 days; contact submissions after 24 months.
            </p>
            <p className={p.note}>
              Requests will go to the same inbox as everything else, and will be acknowledged.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
