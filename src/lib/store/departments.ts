import { allRows, firstRow } from "./db";
import type { CollectionRow, DepartmentRow } from "./types";

/**
 * Departments sit above collections (docs/store-departments.md §§2–3):
 * store.patriotronix.com/{department}/{collection}. The rule everywhere in
 * this file is "show only what can be bought": a department counts as
 * visible only when it is `active` AND has at least one active product in
 * one of its collections. Hidden or empty departments are not listed and
 * their pages 404 — they are never rendered as empty shelves.
 */

export type DepartmentWithCounts = DepartmentRow & {
  /** Distinct active products in the department's collections. */
  product_count: number;
  /** Collections assigned to the department. */
  collection_count: number;
  /** Assigned collections holding at least one active product. */
  active_collection_count: number;
};

export type CollectionWithProductCount = CollectionRow & { product_count: number };

const DEPARTMENT_COUNTS = `
  (SELECT COUNT(DISTINCT pc.product_id)
   FROM collections c
   JOIN product_collections pc ON pc.collection_id = c.id
   JOIN products p ON p.id = pc.product_id
   WHERE c.department_id = d.id AND p.status = 'active') AS product_count,
  (SELECT COUNT(*) FROM collections c WHERE c.department_id = d.id) AS collection_count,
  (SELECT COUNT(*) FROM collections c
   WHERE c.department_id = d.id
     AND EXISTS (
       SELECT 1 FROM product_collections pc
       JOIN products p ON p.id = pc.product_id
       WHERE pc.collection_id = c.id AND p.status = 'active')) AS active_collection_count
`;

const DEPARTMENT_SELECT = `SELECT d.*, ${DEPARTMENT_COUNTS} FROM departments d`;

const DEPARTMENT_PRODUCT_COUNT = `
  SELECT COUNT(DISTINCT pc.product_id) AS c
  FROM collections c
  JOIN product_collections pc ON pc.collection_id = c.id
  JOIN products p ON p.id = pc.product_id
  WHERE c.department_id = ? AND p.status = 'active'`;

function normalizeDepartment(row: DepartmentWithCounts): DepartmentWithCounts {
  return {
    ...row,
    product_count: row.product_count ?? 0,
    collection_count: row.collection_count ?? 0,
    active_collection_count: row.active_collection_count ?? 0,
  };
}

/** Pure visibility rule from docs/store-departments.md §3.2. */
export function isDepartmentVisible(
  department: Pick<DepartmentRow, "status">,
  productCount: number,
): boolean {
  return department.status === "active" && productCount > 0;
}

/** All departments, in display order. Admin and selectors use this. */
export async function listDepartments(db: D1Database): Promise<DepartmentRow[]> {
  return allRows<DepartmentRow>(
    db.prepare("SELECT * FROM departments ORDER BY sort ASC, title ASC"),
  );
}

/** All departments with product/collection counts, including hidden ones. */
export async function listDepartmentsWithCounts(
  db: D1Database,
): Promise<DepartmentWithCounts[]> {
  const rows = await allRows<DepartmentWithCounts>(
    db.prepare(`${DEPARTMENT_SELECT} ORDER BY d.sort ASC, d.title ASC`),
  );
  return rows.map(normalizeDepartment);
}

export async function getDepartmentByHandle(
  db: D1Database,
  handle: string,
): Promise<DepartmentRow | null> {
  return firstRow<DepartmentRow>(
    db.prepare("SELECT * FROM departments WHERE handle = ?").bind(handle),
  );
}

export async function getDepartmentById(
  db: D1Database,
  id: string,
): Promise<DepartmentRow | null> {
  return firstRow<DepartmentRow>(
    db.prepare("SELECT * FROM departments WHERE id = ?").bind(id),
  );
}

export async function getDepartmentWithCountsByHandle(
  db: D1Database,
  handle: string,
): Promise<DepartmentWithCounts | null> {
  const row = await firstRow<DepartmentWithCounts>(
    db.prepare(`${DEPARTMENT_SELECT} WHERE d.handle = ?`).bind(handle),
  );
  return row ? normalizeDepartment(row) : null;
}

/**
 * Active-with-products check for one department id. Counts distinct active
 * products across the department's collections.
 */
export async function countActiveProductsInDepartment(
  db: D1Database,
  departmentId: string,
): Promise<number> {
  const row = await firstRow<{ c: number }>(
    db.prepare(DEPARTMENT_PRODUCT_COUNT).bind(departmentId),
  );
  return row?.c ?? 0;
}

/** Alias kept short for callers that already have a department row. */
export const departmentProductCount = countActiveProductsInDepartment;

export async function countActiveProductsInDepartmentByHandle(
  db: D1Database,
  handle: string,
): Promise<number> {
  const row = await firstRow<{ c: number }>(
    db.prepare(
      `SELECT COUNT(DISTINCT pc.product_id) AS c
       FROM departments d
       JOIN collections c ON c.department_id = d.id
       JOIN product_collections pc ON pc.collection_id = c.id
       JOIN products p ON p.id = pc.product_id
       WHERE d.handle = ? AND p.status = 'active'`,
    ).bind(handle),
  );
  return row?.c ?? 0;
}

/** Departments a visitor may see: active and holding an active product. */
export async function listVisibleDepartments(
  db: D1Database,
): Promise<DepartmentWithCounts[]> {
  const rows = await allRows<DepartmentWithCounts>(
    db.prepare(`${DEPARTMENT_SELECT} WHERE d.status = 'active' ORDER BY d.sort ASC, d.title ASC`),
  );
  return rows.map(normalizeDepartment).filter((row) => isDepartmentVisible(row, row.product_count));
}

/**
 * The department behind a department page, or null when the page must 404:
 * unknown handle, still hidden, or no active products yet.
 */
export async function getVisibleDepartmentByHandle(
  db: D1Database,
  handle: string,
): Promise<DepartmentWithCounts | null> {
  const row = await getDepartmentWithCountsByHandle(db, handle);
  if (!row || !isDepartmentVisible(row, row.product_count)) {
    return null;
  }
  return row;
}

export async function getDepartmentForCollection(
  db: D1Database,
  collection: Pick<CollectionRow, "department_id">,
): Promise<DepartmentRow | null> {
  if (!collection.department_id) {
    return null;
  }
  return getDepartmentById(db, collection.department_id);
}

/**
 * The visible department behind a collection. `hidden` is true when the
 * collection belongs to a department whose own page would 404; a collection
 * with no department is not hidden and has no department to link.
 */
export async function resolveCollectionDepartment(
  db: D1Database,
  collection: Pick<CollectionRow, "department_id">,
): Promise<{ hidden: boolean; department: DepartmentWithCounts | null }> {
  if (!collection.department_id) {
    return { hidden: false, department: null };
  }
  const assigned = await getDepartmentById(db, collection.department_id);
  const department = assigned ? await getVisibleDepartmentByHandle(db, assigned.handle) : null;
  return { hidden: department === null, department };
}

/** Every collection assigned to a department, in display order. */
export async function listCollectionsInDepartment(
  db: D1Database,
  departmentId: string,
): Promise<CollectionRow[]> {
  return allRows<CollectionRow>(
    db
      .prepare(
        "SELECT * FROM collections WHERE department_id = ? ORDER BY sort ASC, title ASC",
      )
      .bind(departmentId),
  );
}

/**
 * Collections of a department that hold at least one active product — the
 * only ones listed on a department page ("show only what can be bought").
 */
export async function listVisibleCollectionsInDepartment(
  db: D1Database,
  departmentId: string,
): Promise<CollectionWithProductCount[]> {
  return allRows<CollectionWithProductCount>(
    db
      .prepare(
        `SELECT c.*,
                (SELECT COUNT(DISTINCT pc.product_id)
                 FROM product_collections pc
                 JOIN products p ON p.id = pc.product_id
                 WHERE pc.collection_id = c.id AND p.status = 'active') AS product_count
         FROM collections c
         WHERE c.department_id = ?
         ORDER BY c.sort ASC, c.title ASC`,
      )
      .bind(departmentId),
  ).then((rows) => rows.filter((row) => row.product_count > 0));
}

export async function getCollectionByHandle(
  db: D1Database,
  handle: string,
): Promise<CollectionRow | null> {
  return firstRow<CollectionRow>(
    db.prepare("SELECT * FROM collections WHERE handle = ?").bind(handle),
  );
}

export async function getCollectionById(
  db: D1Database,
  id: string,
): Promise<CollectionRow | null> {
  return firstRow<CollectionRow>(
    db.prepare("SELECT * FROM collections WHERE id = ?").bind(id),
  );
}

/**
 * Resolve a /{department}/{collection} pair. Returns null (the caller 404s)
 * when the department is hidden or empty, the collection does not exist, or
 * the collection belongs to a different department. A collection with no
 * products yet still resolves inside a visible department; its page shows
 * the honest empty state instead of pretending to be a department problem.
 */
export async function getVisibleCollectionInDepartment(
  db: D1Database,
  departmentHandle: string,
  collectionHandle: string,
): Promise<{
  department: DepartmentWithCounts;
  collection: CollectionWithProductCount;
} | null> {
  const department = await getVisibleDepartmentByHandle(db, departmentHandle);
  if (!department) {
    return null;
  }
  const collection = await firstRow<CollectionWithProductCount>(
    db
      .prepare(
        `SELECT c.*,
                (SELECT COUNT(DISTINCT pc.product_id)
                 FROM product_collections pc
                 JOIN products p ON p.id = pc.product_id
                 WHERE pc.collection_id = c.id AND p.status = 'active') AS product_count
         FROM collections c
         WHERE c.handle = ? AND c.department_id = ?`,
      )
      .bind(collectionHandle, department.id),
  );
  return collection ? { department, collection } : null;
}

/**
 * Host-agnostic store paths. The primary served shapes today are
 * /store/{department} and /store/{department}/{collection}; Agent C rewrites
 * the store host root onto this tree and owns the absolute canonical origin,
 * so these stay relative and never point at workers.dev.
 */
export function departmentPath(departmentHandle: string): string {
  return `/store/${departmentHandle}`;
}

export function departmentCollectionPath(departmentHandle: string, collectionHandle: string): string {
  return `/store/${departmentHandle}/${collectionHandle}`;
}

/** Legacy / explicit alias shapes, kept working alongside the primary ones. */
export function departmentAliasPath(departmentHandle: string): string {
  return `/store/departments/${departmentHandle}`;
}

export function departmentCollectionAliasPath(
  departmentHandle: string,
  collectionHandle: string,
): string {
  return `/store/departments/${departmentHandle}/${collectionHandle}`;
}

/** Parse products.allowed_states (a JSON array of US state codes). */
export function parseAllowedStates(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry): entry is string => typeof entry === "string")
      .map((entry) => entry.trim().toUpperCase())
      .filter((entry) => /^[A-Z]{2}$/.test(entry));
  } catch {
    return [];
  }
}

/**
 * Whether a product may ship to a state under docs/defense-mission.md §3:
 * outside Defense & Protection an empty allowlist means unrestricted;
 * inside it an empty allowlist means the item ships nowhere. Enforcement at
 * checkout is Agent C's lane — this helper is the shared rule it can call.
 */
export function isProductAllowedInState(input: {
  allowedStates: string | null | undefined;
  stateCode: string;
  isDefenseProtection: boolean;
}): boolean {
  const allowed = parseAllowedStates(input.allowedStates);
  const state = input.stateCode.trim().toUpperCase();
  if (allowed.length === 0) {
    return !input.isDefenseProtection;
  }
  return allowed.includes(state);
}
