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
    // Listed in search as a pre-launch teaser, ahead of counsel's review (owner's
    // decision 2026-12-22). /legal, /legal/claims and /legal/meridian say so.
    indexed: true,
    kicker: "MERIDIAN / PRE-LAUNCH",
    heading: "A trading system built to be inspected, not pitched.",
    image: "meridian.png",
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
