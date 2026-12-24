import Link from "next/link";
import { connection } from "next/server";

import { MeridianStrip } from "@/components/MeridianStrip";
import { Section } from "@/components/Section";
import { ProductCard } from "@/components/store/ProductCard";
import { WaitlistCapture } from "@/components/WaitlistCapture";
import {
  countActiveProducts,
  listActiveProducts,
  listCollectionsWithCounts,
} from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";
import { isWaitlistEnabled } from "@/lib/meridian-forms";
import { pageMetadata } from "@/lib/metadata";
import { serviceKeys, servicePath } from "@/lib/services";

import styles from "./page.module.css";
import storeStyles from "@/components/store/store.module.css";

export const metadata = pageMetadata("home");

const services = [
  {
    title: "Custom software",
    text: "Rust, C++ and TypeScript systems, APIs and web applications.",
  },
  {
    title: "Trading & market data",
    text: "Venue integrations, execution, risk gates and data pipelines.",
  },
  {
    title: "Embedded & firmware",
    text: "ESP32 and FreeRTOS, sensor drivers, OTA, low-power design.",
  },
  {
    title: "AI & LLM automation",
    text: "Retrieval, document pipelines, agent workflows, human review.",
  },
  {
    title: "Dashboards & data viz",
    text: "Operational views that stay readable at three in the morning.",
  },
  {
    title: "Tools & utilities",
    text: "CLI tooling, converters, licence servers, desktop utilities.",
  },
] as const;

const proofSlots = [
  {
    label: "Years building systems",
    text: "Exact figure and phrasing pending the owner’s approval.",
  },
  {
    label: "The stack we run",
    text: "The hardware and software we own, stated plainly, no benchmarks.",
  },
  {
    label: "What we have shipped",
    text: "Problem, approach and stack — no client names without permission.",
  },
] as const;

function HeroBoard() {
  return (
    <div className={styles.board} aria-hidden="true">
      <div className={styles.boardHead}>
        <span>PATRIOTRONIX / BUS</span>
        <span>SYS · STORE · SW</span>
      </div>

      <svg className={styles.boardSvg} viewBox="0 0 440 380" role="presentation">
        <path className={styles.trace} d="M220 166V74" />
        <path className={styles.trace} d="M204 212 120 300" />
        <path className={styles.trace} d="M236 212 320 300" />

        <path className={styles.traceLive} d="M220 166V74" />

        <path className={styles.stub} d="M192 63H168" />
        <path className={styles.stub} d="M248 63h24" />
        <path className={styles.stub} d="M54 311H30" />
        <path className={styles.stub} d="M386 311h24" />
        <circle className={styles.via} cx="164" cy="63" r="2" />
        <circle className={styles.via} cx="276" cy="63" r="2" />
        <circle className={styles.via} cx="26" cy="311" r="2" />
        <circle className={styles.via} cx="414" cy="311" r="2" />

        <rect className={styles.padRect} x="192" y="52" width="56" height="22" />
        <rect className={styles.padRect} x="54" y="300" width="58" height="22" />
        <rect className={styles.padRect} x="328" y="300" width="58" height="22" />

        <circle className={styles.ring} cx="220" cy="196" r="46" />
        <path className={styles.hex} d="M220 166 246 181v30l-26 15-26-15v-30z" />
        <circle className={styles.core} cx="220" cy="196" r="4.5" />

        <text className={styles.padText} x="220" y="67" textAnchor="middle">
          MERIDIAN
        </text>
        <text className={styles.padText} x="83" y="315" textAnchor="middle">
          STORE
        </text>
        <text className={styles.padText} x="357" y="315" textAnchor="middle">
          SOFTWARE
        </text>
      </svg>

      <div className={styles.boardFoot}>
        <span>3 ARMS · ONE BOARD</span>
        <span className={styles.live}>
          <i aria-hidden="true" />
          PRE-LAUNCH
        </span>
      </div>
    </div>
  );
}

export default async function HomePage() {
  await connection();
  const db = await getDb();
  const [collections, shelfProducts, totalActive] = await Promise.all([
    listCollectionsWithCounts(db, { onlyVisibleDepartments: true }),
    listActiveProducts(db, 3),
    countActiveProducts(db),
  ]);
  const waitlistOpen = isWaitlistEnabled();

  const arms = [
    {
      href: "/meridian",
      name: "MERIDIAN",
      chip: "PRE-LAUNCH",
      title: "A multi-venue trading system, built to be inspected.",
      points: [
        "Kalshi and Coinbase US perpetuals",
        "Rules, not discretion — every decision leaves a trace",
        "Public records only once live, at least 30 minutes delayed",
      ],
      link: "Inside Meridian",
    },
    {
      href: "/store",
      name: "STORE",
      chip: totalActive > 0 ? "STOCK LISTED" : "NO STOCK LISTED",
      title: "Parts we actually put on boards.",
      points: [
        "Curated collections with live product counts",
        "Stock counts from the inventory register",
        "Datasheets linked where supplied",
      ],
      link: totalActive > 0 ? "See the shelf" : "Check the shelf",
    },
    {
      href: "/software",
      name: "SOFTWARE",
      chip: "PROJECT ENQUIRIES",
      title: "Systems that have to work when nobody is watching.",
      points: [
        "Rust and C++ systems, APIs, web applications",
        "Embedded and ESP32 firmware",
        "AI automation, dashboards and data tooling",
      ],
      link: "See the services",
    },
  ];

  return (
    <>
      <header className={styles.hero}>
        <div className={`container ${styles.heroInner}`}>
          <div className={styles.heroCopy}>
            <p className="eyebrow">PATRIOTRONIX / SYSTEMS · SILICON · SOFTWARE</p>
            <h1 className={styles.h1}>
              We build the systems,
              <span className={styles.h1Accent}>then sell the parts.</span>
            </h1>
            <p className={styles.lede}>
              Meridian, a trading system built to be inspected. A store of the parts we actually
              put on boards. Software that has to work when nobody is watching.
            </p>

            <div className={styles.ctas}>
              <Link href="/meridian" className="btn btnPrimary">
                Explore Meridian
              </Link>
              <Link href="/store" className="btn">
                Browse the store
              </Link>
            </div>

            <dl className={styles.meta}>
              <div>
                <dt className={styles.metaLabel}>MERIDIAN</dt>
                <dd className={styles.metaValue}>Pre-launch · paper trading</dd>
              </div>
              <div>
                <dt className={styles.metaLabel}>STORE</dt>
                <dd className={styles.metaValue}>
                  {totalActive > 0 ? `${totalActive} listed` : "No stock listed"}
                </dd>
              </div>
              <div>
                <dt className={styles.metaLabel}>SOFTWARE</dt>
                <dd className={styles.metaValue}>Project enquiries</dd>
              </div>
            </dl>
          </div>

          <HeroBoard />
        </div>
      </header>

      <Section
        index="01"
        name="SYSTEMS"
        title="One company, three arms."
        lede="We build our own trading systems first, then sell the parts and the engineering. The order matters: everything here has been on a bench before it is offered."
      >
        <div className={styles.armGrid}>
          {arms.map((arm) => (
            <article key={arm.name} className={styles.arm}>
              <div className={styles.armTop}>
                <span className={styles.armName}>{arm.name}</span>
                <span className="chip">{arm.chip}</span>
              </div>
              <h3 className={styles.armTitle}>{arm.title}</h3>
              <ul className={styles.armList}>
                {arm.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <Link href={arm.href} className={styles.armLink}>
                {arm.link} <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      </Section>

      <Section
        index="02"
        name="MERIDIAN"
        title="A trading system built to be inspected, not pitched."
        lede="Meridian scans multiple venues, evaluates every instrument through a fixed pipeline, and records why each decision was made. Nothing on this page is a performance claim."
      >
        <MeridianStrip />
        <p className={styles.sectionLink}>
          <Link href="/meridian">
            See how the pipeline works <span aria-hidden="true">→</span>
          </Link>
        </p>
      </Section>

      <Section
        index="03"
        name="STORE"
        title="Parts we actually put on boards."
        lede="A curated shop, not a catalogue dump: dev boards, sensors, PC parts, power, audio and the tools we reach for. Real stock counts and datasheets, or no listing."
      >
        <div className={styles.shelf}>
          {collections.length > 0 ? (
            <ul className={styles.collectionList}>
              {collections.map((collection, index) => (
                <li key={collection.id} className={styles.collection}>
                  <span className={styles.collectionIndex}>
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>
                    <Link href={`/store/collections/${collection.handle}`}>
                      <span className={styles.collectionName}>{collection.title}</span>
                      {collection.description.trim() ? (
                        <span className={styles.collectionNote}>{collection.description}</span>
                      ) : null}
                    </Link>
                  </span>
                  <span className={styles.pending}>
                    {collection.product_count} listed
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className={styles.shelfNotice}>
              <div>
                <span className="chip">NO COLLECTIONS YET</span>
                <h3 className={styles.noticeTitle}>The shelf has no categories yet.</h3>
                <p className={styles.noticeText}>
                  Collections appear here when they are created in the store admin. Nothing is
                  invented to fill the space.
                </p>
              </div>
            </div>
          )}

          <div className={styles.shelfNotice}>
            <div>
              <span className="chip">
                {totalActive > 0 ? `${totalActive} LISTED` : "NO STOCK LISTED"}
              </span>
              <h3 className={styles.noticeTitle}>
                {totalActive > 0 ? "Stock is on the shelf." : "No stock has been listed yet."}
              </h3>
              <p className={styles.noticeText}>
                {totalActive > 0
                  ? "Active products below come from the live store database. Prices, stock counts and checkout state are shown as recorded."
                  : "Checkout stays closed until real inventory is in hand and payments and shipping rates are configured. Until then the shelf shows the collections, not invented products."}
              </p>
            </div>
            <ul className={styles.noticeList}>
              <li>Real stock counts</li>
              <li>Datasheets when supplied</li>
              <li>Shipping shown at checkout</li>
            </ul>
            <Link href="/store" className={styles.noticeLink}>
              {totalActive > 0 ? "See the shelf" : "Check the shelf"}{" "}
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        {shelfProducts.length > 0 ? (
          <div className={styles.shelfProductsBlock}>
            <h3 className={styles.shelfProductsTitle}>Featured stock</h3>
            <div className={`${storeStyles.productGrid} ${styles.shelfProductsGrid}`}>
              {shelfProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        ) : null}
      </Section>

      <Section
        index="04"
        name="SOFTWARE"
        title="Software that has to work when nobody is watching."
        lede="Six service lines, all of them systems work where reliability is the feature. Scoping is written down before anything is built."
      >
        <div className={styles.serviceGrid}>
          {services.map((service, index) => (
            <article key={service.title} className={styles.service}>
              <span className={styles.serviceIndex}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className={styles.serviceTitle}>
                <Link href={servicePath(serviceKeys[index]!)} className={styles.serviceLink}>
                  {service.title}
                </Link>
              </h3>
              <p className={styles.serviceText}>{service.text}</p>
            </article>
          ))}
        </div>
        <p className={styles.sectionLink}>
          <Link href="/software">
            Services, process and engagement models <span aria-hidden="true">→</span>
          </Link>
        </p>
      </Section>

      <Section
        index="05"
        name="PROOF"
        title="Proof, or nothing."
        lede="Every claim on this site has to be verifiable or visibly labelled. This section is waiting on the owner’s approval, so it says exactly that."
      >
        <div className={styles.proofGrid}>
          {proofSlots.map((slot) => (
            <div key={slot.label} className={styles.proofSlot}>
              <span className={styles.proofChip}>PLACEHOLDER COPY</span>
              <h3 className={styles.proofLabel}>{slot.label}</h3>
              <p className={styles.proofText}>{slot.text}</p>
            </div>
          ))}
        </div>
        <p className={styles.proofNote}>
          No logos we do not have permission to use. No invented testimonials. No numbers without
          a source.
        </p>
      </Section>

      <Section
        id="waitlist"
        index="06"
        name="CAPTURE"
        title="Be first when Meridian opens."
        lede={
          waitlistOpen
            ? "One field and a consent box. Double opt-in, unsubscribe in one click, and no performance marketing."
            : "One field when it is ready. For now the signup route is still being connected, so nothing is collected and nothing is promised."
        }
      >
        <WaitlistCapture />
      </Section>
    </>
  );
}
