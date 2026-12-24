import { isPlaceholder, type StoreEnv } from "./env";

/**
 * Stripe on Workers: the SDK must use the Fetch HTTP client, and webhook
 * signatures must be verified with the async SubtleCrypto provider.
 * Source: https://opennext.js.org/cloudflare/howtos/stripeAPI (checked 2026-12-10)
 */
export function stripeConfigured(env: StoreEnv): boolean {
  const key = env.STRIPE_SECRET_KEY?.trim();
  return Boolean(key && !isPlaceholder(key) && (key.startsWith("sk_") || key.startsWith("rk_")));
}

export function webhookConfigured(env: StoreEnv): boolean {
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim();
  return Boolean(secret && !isPlaceholder(secret) && secret.startsWith("whsec_"));
}

export async function getStripe(env: StoreEnv) {
  if (!stripeConfigured(env)) {
    throw new Error(
      "Stripe is not configured. Set STRIPE_SECRET_KEY in .dev.vars or with `wrangler secret put`.",
    );
  }
  const { default: Stripe } = await import("stripe");
  return new Stripe(env.STRIPE_SECRET_KEY as string, {
    httpClient: Stripe.createFetchHttpClient(),
  });
}

export async function getStripeWebCrypto() {
  const { default: Stripe } = await import("stripe");
  return Stripe.createSubtleCryptoProvider();
}

export function siteOrigin(requestOrigin: string | null): string {
  // Never build checkout URLs from an untrusted Host header.
  const configured = process.env.NEXT_PUBLIC_SITE_ORIGIN?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  if (requestOrigin) {
    try {
      const url = new URL(requestOrigin);
      if (url.protocol === "https:" || url.hostname === "localhost" || url.hostname === "127.0.0.1") {
        return url.origin;
      }
    } catch {
      // fall through
    }
  }
  return "https://patriotronix.com";
}
