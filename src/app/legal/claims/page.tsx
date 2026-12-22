import type { Metadata } from "next";
import Link from "next/link";

import LegalDocument from "@/components/legal/LegalDocument";
import styles from "@/components/legal/LegalDocument.module.css";
import { counselApprovedIndexing, legalRobots } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "Claims register (draft)",
  description:
    "Draft claims policy and register for Patriotronix: how public claims are evidenced, labelled or removed.",
  alternates: { canonical: "/legal/claims" },
  robots: legalRobots(),
};

const registerRows = [
  {
    claim: "Meridian is pre-launch and paper trading; no performance figures are published.",
    where: "Home, Meridian, legal hub",
    evidence: "Approved plan §7.1, §7.5; Meridian status.",
    status: "Rule · pending counsel sign-off for indexed Meridian page",
  },
  {
    claim: "Signal Board is illustrative and not connected to any venue.",
    where: "Meridian board and captions",
    evidence: "Fixture source only; permanent overlay; no venue fetch.",
    status: "Verified in code · keep overlay permanent",
  },
  {
    claim: "Store stock counts and prices come from the live inventory register.",
    where: "Store, collection and product pages",
    evidence: "D1 queries at request time; no hard-coded launch counts.",
    status: "Verified in code",
  },
  {
    claim: "Datasheets are linked only where supplied.",
    where: "Store promises, product pages",
    evidence: "Datasheet upload stored in R2; link only when key exists.",
    status: "Verified in code",
  },
  {
    claim: "Shipping and tax are calculated at checkout when checkout is open.",
    where: "Store and product pages",
    evidence: "Stripe Checkout and Stripe Tax; checkout gated by settings and keys.",
    status: "Verified in code · tax registrations [TO CONFIRM]",
  },
  {
    claim: "Returns follow the store policy.",
    where: "Product pages",
    evidence: "Store terms draft; no return window promised until approved.",
    status: "Draft pending counsel · former 30-day claim removed",
  },
  {
    claim: "Representative work cards on Software are examples, not client case studies.",
    where: "Software page",
    evidence: "Cards visibly labelled PLACEHOLDER · REPRESENTATIVE WORK.",
    status: "Labelled placeholder · owner approval required",
  },
  {
    claim: "Proof section statements (years, stack, shipped work).",
    where: "Home proof section",
    evidence: "Placeholder slots pending owner-approved facts.",
    status: "Labelled placeholder",
  },
  {
    claim: "Reply within two business days.",
    where: "Contact and Software pages",
    evidence: "Operating target stated by the site copy.",
    status: "[TO CONFIRM: owner approval and monitoring]",
  },
  {
    claim: "Service lines and typical timelines.",
    where: "Software page",
    evidence: "Offer descriptions and ranges from the approved plan.",
    status: "[TO CONFIRM: owner approval of published ranges]",
  },
  {
    claim: "Company location and legal entity.",
    where: "Footer, legal pages",
    evidence: "Footer currently says United States; legal entity fields unresolved.",
    status: "Verified - Will Alley, doing business as Patriotronix, Cincinnati, Ohio (sole proprietorship)",
  },
] as const;

export default function ClaimsDraftPage() {
  const approved = counselApprovedIndexing();
  return (
    <LegalDocument
      title="Claims register"
      summary="The claims policy for this site and the current register of public claims, their evidence and approval status."
      current="/legal/claims"
    >
      <p>
        {approved ? (
          <>
            <strong>APPROVED TEXT.</strong> This register records what the site says, where the
            claim appears, what supports it, and whether it is verified, labelled as a
            placeholder, or waiting for approval. Counsel sign-off is recorded in
            docs/launch/legal-signoff-record.md.
          </>
        ) : (
          <>
            <strong>DRAFT — PENDING COUNSEL.</strong> This register is a working draft. It records
            what the site says, where the claim appears, what supports it, and whether it is
            verified, labelled as a placeholder, or waiting for approval.
          </>
        )}
      </p>

      <h2>1. Policy</h2>
      <ul>
        <li>
          Every public claim must be a verifiable fact, an approved policy statement, or visibly
          labelled as placeholder copy pending review.
        </li>
        <li>
          No invented products, prices, stock, client work, testimonials, credentials, legal
          approval or launch dates.
        </li>
        <li>
          No performance figures for Meridian before live trading. No &ldquo;guaranteed&rdquo;,
          &ldquo;risk-free&rdquo;, &ldquo;profitable&rdquo; or implied-income claims anywhere.
        </li>
        <li>
          Unverified representative work stays removed or labelled placeholder. Hard-coded launch
          counts and stale &ldquo;opens soon&rdquo; text are removed; the storefront reads live
          inventory records and states when it is empty.
        </li>
        <li>
          {approved
            ? "Legal and Meridian pages are indexable following counsel approval recorded in docs/launch/legal-signoff-record.md."
            : "Legal and Meridian pages stay out of the sitemap and marked noindex until counsel approves them."}
        </li>
      </ul>

      <h2>2. Current register</h2>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Claim</th>
              <th scope="col">Where</th>
              <th scope="col">Evidence</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {registerRows.map((row) => (
              <tr key={row.claim}>
                <td>{row.claim}</td>
                <td>{row.where}</td>
                <td>{row.evidence}</td>
                <td>{row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>3. Audit actions taken in this pass</h2>
      <ul>
        <li>
          Replaced hosted-store references with the in-house stack: this site, D1, R2, Stripe
          Checkout/Tax, Resend, Cloudflare Access and Turnstile.
        </li>
        <li>
          Removed hard-coded &ldquo;fifteen SKUs at launch&rdquo;, &ldquo;OPENS SOON&rdquo; and
          hard-coded collection &ldquo;SOON&rdquo; labels; home and store read D1 counts and show
          an honest empty state.
        </li>
        <li>
          Removed the unapproved &ldquo;30-day returns&rdquo; and &ldquo;ships from the United
          States&rdquo; marketing bullets; shipping and returns now point to checkout and the draft
          store policy.
        </li>
        <li>
          Labelled Software representative work cards as PLACEHOLDER · REPRESENTATIVE WORK with
          explicit &ldquo;not a client case study&rdquo; text.
        </li>
        <li>
          Kept Meridian&apos;s &ldquo;begins on a date to be announced&rdquo; wording and the
          permanent illustrative overlay on the fixture board.
        </li>
      </ul>

      <h2>4. Approval process</h2>
      <p>
        Adding or changing a claim requires an owner or counsel approval recorded in{" "}
        <strong>[TO CONFIRM: claims register system of record]</strong>. The site owner is{" "}
        <strong>[TO CONFIRM: name/role]</strong>; counsel approval for Meridian and legal documents
        is <strong>[TO CONFIRM: counsel name and sign-off date]</strong>.{" "}
        {approved
          ? "Those records exist (see docs/launch/legal-signoff-record.md); this page and the related pages are indexable."
          : "Until those records exist, this page remains a draft and the related pages remain noindex."}
      </p>
      <p>
        Related documents: <Link href="/legal/privacy">Privacy policy</Link> ·{" "}
        <Link href="/legal/terms">Website terms</Link> ·{" "}
        <Link href="/legal/store">Store terms</Link> ·{" "}
        <Link href="/legal/accessibility">Accessibility statement</Link> ·{" "}
        <Link href="/legal/meridian">Meridian disclosure</Link>.
      </p>
    </LegalDocument>
  );
}
