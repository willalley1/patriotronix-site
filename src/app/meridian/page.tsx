import type { Metadata } from "next";
import Link from "next/link";

import { MeridianBoard } from "@/components/MeridianBoard";
import PublicRecordPanel from "@/components/PublicRecordPanel";
import { Section } from "@/components/Section";
import { WaitlistCapture } from "@/components/WaitlistCapture";
import { legalRobots } from "@/lib/indexing";
import { isWaitlistEnabled } from "@/lib/meridian-forms";
import p from "@/styles/pages.module.css";

import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Meridian",
  description:
    "Meridian is Patriotronix's own multi-venue trading system: a fixed pipeline, hard risk gates and a trace of every decision. Pre-launch, paper trading, no performance figures.",
  alternates: { canonical: "/meridian" },
  // Plan §14: counsel sign-off gates indexing. legalRobots() stays noindex
  // until NEXT_PUBLIC_LEGAL_INDEXED=on at build (sign-off record:
  // docs/launch/legal-signoff-record.md). See src/lib/indexing.ts.
  robots: legalRobots(),
};

const cards = [
  {
    tag: "MULTI-VENUE",
    title: "Kalshi and Coinbase",
    text: "US perpetual futures on two venues, scanned on every cycle. Kraken is scanned and paper-traded only while its API onboarding is confirmed.",
  },
  {
    tag: "SYSTEMATIC",
    title: "Rules, not discretion",
    text: "A fixed order of gates decides what reaches risk. Nothing skips a gate because someone has a feeling about the market.",
  },
  {
    tag: "OBSERVABLE",
    title: "Every decision leaves a trace",
    text: "Each gate records its input, threshold and outcome. That record is what makes the system inspectable rather than mysterious.",
  },
] as const;

const steps = [
  {
    title: "Market data",
    text: "Quotes and books arrive per venue. Quotes older than the freshness limit are dropped before anything is scored.",
  },
  {
    title: "Signal evaluation",
    text: "Universe, data quality, regime and strategy gates run in a fixed order. Each one writes a trace, pass or reject.",
  },
  {
    title: "Risk gate",
    text: "Position limits and a daily loss limit are checked before an order is considered. Risk can refuse anything.",
  },
  {
    title: "Execution",
    text: "The order manager routes to the venue and records the intent, the fill, and any rejection that comes back.",
  },
] as const;

const engineering = [
  {
    tag: "CORE",
    title: "Rust",
    text: "Engine, risk, order management and execution. One binary, explicit failure paths.",
  },
  {
    tag: "INDICATORS",
    title: "C++17",
    text: "A shared indicator library used by the core and the ESP32-S3 firmware. Indicators only — C++ never handles orders or money.",
  },
  {
    tag: "DASHBOARD",
    title: "TypeScript PWA",
    text: "The owner's view of live state, traces and controls. Not a public surface.",
  },
  {
    tag: "BENCH",
    title: "ESP32-S3",
    text: "A physical status display. Same tokens, same traffic-light language as the dashboard.",
  },
] as const;

const faq = [
  {
    q: "When does it go live?",
    a: "No date is set. Meridian is in paper trading; live trading begins when the owner decides the system and the risk gates are ready. This page will say so plainly on the day it happens.",
  },
  {
    q: "Can I use it?",
    a: "No. Meridian is Patriotronix's own system. It is not offered to customers, and there is no signals service, managed account or copy-trading product.",
  },
  {
    q: "Does it hold my money?",
    a: "No. Meridian never holds customer funds and has no custody. It is software that talks to venue APIs with the owner's own accounts.",
  },
  {
    q: "Which venues?",
    a: "Kalshi and Coinbase US perpetuals. Kraken US perpetuals are scanned and paper-traded only until Kraken's API onboarding is confirmed.",
  },
  {
    q: "What does it cost?",
    a: "Nothing today, because it is not for sale. If that ever changes, pricing would be published before anything is offered.",
  },
  {
    q: "Is this financial advice?",
    a: "No. Nothing on this site is financial advice, an offer, or a solicitation to trade. Meridian is software, not a fund.",
  },
  {
    q: "Why publish at all?",
    a: "Because a system that claims nothing can still be inspected. The board shows how a decision is made and recorded, without dressing it up as a track record.",
  },
  {
    q: "What happens if it stops?",
    a: "A kill switch stops trading, and nothing re-arms without re-authorisation. If data goes stale, the pipeline stops rather than trading on old prices.",
  },
] as const;

const captions = [
  { tag: "PASS", text: "A trace travels the copper to the gate chip that passed it." },
  { tag: "REJECT", text: "A red spark lands on the gate that rejected it. The reason stays on the chip." },
  { tag: "STALE", text: "When summaries stop, the board dims and prints STALE instead of pretending." },
  { tag: "COUNTERS", text: "Per-gate pass and reject counts, plus the engine's own sampling rate." },
] as const;

export default function MeridianPage() {
  const waitlistOpen = isWaitlistEnabled();
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>MERIDIAN / PRE-LAUNCH</p>
            <h1 className={p.h1}>A trading system built to be inspected, not pitched.</h1>
            <p className={p.lede}>
              Meridian is Patriotronix&apos;s own multi-venue system for US perpetual futures: a
              fixed pipeline, hard risk gates, and a record of why every decision was made. It
              trades our capital, not anyone else&apos;s.
            </p>
            <div className={p.ctas}>
              <Link href="#waitlist" className="btn btnPrimary">
                {waitlistOpen ? "Join the waitlist" : "Waitlist status"}
              </Link>
              <Link href="#board" className="btn">
                See the board
              </Link>
            </div>
          </div>

          <aside className={p.aside} aria-label="Meridian system status">
            <span className={p.asideTitle}>SYSTEM / STATUS</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Status</span>
                <span className={p.factValue}>Pre-launch</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Mode</span>
                <span className={p.factValue}>Paper trading</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Venues</span>
                <span className={p.factValue}>Kalshi · Coinbase</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Kraken</span>
                <span className={p.factValue}>Scan &amp; paper only</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Public feed</span>
                <span className={p.factValue}>Not published</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Track record</span>
                <span className={p.factValue}>Begins TBD</span>
              </div>
            </div>
            <p className={p.asideNote}>
              No performance figures are published before live trading. Afterwards, every record
              will be live-only and at least 30 minutes delayed.
            </p>
          </aside>
        </div>
      </header>

      <Section
        index="01"
        name="WHAT IT IS"
        title="One system, three properties."
        lede="Meridian is not a strategy pitch. It is an execution pipeline that happens to trade: the same discipline a bench instrument gets, applied to market decisions."
      >
        <div className={p.grid3}>
          {cards.map((card) => (
            <article key={card.title} className={p.card}>
              <span className={p.cardTag}>{card.tag}</span>
              <h3 className={p.cardTitle}>{card.title}</h3>
              <p className={p.cardText}>{card.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        id="board"
        index="02"
        name="THE BOARD"
        title="Watch a cycle, not a P&amp;L."
        lede="The board replays recorded-shape pipeline traces. It shows the shape of the system and the language it uses; it is not a live feed and it carries no trading result."
      >
        <MeridianBoard />
        <PublicRecordPanel />

        <div className={styles.captions}>
          {captions.map((caption) => (
            <div key={caption.tag} className={styles.caption}>
              <span className={styles.captionTag}>{caption.tag}</span>
              <p className={styles.captionText}>{caption.text}</p>
            </div>
          ))}
        </div>

        <p className={styles.boardNote}>
          <span>FIXTURE REPLAY · NO VENUE CONNECTION · NO DOLLAR FIGURES</span>
          <span>The overlay is permanent. If this demo ever implied performance, it would come down.</span>
        </p>
      </Section>

      <Section
        index="03"
        name="HOW IT WORKS"
        title="Four steps, and the failure each one guards against."
        lede="Every gate exists because something went wrong without it. The pipeline is the argument."
      >
        <div className={p.steps}>
          {steps.map((step, index) => (
            <div key={step.title} className={p.step}>
              <span className={p.stepNum}>{String(index + 1).padStart(2, "0")}</span>
              <h3 className={p.stepTitle}>{step.title}</h3>
              <p className={p.stepText}>{step.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        index="04"
        name="SAFETY"
        title="The boring constraints are the product."
        lede="Risk is not a feature added at the end. It is a gate an order has to survive, and it is allowed to say no to everything."
      >
        <div className={p.grid2}>
          <article className={p.card}>
            <span className={p.cardTag}>RISK</span>
            <h3 className={p.cardTitle}>Hard limits before the venue</h3>
            <ul className={p.list}>
              <li>
                <strong>Position limits</strong> are enforced before an order leaves the system.
              </li>
              <li>
                <strong>A daily loss limit</strong> stops new risk when the day is done.
              </li>
              <li>
                <strong>A kill switch</strong> halts trading, and nothing re-arms without
                re-authorisation.
              </li>
            </ul>
          </article>

          <article className={p.card}>
            <span className={p.cardTag}>TRANSPARENCY</span>
            <h3 className={p.cardTitle}>What the public page will and will not show</h3>
            <ul className={p.list}>
              <li>
                <strong>Stale data halts the pipeline</strong> instead of trading through it.
              </li>
              <li>
                <strong>Position sizes are never published.</strong> Counts and outcomes only.
              </li>
              <li>
                <strong>No custody, no customer funds, no advice.</strong> Software, nothing more.
              </li>
            </ul>
          </article>
        </div>
      </Section>

      <Section
        index="05"
        name="ENGINEERING"
        title="Built like an instrument."
        lede="Four pieces, one language. The same design tokens reach the dashboard, the public page and the desk device."
      >
        <div className={p.grid2}>
          {engineering.map((item) => (
            <article key={item.title} className={p.card}>
              <span className={p.cardTag}>{item.tag}</span>
              <h3 className={p.cardTitle}>{item.title}</h3>
              <p className={p.cardText}>{item.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        index="06"
        name="FAQ"
        title="The questions worth answering before launch."
        lede="Short answers, no hedging. If an answer changes, this page changes with it."
      >
        <div className={p.faq}>
          {faq.map((item) => (
            <details key={item.q} className={p.faqItem}>
              <summary>{item.q}</summary>
              <p className={p.faqBody}>{item.a}</p>
            </details>
          ))}
        </div>
      </Section>

      <Section
        id="waitlist"
        index="07"
        name="WAITLIST"
        title="Be first when Meridian opens."
        lede={
          waitlistOpen
            ? "The list is for news only: Meridian is not offered to customers. Double opt-in, unsubscribe in one click, and no performance marketing."
            : "One field when it is ready. For now the signup route is still being connected, so nothing is collected and nothing is promised."
        }
      >
        <WaitlistCapture />
      </Section>
    </>
  );
}
