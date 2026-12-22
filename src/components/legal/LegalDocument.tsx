import Link from "next/link";

import { counselApprovedIndexing } from "@/lib/indexing";
import { legalLinks } from "@/lib/site";
import p from "@/styles/pages.module.css";

import styles from "./LegalDocument.module.css";

type LegalDocumentProps = {
  title: string;
  summary: string;
  current: string;
  children: React.ReactNode;
};

export default function LegalDocument({
  title,
  summary,
  current,
  children,
}: LegalDocumentProps) {
  const links = [{ href: "/legal", label: "Legal hub" }, ...legalLinks];
  const approved = counselApprovedIndexing();

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>{approved ? "LEGAL" : "LEGAL / DRAFT"}</p>
            <h1 className={p.h1}>{title}</h1>
            <p className={p.lede}>{summary}</p>
            <div className={p.ctas}>
              <span className="chip">{approved ? "COUNSEL APPROVED" : "DRAFT — PENDING COUNSEL"}</span>
              <Link href="/legal" className="btn">
                All legal documents
              </Link>
            </div>
          </div>

          <aside className={p.aside} aria-label="Legal document status">
            <span className={p.asideTitle}>LEGAL / STATUS</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Status</span>
                <span className={p.factValue}>
                  {approved ? "Approved · sign-off recorded" : "Draft · pending counsel"}
                </span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Effective date</span>
                <span className={p.factValue}>December 22, 2026</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Indexing</span>
                <span className={p.factValue}>{approved ? "On" : "Off until sign-off"}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Legal entity</span>
                <span className={p.factValue}>Will Alley, doing business as Patriotronix</span>
              </div>
            </div>
            <p className={p.asideNote}>
              {approved
                ? "Approved text. Effective date and legal entity are as confirmed in the counsel sign-off record (docs/launch/legal-signoff-record.md)."
                : "Placeholder fields are marked [TO CONFIRM]. This draft is not legal advice and is not in force until counsel approves it."}
            </p>
            <nav className={styles.nav} aria-label="Legal documents">
              <ul>
                {links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={link.href === current ? "page" : undefined}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        </div>
      </header>

      <section className={styles.page}>
        <div className="container">
          <div className={styles.notice} role="note">
            {approved ? (
              <>
                <strong>APPROVED TEXT.</strong> This document was approved through counsel review
                recorded in docs/launch/legal-signoff-record.md and is published with its
                effective date.
              </>
            ) : (
              <>
                <strong>DRAFT — PENDING COUNSEL.</strong> This document is a working draft
                prepared for review. Bracketed fields are facts that still need confirmation. It
                does not create rights or obligations until approved and published with an
                effective date.
              </>
            )}
          </div>
          <div className={`${styles.body} prose`}>{children}</div>
        </div>
      </section>
    </>
  );
}
