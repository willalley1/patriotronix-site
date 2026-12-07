import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Every route is prerendered at build time, so there is no ISR, no on-demand
 * revalidation and no image optimization to persist. The default cache is
 * enough; add `incrementalCache` (R2) and the queue before the store pages
 * start revalidating (plan §11).
 */
export default defineCloudflareConfig({});
