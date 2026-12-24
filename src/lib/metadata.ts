import type { Metadata } from "next";

import { isIndexed } from "./indexing";
import { pages, type Page } from "./pages";
import { site } from "./site";

/**
 * Search and link-preview tags for one page of the apex site. Next merges `openGraph` shallowly,
 * so a page that sets part of it loses the rest: every page gets the full set.
 */
export function pageMetadata(key: keyof typeof pages): Metadata {
  const page: Page = pages[key];
  const shareTitle = page.fullTitle ?? `${page.title} · ${site.name}`;
  const image = {
    url: `/og/${page.image}`,
    width: 1200,
    height: 630,
    type: "image/png",
    alt: `${site.name}. ${page.heading}`,
  };

  return {
    title: page.fullTitle ? { absolute: page.fullTitle } : page.title,
    description: page.description,
    alternates: { canonical: page.path },
    robots: { index: isIndexed(page), follow: true },
    openGraph: {
      type: "website",
      siteName: site.name,
      title: shareTitle,
      description: page.description,
      url: page.path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description: page.description,
      images: [image],
    },
  };
}
