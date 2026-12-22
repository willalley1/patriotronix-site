import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { ProductCard } from "@/components/store/ProductCard";
import styles from "@/components/store/store.module.css";
import { getDb } from "@/lib/store/db";
import { searchProducts } from "@/lib/store/catalog";
import { storeUrl } from "@/lib/store/urls";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Search",
  description: "Search active Patriotronix store listings by title, brand or description.",
  robots: { index: false, follow: true },
  alternates: { canonical: storeUrl("/store/search") },
};

type SearchPageProps = {
  searchParams: Promise<{ q?: string }>;
};

const MIN_QUERY_LENGTH = 2;

export default async function SearchPage({ searchParams }: SearchPageProps) {
  await connection();

  const rawQueryValue: unknown = (await searchParams).q;
  const query = typeof rawQueryValue === "string" ? rawQueryValue : "";
  const trimmedQuery = query.trim();
  const isTooShort = trimmedQuery.length > 0 && trimmedQuery.length < MIN_QUERY_LENGTH;

  const db = await getDb();
  const results =
    trimmedQuery.length >= MIN_QUERY_LENGTH ? await searchProducts(db, trimmedQuery) : [];

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${styles.narrow}`}>
          <p className={p.kicker}>STORE / SEARCH</p>
          <h1 className={p.h1}>Search the store.</h1>
          <p className={p.lede}>
            Searches active listings by title, brand and description. A term with at least two
            characters is needed; nothing is guessed from a single letter.
          </p>

          <form className={styles.searchForm} action="/store/search" method="get" role="search">
            <div className={`${styles.field} ${styles.searchField}`}>
              <label className={styles.label} htmlFor="store-search-q">
                Search products
              </label>
              <input
                className={styles.input}
                id="store-search-q"
                name="q"
                type="search"
                defaultValue={query}
                autoComplete="off"
                required
              />
            </div>
            <button className="btn btnPrimary" type="submit">
              Search
            </button>
          </form>

          {query ? (
            <p className={`${p.note} ${styles.searchClear}`}>
              <Link href="/store/search">Clear search</Link>
            </p>
          ) : null}
        </div>
      </header>

      <section className={styles.page} aria-label="Search results">
        <div className="container">
          {trimmedQuery.length === 0 ? (
            <div className={styles.emptyState}>
              <h2 className={styles.emptyTitle}>Enter a search term</h2>
              <p className={styles.emptyText}>
                Try a product name, a brand, or a word from a listing description. You can also{" "}
                <Link href="/store">browse the collections</Link>.
              </p>
            </div>
          ) : isTooShort ? (
            <div className={styles.emptyState}>
              <h2 className={styles.emptyTitle}>Search term is too short</h2>
              <p className={styles.emptyText}>
                Searches need at least {MIN_QUERY_LENGTH} characters. Add another character and try
                again.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className={styles.emptyState}>
              <h2 className={styles.emptyTitle}>No products match “{trimmedQuery}”.</h2>
              <p className={styles.emptyText}>
                No active listing has that text in its title, brand or description. Check the
                spelling, try a shorter word, or <Link href="/store">browse the collections</Link>.
              </p>
            </div>
          ) : (
            <>
              <p className={styles.resultCount} role="status">
                {results.length} {results.length === 1 ? "result" : "results"} for “
                {trimmedQuery}”
              </p>
              <div className={styles.productGrid}>
                {results.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
