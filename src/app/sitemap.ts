import type { MetadataRoute } from "next";

import { pages } from "@/lib/pages";
import { site } from "@/lib/site";

/** Only pages that allow indexing: listing a noindex page sends search engines two answers. */
export default function sitemap(): MetadataRoute.Sitemap {
  return Object.values(pages)
    .filter((page) => page.indexed)
    .map((page) => ({
      url: new URL(page.path, site.url).href,
      changeFrequency: "weekly",
      priority: page.path === "/" ? 1 : 0.7,
    }));
}
