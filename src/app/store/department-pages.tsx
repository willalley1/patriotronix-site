import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductCard } from "@/components/store/ProductCard";
import styles from "@/components/store/store.module.css";
import {
  COLLECTION_PAGE_SIZE,
  COLLECTION_SORTS,
  parseCollectionSort,
  queryCollectionProducts,
  listActiveProductsInDepartment,
  type CollectionSort,
} from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";
import {
  departmentCollectionPath,
  departmentPath,
  getVisibleCollectionInDepartment,
  getVisibleDepartmentByHandle,
  listVisibleCollectionsInDepartment,
} from "@/lib/store/departments";
import { centsToInput, parsePriceToCents } from "@/lib/store/money";
import { storeUrl } from "@/lib/store/urls";
import p from "@/styles/pages.module.css";

/**
 * Shared rendering for the department routes (docs/store-departments.md §1):
 *   /store/{department}                  (primary; the store host root rewrites here)
 *   /store/{department}/{collection}     (primary)
 *   /store/departments/{department}      (alias, same page)
 *   /store/departments/{department}/{collection} (alias, same page)
 * Canonicals are the primary paths on the store host (src/lib/store/urls.ts).
 */

export async function departmentMetadata(departmentHandle: string): Promise<Metadata> {
  try {
    const db = await getDb();
    const department = await getVisibleDepartmentByHandle(db, departmentHandle);
    if (!department) {
      return { title: "Department not found" };
    }
    const canonical = storeUrl(departmentPath(department.handle));
    return {
      title: department.title,
      description: department.description.trim() || undefined,
      alternates: { canonical },
      openGraph: {
        title: `${department.title} · Patriotronix Store`,
        description: department.description.trim() || undefined,
        url: canonical,
        images: [
          {
            url: "/opengraph-image",
            width: 1200,
            height: 630,
            alt: `${department.title} · Patriotronix Store`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${department.title} · Patriotronix Store`,
        description: department.description.trim() || undefined,
        images: ["/twitter-image"],
      },
    };
  } catch {
    return { title: "Department" };
  }
}

export async function departmentCollectionMetadata(
  departmentHandle: string,
  collectionHandle: string,
): Promise<Metadata> {
  try {
    const db = await getDb();
    const resolved = await getVisibleCollectionInDepartment(db, departmentHandle, collectionHandle);
    if (!resolved) {
      return { title: "Collection not found" };
    }
    const { department, collection } = resolved;
    const canonical = storeUrl(departmentCollectionPath(department.handle, collection.handle));
    return {
      title: collection.title,
      description: collection.description.trim() || undefined,
      alternates: { canonical },
      openGraph: {
        title: `${collection.title} · Patriotronix Store`,
        description: collection.description.trim() || undefined,
        url: canonical,
        images: [
          {
            url: "/opengraph-image",
            width: 1200,
            height: 630,
            alt: `${collection.title} · Patriotronix Store`,
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${collection.title} · Patriotronix Store`,
        description: collection.description.trim() || undefined,
        images: ["/twitter-image"],
      },
    };
  } catch {
    return { title: "Collection" };
  }
}

export async function DepartmentPageView({ departmentHandle }: { departmentHandle: string }) {
  const db = await getDb();
  const department = await getVisibleDepartmentByHandle(db, departmentHandle);
  if (!department) {
    notFound();
  }
  const [collections, products] = await Promise.all([
    listVisibleCollectionsInDepartment(db, department.id),
    listActiveProductsInDepartment(db, department.handle, 24, { inStockOnly: true }),
  ]);

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/store">Store</Link>
              </li>
              <li aria-current="page">{department.title}</li>
            </ol>
          </nav>
          <p className={p.kicker}>DEPARTMENT</p>
          <h1 className={p.h1}>{department.title}</h1>
          {department.description.trim() ? <p className={p.lede}>{department.description}</p> : null}
        </div>
      </header>

      <section className={styles.page} aria-label={`Collections in ${department.title}`}>
        <div className="container">
          <h2 className={styles.sectionHead}>Collections</h2>
          {collections.length === 0 ? (
            <div className={styles.emptyState}>
              <h3 className={styles.emptyTitle}>No stocked collections listed yet.</h3>
              <p className={styles.emptyText}>
                Collections appear here when they hold an active listing.
              </p>
            </div>
          ) : (
            <div className={styles.collectionGrid}>
              {collections.map((collection, index) => (
                <Link
                  key={collection.id}
                  className={styles.collectionCard}
                  href={departmentCollectionPath(department.handle, collection.handle)}
                >
                  <span className={styles.collectionIndex}>
                    {String(index + 1).padStart(2, "0")} · COLLECTION
                  </span>
                  <span className={styles.collectionTitle}>{collection.title}</span>
                  {collection.description.trim() ? (
                    <span className={styles.collectionText}>{collection.description}</span>
                  ) : null}
                  <span className={styles.collectionMeta}>
                    {collection.product_count}{" "}
                    {collection.product_count === 1 ? "product" : "products"} listed
                  </span>
                  <span className={styles.collectionCta}>
                    Browse collection <span aria-hidden="true">→</span>
                  </span>
                </Link>
              ))}
            </div>
          )}

          <h2 className={styles.sectionHead}>Featured in {department.title}</h2>
          {products.length === 0 ? (
            <div className={styles.emptyState}>
              <h3 className={styles.emptyTitle}>Nothing in stock in this department right now.</h3>
              <p className={styles.emptyText}>
                Featured slots only carry products with stock on hand. Browse a collection above
                for every listing, sold out included, with its notify option.
              </p>
            </div>
          ) : (
            <div className={styles.productGrid}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} featured />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

type CollectionFilterState = {
  brand: string;
  min: string;
  max: string;
  stock: boolean;
  sort: CollectionSort;
  page: number;
};

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

export async function DepartmentCollectionPageView({
  departmentHandle,
  collectionHandle,
  searchParams,
}: {
  departmentHandle: string;
  collectionHandle: string;
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const db = await getDb();
  const resolved = await getVisibleCollectionInDepartment(db, departmentHandle, collectionHandle);
  if (!resolved) {
    notFound();
  }
  const { department, collection } = resolved;

  const brand = firstValue(searchParams.brand).trim();
  const minRaw = firstValue(searchParams.min).trim();
  const maxRaw = firstValue(searchParams.max).trim();
  const inStock = firstValue(searchParams.stock) === "1";
  const sort = parseCollectionSort(firstValue(searchParams.sort));
  const pageRaw = Number.parseInt(firstValue(searchParams.page), 10);
  const requestedPage = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const minPriceCents = minRaw ? parsePriceToCents(minRaw) : null;
  const maxPriceCents = maxRaw ? parsePriceToCents(maxRaw) : null;

  const [result, collections] = await Promise.all([
    queryCollectionProducts(db, collection.handle, {
      brand: brand || undefined,
      minPriceCents,
      maxPriceCents,
      inStock,
      sort,
      page: requestedPage,
      perPage: COLLECTION_PAGE_SIZE,
      departmentHandle: department.handle,
    }),
    listVisibleCollectionsInDepartment(db, department.id),
  ]);

  if (!result.collection) {
    notFound();
  }
  const { products, total, page, pageCount, brands, priceFloorCents, priceCeilCents } = result;
  const basePath = departmentCollectionPath(department.handle, collection.handle);

  const state: CollectionFilterState = {
    brand,
    min: minRaw,
    max: maxRaw,
    stock: inStock,
    sort,
    page,
  };
  const hasFilters = Boolean(brand || minRaw || maxRaw || inStock);
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index + 1).filter(
    (number) =>
      pageCount <= 7 || Math.abs(number - page) <= 2 || number === 1 || number === pageCount,
  );

  function buildHref(overrides: Partial<CollectionFilterState> = {}): string {
    const next = { ...state, ...overrides };
    const params = new URLSearchParams();
    if (next.brand) params.set("brand", next.brand);
    if (next.min) params.set("min", next.min);
    if (next.max) params.set("max", next.max);
    if (next.stock) params.set("stock", "1");
    if (next.sort !== "featured") params.set("sort", next.sort);
    if (next.page > 1) params.set("page", String(next.page));
    const query = params.toString();
    return `${basePath}${query ? `?${query}` : ""}`;
  }

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/store">Store</Link>
              </li>
              <li>
                <Link href={departmentPath(department.handle)}>{department.title}</Link>
              </li>
              <li aria-current="page">{collection.title}</li>
            </ol>
          </nav>
          <p className={p.kicker}>COLLECTION</p>
          <h1 className={p.h1}>{collection.title}</h1>
          {collection.description.trim() ? (
            <p className={p.lede}>{collection.description}</p>
          ) : null}

          {collections.length > 0 ? (
            <ul className={styles.collectionNav} aria-label="Collections">
              {collections.map((item) => (
                <li key={item.id}>
                  <Link
                    href={departmentCollectionPath(department.handle, item.handle)}
                    aria-current={item.handle === collection.handle ? "page" : undefined}
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>

      <section className={styles.page} aria-label={`Products in ${collection.title}`}>
        <div className="container">
          <h2 className={styles.sectionHead}>In this collection</h2>

          <form
            className={styles.filterPanel}
            action={basePath}
            method="get"
            aria-label="Filter and sort products"
          >
            <div className={styles.filterGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="filter-brand">
                  Brand
                </label>
                <select
                  id="filter-brand"
                  name="brand"
                  className={styles.input}
                  defaultValue={brand}
                >
                  <option value="">All brands</option>
                  {brands.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="filter-min">
                  Min price (USD)
                </label>
                <input
                  id="filter-min"
                  name="min"
                  className={styles.input}
                  inputMode="decimal"
                  placeholder={priceFloorCents !== null ? centsToInput(priceFloorCents) : "0.00"}
                  defaultValue={minRaw}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="filter-max">
                  Max price (USD)
                </label>
                <input
                  id="filter-max"
                  name="max"
                  className={styles.input}
                  inputMode="decimal"
                  placeholder={priceCeilCents !== null ? centsToInput(priceCeilCents) : "0.00"}
                  defaultValue={maxRaw}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="filter-sort">
                  Sort
                </label>
                <select id="filter-sort" name="sort" className={styles.input} defaultValue={sort}>
                  {COLLECTION_SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className={`${styles.field} ${styles.filterCheck}`}>
                <label className={styles.checkRow} htmlFor="filter-stock">
                  <input
                    id="filter-stock"
                    type="checkbox"
                    name="stock"
                    value="1"
                    defaultChecked={inStock}
                  />
                  <span>In stock only</span>
                </label>
              </div>
            </div>
            <div className={styles.filterActions}>
              <button type="submit" className="btn btnPrimary">
                Apply filters
              </button>
              {hasFilters || sort !== "featured" || page > 1 ? (
                <Link href={basePath} className="btn">
                  Clear all
                </Link>
              ) : null}
              <p className={styles.helpText}>Filters and page are kept in the URL to share.</p>
            </div>
          </form>

          <p className={styles.resultCount} role="status">
            {total} {total === 1 ? "product" : "products"}
            {hasFilters ? " matching these filters" : ""}
            {pageCount > 1 ? ` · page ${page} of ${pageCount}` : ""}
          </p>

          {products.length === 0 ? (
            <div className={styles.emptyState}>
              <h3 className={styles.emptyTitle}>
                {hasFilters
                  ? "No products match these filters."
                  : "No products are listed in this collection yet."}
              </h3>
              <p className={styles.emptyText}>
                {hasFilters
                  ? "Try a wider price range, another brand, or clear the filters to see everything on this shelf."
                  : "This shelf has no active listings yet. Products will appear here when they are entered with prices and stock."}
              </p>
              <p className={p.note}>
                {hasFilters ? (
                  <Link href={basePath}>Clear filters</Link>
                ) : (
                  <Link href={departmentPath(department.handle)}>
                    Back to {department.title}
                  </Link>
                )}
              </p>
            </div>
          ) : (
            <div className={styles.productGrid}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {pageCount > 1 ? (
            <nav className={styles.pagination} aria-label="Product pages">
              {page > 1 ? (
                <Link
                  className={styles.pageLink}
                  href={buildHref({ page: page - 1 })}
                  rel="prev"
                >
                  ← Previous
                </Link>
              ) : (
                <span className={`${styles.pageLink} ${styles.pageDisabled}`} aria-disabled="true">
                  ← Previous
                </span>
              )}
              <ol className={styles.pageList}>
                {pageNumbers.map((number, index) => (
                  <li key={number}>
                    {index > 0 && number - (pageNumbers[index - 1] ?? 0) > 1 ? (
                      <span className={styles.pageGap} aria-hidden="true">
                        …
                      </span>
                    ) : null}
                    {number === page ? (
                      <span className={styles.pageCurrent} aria-current="page">
                        {number}
                      </span>
                    ) : (
                      <Link
                        className={styles.pageLink}
                        href={buildHref({ page: number })}
                        aria-label={`Page ${number}`}
                      >
                        {number}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
              {page < pageCount ? (
                <Link className={styles.pageLink} href={buildHref({ page: page + 1 })} rel="next">
                  Next →
                </Link>
              ) : (
                <span className={`${styles.pageLink} ${styles.pageDisabled}`} aria-disabled="true">
                  Next →
                </span>
              )}
            </nav>
          ) : null}
        </div>
      </section>
    </>
  );
}
