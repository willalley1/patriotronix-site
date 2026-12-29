export const site = {
  name: "Patriotronix",
  domain: "patriotronix.com",
  positioning:
    "Patriotronix builds trading systems, embedded hardware and software — and sells the electronics we would use ourselves.",
  /**
   * One mailbox per purpose (owner decision 2026-12-28). `hello@` signs Meridian's waitlist email
   * and `ops@` receives system notices, so neither is shown on a page.
   */
  mailboxes: {
    contact: "contact@patriotronix.com",
    support: "support@patriotronix.com",
    orders: "orders@patriotronix.com",
    returns: "returns@patriotronix.com",
    billing: "billing@patriotronix.com",
    privacy: "privacy@patriotronix.com",
    legal: "legal@patriotronix.com",
    accessibility: "accessibility@patriotronix.com",
  },
  /** Inquiry address shown on the mission page (owner decision 2026-12-18). */
  investorEmail: "founder@patriotronix.com",
  /** Public endpoints owned by Meridian's edge Worker (plan §7.4, §6.5). */
  meridianApi: {
    origin: "https://meridian.patriotronix.com",
    waitlist: "/api/waitlist",
    contact: "/api/contact",
  },
  meridian: {
    /** Owner sets this after approving a launch date; null shows "to be announced". */
    liveTrackRecordBegins: null as string | null,
  },
} as const;

export type MailboxName = keyof typeof site.mailboxes;

export const nav = [
  { href: "/meridian", label: "Meridian" },
  { href: "/store", label: "Store" },
  { href: "/software", label: "Software" },
  { href: "/about", label: "About" },
] as const;

export const legalLinks = [
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/store", label: "Store terms" },
  { href: "/legal/accessibility", label: "Accessibility" },
  { href: "/legal/meridian", label: "Meridian disclosure" },
  { href: "/legal/claims", label: "Claims register" },
] as const;

