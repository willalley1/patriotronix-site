import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import styles from "@/components/admin/admin.module.css";
import ProductForm from "@/components/admin/ProductForm";
import { listCollections } from "@/lib/store/catalog";
import { allRows, getDb } from "@/lib/store/db";
import type { SupplierRow } from "@/lib/store/types";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await connection();
  const db = await getDb();
  const [collections, suppliers] = await Promise.all([
    listCollections(db),
    allRows<SupplierRow>(db.prepare("SELECT * FROM suppliers ORDER BY name ASC")),
  ]);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / PRODUCTS / NEW</p>
          <h1 className={styles.pageTitle}>New product</h1>
          <p className={styles.pageLede}>
            Title, handle, description, specs, variants and images. It starts as a draft unless
            you change the status — nothing goes live until the listing is complete.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/products" className="btn">
            All products
          </Link>
        </div>
      </div>

      <ProductForm collections={collections} suppliers={suppliers} initialSpecs={[]} />
    </div>
  );
}
