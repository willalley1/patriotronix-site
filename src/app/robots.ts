import type { MetadataRoute } from "next";

import { site } from "@/lib/site";
import { storeUrl } from "@/lib/store/urls";

/**
 * Nothing is disallowed here on purpose. A crawler that may not fetch a page
 * never sees its noindex tag, so pages are kept out of search by `indexed` in
 * `src/lib/pages.ts` instead.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    // The store host publishes its own sitemap of departments and products.
    sitemap: [
      `https://${site.domain}/sitemap.xml`,
      storeUrl("/sitemap.xml"),
      "https://blog.patriotronix.com/sitemap.xml",
    ],
  };
}
