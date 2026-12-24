import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { getDb } from "@/lib/store/db";
import { listDepartments } from "@/lib/store/departments";

import { saveCollection } from "../actions";
import { CollectionFields } from "../CollectionFields";

export const metadata: Metadata = { title: "New collection" };

export default async function NewCollectionPage() {
  await connection();
  const db = await getDb();
  const departments = await listDepartments(db);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / COLLECTIONS / NEW</p>
          <h1 className={styles.pageTitle}>New collection</h1>
          <p className={styles.pageLede}>
            A shelf inside a department. It appears on the storefront when the department is
            active and the collection holds an active product.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/collections" className="btn">
            All collections
          </Link>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="new-collection-title">
        <h2 id="new-collection-title" className={styles.sectionTitle}>
          Collection details
        </h2>
        <AdminForm action={saveCollection} className={styles.stackForm}>
          <CollectionFields departments={departments} />
          <div className={styles.formActions}>
            <button type="submit" className="btn btnPrimary">
              Create collection
            </button>
          </div>
        </AdminForm>
      </section>
    </div>
  );
}
