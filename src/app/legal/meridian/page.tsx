import type { Metadata } from "next";
import Link from "next/link";

import LegalDocument from "@/components/legal/LegalDocument";
import { legalRobots } from "@/lib/indexing";

export const metadata: Metadata = {
  title: "Meridian disclosure (draft)",
  description:
    "Draft Meridian disclosure: software not a fund, no custody, no advice, no performance figures before live, public records live-only and delayed.",
  alternates: { canonical: "/legal/meridian" },
  robots: legalRobots(),
};

export default function MeridianDisclosureDraftPage() {
  return (
    <LegalDocument
      title="Meridian disclosure"
      summary="What Meridian is and is not, how public records are filtered and delayed, and the claims policy that applies to everything published about it."
      current="/legal/meridian"
    >
      <p>
        <strong>DRAFT — PENDING COUNSEL.</strong> This disclosure applies to Meridian and to every
        Meridian statement on patriotronix.com. Meridian is Patriotronix&apos;s own pre-launch
        trading system. Counsel sign-off is required before this page or the Meridian page is
        indexed.
      </p>

      <h2>1. Software, not a fund or adviser</h2>
      <p>
        Meridian is software that scans venues, applies a fixed pipeline of gates, checks risk
        limits and routes orders using the owner&apos;s own accounts. It is not a fund, managed
        account, investment company, adviser or brokerage service. It does not hold customer funds
        and has no custody of anyone else&apos;s assets. Nothing on this site is financial,
        investment, legal or tax advice, or an offer or solicitation to buy or sell any instrument.
      </p>
      <p>
        Meridian is not offered to customers today. There is no signals service, managed account,
        copy-trading product or performance fee. Any future offering would require a separate owner
        decision, counsel review and disclosure before anything is offered.{" "}
        <strong>[TO CONFIRM: regulatory status and any registration or exemption analysis.]</strong>
      </p>

      <h2>2. No performance figures before live trading</h2>
      <p>
        Until live trading exists, the only performance statement permitted on the site is that the
        live track record begins on a date to be announced. No paper, demo, backtest or simulated
        figures are published as performance, and no placeholder numbers are shown. Position sizes
        are never published. When live such a date is approved by the owner, it will replace the
        &ldquo;to be announced&rdquo; wording; the current value is held in the site configuration
        and is to be announced.
      </p>

      <h2>3. Public records</h2>
      <p>
        After live trading exists, Meridian&apos;s edge Worker may publish a narrow allow-list of
        public records: live account modes only, with a minimum publish delay of 30 minutes and a
        read-time filter that rejects older, stale or undelayed rows. Records are ordered newest
        first. The site reads them server-side and displays returned fields verbatim. It does not
        compute, sum, re-round or reformat any trading figure. If the feed is pre-live, stale,
        unreachable or malformed, the site shows the honest pre-launch or unavailable state and no
        substitute number.
      </p>
      <p>
        Public records may include mode flags, counts, outcomes and reason tags. They never include
        credentials, account identifiers, order identifiers, position sizes or customer data.{" "}
        <strong>[TO CONFIRM: counsel&apos;s review of the exact public field list.]</strong>
      </p>

      <h2>4. Signal Board demonstration</h2>
      <p>
        The Signal Board on the site is a demonstration built from recorded-shape fixtures. It is
        not connected to any venue or live system and always carries the permanent overlay{" "}
        <strong>ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE</strong>. It shows no profit and loss,
        win rate, equity curve or position size. If a change would make it look like live
        performance, it must come down. The demonstration stays on fixtures unless a separate
        owner decision and a Meridian-side board-shaped public feed exist.
      </p>

      <h2>5. Venues and system claims</h2>
      <p>
        Meridian&apos;s pre-launch design covers Kalshi and Coinbase US perpetual futures. Kraken is
        scanned and paper-traded only until its API onboarding is confirmed. Other factual claims
        about the stack and gates are checked against the built system and the{" "}
        <Link href="/legal/claims">claims register</Link>. No claim of profitability, guaranteed
        return, risk-free trading or implied income is permitted. Where a claim cannot be verified,
        it is removed or visibly labelled as a placeholder.
      </p>

      <h2>6. Waitlist and communications</h2>
      <p>
        The Meridian waitlist is product interest only, not an investment solicitation. When
        enabled, signup uses double opt-in, a consent checkbox, Turnstile verification and
        Meridian&apos;s edge Worker; unconfirmed rows are purged after 30 days. Emails are limited
        to a launch notice and occasional build notes, with unsubscribe in one click. Questions can
        be sent through the <Link href="/contact">contact page</Link>.
      </p>

      <h2>7. Risks and no warranty</h2>
      <p>
        Trading involves risk of loss. Meridian&apos;s gates and kill switch are designed to limit
        risk but cannot eliminate market, venue, software, connectivity or model risk. Meridian
        software is provided without warranties to the extent permitted by law.{" "}
        <strong>[TO CONFIRM: risk-factor wording and jurisdiction-specific disclaimers.]</strong>
      </p>

      <h2>8. Operator and governing law</h2>
      <p>
        This disclosure is issued by Will Alley, doing business as Patriotronix,{" "}
        3441 Price Ave, Cincinnati, OH 45205, US. It is governed by the laws of{" "}
        Ohio. Questions can go to{" "}
        legal@patriotronix.com.
      </p>
    </LegalDocument>
  );
}
