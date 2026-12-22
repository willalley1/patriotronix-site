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
    fullTitle: "Patriotronix — systems, silicon, software",
    description:
      "Patriotronix builds trading systems, embedded hardware and software — and sells the electronics we would use ourselves.",
    indexed: true,
    kicker: "SYSTEMS · SILICON · SOFTWARE",
    heading: "We build the systems, then sell the parts.",
    image: "home.png",
  },
  meridian: {
    path: "/meridian",
    title: "Meridian",
    description:
      "Meridian is Patriotronix's own multi-venue trading system: a fixed pipeline, hard risk gates and a trace of every decision. Pre-launch, paper trading, no performance figures.",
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
    title: "Software",
    description:
      "Rust and C++ systems, trading infrastructure, embedded firmware, AI automation and dashboards. Scoped in writing, built in weekly increments, handed over with docs.",
    indexed: true,
    kicker: "SOFTWARE / SERVICES",
    heading: "Software that has to work when nobody is watching.",
    image: "software.png",
  },
  about: {
    path: "/about",
    title: "About",
    description:
      "Patriotronix builds its own trading systems, sells the parts it uses, and takes on software work where reliability is the feature.",
    indexed: true,
    kicker: "ABOUT / PATRIOTRONIX",
    heading: "We build it ourselves first.",
    image: "about.png",
  },
  contact: {
    path: "/contact",
    title: "Contact",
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
