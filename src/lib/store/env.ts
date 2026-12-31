import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Worker bindings plus the values that arrive from the environment.
 * Secrets are never committed: put them in `.dev.vars` locally and in
 * `wrangler secret put` for the deployed Worker.
 */
export type StoreEnv = Env & {
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  /** Local development only, never set on a deployed Worker. */
  ADMIN_DEV_EMAIL?: string;
  /** Muse blog API bearer token. Rotate with `wrangler secret put BLOG_API_TOKEN`. */
  BLOG_API_TOKEN?: string;
  /** Exact string "on" lets the Muse token publish. Default is off: Will publishes. */
  BLOG_MUSE_PUBLISH?: string;
  PRINTFUL_API_TOKEN?: string;
  PRINTFUL_WEBHOOK_SECRET?: string;
  PRINTFUL_STORE_ID?: string;
  PRINTIFY_API_TOKEN?: string;
  PRINTIFY_WEBHOOK_SECRET?: string;
  PRODIGI_API_KEY?: string;
  PRODIGI_WEBHOOK_SECRET?: string;
  MOUSER_SEARCH_API_KEY?: string;
  MOUSER_ORDER_API_KEY?: string;
  CJ_API_KEY?: string;
  CJ_WEBHOOK_SECRET?: string;
  DIGITAL_DOWNLOAD_SECRET?: string;
};

/** Read the request-scoped Cloudflare bindings. Call inside handlers, never at module top level. */
export async function getEnv(): Promise<StoreEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env as StoreEnv;
}

export function isPlaceholder(value: string | undefined): boolean {
  if (!value) {
    return true;
  }
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length === 0 ||
    normalized.includes("placeholder") ||
    normalized.includes("example.com") ||
    normalized === "changeme"
  );
}
