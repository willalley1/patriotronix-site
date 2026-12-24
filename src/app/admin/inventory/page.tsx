import type { Metadata } from "next";
import { connection } from "next/server";

import { adjustStock } from "@/app/admin/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { formatDateTime, shortId } from "@/components/admin/format";
import { allRows, getDb, likePattern } from "@/lib/store/db";

export const metadata: Metadata = { title: "Inventory" };

type VariantSearchRow = {
  id: string;
  sku: string;
  title: string;
  stock: number;
  active: number;
  fulfilment: string;
  supplier_name: string | null;
  product_id: string;
  product_title: string;
};

type MovementRow = {
  id: string;
  variant_id: string;
  delta: number;
  reason: string;
  order_id: string | null;
  actor: string;
  created_at: number;
  sku: string;
  variant_title: string;
  product_title: string;
};

const VARIANT_QUERY = `
  SELECT v.id, v.sku, v.title, v.stock, v.active, v.fulfilment,
         s.name AS supplier_name, p.id AS product_id, p.title AS product_title
  FROM variants v
  JOIN products p ON p.id = v.product_id
  LEFT JOIN suppliers s ON s.id = v.supplier_id
`;

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  await connection();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const db = await getDb();

  const [variants, movements] = await Promise.all([
    query
      ? allRows<VariantSearchRow>(
          db
            .prepare(
              `${VARIANT_QUERY}
               WHERE v.sku LIKE ? ESCAPE '\\' OR v.title LIKE ? ESCAPE '\\' OR p.title LIKE ? ESCAPE '\\'
               ORDER BY v.stock ASC, p.title ASC, v.title ASC
               LIMIT 50`,
            )
            .bind(likePattern(query), likePattern(query), likePattern(query)),
        )
      : allRows<VariantSearchRow>(
          db.prepare(
            `${VARIANT_QUERY} ORDER BY v.stock ASC, p.title ASC, v.title ASC LIMIT 50`,
          ),
        ),
    allRows<MovementRow>(
      db.prepare(
        `SELECT im.id, im.variant_id, im.delta, im.reason, im.order_id, im.actor, im.created_at,
                v.sku, v.title AS variant_title, p.title AS product_title
         FROM inventory_movements im
         JOIN variants v ON v.id = im.variant_id
         JOIN products p ON p.id = v.product_id
         ORDER BY im.created_at DESC
         LIMIT 20`,
      ),
    ),
  ]);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / INVENTORY</p>
          <h1 className={styles.pageTitle}>Inventory</h1>
          <p className={styles.pageLede}>
            Search a variant by SKU or name, then record a stock change with a reason. Every
            adjustment is written to the movement audit with your admin email as the actor.
          </p>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="adjust-stock-title">
        <h2 id="adjust-stock-title" className={styles.sectionTitle}>
          Adjust stock
        </h2>
        {variants.length > 0 ? (
          <AdminForm action={adjustStock} className={styles.stackForm}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="adjust-variant">
                  Variant *
                </label>
                <select
                  id="adjust-variant"
                  name="variant_id"
                  className={styles.input}
                  required
                  defaultValue={variants[0]?.id}
                >
                  {variants.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.sku} — {variant.product_title} / {variant.title} (stock{" "}
                      {variant.stock})
                    </option>
                  ))}
                </select>
                <p className={styles.helpText}>
                  {query
                    ? `Showing matches for “${query}”. Clear the search to browse the lowest-stock variants.`
                    : "Showing the 50 lowest-stock variants. Search first to find a specific SKU."}
                </p>
              </div>
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="adjust-delta">
                    Change (+ / −) *
                  </label>
                  <input
                    id="adjust-delta"
                    name="delta"
                    type="number"
                    step={1}
                    className={styles.input}
                    required
                    placeholder="e.g. 5 or -2"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="adjust-reason">
                    Reason *
                  </label>
                  <input
                    id="adjust-reason"
                    name="reason"
                    className={styles.input}
                    required
                    maxLength={200}
                    placeholder="e.g. Counted shelf stock, delivery received"
                  />
                </div>
              </div>
            </div>
            <div className={styles.formActions}>
              <button type="submit" className="btn btnPrimary">
                Record adjustment
              </button>
              <p className={styles.helpText}>
                Stock can go below zero if a sale committed first — it shows here as an oversell
                to fix with a positive adjustment.
              </p>
            </div>
          </AdminForm>
        ) : (
          <p className={styles.sectionText}>
            {query
              ? `No variants match “${query}”. Try the SKU exactly as listed on the product.`
              : "No variants exist yet. Add a product with stock first, then adjust it here."}
          </p>
        )}
      </section>

      <form method="get" action="/admin/inventory" className={styles.searchForm}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="inventory-search">
            Search variants
          </label>
          <input
            id="inventory-search"
            name="q"
            className={styles.input}
            defaultValue={query}
            placeholder="SKU, variant title, or product title"
          />
        </div>
        <button type="submit" className="btn">
          Search
        </button>
        {query ? (
          <a href="/admin/inventory" className="btn">
            Clear
          </a>
        ) : null}
      </form>

      {variants.length > 0 ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">SKU</th>
                <th scope="col">Product</th>
                <th scope="col">Variant</th>
                <th scope="col">Stock</th>
                <th scope="col">Fulfilment</th>
                <th scope="col">Active</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((variant) => (
                <tr key={variant.id}>
                  <td className={styles.mono}>{variant.sku}</td>
                  <td>{variant.product_title}</td>
                  <td>{variant.title}</td>
                  <td>
                    {variant.stock <= 3 ? (
                      <span className={`chip ${styles.chipLow}`}>{variant.stock}</span>
                    ) : (
                      variant.stock
                    )}
                  </td>
                  <td className={styles.muted}>
                    {variant.fulfilment === "supplier"
                      ? (variant.supplier_name ?? "supplier")
                      : "self"}
                  </td>
                  <td>
                    <span className={`chip ${variant.active === 1 ? styles.chipActive : styles.chipArchived}`}>
                      {variant.active === 1 ? "active" : "inactive"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <section className={styles.sectionPanel} aria-labelledby="movements-title">
        <h2 id="movements-title" className={styles.sectionTitle}>
          Recent stock movements
        </h2>
        {movements.length > 0 ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">SKU</th>
                  <th scope="col">Change</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Actor</th>
                  <th scope="col">Order</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className={styles.muted}>{formatDateTime(movement.created_at)}</td>
                    <td>
                      <span className={styles.mono}>{movement.sku}</span>{" "}
                      <span className={styles.muted}>
                        {movement.product_title} / {movement.variant_title}
                      </span>
                    </td>
                    <td>
                      <span className={`chip ${movement.delta < 0 ? styles.chipRefunded : styles.chipOk}`}>
                        {movement.delta > 0 ? `+${movement.delta}` : movement.delta}
                      </span>
                    </td>
                    <td>{movement.reason}</td>
                    <td className={styles.mono}>{movement.actor}</td>
                    <td className={styles.mono}>
                      {movement.order_id ? shortId(movement.order_id) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className={styles.sectionText}>
            No movements recorded yet. Sales, refunds, corrections and manual adjustments appear
            here.
          </p>
        )}
      </section>
    </div>
  );
}
