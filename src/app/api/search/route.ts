import { NextResponse, type NextRequest } from "next/server";

import { listCollectionsWithCounts, searchProducts } from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  try {
    const db = await getDb();
    const needle = q.toLowerCase();
    const allCollections = await listCollectionsWithCounts(db, { onlyVisibleDepartments: true });
    const collections = allCollections
      .filter((collection) =>
        needle
          ? `${collection.title} ${collection.handle} ${collection.description}`
              .toLowerCase()
              .includes(needle)
          : true,
      )
      .slice(0, 8);
    const products = q.length >= 2 ? (await searchProducts(db, q)).slice(0, 8) : [];

    return NextResponse.json({
      query: q,
      products: products.map((product) => ({
        id: product.id,
        title: product.title,
        handle: product.handle,
        brand: product.brand,
        price_cents: product.min_price_cents,
        stock_total: product.stock_total ?? 0,
      })),
      collections: collections.map((collection) => ({
        id: collection.id,
        title: collection.title,
        handle: collection.handle,
        product_count: collection.product_count,
      })),
    });
  } catch {
    return NextResponse.json({ query: q, products: [], collections: [] });
  }
}
