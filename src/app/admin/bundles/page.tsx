import type { Metadata } from "next";
import { connection } from "next/server";

import BundleEditor from "@/components/admin/BundleEditor";
import styles from "@/components/admin/admin.module.css";
import { listComponentChoices } from "@/lib/store/catalog";
import { allRows, getDb } from "@/lib/store/db";

export const metadata: Metadata = { title: "Bundles" };

type BundleRow = {
  bundle_variant_id: string;
  component_variant_id: string;
  qty: number;
};

export default async function AdminBundlesPage() {
  await connection();
  const db = await getDb();
  const [choices, bundles] = await Promise.all([
    listComponentChoices(db),
    allRows<BundleRow>(
      db.prepare(
        `SELECT bundle_variant_id, component_variant_id, qty
         FROM bundle_items
         ORDER BY bundle_variant_id ASC, component_variant_id ASC`,
      ),
    ),
  ]);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / BUNDLES</p>
          <h1 className={styles.pageTitle}>Bundles</h1>
          <p className={styles.pageLede}>
            A bundle is a variant made from other stocked variants. Buying a bundle reserves and
            sells its components; refunding it returns component stock. No sample bundle products
            are created here — add one only when the real parts and price exist.
          </p>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="bundle-editor-title">
        <h2 id="bundle-editor-title" className={styles.sectionTitle}>
          Bundle components
        </h2>
        <BundleEditor choices={choices} bundles={bundles} />
      </section>

      <section className={styles.sectionPanel} aria-labelledby="bundle-stock-title">
        <h2 id="bundle-stock-title" className={styles.sectionTitle}>
          How bundle stock works
        </h2>
        <ul className={styles.sectionText}>
          <li>Availability is the smallest whole number its active component stock can make.</li>
          <li>
            A bundle has no stock row of its own. Sales and refunds move the component variants.
          </li>
          <li>If a component is inactive or sold out, the bundle shows as sold out.</li>
          <li>
            To set the bundle price, edit the product and change the bundle variant&apos;s price.
          </li>
        </ul>
      </section>
    </div>
  );
}
