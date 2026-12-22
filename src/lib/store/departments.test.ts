import { afterEach, describe, expect, it } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

import {
  countActiveProductsInDepartment,
  departmentCollectionPath,
  departmentPath,
  getCollectionByHandle,
  getDepartmentByHandle,
  getVisibleCollectionInDepartment,
  getVisibleDepartmentByHandle,
  isDepartmentVisible,
  isProductAllowedInState,
  listCollectionsInDepartment,
  listDepartments,
  listVisibleCollectionsInDepartment,
  listVisibleDepartments,
  parseAllowedStates,
  resolveCollectionDepartment,
} from "./departments";
import { storeUrl } from "./urls";
import {
  countActiveProducts,
  listActiveProducts,
  listCollectionsWithCounts,
  queryCollectionProducts,
} from "./catalog";

type TestDb = ReturnType<typeof createTestD1>;

let current: TestDb | null = null;

afterEach(() => {
  current?.close();
  current = null;
});

function seedProduct(
  raw: TestDb["raw"],
  input: { id: string; status?: "draft" | "active" | "archived"; collectionId?: string },
): void {
  raw.sqlite
    .prepare(
      `INSERT INTO products (id, handle, title, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, 1)`,
    )
    .run(input.id, input.id, `Product ${input.id}`, input.status ?? "active");
  if (input.collectionId) {
    raw.sqlite
      .prepare("INSERT INTO product_collections (product_id, collection_id) VALUES (?, ?)")
      .run(input.id, input.collectionId);
  }
}

function setDepartmentStatus(raw: TestDb["raw"], id: string, status: "hidden" | "active"): void {
  raw.sqlite.prepare("UPDATE departments SET status = ? WHERE id = ?").run(status, id);
}

describe("0004 migration on a fresh D1", () => {
  it("seeds the ten departments from store-departments §2, all hidden, sort 1..10", async () => {
    const test = createTestD1();
    current = test;
    const departments = await listDepartments(test.db);
    expect(departments.map((d) => d.handle)).toEqual([
      "electronics",
      "maker-lab",
      "comms-rf",
      "field-power",
      "security-privacy",
      "software",
      "apparel",
      "home-decor",
      "arts",
      "defense-protection",
    ]);
    expect(departments.map((d) => d.sort)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(departments.every((d) => d.status === "hidden")).toBe(true);
  });

  it("assigns the six 0001 shelves to Electronics/Maker Lab and seeds their new collections", async () => {
    const test = createTestD1();
    current = test;
    const assignments: Array<[string, string]> = [
      ["pc-components", "electronics"],
      ["smart-home-iot", "electronics"],
      ["audio-gadgets-edc", "electronics"],
      ["dev-boards-sensors", "maker-lab"],
      ["robotics-drones-power", "maker-lab"],
      ["cables-tools-test-gear", "maker-lab"],
      ["kits-learning", "maker-lab"],
      ["sdr-receivers", "comms-rf"],
      ["drone-detection", "defense-protection"],
      ["medical", "defense-protection"],
    ];
    for (const [collectionHandle, departmentHandle] of assignments) {
      const collection = await getCollectionByHandle(test.db, collectionHandle);
      const department = await getDepartmentByHandle(test.db, departmentHandle);
      expect(collection?.department_id).toBe(department?.id);
    }
    const all = await listCollectionsWithCounts(test.db);
    // Six shelves from 0001 plus the §2 starter collections from 0004.
    expect(all).toHaveLength(32);
    const makerLab = await listCollectionsInDepartment(test.db, "dept_maker_lab");
    expect(makerLab.map((c) => c.handle)).toEqual([
      "dev-boards-sensors",
      "robotics-drones-power",
      "cables-tools-test-gear",
      "kits-learning",
    ]);
  });

  it("adds the 0004 product columns and does not re-add country_of_origin from 0003", () => {
    const test = createTestD1();
    current = test;
    seedProduct(test.raw, { id: "p1" });
    const row = test.raw.sqlite
      .prepare("SELECT allowed_states, export_note, manufacturer, country_of_origin FROM products WHERE id = 'p1'")
      .get() as Record<string, unknown>;
    expect(row).toEqual({
      allowed_states: "[]",
      export_note: "",
      manufacturer: null,
      country_of_origin: "",
    });
    const indexes = test.raw.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'departments'")
      .all() as Array<{ name: string }>;
    expect(indexes.map((i) => i.name)).toContain("departments_status_sort_idx");
  });
});

describe("show only what can be bought", () => {
  it("hidden department 404s even with an active product (resolver returns null)", async () => {
    const test = createTestD1();
    current = test;
    seedProduct(test.raw, { id: "p1", collectionId: "col_pc" });
    expect(await getVisibleDepartmentByHandle(test.db, "electronics")).toBeNull();
    expect(await listVisibleDepartments(test.db)).toEqual([]);
    expect(await getVisibleCollectionInDepartment(test.db, "electronics", "pc-components")).toBeNull();
  });

  it("active but empty department 404s", async () => {
    const test = createTestD1();
    current = test;
    setDepartmentStatus(test.raw, "dept_electronics", "active");
    expect(await getVisibleDepartmentByHandle(test.db, "electronics")).toBeNull();
    expect(isDepartmentVisible({ status: "active" }, 0)).toBe(false);
  });

  it("active department with only a draft product still 404s", async () => {
    const test = createTestD1();
    current = test;
    setDepartmentStatus(test.raw, "dept_electronics", "active");
    seedProduct(test.raw, { id: "p1", status: "draft", collectionId: "col_pc" });
    expect(await getVisibleDepartmentByHandle(test.db, "electronics")).toBeNull();
  });

  it("active department with an active product resolves (the page's 200 path)", async () => {
    const test = createTestD1();
    current = test;
    setDepartmentStatus(test.raw, "dept_electronics", "active");
    seedProduct(test.raw, { id: "p1", collectionId: "col_pc" });
    seedProduct(test.raw, { id: "p2", collectionId: "col_pc" });

    const department = await getVisibleDepartmentByHandle(test.db, "electronics");
    expect(department).toMatchObject({
      handle: "electronics",
      status: "active",
      product_count: 2,
      collection_count: 3,
      active_collection_count: 1,
    });
    expect(await countActiveProductsInDepartment(test.db, "dept_electronics")).toBe(2);
    expect((await listVisibleDepartments(test.db)).map((d) => d.handle)).toEqual(["electronics"]);

    // Only the stocked collection is listed on the department page.
    const collections = await listVisibleCollectionsInDepartment(test.db, "dept_electronics");
    expect(collections.map((c) => c.handle)).toEqual(["pc-components"]);

    const resolved = await getVisibleCollectionInDepartment(test.db, "electronics", "pc-components");
    expect(resolved?.collection.product_count).toBe(2);
    // A collection from another department does not resolve under Electronics.
    expect(
      await getVisibleCollectionInDepartment(test.db, "electronics", "dev-boards-sensors"),
    ).toBeNull();
    // Unknown department 404s too.
    expect(await getVisibleDepartmentByHandle(test.db, "no-such-department")).toBeNull();
  });
});

describe("collection alias visibility", () => {
  it("hides a collection until its department is visible, and lists none of its siblings", async () => {
    const test = createTestD1();
    current = test;
    seedProduct(test.raw, { id: "p1", collectionId: "col_pc" });
    setDepartmentStatus(test.raw, "dept_electronics", "active");

    const armor = await getCollectionByHandle(test.db, "armor-helmets");
    const pc = await getCollectionByHandle(test.db, "pc-components");
    expect(await resolveCollectionDepartment(test.db, armor!)).toEqual({
      hidden: true,
      department: null,
    });
    const shown = await resolveCollectionDepartment(test.db, pc!);
    expect(shown.hidden).toBe(false);
    expect(shown.department?.handle).toBe("electronics");
    expect(await resolveCollectionDepartment(test.db, { department_id: null })).toEqual({
      hidden: false,
      department: null,
    });
  });

  it("puts canonicals at the store host root", () => {
    expect(storeUrl("/store")).toBe("https://store.patriotronix.com/");
    expect(storeUrl("/store/arts/pcb-art")).toBe("https://store.patriotronix.com/arts/pcb-art");
  });
});

describe("department-aware catalogue reads", () => {
  it("filters active products by department and by visible departments", async () => {
    const test = createTestD1();
    current = test;
    seedProduct(test.raw, { id: "p-electronics", collectionId: "col_pc" });
    seedProduct(test.raw, { id: "p-maker", collectionId: "col_dev" });
    setDepartmentStatus(test.raw, "dept_electronics", "active");

    // Default stays back-compatible: every active product.
    expect((await listActiveProducts(test.db)).map((p) => p.handle).sort()).toEqual([
      "p-electronics",
      "p-maker",
    ]);
    expect(
      (await listActiveProducts(test.db, 24, { departmentHandle: "maker-lab" })).map(
        (p) => p.handle,
      ),
    ).toEqual(["p-maker"]);
    expect(
      (await listActiveProducts(test.db, 24, { onlyVisibleDepartments: true })).map(
        (p) => p.handle,
      ),
    ).toEqual(["p-electronics"]);
    expect(await countActiveProducts(test.db, { departmentHandle: "electronics" })).toBe(1);

    expect(
      (await listCollectionsWithCounts(test.db, { departmentHandle: "electronics" })).map(
        (c) => c.handle,
      ),
    ).toEqual(["pc-components", "smart-home-iot", "audio-gadgets-edc"]);
    expect(
      (await listCollectionsWithCounts(test.db, { onlyVisibleDepartments: true })).map(
        (c) => c.handle,
      ),
    ).toEqual(["pc-components", "smart-home-iot", "audio-gadgets-edc"]);
  });

  it("queryCollectionProducts refuses a collection under the wrong department", async () => {
    const test = createTestD1();
    current = test;
    seedProduct(test.raw, { id: "p1", collectionId: "col_pc" });

    const wrong = await queryCollectionProducts(test.db, "pc-components", {
      departmentHandle: "maker-lab",
    });
    expect(wrong.collection).toBeNull();

    const right = await queryCollectionProducts(test.db, "pc-components", {
      departmentHandle: "electronics",
    });
    expect(right.collection?.handle).toBe("pc-components");
    expect(right.products.map((p) => p.handle)).toEqual(["p1"]);

    // Legacy shape without a department still resolves.
    const legacy = await queryCollectionProducts(test.db, "pc-components");
    expect(legacy.collection?.handle).toBe("pc-components");
  });
});

describe("allowed_states (defense-mission §3)", () => {
  it("parses defensively and applies the ships-nowhere-inside-Defense rule", () => {
    expect(parseAllowedStates('["NY"," tx "]')).toEqual(["NY", "TX"]);
    expect(parseAllowedStates("not json")).toEqual([]);
    expect(parseAllowedStates('["USA"]')).toEqual([]);

    expect(
      isProductAllowedInState({ allowedStates: "[]", stateCode: "TX", isDefenseProtection: true }),
    ).toBe(false);
    expect(
      isProductAllowedInState({ allowedStates: "[]", stateCode: "TX", isDefenseProtection: false }),
    ).toBe(true);
    expect(
      isProductAllowedInState({
        allowedStates: '["TX","OK"]',
        stateCode: "tx",
        isDefenseProtection: true,
      }),
    ).toBe(true);
    expect(
      isProductAllowedInState({
        allowedStates: '["TX"]',
        stateCode: "NY",
        isDefenseProtection: true,
      }),
    ).toBe(false);
  });
});

describe("sitemap shape (visible departments + stocked collections)", () => {
  it("visible departments + stocked collections map to host-relative store paths only", async () => {
    const test = createTestD1();
    current = test;
    setDepartmentStatus(test.raw, "dept_electronics", "active");
    setDepartmentStatus(test.raw, "dept_maker_lab", "active");
    seedProduct(test.raw, { id: "p1", collectionId: "col_pc" });
    // Maker Lab is active but holds no active product, so it stays out.
    const departments = await listVisibleDepartments(test.db);
    const urls: string[] = [];
    for (const department of departments) {
      urls.push(departmentPath(department.handle));
      const collections = await listVisibleCollectionsInDepartment(test.db, department.id);
      for (const collection of collections) {
        urls.push(departmentCollectionPath(department.handle, collection.handle));
      }
    }
    expect(urls).toEqual(["/store/electronics", "/store/electronics/pc-components"]);
    expect(urls.some((url) => url.includes("workers.dev"))).toBe(false);
  });
});
