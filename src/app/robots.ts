import type { MetadataRoute } from "next";

import { site } from "@/lib/site";

/**
 * Nothing is disallowed here on purpose. A crawler that may not fetch a page
 * never sees its noindex tag, so pages are kept out of search by `indexed` in
 * `src/lib/pages.ts` instead.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
