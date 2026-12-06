import type { MetadataRoute } from "next";

import { site } from "@/lib/site";

const routes = ["", "/meridian", "/store", "/software", "/about", "/contact", "/legal"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = `https://${site.domain}`;
  return routes.map((route) => ({
    url: `${base}${route}`,
    changeFrequency: "weekly",
    priority: route === "" ? 1 : 0.7,
  }));
}
