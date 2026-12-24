import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { archiveProduct } from "@/app/admin/actions";
import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { formatDateTime } from "@/components/admin/format";
import ProductForm from "@/components/admin/ProductForm";
import { getProductById, listCollections, parseSpecs } from "@/lib/store/catalog";
import { allRows, getDb } from "@/lib/store/db";
import type { SupplierRow } from "@/lib/store/types";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const db = await getDb();
  const [product, collections, suppliers] = await Promise.all([
    getProductById(db, id),
    listCollections(db),
    allRows<SupplierRow>(db.prepare("SELECT * FROM suppliers ORDER BY name ASC")),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / PRODUCTS / EDIT</p>
          <h1 className={styles.pageTitle}>{product.title}</h1>
          <p className={styles.pageLede}>
            <span className={styles.mono}>{product.handle}</span> · status {product.status} ·
            updated {formatDateTime(product.updated_at)}
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/products" className="btn">
            All products
          </Link>
          <Link href="/admin/products/new" className="btn btnPrimary">
            New product
          </Link>
        </div>
      </div>

      <ProductForm
        product={product}
        collections={collections}
        suppliers={suppliers}
        initialSpecs={parseSpecs(product.specs_json)}
      />

      <section className={styles.sectionPanel} aria-labelledby="archive-title">
        <h2 id="archive-title" className={styles.sectionTitle}>
          Archive this product
        </h2>
        <p className={styles.sectionText}>
          Archiving removes the product from the store but keeps the record and its variants, so
          past orders stay intact. It is not a hard delete. You can bring it back by setting the
          status above.
        </p>
        {product.status !== "archived" ? (
          <AdminForm action={archiveProduct} className={styles.stackForm}>
            <input type="hidden" name="id" value={product.id} />
            <div className={styles.formActions}>
              <button type="submit" className={`btn ${styles.btnDanger}`}>
                Archive product
              </button>
            </div>
          </AdminForm>
        ) : (
          <p className={styles.smallMuted}>This product is already archived.</p>
        )}
      </section>
    </div>
  );
}
