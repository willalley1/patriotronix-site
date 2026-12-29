import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { Section } from "@/components/Section";
import { ProductCard } from "@/components/store/ProductCard";
import styles from "@/components/store/store.module.css";
import { getDb } from "@/lib/store/db";
import { getEnv } from "@/lib/store/env";
import {
  countActiveProducts,
  listActiveProducts,
  listCollectionsWithCounts,
} from "@/lib/store/catalog";
import { departmentPath, listDepartments, listVisibleDepartments } from "@/lib/store/departments";
import { storeUrl } from "@/lib/store/urls";
import { readSettings } from "@/lib/store/settings";
import { stripeConfigured } from "@/lib/store/stripe";
import p from "@/styles/pages.module.css";

export const metadata: Metadata = {
  title: "Store",
  description:
    "Patriotronix store: electronics listed from live stock records, with prices and availability shown as recorded.",
  alternates: { canonical: storeUrl("/store") },
  openGraph: {
    title: "Patriotronix Store",
    description:
      "Electronics listed from live stock records, with prices and availability shown as recorded.",
    url: storeUrl("/store"),
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Patriotronix Store" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Patriotronix Store",
    description:
      "Electronics listed from live stock records, with prices and availability shown as recorded.",
    images: ["/twitter-image"],
  },
};

const promises = [
  {
    title: "Stock as recorded",
    text: "Counts on these pages come from the inventory register at request time. A sold-out variant is marked sold out, not quietly backordered.",
  },
  {
    title: "Datasheets when supplied",
    text: "Where the owner has supplied a datasheet for a listing, it is linked from that product page. Nothing is linked that has not been supplied.",
  },
  {
    title: "No purchase button when sold out",
    text: "Sold-out variants offer a notify option instead of a purchase button. Shipping and tax are calculated at checkout when checkout is open.",
  },
] as const;

export default async function StorePage() {
  await connection();

  const db = await getDb();
  const env = await getEnv();
  const [collections, products, totalActive, settings, departments, allDepartments] =
    await Promise.all([
      listCollectionsWithCounts(db, { onlyVisibleDepartments: true }),
      listActiveProducts(db, 24, { inStockOnly: true }),
      countActiveProducts(db),
      readSettings(db),
      // Departments obey "show only what can be bought": active and holding
      // an active product. All ten start hidden (migration 0004).
      listVisibleDepartments(db),
      listDepartments(db),
    ]);
  const departmentTitleById = new Map(allDepartments.map((d) => [d.id, d.title]));
  const paymentsConfigured = stripeConfigured(env);
  const checkoutOpen = paymentsConfigured && settings.checkout_enabled;
  const checkoutState = !paymentsConfigured
    ? "Not configured yet"
    : settings.checkout_enabled
      ? "Open"
      : "Closed";

  return (
    <>
      <header className={p.hero}>
        <div className={`container ${p.heroGrid}`}>
          <div>
            <p className={p.kicker}>STORE</p>
            <h1 className={p.h1}>Parts we actually put on boards.</h1>
            <p className={p.lede}>
              A curated electronics shop. Listings appear here when they have been entered with real
              prices and stock; until then, the shelves below are the honest picture.
            </p>
            <div className={p.ctas}>
              <Link href="/store/search" className="btn btnPrimary">
                Search products
              </Link>
              <Link href="/store/cart" className="btn">
                View cart
              </Link>
            </div>
          </div>

          <aside className={p.aside} aria-label="Store status">
            <span className={p.asideTitle}>STORE / STATUS</span>
            <div className={p.facts}>
              <div className={p.fact}>
                <span className={p.factLabel}>State</span>
                <span className={p.factValue}>
                  {totalActive > 0 ? "Browsing stock" : "No stock listed"}
                </span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Departments listed</span>
                <span className={p.factValue}>{departments.length}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Collections</span>
                <span className={p.factValue}>{collections.length}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Listed products</span>
                <span className={p.factValue}>{totalActive}</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Currency</span>
                <span className={p.factValue}>USD</span>
              </div>
              <div className={p.fact}>
                <span className={p.factLabel}>Checkout</span>
                <span className={p.factValue}>{checkoutState}</span>
              </div>
            </div>
            <p className={p.asideNote}>
              {totalActive > 0
                ? "Prices and stock below come from the inventory register when this page is loaded."
                : "Nothing is for sale until a product with real stock is listed here."}
            </p>
          </aside>
        </div>
      </header>

      <Section
        index="01"
        name="DEPARTMENTS"
        title="Browse by department."
        lede="A department appears here only once it is listed and holds an active product. Empty departments are not shown as empty shelves."
      >
        {departments.length === 0 ? (
          <div className={styles.emptyState}>
            <h3 className={styles.emptyTitle}>No departments are listed yet.</h3>
            <p className={styles.emptyText}>
              Departments will be listed here when their first products have been entered with
              real prices and stock.
            </p>
          </div>
        ) : (
          <div className={styles.collectionGrid}>
            {departments.map((department, index) => (
              <Link
                key={department.id}
                className={styles.collectionCard}
                href={departmentPath(department.handle)}
              >
                <span className={styles.collectionIndex}>
                  {String(index + 1).padStart(2, "0")} · DEPARTMENT
                </span>
                <span className={styles.collectionTitle}>{department.title}</span>
                {department.description.trim() ? (
                  <span className={styles.collectionText}>{department.description}</span>
                ) : null}
                <span className={styles.collectionMeta}>
                  {department.product_count}{" "}
                  {department.product_count === 1 ? "product" : "products"} listed
                </span>
                <span className={styles.collectionCta}>
                  Browse department <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <Section
        index="02"
        name="COLLECTIONS"
        title="Browse the shelves."
        lede="Collections are the store categories. Product counts come from active listings in the store database."
      >
        {collections.length === 0 ? (
          <div className={styles.emptyState}>
            <h3 className={styles.emptyTitle}>No collections are listed yet.</h3>
            <p className={styles.emptyText}>
              Collections are listed here once their department is listed and holds an active product.
            </p>
          </div>
        ) : (
          <div className={styles.collectionGrid}>
            {collections.map((collection, index) => (
              <Link
                key={collection.id}
                className={styles.collectionCard}
                href={`/store/collections/${collection.handle}`}
              >
                <span className={styles.collectionIndex}>
                  {String(index + 1).padStart(2, "0")} · COLLECTION
                </span>
                <span className={styles.collectionTitle}>{collection.title}</span>
                {collection.description.trim() ? (
                  <span className={styles.collectionText}>{collection.description}</span>
                ) : null}
                {collection.department_id &&
                departmentTitleById.get(collection.department_id) ? (
                  <span className={styles.collectionMeta}>
                    {departmentTitleById.get(collection.department_id)}
                  </span>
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
      </Section>

      <Section
        index="03"
        name="FEATURED STOCK"
        title={products.length > 0 ? "Latest stock." : "The shelf is empty."}
        lede="In-stock listings from the inventory register, with featured products first. Sold-out products do not take a featured slot; they stay visible in collections and on their product pages with a notify option."
      >
        {products.length === 0 ? (
          <div className={styles.emptyState}>
            <h3 className={styles.emptyTitle}>
              {totalActive > 0 ? "Nothing in stock right now" : "No stock has been listed yet"}
            </h3>
            <p className={styles.emptyText}>
              {totalActive > 0
                ? "Listings exist, but none has stock on hand, so this shelf stays empty rather than featuring sold-out products. Browse a collection to see every listing and its notify option."
                : "The collection shelves above are ready, but no active products have been listed yet. Products will appear here once they are entered with prices and stock counts."}
            </p>
            <p className={p.note}>
              <Link href="/store/search">Search the store</Link> ·{" "}
              <Link href="/store/cart">View cart</Link>
            </p>
          </div>
        ) : (
          <>
            <div className={styles.productGrid}>
              {products.map((product) => (
                <ProductCard key={product.id} product={product} featured />
              ))}
            </div>
            {totalActive > products.length ? (
              <p className={p.note}>
                Showing {products.length} in-stock {products.length === 1 ? "product" : "products"}{" "}
                of {totalActive} active listings. Browse a collection for filters, sorting and all
                listings, sold out included.
              </p>
            ) : null}
          </>
        )}
      </Section>

      <Section
        index="04"
        name="PROMISES"
        title="The boring promises."
        lede="How this store behaves when something is — or is not — available to buy."
      >
        <div className={p.grid3}>
          {promises.map((promise) => (
            <article key={promise.title} className={p.card}>
              <h3 className={p.cardTitle}>{promise.title}</h3>
              <p className={p.cardText}>{promise.text}</p>
            </article>
          ))}
        </div>
        <p className={p.note}>
          {checkoutOpen
            ? "Checkout is open. Shipping and tax are calculated before payment."
            : "Checkout is closed until payments and store settings are configured. Your cart is saved."}{" "}
          Stock counts are shown only where the inventory register has a count.
        </p>
      </Section>
    </>
  );
}
