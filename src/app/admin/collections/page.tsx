import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import styles from "@/components/admin/admin.module.css";
import { listCollectionsWithCounts } from "@/lib/store/catalog";
import { getDb } from "@/lib/store/db";
import { listDepartments } from "@/lib/store/departments";

export const metadata: Metadata = { title: "Collections" };

export default async function AdminCollectionsPage() {
  await connection();
  const db = await getDb();
  const [collections, departments] = await Promise.all([
    listCollectionsWithCounts(db),
    listDepartments(db),
  ]);
  const departmentTitleById = new Map(departments.map((d) => [d.id, d.title]));

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / COLLECTIONS</p>
          <h1 className={styles.pageTitle}>Collections</h1>
          <p className={styles.pageLede}>
            The shelves inside each department. Assign a collection to a department here; it is
            listed on that department&apos;s page only while it holds an active product.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/collections/new" className="btn btnPrimary">
            New collection
          </Link>
          <Link href="/admin/departments" className="btn">
            Departments
          </Link>
        </div>
      </div>

      {collections.length > 0 ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Handle</th>
                <th scope="col">Department</th>
                <th scope="col">Products</th>
                <th scope="col">Sort</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((collection) => (
                <tr key={collection.id}>
                  <td>
                    <Link href={`/admin/collections/${collection.id}`}>{collection.title}</Link>
                  </td>
                  <td className={styles.mono}>{collection.handle}</td>
                  <td>
                    {collection.department_id
                      ? (departmentTitleById.get(collection.department_id) ?? "—")
                      : "Unassigned"}
                  </td>
                  <td>{collection.product_count} active</td>
                  <td>{collection.sort}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.emptyState}>
          <p>
            No collections yet.{" "}
            <Link href="/admin/collections/new">Create the first collection</Link> and assign it
            to a department.
          </p>
        </div>
      )}
    </div>
  );
}
