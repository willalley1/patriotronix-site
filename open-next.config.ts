import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Storefront, search, checkout, public-record, events and admin routes render
 * per request from D1/R2 and use no ISR cache or on-demand revalidation, and
 * image optimisation is not used on Workers. The default cache is enough;
 * add `incrementalCache` (R2) and the queue only when a route starts
 * revalidating (plan §11).
 */
export default defineCloudflareConfig({});
