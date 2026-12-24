/** Events the plan allows. None carry email, name, free text or a full URL. */
export const ANALYTICS_EVENTS = [
  "waitlist_view",
  "waitlist_submit",
  "waitlist_confirm",
  "store_product_view",
  "notify_submit",
  "contact_submit",
  "checkout_handoff",
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsInput = {
  name: AnalyticsEventName;
  path: string;
  referrerHost?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
};

export function isAnalyticsEventName(value: unknown): value is AnalyticsEventName {
  return typeof value === "string" && (ANALYTICS_EVENTS as readonly string[]).includes(value);
}

export function sanitizePath(raw: string): string {
  const path = raw.split(/[?#]/)[0] ?? "/";
  return path.startsWith("/") ? path.slice(0, 240) : "/";
}

export function sanitizeHost(raw: string | undefined): string {
  if (!raw) {
    return "";
  }
  try {
    const value = raw.includes("://") ? new URL(raw).hostname : raw.split("/")[0] ?? "";
    return value.toLowerCase().replace(/[^a-z0-9.-]/g, "").slice(0, 120);
  } catch {
    return "";
  }
}

export function sanitizeUtm(raw: string | undefined): string {
  if (!raw) {
    return "";
  }
  return raw.trim().replace(/[^A-Za-z0-9._~-]/g, "").slice(0, 80);
}

export function toAnalyticsRecord(input: AnalyticsInput): {
  name: AnalyticsEventName;
  path: string;
  referrer_host: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
} {
  return {
    name: input.name,
    path: sanitizePath(input.path),
    referrer_host: sanitizeHost(input.referrerHost),
    utm_source: sanitizeUtm(input.utm_source),
    utm_medium: sanitizeUtm(input.utm_medium),
    utm_campaign: sanitizeUtm(input.utm_campaign),
  };
}
