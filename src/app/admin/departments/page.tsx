import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import AdminForm from "@/components/admin/AdminForm";
import styles from "@/components/admin/admin.module.css";
import { getDb } from "@/lib/store/db";
import { listDepartmentsWithCounts } from "@/lib/store/departments";
import type { DepartmentWithCounts } from "@/lib/store/departments";

import { saveDepartment } from "./actions";

export const metadata: Metadata = { title: "Departments" };

function DepartmentFields({ department }: { department: DepartmentWithCounts }) {
  const key = department.id;
  return (
    <>
      <input type="hidden" name="id" value={department.id} />
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`department-title-${key}`}>
            Title *
          </label>
          <input
            id={`department-title-${key}`}
            name="title"
            className={styles.input}
            defaultValue={department.title}
            maxLength={120}
            required
          />
          <p className={styles.helpText}>
            Handle <span className={styles.mono}>{department.handle}</span> — handles are never
            renamed once live.
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`department-sort-${key}`}>
            Sort order *
          </label>
          <input
            id={`department-sort-${key}`}
            name="sort"
            type="number"
            min={0}
            step={1}
            className={styles.input}
            defaultValue={department.sort}
            required
          />
        </div>
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.label} htmlFor={`department-description-${key}`}>
            Description
          </label>
          <textarea
            id={`department-description-${key}`}
            name="description"
            className={styles.input}
            defaultValue={department.description}
            maxLength={2000}
            rows={3}
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`department-status-${key}`}>
            Status *
          </label>
          <select
            id={`department-status-${key}`}
            name="status"
            className={styles.input}
            defaultValue={department.status}
            required
          >
            <option value="hidden">Hidden</option>
            <option value="active">Active</option>
          </select>
          <p className={styles.helpText}>
            Active is listed on the storefront only while the department holds an active
            product.
          </p>
        </div>
      </div>
    </>
  );
}

export default async function AdminDepartmentsPage() {
  await connection();
  const db = await getDb();
  const departments = await listDepartmentsWithCounts(db);

  return (
    <div className={styles.page}>
      <div className={styles.pageHead}>
        <div>
          <p className={styles.pageKicker}>ADMIN / DEPARTMENTS</p>
          <h1 className={styles.pageTitle}>Departments</h1>
          <p className={styles.pageLede}>
            The top level of the store. A department is listed only when it is active and holds
            an active product; hidden or empty departments return 404, not an empty page.
          </p>
        </div>
        <div className={styles.headActions}>
          <Link href="/admin/collections" className="btn">
            Collections
          </Link>
        </div>
      </div>

      {departments.length > 0 ? (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Department</th>
                  <th scope="col">Handle</th>
                  <th scope="col">Sort</th>
                  <th scope="col">Status</th>
                  <th scope="col">Products</th>
                  <th scope="col">Collections</th>
                </tr>
              </thead>
              <tbody>
                {departments.map((department) => (
                  <tr key={department.id}>
                    <td>{department.title}</td>
                    <td className={styles.mono}>{department.handle}</td>
                    <td>{department.sort}</td>
                    <td>
                      <span
                        className={`chip ${
                          department.status === "active" ? styles.chipActive : styles.chipArchived
                        }`}
                      >
                        {department.status}
                      </span>
                    </td>
                    <td>{department.product_count} active</td>
                    <td>
                      {department.active_collection_count} stocked / {department.collection_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.stackForm}>
            {departments.map((department) => (
              <details key={department.id} className={styles.detailsBox}>
                <summary>Edit {department.title}</summary>
                <AdminForm action={saveDepartment} className={styles.detailsForm}>
                  <DepartmentFields department={department} />
                  <div className={styles.formActions}>
                    <button type="submit" className="btn">
                      Save department
                    </button>
                  </div>
                </AdminForm>
              </details>
            ))}
          </div>
        </>
      ) : (
        <div className={styles.emptyState}>
          <p>
            No departments yet. Apply migration 0004_departments.sql to seed the ten departments
            from docs/store-departments.md §2.
          </p>
        </div>
      )}
    </div>
  );
}
