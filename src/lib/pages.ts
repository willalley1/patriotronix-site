/**
 * Every page's search and sharing settings, in one place.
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
  indexed: boolean;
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
    // Listed in search as a pre-launch teaser (owner's decision). /legal states
    // this, so change its "Meridian page" row together with this flag.
    indexed: true,
    kicker: "MERIDIAN / PRE-LAUNCH",
    heading: "A trading system built to be inspected, not pitched.",
    image: "meridian.png",
  },
  store: {
    path: "/store",
    title: "Store",
    description:
      "A curated electronics shop: dev boards, sensors, PC parts, smart home, audio, robotics, tools. Real stock counts and datasheets, or no listing.",
    indexed: true,
    kicker: "STORE / PRE-LAUNCH",
    heading: "Parts we actually put on boards.",
    image: "store.png",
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
  legal: {
    path: "/legal",
    title: "Legal",
    description:
      "Privacy, terms, store terms, accessibility and the Meridian disclosure. All drafts pending counsel review.",
    // Drafts stay out of search until counsel approves them.
    indexed: false,
    kicker: "LEGAL / DRAFTS",
    heading: "Nothing here is final yet.",
    image: "legal.png",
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
