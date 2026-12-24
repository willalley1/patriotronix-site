import type { Metadata } from "next";
import Link from "next/link";

import { Section } from "@/components/Section";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Software",
  description:
    "Rust and C++ systems, trading infrastructure, embedded firmware, AI automation and dashboards. Scoped in writing, built in weekly increments, handed over with docs.",
  alternates: { canonical: "/software" },
};

const services = [
  {
    title: "Custom software",
    tag: "4–10 weeks",
    text: "Rust, C++ and TypeScript systems, APIs and web applications. What you get: a working build, tests where they earn their keep, and a README that explains the failure modes.",
  },
  {
    title: "Trading & market data",
    tag: "6–12 weeks · audit first",
    text: "Venue integrations, execution, risk gates, backtesting infrastructure and data pipelines. What you get: instrumentation before strategy.",
  },
  {
    title: "Embedded & firmware",
    tag: "3–8 weeks",
    text: "ESP32 and FreeRTOS, sensor drivers, OTA updates, low-power design. What you get: a device that survives a power cut and says what went wrong.",
  },
  {
    title: "AI & LLM automation",
    tag: "2–6 weeks",
    text: "Retrieval, document pipelines, agent workflows and human-in-the-loop review. What you get: a system that is honest about its confidence.",
  },
  {
    title: "Dashboards & data viz",
    tag: "2–5 weeks",
    text: "Internal tools, real-time operational views and reporting. What you get: a screen that is readable at three in the morning.",
  },
  {
    title: "Tools & utilities",
    tag: "1–4 weeks",
    text: "CLI tooling, converters, licence servers, desktop utilities. What you get: one job, done properly, with a man page.",
  },
] as const;

const process = [
  {
    title: "Scoping call",
    text: "Thirty minutes, free. What has to work, who uses it, what happens when it does not.",
  },
  {
    title: "Written scope",
    text: "Assumptions, deliverables, exclusions and a fixed price or capped budget. Nothing starts before you have it.",
  },
  {
    title: "Weekly increments",
    text: "Something runnable every week. You see the build as it grows, not a reveal at the end.",
  },
  {
    title: "Handover",
    text: "Docs, a walkthrough and a support window. You own the repo and the infrastructure.",
  },
] as const;

const engagements = [
  {
    title: "Fixed-scope sprint",
    text: "Best for a defined deliverable. 50% up front, 50% on acceptance. Scope changes are priced before they are built.",
  },
  {
    title: "Monthly build retainer",
    text: "Capacity for a product that keeps moving. Cancel with 30 days' notice; the code and docs stay yours.",
  },
  {
    title: "Audit & rescue",
    text: "A fixed-fee review with a written findings document and a remediation plan. Sometimes the honest answer is a rewrite of one module, not all of it.",
  },
] as const;

const stack = [
  "Rust",
  "C++17",
  "TypeScript",
  "Python",
  "Postgres",
  "Cloudflare",
  "ESP32 / FreeRTOS",
  "Linux",
] as const;

export default function SoftwarePage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>SOFTWARE / SERVICES</p>
            <h1 className={p.h1}>Software that has to work when nobody is watching.</h1>
            <p className={p.lede}>
              We build systems where reliability is the feature: trading infrastructure, embedded
              firmware, data pipelines and the dashboards that keep them honest. Six lines, one
              way of working.
            </p>
            <div className={p.ctas}>
              <Link href="/contact" className="btn btnPrimary">
                Start a project
              </Link>
              <Link href="/meridian" className="btn">
                See the flagship build
              </Link>
            </div>
          </div>

          <aside className={p.aside} aria-label="How engagements start">
            <span className={p.asideTitle}>ENGAGEMENT / START</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Scoping call</span>
                <span className={p.factValue}>30 min · free</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>First deliverable</span>
                <span className={p.factValue}>Written scope</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Fixed scope</span>
                <span className={p.factValue}>50 / 50</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Reply</span>
                <span className={p.factValue}>Two business days</span>
              </div>
            </div>
            <p className={p.asideNote}>
              Price bands are not published yet. Every quote is written against a scope, so the
              number means something.
            </p>
          </aside>
        </div>
      </header>

      <Section
        index="01"
        name="SERVICES"
        title="Six lines. Pick the one closest to the problem."
        lede="Each line lists what it is and what you get. If the work does not fit, say so on the call and we will name the right shape."
      >
        <div className={p.grid3}>
          {services.map((service) => (
            <article key={service.title} className={p.card}>
              <span className={p.cardTag}>{service.tag}</span>
              <h3 className={p.cardTitle}>{service.title}</h3>
              <p className={p.cardText}>{service.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        index="02"
        name="PROCESS"
        title="No mystery, no reveal."
        lede="The process is deliberately dull: write it down, build it in slices, hand it over. Dull is what survives."
      >
        <div className={p.steps}>
          {process.map((step, index) => (
            <div key={step.title} className={p.step}>
              <span className={p.stepNum}>{String(index + 1).padStart(2, "0")}</span>
              <h3 className={p.stepTitle}>{step.title}</h3>
              <p className={p.stepText}>{step.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        index="03"
        name="ENGAGEMENT"
        title="Three ways to buy the same care."
        lede="Pick by how well the work is defined, not by budget. A badly defined sprint is expensive for both sides."
      >
        <div className={p.grid3}>
          {engagements.map((item) => (
            <article key={item.title} className={p.card}>
              <h3 className={p.cardTitle}>{item.title}</h3>
              <p className={p.cardText}>{item.text}</p>
            </article>
          ))}
        </div>
        <div className={p.ctaRow}>
          <p className={p.note}>Want a number? Send the shape of the work and we will write a scope.</p>
          <Link href="/contact" className="btn">
            Request a quote
          </Link>
        </div>
      </Section>

      <Section
        index="04"
        name="WORK"
        title="The flagship, and the work we can describe."
        lede="Meridian is our own build, so it can be described in full. Client work stays representative until we have written permission to name it."
      >
        <div className={p.grid3}>
          <article className={p.card}>
            <span className={p.cardTag}>FLAGSHIP · INTERNAL</span>
            <h3 className={p.cardTitle}>Meridian</h3>
            <p className={p.cardText}>
              A Rust execution core, a C++17 indicator library shared with ESP32-S3 firmware, and a
              TypeScript dashboard. Multi-venue, risk-gated, trace-first. Described by architecture
              and discipline — never by returns.
            </p>
            <Link href="/meridian" className={p.note}>
              Read the system →
            </Link>
          </article>

          <article className={p.card}>
            <span className={p.cardTag}>PLACEHOLDER · REPRESENTATIVE WORK</span>
            <h3 className={p.cardTitle}>Market-data pipeline (example only)</h3>
            <p className={p.cardText}>
              Placeholder copy pending owner approval and client permission. This is not a client
              case study and not a claim of delivered work. The intended shape: a venue-normalised
              quote and book pipeline with gap detection and replay.
            </p>
          </article>

          <article className={p.card}>
            <span className={p.cardTag}>PLACEHOLDER · REPRESENTATIVE WORK</span>
            <h3 className={p.cardTitle}>Bench instrumentation (example only)</h3>
            <p className={p.cardText}>
              Placeholder copy pending owner approval and client permission. This is not a client
              case study and not a claim of delivered work. The intended shape: ESP32 firmware for
              a sensor rig with drivers, OTA updates and a local display.
            </p>
          </article>
        </div>
        <p className={p.note}>
          No logo wall, no invented testimonials. The two example cards above are visibly labelled
          placeholders until the owner approves real case studies and permission exists.
        </p>
      </Section>

      <Section
        index="05"
        name="STACK"
        title="Tools we actually reach for."
        lede="Not a badge collection. These are the pieces the current work runs on."
      >
        <ul className={p.stack}>
          {stack.map((item) => (
            <li key={item} className={p.stackItem}>
              {item}
            </li>
          ))}
        </ul>
      </Section>

      <Section
        index="06"
        name="CONTACT"
        title="Tell us what has to work."
        lede="A useful first message is short: what the system does, what is failing, and when it needs to be fixed."
      >
        <div className={p.panel}>
          <h3 className={p.panelTitle}>Send the shape of the work.</h3>
          <p className={p.panelText}>
            Include the problem, the timeline and the budget band you are working inside. If the
            answer is a two-week job, we will say that instead of selling a quarter.
          </p>
          <ul className={p.list}>
            <li>Scope in one paragraph, and what &ldquo;done&rdquo; means.</li>
            <li>Systems involved and who else touches them.</li>
            <li>Deadline, budget band, and any compliance constraints.</li>
          </ul>
          <div className={p.ctaRow}>
            <p className={p.note}>Replies within two business days.</p>
            <Link href="/contact" className="btn btnPrimary">
              Contact us
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
