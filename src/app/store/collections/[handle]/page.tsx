import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { ProductCard } from "@/components/store/ProductCard";
import styles from "@/components/store/store.module.css";
import {
  COLLECTION_PAGE_SIZE,
  COLLECTION_SORTS,
  listCollectionsWithCounts,
  parseCollectionSort,
  queryCollectionProducts,
  type CollectionSort,
} from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";
import {
  departmentCollectionPath,
  departmentPath,
  resolveCollectionDepartment,
} from "@/lib/store/departments";
import { centsToInput, parsePriceToCents } from "@/lib/store/money";
import { storeUrl } from "@/lib/store/urls";
import p from "@/styles/pages.module.css";

type CollectionPageProps = {
  params: Promise<{ handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

export async function generateMetadata({ params }: CollectionPageProps): Promise<Metadata> {
  const { handle } = await params;

  try {
    const db = await getDb();
    const { collection } = await queryCollectionProducts(db, handle);
    if (!collection) {
      return { title: "Collection not found" };
    }
    const { hidden, department } = await resolveCollectionDepartment(db, collection);
    if (hidden) {
      return { title: "Collection not found" };
    }
    // The department path is the primary URL; this route is the older alias.
    const canonical = storeUrl(
      department
        ? departmentCollectionPath(department.handle, collection.handle)
        : `/store/collections/${collection.handle}`,
    );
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

type FilterState = {
  brand: string;
  min: string;
  max: string;
  stock: boolean;
  sort: CollectionSort;
  page: number;
};

function buildHref(
  handle: string,
  state: FilterState,
  overrides: Partial<FilterState> = {},
): string {
  const next = { ...state, ...overrides };
  const params = new URLSearchParams();
  if (next.brand) {
    params.set("brand", next.brand);
  }
  if (next.min) {
    params.set("min", next.min);
  }
  if (next.max) {
    params.set("max", next.max);
  }
  if (next.stock) {
    params.set("stock", "1");
  }
  if (next.sort !== "featured") {
    params.set("sort", next.sort);
  }
  if (next.page > 1) {
    params.set("page", String(next.page));
  }
  const query = params.toString();
  return `/store/collections/${handle}${query ? `?${query}` : ""}`;
}

export default async function CollectionPage({ params, searchParams }: CollectionPageProps) {
  await connection();

  const { handle } = await params;
  const raw = await searchParams;
  const db = await getDb();

  const brand = firstValue(raw.brand).trim();
  const minRaw = firstValue(raw.min).trim();
  const maxRaw = firstValue(raw.max).trim();
  const inStock = firstValue(raw.stock) === "1";
  const sort = parseCollectionSort(firstValue(raw.sort));
  const pageRaw = Number.parseInt(firstValue(raw.page), 10);
  const requestedPage = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const minPriceCents = minRaw ? parsePriceToCents(minRaw) : null;
  const maxPriceCents = maxRaw ? parsePriceToCents(maxRaw) : null;

  const [result, collections] = await Promise.all([
    queryCollectionProducts(db, handle, {
      brand: brand || undefined,
      minPriceCents,
      maxPriceCents,
      inStock,
      sort,
      page: requestedPage,
      perPage: COLLECTION_PAGE_SIZE,
    }),
    listCollectionsWithCounts(db, { onlyVisibleDepartments: true }),
  ]);

  if (!result.collection) {
    notFound();
  }
  const { collection, products, total, page, pageCount, brands, priceFloorCents, priceCeilCents } =
    result;

  // A collection in a hidden or empty department 404s here too, so this alias
  // cannot show a shelf its own department page refuses to show.
  const { hidden, department: visibleDepartment } = await resolveCollectionDepartment(
    db,
    collection,
  );
  if (hidden) {
    notFound();
  }

  const state: FilterState = {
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

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <nav className={styles.breadcrumbs} aria-label="Breadcrumb">
            <ol>
              <li>
                <Link href="/store">Store</Link>
              </li>
              {visibleDepartment ? (
                <li>
                  <Link href={departmentPath(visibleDepartment.handle)}>
                    {visibleDepartment.title}
                  </Link>
                </li>
              ) : null}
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
                    href={`/store/collections/${item.handle}`}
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
            action={`/store/collections/${collection.handle}`}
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
                  placeholder={
                    priceFloorCents !== null ? centsToInput(priceFloorCents) : "0.00"
                  }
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
                  placeholder={
                    priceCeilCents !== null ? centsToInput(priceCeilCents) : "0.00"
                  }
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
                <Link href={`/store/collections/${collection.handle}`} className="btn">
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
                  <Link href={`/store/collections/${collection.handle}`}>Clear filters</Link>
                ) : (
                  <Link href="/store">Back to the store</Link>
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
                  href={buildHref(collection.handle, state, { page: page - 1 })}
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
                        href={buildHref(collection.handle, state, { page: number })}
                        aria-label={`Page ${number}`}
                      >
                        {number}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
              {page < pageCount ? (
                <Link
                  className={styles.pageLink}
                  href={buildHref(collection.handle, state, { page: page + 1 })}
                  rel="next"
                >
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
