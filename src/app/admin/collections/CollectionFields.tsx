import styles from "@/components/admin/admin.module.css";
import type { CollectionRow, DepartmentRow } from "@/lib/store/types";

/** Shared new/edit fields for a collection, including its department. */
export function CollectionFields({
  collection,
  departments,
}: {
  collection?: CollectionRow;
  departments: DepartmentRow[];
}) {
  const key = collection?.id ?? "new";
  return (
    <>
      {collection ? <input type="hidden" name="id" value={collection.id} /> : null}
      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`collection-title-${key}`}>
            Title *
          </label>
          <input
            id={`collection-title-${key}`}
            name="title"
            className={styles.input}
            defaultValue={collection?.title ?? ""}
            maxLength={160}
            required
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`collection-handle-${key}`}>
            Handle *
          </label>
          <input
            id={`collection-handle-${key}`}
            name="handle"
            className={`${styles.input} ${styles.inputMono}`}
            defaultValue={collection?.handle ?? ""}
            maxLength={120}
            required
            placeholder="dev-boards-sensors"
          />
          <p className={styles.helpText}>
            Lowercase letters, numbers and single dashes. Unique within its department — and,
            with the current schema, globally. Handles are never renamed once live.
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`collection-department-${key}`}>
            Department
          </label>
          <select
            id={`collection-department-${key}`}
            name="department_id"
            className={styles.input}
            defaultValue={collection?.department_id ?? ""}
          >
            <option value="">Unassigned</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.title} ({department.handle}) — {department.status}
              </option>
            ))}
          </select>
          <p className={styles.helpText}>
            The collection appears on that department&apos;s page only while the department is
            active and stocked.
          </p>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`collection-sort-${key}`}>
            Sort order *
          </label>
          <input
            id={`collection-sort-${key}`}
            name="sort"
            type="number"
            min={0}
            step={1}
            className={styles.input}
            defaultValue={collection?.sort ?? 0}
            required
          />
        </div>
        <div className={`${styles.field} ${styles.fieldFull}`}>
          <label className={styles.label} htmlFor={`collection-description-${key}`}>
            Description
          </label>
          <textarea
            id={`collection-description-${key}`}
            name="description"
            className={styles.input}
            defaultValue={collection?.description ?? ""}
            maxLength={2000}
            rows={3}
          />
        </div>
      </div>
    </>
  );
}
