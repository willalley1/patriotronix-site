import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { getDb } from "@/lib/store/db";
import { getCollectionById, listDepartments } from "@/lib/store/departments";

import { saveCollection } from "../actions";
import { CollectionFields } from "../CollectionFields";

export const metadata: Metadata = { title: "Edit collection" };

type EditCollectionPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditCollectionPage({ params }: EditCollectionPageProps) {
  await connection();
  const { id } = await params;
  const db = await getDb();
  const [collection, departments] = await Promise.all([
    getCollectionById(db, id),
    listDepartments(db),
  ]);
  if (!collection) {
    notFound();
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / COLLECTIONS / EDIT</p>
          <h1 className={styles.pageTitle}>{collection.title}</h1>
          <p className={styles.pageLede}>
            Handle <span className={styles.mono}>{collection.handle}</span>. Changing the
            department moves this shelf; the legacy collection URL keeps working.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/collections" className="btn">
            All collections
          </Link>
          <Link href={`/store/collections/${collection.handle}`} className="btn">
            View shelf
          </Link>
        </div>
      </div>

      <section className={styles.sectionPanel} aria-labelledby="edit-collection-title">
        <h2 id="edit-collection-title" className={styles.sectionTitle}>
          Collection details
        </h2>
        <AdminForm action={saveCollection} className={styles.stackForm}>
          <CollectionFields collection={collection} departments={departments} />
          <div className={styles.formActions}>
            <button type="submit" className="btn btnPrimary">
              Save collection
            </button>
          </div>
        </AdminForm>
      </section>
    </div>
  );
}
