/**
 * Search and sharing settings for every page on the apex domain, in one place.
 * Store pages build theirs from live records in `src/app/store`.
 *
 * `indexed` drives both the page's robots tag and its sitemap entry, so the two
 * cannot disagree. `kicker` and `heading` repeat the page's own header copy and
 * are what `npm run og:build` draws on its preview image: change them with the
 * page, then rebuild the images.
 *
 * This file imports nothing so that the image script can load it directly.
 */
export type Page = {
  path: `/${string}`;
  /** Short title; the site name is appended. The homepage uses `fullTitle`. */
  title: string;
  fullTitle?: string;
  description: string;
  /** "after-counsel" pages follow the gate in `src/lib/indexing.ts`. */
  indexed: boolean | "after-counsel";
  /** Set to false to leave an indexable page out of the sitemap. */
  listed?: boolean;
  kicker: string;
  heading: string;
  /** File name in `public/og/`. */
  image: `${string}.png`;
};

export const pages = {
  home: {
    path: "/",
    title: "Patriotronix",
    fullTitle: "Patriotronix — Trading Systems, Firmware & Software",
    description:
      "Patriotronix builds trading systems, embedded hardware and software — and sells the electronics we would use ourselves.",
    indexed: true,
    kicker: "SYSTEMS · SILICON · SOFTWARE",
    heading: "We build the systems, then sell the parts.",
    image: "home.png",
  },
  meridian: {
    path: "/meridian",
    title: "Meridian: Automated Trading System, Pre-Launch",
    description:
      "See inside Meridian, our own automated trading system: a fixed pipeline, hard risk gates and a trace of every decision. In paper trading, not offered for sale.",
    // Listed in search as a pre-launch teaser, ahead of counsel's review (owner's
    // decision 2026-12-22). /legal, /legal/claims and /legal/meridian say so.
    indexed: true,
    kicker: "MERIDIAN / PRE-LAUNCH",
    heading: "A trading system built to be inspected, not pitched.",
    image: "meridian.png",
  },
  software: {
    path: "/software",
    title: "Software, Firmware & AI Development Services",
    description:
      "Custom software, embedded firmware, trading systems, AI automation and dashboards. Scoped in writing, built in weekly increments, handed over with docs.",
    indexed: true,
    kicker: "SOFTWARE / SERVICES",
    heading: "Software that has to work when nobody is watching.",
    image: "software.png",
  },
  customSoftware: {
    path: "/software/custom-software",
    title: "Custom Software Development in Rust, C++ & TypeScript",
    description:
      "Custom software development: backend systems, APIs and web applications in Rust, C++ and TypeScript. Written scope first, weekly builds, and you own the code.",
    indexed: true,
    kicker: "SOFTWARE / CUSTOM",
    heading: "Custom software development for systems that cannot quietly stop.",
    image: "software-custom-software.png",
  },
  tradingSoftware: {
    path: "/software/trading-software",
    title: "Trading Software Development & Market Data",
    description:
      "Trading software development: venue integrations, order execution, risk gates, backtesting infrastructure and market-data pipelines. The strategy stays yours.",
    indexed: true,
    kicker: "SOFTWARE / TRADING",
    heading: "Trading software development, instrumented before it trades.",
    image: "software-trading-software.png",
  },
  embeddedFirmware: {
    path: "/software/embedded-firmware",
    title: "Embedded Firmware Development for ESP32",
    description:
      "Embedded firmware development for ESP32 and FreeRTOS: sensor drivers, OTA updates and low-power design, for devices that recover from power cuts.",
    indexed: true,
    kicker: "SOFTWARE / FIRMWARE",
    heading: "Embedded firmware development for devices that leave the bench.",
    image: "software-embedded-firmware.png",
  },
  aiAutomation: {
    path: "/software/ai-automation",
    title: "AI Automation & LLM Development Services",
    description:
      "AI automation services: retrieval over your own documents (RAG), document pipelines and agent workflows, with human review where mistakes are expensive.",
    indexed: true,
    kicker: "SOFTWARE / AI",
    heading: "AI automation services that admit when they are unsure.",
    image: "software-ai-automation.png",
  },
  dataDashboards: {
    path: "/software/data-dashboards",
    title: "Dashboard Development & Data Visualization",
    description:
      "Dashboard development and data visualization services: real-time operational views, internal tools and reporting that show when the data is out of date.",
    indexed: true,
    kicker: "SOFTWARE / DASHBOARDS",
    heading: "Dashboard development for decisions, not decoration.",
    image: "software-data-dashboards.png",
  },
  developerTools: {
    path: "/software/developer-tools",
    title: "CLI Tools & Desktop Application Development",
    description:
      "Command-line tools, file converters, licence servers and desktop application development. Small software with one clear job, documented and handed over.",
    indexed: true,
    kicker: "SOFTWARE / TOOLS",
    heading: "CLI and desktop tools that do one job properly.",
    image: "software-developer-tools.png",
  },
  blog: {
    path: "/blog",
    title: "Blog — Build Log & Bench Notes",
    description:
      "Build logs, bench notes and engineering lessons from Patriotronix — Meridian, the agent crew and the shop floor, written as the work happens.",
    indexed: true,
    listed: false,
    kicker: "BLOG / BUILD LOG",
    heading: "Built in public. Inspected in public.",
    image: "home.png",
  },
  about: {
    path: "/about",
    title: "About Our Engineering Company",
    description:
      "Patriotronix builds its own trading systems, sells the parts it uses, and takes on software work where reliability is the feature.",
    indexed: true,
    kicker: "ABOUT / PATRIOTRONIX",
    heading: "We build it ourselves first.",
    image: "about.png",
  },
  contact: {
    path: "/contact",
    title: "Contact Us About a Project",
    description:
      "Project enquiries, store support, Meridian questions and press. Replies within two business days.",
    indexed: true,
    kicker: "CONTACT / PATRIOTRONIX",
    heading: "Tell us what has to work.",
    image: "contact.png",
  },
  mission: {
    path: "/mission",
    title: "Mission",
    description:
      "Patriotronix is building toward better protection for individual American service members and approved American contractors — especially when they are away from vehicles, bases and heavy equipment.",
    // Indexable, but not submitted in the sitemap: it never has been.
    indexed: true,
    listed: false,
    kicker: "MISSION / PATRIOTRONIX",
    heading: "Mission.",
    image: "mission.png",
  },
  legal: {
    path: "/legal",
    title: "Legal",
    description:
      "Draft legal documents for Patriotronix: privacy, terms, store terms, accessibility, Meridian disclosure and claims register. All pending counsel review.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFTS",
    heading: "Nothing here is final yet.",
    image: "legal.png",
  },
  legalPrivacy: {
    path: "/legal/privacy",
    title: "Privacy policy (draft)",
    description:
      "Draft privacy policy for Patriotronix: what the site and in-house store collect, why, retention, processors and CCPA/CPRA rights.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFT",
    heading: "Privacy policy",
    image: "legal-privacy.png",
  },
  legalTerms: {
    path: "/legal/terms",
    title: "Website terms (draft)",
    description:
      "Draft website terms of use for patriotronix.com: acceptable use, intellectual property, disclaimers, liability and governing law.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFT",
    heading: "Website terms",
    image: "legal-terms.png",
  },
  legalStore: {
    path: "/legal/store",
    title: "Store terms (draft)",
    description:
      "Draft terms of sale for the Patriotronix store: orders, pricing, Stripe checkout and tax, shipping, returns, warranty and defects.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFT",
    heading: "Terms of sale",
    image: "legal-store.png",
  },
  legalAccessibility: {
    path: "/legal/accessibility",
    title: "Accessibility statement (draft)",
    description:
      "Draft accessibility statement for patriotronix.com: WCAG 2.2 AA target, measures taken, known gaps and how to report a barrier.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFT",
    heading: "Accessibility statement",
    image: "legal-accessibility.png",
  },
  legalMeridian: {
    path: "/legal/meridian",
    title: "Meridian disclosure (draft)",
    description:
      "Draft Meridian disclosure: software not a fund, no custody, no advice, no performance figures before live, public records live-only and delayed.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFT",
    heading: "Meridian disclosure",
    image: "legal-meridian.png",
  },
  legalClaims: {
    path: "/legal/claims",
    title: "Claims register (draft)",
    description:
      "Draft claims policy and register for Patriotronix: how public claims are evidenced, labelled or removed.",
    indexed: "after-counsel",
    kicker: "LEGAL / DRAFT",
    heading: "Claims register",
    image: "legal-claims.png",
  },
  waitlist: {
    path: "/waitlist/confirm",
    title: "Waitlist",
    description: "Confirm or manage a Meridian waitlist signup.",
    indexed: false,
    kicker: "MERIDIAN / WAITLIST",
    heading: "Check your inbox.",
    image: "waitlist.png",
  },
} as const satisfies Record<string, Page>;
