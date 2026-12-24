import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { archiveProduct } from "@/app/admin/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { formatDateTime } from "@/components/admin/format";
import { listAllProductsAdmin } from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";
import { formatCents } from "@/lib/store/money";
import type { ProductStatus } from "@/lib/store/types";

export const metadata: Metadata = { title: "Products" };

function statusChipClass(status: ProductStatus): string {
  if (status === "active") {
    return `${styles.chipActive}`;
  }
  if (status === "draft") {
    return `${styles.chipDraft}`;
  }
  return `${styles.chipArchived}`;
}

export default async function AdminProductsPage() {
  await connection();
  const db = await getDb();
  const products = await listAllProductsAdmin(db);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / PRODUCTS</p>
          <h1 className={styles.pageTitle}>Products</h1>
          <p className={styles.pageLede}>
            The whole catalogue, including drafts and archived items. Prices are the lowest active
            variant price; stock is the total across active variants.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/products/new" className="btn btnPrimary">
            New product
          </Link>
        </div>
      </div>

      {products.length > 0 ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Handle</th>
                <th scope="col">Brand</th>
                <th scope="col">Status</th>
                <th scope="col">From</th>
                <th scope="col">Stock</th>
                <th scope="col">Updated</th>
                <th scope="col">
                  <span className={styles.muted}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <Link href={`/admin/products/${product.id}`}>{product.title}</Link>
                  </td>
                  <td className={styles.mono}>{product.handle}</td>
                  <td>{product.brand || <span className={styles.muted}>—</span>}</td>
                  <td>
                    <span className={`chip ${statusChipClass(product.status)}`}>
                      {product.status}
                    </span>
                  </td>
                  <td>
                    {product.min_price_cents !== null && product.min_price_cents !== undefined
                      ? formatCents(product.min_price_cents)
                      : "—"}
                  </td>
                  <td>
                    {product.stock_total !== null && product.stock_total !== undefined
                      ? product.stock_total <= 3 ? (
                          <span className={`chip ${styles.chipLow}`}>{product.stock_total}</span>
                        ) : (
                          product.stock_total
                        )
                      : "—"}
                  </td>
                  <td className={styles.muted}>{formatDateTime(product.updated_at)}</td>
                  <td>
                    <span className={styles.inlineForm}>
                      <Link href={`/admin/products/${product.id}`}>Open</Link>
                      {product.status !== "archived" ? (
                        <AdminForm action={archiveProduct} className={styles.inlineForm}>
                          <input type="hidden" name="id" value={product.id} />
                          <button type="submit" className={`btn ${styles.btnSm} ${styles.btnDanger}`}>
                            Archive
                          </button>
                        </AdminForm>
                      ) : null}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.emptyState}>
          <p>
            No products yet. The catalogue starts empty by design.{" "}
            <Link href="/admin/products/new">Create the first product</Link> — add its details,
            specs, variants and images, and leave it as a draft until the photos and stock are
            right.
          </p>
        </div>
      )}
    </div>
  );
}
