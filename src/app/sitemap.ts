import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";

import {
  listActiveProducts,
  listCollectionsWithCounts,
} from "@/lib/store/catalog";
import { listVisibleDepartments } from "@/lib/store/departments";
import { COUNSEL_GATED_ROUTES, counselApprovedIndexing } from "@/lib/indexing";
import { getDb } from "@/lib/store/db";
import { site } from "@/lib/site";

const STORE_HOST = "store.patriotronix.com";

/**
 * /legal (including all six drafts) is noindex until counsel signs the documents
 * off, and /meridian waits for counsel's sign-off on its claims (plan §14), so
 * none of those routes belong in the sitemap until the indexing gate
 * (src/lib/indexing.ts, NEXT_PUBLIC_LEGAL_INDEXED=on at build, sign-off record in
 * docs/launch/legal-signoff-record.md) is flipped. The apex serves marketing
 * only: /store/** 301s to the store host, which publishes its own store sitemap.
 */
const apexRoutes = ["", "/software", "/about", "/contact"] as const;

function hostOf(value: string | null | undefined): string {
  const hostname = (value ?? "").split(":")[0] ?? "";
  return hostname.toLowerCase().replace(/\.$/, "");
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const requestHeaders = await headers();
  const storeHost = hostOf(requestHeaders.get("host")) === STORE_HOST;
  const base = storeHost ? `https://${STORE_HOST}` : `https://${site.domain}`;

  const entries: MetadataRoute.Sitemap = storeHost
    ? [{ url: `${base}/`, changeFrequency: "weekly", priority: 1 }]
    : apexRoutes.map((route) => ({
        url: `${base}${route === "" ? "/" : route}`,
        changeFrequency: "weekly",
        priority: route === "" ? 1 : 0.7,
      }));

  if (!storeHost && counselApprovedIndexing()) {
    for (const route of COUNSEL_GATED_ROUTES) {
      entries.push({ url: `${base}${route}`, changeFrequency: "monthly", priority: 0.5 });
    }
  }

  if (!storeHost) {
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
