export const site = {
  name: "Patriotronix",
  domain: "patriotronix.com",
  positioning:
    "Patriotronix builds trading systems, embedded hardware and software — and sells the electronics we would use ourselves.",
  contactEmail: "ops@patriotronix.com",
  /** Public endpoints owned by Meridian's edge Worker (plan §7.4, §6.5). */
  meridianApi: {
    origin: "https://meridian.patriotronix.com",
    waitlist: "/api/waitlist",
    contact: "/api/contact",
  },
} as const;

/** Mail link with the subject prefix the shared inbox is sorted by. */
export function mailto(topic?: "Project" | "Store" | "Meridian" | "Press"): string {
  const base = `mailto:${site.contactEmail}`;
  return topic ? `${base}?subject=${encodeURIComponent(`[${topic}] `)}` : base;
}

export const nav = [
  { href: "/meridian", label: "Meridian" },
  { href: "/store", label: "Store" },
  { href: "/software", label: "Software" },
  { href: "/about", label: "About" },
] as const;

export const legalLinks = [
  { href: "/legal#privacy", label: "Privacy" },
  { href: "/legal#terms", label: "Terms" },
  { href: "/legal#store", label: "Store terms" },
  { href: "/legal#accessibility", label: "Accessibility" },
  { href: "/legal#meridian", label: "Meridian disclosure" },
] as const;

export const collections = [
  { name: "Dev boards & sensors", note: "ESP32-S3, breakouts, logic analysers" },
  { name: "PC components & peripherals", note: "Storage, switches, thermal" },
  { name: "Smart home & IoT", note: "Zigbee, mmWave presence" },
  { name: "Audio, gadgets & EDC", note: "DACs, meters, lights" },
  { name: "Robotics, drones & power", note: "Servos, packs, converters" },
  { name: "Cables, tools & test gear", note: "Wire, crimpers, probes" },
] as const;
