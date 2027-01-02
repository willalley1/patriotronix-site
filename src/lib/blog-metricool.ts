import { BLOG_HOST } from "./blog-urls";

// This is a public site identifier, not an authentication token. Fail closed
// on previews and when the production build has not configured analytics.
export function metricoolHashForHost(host: string, hash?: string): string | null {
  return host === BLOG_HOST && typeof hash === "string" && /^[0-9a-f]{32}$/i.test(hash)
    ? hash
    : null;
}
