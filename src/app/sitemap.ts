import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";

import {
  listActiveProducts,
  listCollectionsWithCounts,
} from "@/lib/store/catalog";
import { listVisibleDepartments } from "@/lib/store/departments";
import { isIndexed } from "@/lib/indexing";
import { pages, type Page } from "@/lib/pages";
import { getDb } from "@/lib/store/db";
import { site } from "@/lib/site";
import { listPublishedPosts } from "@/lib/blog";
import { BLOG_HOST, blogUrl } from "@/lib/blog-urls";

const STORE_HOST = "store.patriotronix.com";

/**
 * The apex lists the marketing pages that `src/lib/pages.ts` marks as indexed.
 * The legal drafts join only once counsel signs them off (src/lib/indexing.ts).
 * /store/** 301s to the store host, which publishes its own store sitemap.
 */
const apexPages: readonly Page[] = Object.values(pages);

function hostOf(value: string | null | undefined): string {
  const hostname = (value ?? "").split(":")[0] ?? "";
  return hostname.toLowerCase().replace(/\.$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const requestHeaders = await headers();
  const requestHost = hostOf(requestHeaders.get("host"));
  const storeHost = requestHost === STORE_HOST;
  const blogHost = requestHost === BLOG_HOST;
  const base = storeHost ? `https://${STORE_HOST}` : `https://${site.domain}`;

  const entries: MetadataRoute.Sitemap = storeHost
    ? [{ url: `${base}/`, changeFrequency: "weekly", priority: 1 }]
    : blogHost
      ? [{ url: blogUrl("/"), changeFrequency: "weekly", priority: 0.8 }]
      : apexPages
          .filter((page) => isIndexed(page) && page.listed !== false)
          .map((page) => ({
            url: `${base}${page.path}`,
            changeFrequency: page.indexed === "after-counsel" ? "monthly" : "weekly",
            priority: page.path === "/" ? 1 : page.indexed === "after-counsel" ? 0.5 : 0.7,
          }));

  if (blogHost || !storeHost) {
    if (!storeHost && !blogHost) {
      entries.push({
        url: blogUrl("/"),
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
    for (const post of await listPublishedPosts()) {
      entries.push({
        url: blogUrl(`/blog/${post.slug}`),
        lastModified: new Date(`${post.date}T12:00:00Z`),
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
    return entries;
  }

  try {
    const db = await getDb();
    const [departments, collections, products] = await Promise.all([
      listVisibleDepartments(db),
      listCollectionsWithCounts(db, { onlyVisibleDepartments: true }),
      listActiveProducts(db, 1000, { onlyVisibleDepartments: true }),
    ]);
    const departmentById = new Map(departments.map((department) => [department.id, department]));

    for (const department of departments) {
      entries.push({
        url: `${base}/${department.handle}`,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    for (const collection of collections) {
      const department = collection.department_id
        ? departmentById.get(collection.department_id)
        : undefined;
      if (!department) {
        continue;
      }
      entries.push({
        url: `${base}/${department.handle}/${collection.handle}`,
        changeFrequency: "weekly",
        priority: 0.65,
      });
    }
    for (const product of products) {
      entries.push({
        url: `${base}/products/${product.handle}`,
        lastModified: new Date(product.updated_at),
        changeFrequency: "daily",
        priority: 0.6,
      });
    }
  } catch {
    // Safe empty fallback: the base routes still publish if the database is
    // unavailable. On the store host that is the department grid alone.
  }

  return entries;
}
