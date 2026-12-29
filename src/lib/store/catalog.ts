import { attachAvailability } from "./availability";
import { allRows, firstRow, likePattern } from "./db";
import { getDepartmentById } from "./departments";
import type {
  BundleComponentRow,
  CollectionRow,
  MediaRow,
  ProductCard,
  ProductRow,
  ProductStatus,
  ProductWithRelations,
  VariantRow,
} from "./types";

export type { ProductCard };

export type SpecEntry = { name: string; value: string };

export function parseSpecs(json: string): SpecEntry[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter(
        (entry): entry is { name: string; value?: unknown } =>
          typeof entry === "object" &&
          entry !== null &&
          typeof (entry as { name?: unknown }).name === "string",
      )
      .map((entry) => ({
        name: entry.name,
        value: typeof entry.value === "string" ? entry.value : String(entry.value ?? ""),
      }));
  } catch {
    return [];
  }
}

export function specsToJson(entries: SpecEntry[]): string {
  return JSON.stringify(
    entries
      .map((entry) => ({ name: entry.name.trim(), value: entry.value.trim() }))
      .filter((entry) => entry.name !== ""),
  );
}

/** Point R2 media at the /media route. Returns null for empty keys. */
export function mediaUrl(key: string | null): string | null {
  if (!key) {
    return null;
  }
  return `/media/${key.split("/").map(encodeURIComponent).join("/")}`;
}

const CARD_SELECT = `
  SELECT p.id, p.handle, p.title, p.brand, p.description, p.status, p.featured, p.updated_at,
         (SELECT m.r2_key FROM media m WHERE m.product_id = p.id ORDER BY m.sort, m.created_at LIMIT 1) AS image_key,
         (SELECT m.alt FROM media m WHERE m.product_id = p.id ORDER BY m.sort, m.created_at LIMIT 1) AS image_alt
  FROM products p
`;

/** Add live variant prices and stock availability to a set of product cards. */
export async function enrichProductCards(
  db: D1Database,
  cards: ProductCard[],
): Promise<ProductCard[]> {
  if (cards.length === 0) {
    return cards;
  }
  const ids = cards.map((card) => card.id);
  const placeholders = ids.map(() => "?").join(", ");
  const variants = await allRows<{
    id: string;
    product_id: string;
    price_cents: number;
    stock: number;
    active: number;
  }>(
    db
      .prepare(
        `SELECT id, product_id, price_cents, stock, active
         FROM variants
         WHERE product_id IN (${placeholders}) AND active = 1
         ORDER BY sort, title`,
      )
      .bind(...ids),
  );
  const withAvailability = await attachAvailability(db, variants);
  const byProduct = new Map<
    string,
    Array<{ price_cents: number; available: number; active: number }>
  >();
  for (const variant of withAvailability) {
    const list = byProduct.get(variant.product_id) ?? [];
    list.push({
      price_cents: variant.price_cents,
      available: variant.available,
      active: variant.active,
    });
    byProduct.set(variant.product_id, list);
  }

  return cards.map((card) => {
    const rows = byProduct.get(card.id) ?? [];
    const prices = rows.map((row) => row.price_cents);
    return {
      ...card,
      image_key: card.image_key ?? null,
      image_alt: card.image_alt ?? null,
      min_price_cents: prices.length > 0 ? Math.min(...prices) : null,
      stock_total: rows.reduce((sum, row) => sum + (row.active === 1 ? row.available : 0), 0),
      variant_prices: prices,
    };
  });
}

export async function listCollections(db: D1Database): Promise<CollectionRow[]> {
  return allRows<CollectionRow>(
    db.prepare("SELECT * FROM collections ORDER BY sort ASC, title ASC"),
  );
}

export type CollectionWithCount = CollectionRow & { product_count: number };

/**
 * Department scoping for the catalogue reads. The default (no options) is the
 * pre-department behaviour — every active product and collection — so the
 * existing sitemap and storefront callers are unchanged until their lane
 * opts in. Storefront department pages pass a department and
 * `onlyVisibleDepartments` ("show only what can be bought": the department
 * must be active and hold an active product).
 */
export type DepartmentFilterOptions = {
  departmentId?: string;
  departmentHandle?: string;
  collectionHandle?: string;
  onlyVisibleDepartments?: boolean;
};

export type ListCollectionsOptions = Omit<DepartmentFilterOptions, "collectionHandle">;

const VISIBLE_DEPARTMENT_CONDITION = `
  EXISTS (
    SELECT 1
    FROM product_collections vpc
    JOIN collections vc ON vc.id = vpc.collection_id
    JOIN departments vd ON vd.id = vc.department_id
    WHERE vpc.product_id = p.id
      AND vd.status = 'active'
      AND (SELECT COUNT(DISTINCT pc2.product_id)
           FROM collections c2
           JOIN product_collections pc2 ON pc2.collection_id = c2.id
           JOIN products p2 ON p2.id = pc2.product_id
           WHERE c2.department_id = vd.id AND p2.status = 'active') > 0)`;

function productDepartmentConditions(
  options: DepartmentFilterOptions,
): { clauses: string[]; params: unknown[] } {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.collectionHandle) {
    clauses.push(
      `EXISTS (SELECT 1 FROM product_collections pc
               JOIN collections c ON c.id = pc.collection_id
               WHERE pc.product_id = p.id AND c.handle = ?)`,
    );
    params.push(options.collectionHandle);
  }
  if (options.departmentId) {
    clauses.push(
      `EXISTS (SELECT 1 FROM product_collections pc
               JOIN collections c ON c.id = pc.collection_id
               WHERE pc.product_id = p.id AND c.department_id = ?)`,
    );
    params.push(options.departmentId);
  }
  if (options.departmentHandle) {
    clauses.push(
      `EXISTS (SELECT 1 FROM product_collections pc
               JOIN collections c ON c.id = pc.collection_id
               JOIN departments d ON d.id = c.department_id
               WHERE pc.product_id = p.id AND d.handle = ?)`,
    );
    params.push(options.departmentHandle);
  }
  if (options.onlyVisibleDepartments) {
    clauses.push(VISIBLE_DEPARTMENT_CONDITION);
  }
  return { clauses, params };
}

export async function listCollectionsWithCounts(
  db: D1Database,
  options: ListCollectionsOptions = {},
): Promise<CollectionWithCount[]> {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (options.departmentId) {
    clauses.push("c.department_id = ?");
    params.push(options.departmentId);
  }
  if (options.departmentHandle) {
    clauses.push("c.department_id = (SELECT id FROM departments WHERE handle = ?)");
    params.push(options.departmentHandle);
  }
  if (options.onlyVisibleDepartments) {
    clauses.push(
      `c.department_id IN (
         SELECT d.id FROM departments d
         WHERE d.status = 'active'
           AND (SELECT COUNT(DISTINCT pc2.product_id)
                FROM collections c2
                JOIN product_collections pc2 ON pc2.collection_id = c2.id
                JOIN products p2 ON p2.id = pc2.product_id
                WHERE c2.department_id = d.id AND p2.status = 'active') > 0)`,
    );
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  return allRows<CollectionWithCount>(
    db
      .prepare(
        `SELECT c.*,
                (SELECT COUNT(DISTINCT pc.product_id)
                 FROM product_collections pc
                 JOIN products p ON p.id = pc.product_id
                 WHERE pc.collection_id = c.id AND p.status = 'active') AS product_count
         FROM collections c
         ${where}
         ORDER BY c.sort ASC, c.title ASC`,
      )
      .bind(...params),
  );
}

export type ListActiveProductsOptions = DepartmentFilterOptions & {
  /**
   * Featured shelves opt in: only products with stock on hand are returned,
   * backfilled past sold-out listings so the shelf still fills to `limit`.
   * Default off — sitemap/search callers keep seeing every active product.
   */
  inStockOnly?: boolean;
};

/** In-stock cards only, in shelf order, capped at `limit`. Pure; tested. */
export function selectInStockCards(cards: ProductCard[], limit: number): ProductCard[] {
  return cards.filter((card) => (card.stock_total ?? 0) > 0).slice(0, Math.max(0, limit));
}

/**
 * Supplier names that were imported into the brand field. They are the
 * supplier of record (still shown as such on product pages), not a customer
 * brand, so featured cards suppress them.
 */
const SUPPLIER_BRAND_NAMES = new Set([
  "cj dropshipping",
  "cjdropshipping",
  "printify",
  "printful",
  "prodigi",
  "mouser",
]);

/** Brand line for a featured card: "" when the brand is really a supplier. */
export function featuredCardBrand(brand: string): string {
  const trimmed = brand.trim();
  return SUPPLIER_BRAND_NAMES.has(trimmed.toLowerCase()) ? "" : trimmed;
}

export async function listActiveProducts(
  db: D1Database,
  limit = 24,
  options: ListActiveProductsOptions = {},
): Promise<ProductCard[]> {
  const { clauses, params } = productDepartmentConditions(options);
  const where = clauses.length > 0 ? `AND ${clauses.join(" AND ")}` : "";
  // Stock is computed by enrichProductCards after selection (same pattern as
  // collection browse's inStock filter), so an in-stock shelf must read past
  // sold-out listings before capping — no LIMIT until after the filter.
  const limitClause = options.inStockOnly ? "" : "LIMIT ?";
  const bindParams = options.inStockOnly ? params : [...params, limit];
  const cards = await allRows<ProductCard>(
    db
      .prepare(
        `${CARD_SELECT}
         WHERE p.status = 'active' ${where}
         ORDER BY p.featured DESC, p.updated_at DESC, p.title ASC
         ${limitClause}`,
      )
      .bind(...bindParams),
  );
  const enriched = await enrichProductCards(db, cards);
  return options.inStockOnly ? selectInStockCards(enriched, limit) : enriched;
}

/** Active products in one department, for its page's featured shelf. */
export async function listActiveProductsInDepartment(
  db: D1Database,
  departmentHandle: string,
  limit = 24,
  options: Pick<ListActiveProductsOptions, "inStockOnly"> = {},
): Promise<ProductCard[]> {
  return listActiveProducts(db, limit, { departmentHandle, ...options });
}

export async function countActiveProducts(
  db: D1Database,
  options: DepartmentFilterOptions = {},
): Promise<number> {
  const { clauses, params } = productDepartmentConditions(options);
  const where = clauses.length > 0 ? `AND ${clauses.join(" AND ")}` : "";
  const row = await firstRow<{ c: number }>(
    db
      .prepare(`SELECT COUNT(*) AS c FROM products p WHERE p.status = 'active' ${where}`)
      .bind(...params),
  );
  return row?.c ?? 0;
}

export type CollectionSort = "featured" | "newest" | "price-asc" | "price-desc";

export const COLLECTION_SORTS: ReadonlyArray<{ value: CollectionSort; label: string }> = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

export function parseCollectionSort(raw: string | undefined): CollectionSort {
  return raw === "newest" || raw === "price-asc" || raw === "price-desc" ? raw : "featured";
}

export const COLLECTION_PAGE_SIZE = 24;

export type CollectionQueryOptions = {
  brand?: string;
  minPriceCents?: number | null;
  maxPriceCents?: number | null;
  inStock?: boolean;
  sort?: CollectionSort;
  page?: number;
  perPage?: number;
  /**
   * When set (the /{department}/{collection} pages), the collection must
   * belong to that department; a mismatch resolves as "no collection" so
   * the caller 404s instead of serving another department's shelf.
   */
  departmentHandle?: string;
};

export type CollectionQueryResult = {
  collection: CollectionRow | null;
  products: ProductCard[];
  total: number;
  page: number;
  pageCount: number;
  brands: string[];
  priceFloorCents: number | null;
  priceCeilCents: number | null;
};

/**
 * Server-side collection browse: brand, price and in-stock filters, sorting
 * and 24-per-page pagination. Everything comes from URL parameters so the
 * view is shareable and needs no client JavaScript.
 */
export async function queryCollectionProducts(
  db: D1Database,
  handle: string,
  options: CollectionQueryOptions = {},
): Promise<CollectionQueryResult> {
  const collection = await firstRow<CollectionRow>(
    db.prepare("SELECT * FROM collections WHERE handle = ?").bind(handle),
  );
  const emptyResult: CollectionQueryResult = {
    collection: null,
    products: [],
    total: 0,
    page: 1,
    pageCount: 1,
    brands: [],
    priceFloorCents: null,
    priceCeilCents: null,
  };
  if (!collection) {
    return emptyResult;
  }
  if (options.departmentHandle) {
    const department = collection.department_id
      ? await getDepartmentById(db, collection.department_id)
      : null;
    if (!department || department.handle !== options.departmentHandle) {
      return emptyResult;
    }
  }

  const cards = await enrichProductCards(
    db,
    await allRows<ProductCard>(
      db
        .prepare(
          `${CARD_SELECT}
           JOIN product_collections pc ON pc.product_id = p.id
           WHERE pc.collection_id = ? AND p.status = 'active'
           ORDER BY p.featured DESC, p.updated_at DESC, p.title ASC`,
        )
        .bind(collection.id),
    ),
  );

  const brands = [
    ...new Set(cards.map((card) => card.brand.trim()).filter((brand) => brand !== "")),
  ].sort((a, b) => a.localeCompare(b));
  const allPrices = cards.flatMap((card) => card.variant_prices ?? []);
  const priceFloorCents = allPrices.length > 0 ? Math.min(...allPrices) : null;
  const priceCeilCents = allPrices.length > 0 ? Math.max(...allPrices) : null;

  const brandFilter = options.brand?.trim().toLowerCase() ?? "";
  const min = options.minPriceCents ?? null;
  const max = options.maxPriceCents ?? null;
  const inStock = options.inStock === true;

  let filtered = cards.filter((card) => {
    if (brandFilter && card.brand.trim().toLowerCase() !== brandFilter) {
      return false;
    }
    if (min !== null || max !== null) {
      const prices = card.variant_prices ?? [];
      const matches = prices.some(
        (price) => (min === null || price >= min) && (max === null || price <= max),
      );
      if (!matches) {
        return false;
      }
    }
    if (inStock && (card.stock_total ?? 0) <= 0) {
      return false;
    }
    return true;
  });

  const sort = options.sort ?? "featured";
  filtered = [...filtered].sort((a, b) => {
    if (sort === "newest") {
      return b.updated_at - a.updated_at || a.title.localeCompare(b.title);
    }
    if (sort === "price-asc" || sort === "price-desc") {
      const aPrice = a.min_price_cents;
      const bPrice = b.min_price_cents;
      if (aPrice === null && bPrice === null) {
        return a.title.localeCompare(b.title);
      }
      if (aPrice === null) {
        return 1;
      }
      if (bPrice === null) {
        return -1;
      }
      return sort === "price-asc" ? aPrice - bPrice : bPrice - aPrice;
    }
    return (
      b.featured - a.featured ||
      b.updated_at - a.updated_at ||
      a.title.localeCompare(b.title)
    );
  });

  const perPage = Math.max(1, Math.min(options.perPage ?? COLLECTION_PAGE_SIZE, 96));
  const total = filtered.length;
  const pageCount = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(Math.trunc(options.page ?? 1) || 1, 1), pageCount);
  const start = (page - 1) * perPage;

  return {
    collection,
    products: filtered.slice(start, start + perPage),
    total,
    page,
    pageCount,
    brands,
    priceFloorCents,
    priceCeilCents,
  };
}

export async function listProductsInCollection(
  db: D1Database,
  handle: string,
): Promise<{ collection: CollectionRow | null; products: ProductCard[] }> {
  const result = await queryCollectionProducts(db, handle);
  return { collection: result.collection, products: result.products };
}

export async function searchProducts(db: D1Database, query: string): Promise<ProductCard[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }
  const pattern = likePattern(trimmed);
  const cards = await allRows<ProductCard>(
    db
      .prepare(
        `${CARD_SELECT}
         WHERE p.status = 'active'
           AND (p.title LIKE ? ESCAPE '\\' OR p.brand LIKE ? ESCAPE '\\'
             OR p.description LIKE ? ESCAPE '\\' OR p.handle LIKE ? ESCAPE '\\')
         ORDER BY p.featured DESC, p.updated_at DESC, p.title ASC
         LIMIT 48`,
      )
      .bind(pattern, pattern, pattern, pattern),
  );
  return enrichProductCards(db, cards);
}

export async function listAllProductsAdmin(db: D1Database): Promise<ProductCard[]> {
  const cards = await allRows<ProductCard>(
    db
      .prepare(
        `${CARD_SELECT}
         ORDER BY p.updated_at DESC, p.title ASC
         LIMIT 200`,
      ),
  );
  return enrichProductCards(db, cards);
}

export type ComponentChoice = {
  id: string;
  sku: string;
  title: string;
  product_title: string;
  stock: number;
  active: number;
};

export async function listComponentChoices(db: D1Database): Promise<ComponentChoice[]> {
  return allRows<ComponentChoice>(
    db.prepare(
      `SELECT v.id, v.sku, v.title, v.stock, v.active, p.title AS product_title
       FROM variants v
       JOIN products p ON p.id = v.product_id
       WHERE p.status <> 'archived'
       ORDER BY p.title ASC, v.sort ASC, v.title ASC
       LIMIT 500`,
    ),
  );
}

async function attachRelations(
  db: D1Database,
  product: ProductRow,
): Promise<ProductWithRelations> {
  const [variants, media, collections] = await Promise.all([
    allRows<VariantRow>(
      db
        .prepare(
          `SELECT v.*, s.name AS supplier_name
           FROM variants v
           LEFT JOIN suppliers s ON s.id = v.supplier_id
           WHERE v.product_id = ?
           ORDER BY v.sort ASC, v.title ASC`,
        )
        .bind(product.id),
    ),
    allRows<MediaRow>(
      db
        .prepare("SELECT * FROM media WHERE product_id = ? ORDER BY sort ASC, created_at ASC")
        .bind(product.id),
    ),
    allRows<CollectionRow>(
      db
        .prepare(
          `SELECT c.* FROM collections c
           JOIN product_collections pc ON pc.collection_id = c.id
           WHERE pc.product_id = ? ORDER BY c.sort ASC, c.title ASC`,
        )
        .bind(product.id),
    ),
  ]);

  if (variants.length > 0) {
    const ids = variants.map((variant) => variant.id);
    const placeholders = ids.map(() => "?").join(", ");
    const bundleRows = await allRows<BundleComponentRow>(
      db
        .prepare(
          `SELECT bi.bundle_variant_id, bi.component_variant_id, bi.qty,
                  cv.sku AS component_sku, cv.title AS component_title,
                  cv.stock AS component_stock, cv.active AS component_active,
                  cp.title AS component_product_title
           FROM bundle_items bi
           JOIN variants cv ON cv.id = bi.component_variant_id
           JOIN products cp ON cp.id = cv.product_id
           WHERE bi.bundle_variant_id IN (${placeholders})
           ORDER BY cp.title ASC, cv.title ASC`,
        )
        .bind(...ids),
    );
    const byVariant = new Map<string, BundleComponentRow[]>();
    for (const row of bundleRows) {
      const list = byVariant.get(row.bundle_variant_id) ?? [];
      list.push(row);
      byVariant.set(row.bundle_variant_id, list);
    }
    for (const variant of variants) {
      variant.bundle_components = byVariant.get(variant.id) ?? [];
    }
  }

  return { ...product, variants, media, collections };
}

export async function getProductByHandle(
  db: D1Database,
  handle: string,
): Promise<ProductWithRelations | null> {
  const product = await firstRow<ProductRow>(
    db.prepare("SELECT * FROM products WHERE handle = ? AND status = 'active'").bind(handle),
  );
  return product ? attachRelations(db, product) : null;
}

export async function getProductById(
  db: D1Database,
  id: string,
): Promise<ProductWithRelations | null> {
  const product = await firstRow<ProductRow>(
    db.prepare("SELECT * FROM products WHERE id = ?").bind(id),
  );
  return product ? attachRelations(db, product) : null;
}

export async function countProductsByStatus(
  db: D1Database,
): Promise<Record<ProductStatus | "all", number>> {
  const { results } = await db
    .prepare("SELECT status, COUNT(*) AS count FROM products GROUP BY status")
    .all<{ status: ProductStatus; count: number }>();
  const counts: Record<ProductStatus | "all", number> = {
    all: 0,
    draft: 0,
    active: 0,
    archived: 0,
  };
  for (const row of results ?? []) {
    counts[row.status] = row.count;
    counts.all += row.count;
  }
  return counts;
}
