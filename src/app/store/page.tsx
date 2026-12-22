import type { Metadata } from "next";
import Link from "next/link";

import { Section } from "@/components/Section";
import { collections } from "@/lib/site";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Store",
  description:
    "A curated electronics shop: dev boards, sensors, PC parts, smart home, audio, robotics, tools. Real stock counts and datasheets, or no listing.",
  alternates: { canonical: "/store" },
};

const promises = [
  {
    title: "Real stock counts",
    text: "A number on the page means units on the shelf. No backorder theatre, no invented urgency.",
  },
  {
    title: "Datasheets linked",
    text: "Every listing carries the supplier datasheet and a plain-language note on what it is for.",
  },
  {
    title: "Compatibility notes",
    text: "Voltage levels, required level shifting, known quirks. The caveats go on the page, not in support.",
  },
  {
    title: "30-day returns",
    text: "Unopened or defective, within 30 days. The policy will be published in full before checkout opens.",
  },
] as const;

export default function StorePage() {
  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>STORE / PRE-LAUNCH</p>
            <h1 className={p.h1}>Parts we actually put on boards.</h1>
            <p className={p.lede}>
              A curated shop, not a catalogue dump. Six collections, fifteen SKUs at launch, chosen
              because they are on our own bench — with real stock counts, datasheets and the caveats
              that matter.
            </p>
            <div className={p.ctas}>
              <Link href="/contact" className="btn btnPrimary">
                Ask about a part
              </Link>
              <a href="#collections" className="btn">
                See the collections
              </a>
            </div>
          </div>

          <aside className={p.aside} aria-label="Store status">
            <span className={p.asideTitle}>STORE / STATUS</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>State</span>
                <span className={p.factValue}>Opening soon</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Region</span>
                <span className={p.factValue}>United States</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Currency</span>
                <span className={p.factValue}>USD</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Checkout</span>
                <span className={p.factValue}>Phase 2</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Stock</span>
                <span className={p.factValue}>Not listed</span>
              </div>
            </div>
            <p className={p.asideNote}>
              Nothing is for sale yet. The shelf opens when there is real inventory in hand and a
              shipping time we can hit.
            </p>
          </aside>
        </div>
      </header>

      <Section
        id="collections"
        index="01"
        name="COLLECTIONS"
        title="Six shelves, deliberately narrow."
        lede="Each collection starts with two to four SKUs, not two hundred thin listings. If a part is not in stock, it is not on the shelf."
      >
        <div className={p.grid3}>
          {collections.map((collection, index) => (
            <article key={collection.name} className={p.card}>
              <span className={p.cardTag}>{String(index + 1).padStart(2, "0")} · ARRIVING</span>
              <h3 className={p.cardTitle}>{collection.name}</h3>
              <p className={p.cardText}>{collection.note}</p>
            </article>
          ))}
        </div>
      </Section>

      <Section
        index="02"
        name="STATUS"
        title="What still has to happen."
        lede="A store is a supply chain with a checkout on top. These are the pieces being put in place before anything is listed."
      >
        <div className={p.grid2}>
          <div className={p.panel}>
            <h3 className={p.panelTitle}>Before the first listing</h3>
            <ul className={p.list}>
              <li>Supplier account opened and resale certificate on file.</li>
              <li>Fifteen launch SKUs bought, counted and photographed.</li>
              <li>Datasheets and compatibility notes checked by hand.</li>
              <li>Packaging, scales and a shipping workflow that can hit the stated handling time.</li>
            </ul>
          </div>

          <div className={p.panel}>
            <h3 className={p.panelTitle}>What opens in phase 2</h3>
            <p className={p.panelText}>
              The site starts browsable with real stock and a &ldquo;notify me&rdquo; action. Checkout
              opens once a real order has been picked, packed and shipped — not before. Prices and
              stock will come from Shopify at display time, so the page cannot drift from the
              register.
            </p>
            <p className={p.note}>
              No countdown timers, no &ldquo;only 2 left&rdquo; unless the inventory data says so.
            </p>
          </div>
        </div>
      </Section>

      <Section
        index="03"
        name="PROMISES"
        title="The boring promises."
        lede="These are the four things that decide whether a technical buyer comes back. They are cheap to state and expensive to break."
      >
        <div className={p.grid2}>
          {promises.map((promise) => (
            <article key={promise.title} className={p.card}>
              <h3 className={p.cardTitle}>{promise.title}</h3>
              <p className={p.cardText}>{promise.text}</p>
            </article>
          ))}
        </div>
        <p className={p.note}>
          Shipping, tax and returns are calculated at checkout. US only at launch; no international
          tax or VAT.
        </p>
      </Section>
    </>
  );
}
