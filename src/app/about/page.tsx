import type { Metadata } from "next";
import Link from "next/link";

import { Section } from "@/components/Section";
import { site } from "@/lib/site";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "About",
  description:
    "Patriotronix builds its own trading systems, sells the parts it uses, and takes on software work where reliability is the feature.",
  alternates: { canonical: "/about" },
};

const principles = [
  {
    tag: "01",
    title: "Build it ourselves first",
    text: "Every product starts as our own tool. Meridian trades our capital before it is a story; the store stocks parts that have been on our bench. If we would not use it, it is not for sale.",
  },
  {
    tag: "02",
    title: "Publish only what we can defend",
    text: "No performance figures before live trading. No client names without permission. No number without a source. Where copy is not approved yet, the page says so instead of guessing.",
  },
  {
    tag: "03",
    title: "Ship the boring reliability",
    text: "Stale data handling, kill switches, logs, a README that explains the failure modes. The interesting part of a system is usually the part that keeps it from falling over.",
  },
] as const;

const nots = [
  "Not a fund, a signals service or a managed account. Meridian is our software.",
  "Not a marketplace. The store is a curated shelf, not a catalogue of everything.",
  "Not an agency that sells decks. Software work is scoped in writing and built in weekly increments.",
] as const;

export default function AboutPage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>ABOUT / PATRIOTRONIX</p>
            <h1 className={p.h1}>We build it ourselves first.</h1>
            <p className={p.lede}>
              Patriotronix is an engineering company with three arms: our own trading systems, a
              store of parts we use, and software work for people who need it to keep running.
              The order matters — the systems came first, and everything else is downstream of the
              bench.
            </p>
            <div className={p.ctas}>
              <Link href="/meridian" className="btn btnPrimary">
                Meet Meridian
              </Link>
              <Link href="/software" className="btn">
                Work with us
              </Link>
            </div>
          </div>

          <aside className={p.aside} aria-label="The company at a glance">
            <span className={p.asideTitle}>COMPANY / GLANCE</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>Built</span>
                <span className={p.factValue}>Systems, silicon, software</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Store</span>
                <span className={p.factValue}>In-house · checkout off until configured</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Flagship</span>
                <span className={p.factValue}>Meridian · pre-launch</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Contact</span>
                <span className={p.factValue}>{site.contactEmail}</span>
              </div>
            </div>
            <p className={p.asideNote}>
              Company registration, address and trademark clearance are handled by the owner;
              they will be published on the legal pages when final.
            </p>
          </aside>
        </div>
      </header>

      <Section
        index="01"
        name="PRINCIPLES"
        title="Three rules we do not trade away."
        lede="They are not values on a wall. Each one removes something we could otherwise do: fake a track record, name a client, or ship a demo that looks live."
      >
        <div className={p.grid3}>
          {principles.map((principle) => (
            <article key={principle.title} className={p.card}>
              <span className={p.cardTag}>{principle.tag}</span>
              <h3 className={p.cardTitle}>{principle.title}</h3>
              <p className={p.cardText}>{principle.text}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        index="02"
        name="BOUNDARIES"
        title="What we are not."
        lede="Written down because it is easy to assume otherwise, and because a clear boundary is a feature."
      >
        <div className={p.grid2}>
          <div className={p.panel}>
            <ul className={p.list}>
              {nots.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>How the arms fit</h3>
            <p className={p.panelText}>
              Meridian produces the engineering discipline. The store funds the bench and keeps the
              parts honest. Software work takes the same discipline to someone else&apos;s problem.
              Each one makes the others less likely to be fiction.
            </p>
            <p className={p.note}>
              Meridian claims are reviewed before launch. The Meridian disclosure draft states, in
              plain language, that Meridian is software and nothing here is financial advice.
            </p>
          </div>
        </div>
      </Section>

      <Section
        index="03"
        name="ROUTES"
        title="Where to go next."
        lede="Three doors, each with something real behind it — or an honest note about what is still being built."
      >
        <div className={p.grid3}>
          <article className={p.card}>
            <span className={p.cardTag}>MISSION</span>
            <h3 className={p.cardTitle}>Mission</h3>
            <p className={p.cardText}>
              Protecting individual American service members and approved American contractors —
              especially away from vehicles, bases and heavy equipment. Draft wording, under owner
              review.
            </p>
            <Link href="/mission" className={p.note}>
              Read the mission →
            </Link>
          </article>
          <article className={p.card}>
            <span className={p.cardTag}>SYSTEMS</span>
            <h3 className={p.cardTitle}>Meridian</h3>
            <p className={p.cardText}>
              The flagship build. Pre-launch, paper trading, with an illustrative board and a
              waitlist that stays gated until Meridian&apos;s routes, CORS and email are live.
            </p>
            <Link href="/meridian" className={p.note}>
              Inside Meridian →
            </Link>
          </article>
          <article className={p.card}>
            <span className={p.cardTag}>PARTS</span>
            <h3 className={p.cardTitle}>Store</h3>
            <p className={p.cardText}>
              Products and collections come from the live inventory register. Nothing is listed
              until it is in hand with a real price, stock count and whatever datasheet has been
              supplied.
            </p>
            <Link href="/store" className={p.note}>
              See the shelf →
            </Link>
          </article>
          <article className={p.card}>
            <span className={p.cardTag}>SERVICES</span>
            <h3 className={p.cardTitle}>Software</h3>
            <p className={p.cardText}>
              Rust, C++, embedded, trading infrastructure, AI automation and dashboards. Scoped in
              writing before anything is built.
            </p>
            <Link href="/software" className={p.note}>
              See the services →
            </Link>
          </article>
        </div>
      </Section>
    </>
  );
}
