import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

const mocks = vi.hoisted(() => ({
  db: null as D1Database | null,
  env: {
    MEDIA: {
      put: async () => undefined,
      delete: async () => undefined,
    },
  } as unknown,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/store/admin-auth", () => ({
  AdminAuthError: class AdminAuthError extends Error {},
  requireAdmin: async () => ({ email: "admin@example.com", via: "dev" }),
}));

vi.mock("@/lib/store/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store/db")>();
  return {
    ...actual,
    getDb: async () => {
      if (!mocks.db) throw new Error("Test database not initialised.");
      return mocks.db;
    },
  };
});

vi.mock("@/lib/store/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store/env")>();
  return {
    ...actual,
    getEnv: async () => mocks.env,
  };
});

import { adjustStock, saveBundle, saveProduct } from "./actions";

let closeDb: (() => void) | null = null;

beforeEach(() => {
  const test = createTestD1();
  mocks.db = test.db;
  closeDb = test.close;
});

afterEach(() => {
  closeDb?.();
  closeDb = null;
  mocks.db = null;
});

function raw() {
  const db = mocks.db as unknown as { sqlite: import("node:sqlite").DatabaseSync };
  return db.sqlite;
}

function seed() {
  const sqlite = raw();
  sqlite
    .prepare(
      `INSERT INTO products (id, handle, title, brand, description, status, created_at, updated_at,
         box_contents, compatibility_notes, country_of_origin, hs_code, featured)
       VALUES ('p1', 'dev-board', 'Dev board', 'Patriotronix', 'A complete product description for the store.', 'draft',
         1, 1, '1 × board', '3.3 V logic', 'China', '8543.70', 0)`,
    )
    .run();
  sqlite
    .prepare(
      `INSERT INTO variants (id, product_id, sku, title, price_cents, cost_cents, stock, weight_g, active)
       VALUES ('v1', 'p1', 'DEV-1', 'Default', 1234, 400, 10, 25, 1)`,
    )
    .run();
}

function productForm(overrides: { status?: string; stock?: number; featured?: boolean } = {}): FormData {
  const form = new FormData();
  form.set("id", "p1");
  form.set("title", "Dev board");
  form.set("handle", "dev-board");
  form.set("brand", "Patriotronix");
  form.set("description", "A complete product description for the store.");
  form.set("status", overrides.status ?? "draft");
  form.set("box_contents", "1 × board");
  form.set("compatibility_notes", "3.3 V logic");
  form.set("country_of_origin", "China");
  form.set("hs_code", "8543.70");
  if (overrides.featured) form.set("featured", "on");
  form.set(
    "specs",
    JSON.stringify([
      { name: "MCU", value: "ESP32-S3" },
      { name: "Voltage", value: "3.3 V" },
      { name: "Interface", value: "USB-C" },
      { name: "GPIO", value: "12" },
      { name: "Weight", value: "25 g" },
    ]),
  );
  form.set(
    "variants",
    JSON.stringify([
      {
        id: "v1",
        sku: "DEV-1",
        title: "Default",
        price: "12.34",
        cost: "4.00",
        stock: overrides.stock ?? 10,
        weight_g: 25,
        fulfilment: "self",
        supplier_id: null,
        active: true,
      },
    ]),
  );
  return form;
}

describe("saveProduct admin action", () => {
  it("never overwrites stock changed by a concurrent sale", async () => {
    seed();
    // Simulate a sale that reduced stock after the edit form was opened with stock=10.
    raw().prepare("UPDATE variants SET stock = 7 WHERE id = 'v1'").run();

    const result = await saveProduct({}, productForm({ stock: 10 }));
    expect(result).toEqual({ ok: "Product saved.", productId: "p1" });

    const variant = raw().prepare("SELECT stock FROM variants WHERE id = 'v1'").get() as {
      stock: number;
    };
    expect(variant.stock).toBe(7);
    const movements = raw()
      .prepare("SELECT COUNT(*) AS c FROM inventory_movements WHERE variant_id = 'v1'")
      .get() as { c: number };
    expect(movements.c).toBe(0);
  });

  it("saves the new data-standard fields and featured flag", async () => {
    seed();
    const form = productForm({ featured: true });
    form.set("box_contents", "1 × board, 2 × headers");
    form.set("compatibility_notes", "3.3 V only");
    form.set("country_of_origin", "Vietnam");
    form.set("hs_code", "8543.70.90");
    const result = await saveProduct({}, form);
    expect(result.ok).toBe("Product saved.");
    const row = raw()
      .prepare(
        "SELECT box_contents, compatibility_notes, country_of_origin, hs_code, featured FROM products WHERE id = 'p1'",
      )
      .get() as Record<string, unknown>;
    expect(row).toMatchObject({
      box_contents: "1 × board, 2 × headers",
      compatibility_notes: "3.3 V only",
      country_of_origin: "Vietnam",
      hs_code: "8543.70.90",
      featured: 1,
    });
  });

  it("blocks an Active product that does not meet the full data standard", async () => {
    seed();
    const form = productForm({ status: "active" });
    form.set("description", "short");
    const result = await saveProduct({}, form);
    expect(result.error).toMatch(/^Cannot set Active yet:/);
    expect(result.fieldErrors?.description).toContain("description");
    expect(result.fieldErrors?.media).toContain("3 images");
    expect(result.fieldErrors?.datasheet).toContain("datasheet");
    const row = raw().prepare("SELECT status FROM products WHERE id = 'p1'").get() as {
      status: string;
    };
    expect(row.status).toBe("draft");
  });

  it("allows Active when every data-standard field is present", async () => {
    seed();
    const sqlite = raw();
    for (let index = 0; index < 3; index += 1) {
      sqlite
        .prepare(
          "INSERT INTO media (id, product_id, r2_key, alt, sort, created_at) VALUES (?, 'p1', ?, ?, ?, ?)",
        )
        .run(`m${index}`, `products/board-${index}.jpg`, "Dev board photo", index, Date.now());
    }
    sqlite.prepare("UPDATE products SET datasheet_key = 'datasheets/board.pdf' WHERE id = 'p1'").run();

    const result = await saveProduct({}, productForm({ status: "active" }));
    expect(result).toEqual({ ok: "Product saved.", productId: "p1" });
    const row = raw().prepare("SELECT status FROM products WHERE id = 'p1'").get() as {
      status: string;
    };
    expect(row.status).toBe("active");
  });
});

describe("adjustStock admin action", () => {
  it("records a true stock delta and audit actor", async () => {
    seed();
    const positive = new FormData();
    positive.set("variant_id", "v1");
    positive.set("delta", "3");
    positive.set("reason", "Counted shelf");
    expect(await adjustStock(positive)).toEqual({ ok: "Stock for DEV-1 adjusted by +3." });
    expect(
      (raw().prepare("SELECT stock FROM variants WHERE id = 'v1'").get() as { stock: number }).stock,
    ).toBe(13);

    const negative = new FormData();
    negative.set("variant_id", "v1");
    negative.set("delta", "-2");
    negative.set("reason", "Damaged in storage");
    expect(await adjustStock(negative)).toEqual({ ok: "Stock for DEV-1 adjusted by -2." });
    expect(
      (raw().prepare("SELECT stock FROM variants WHERE id = 'v1'").get() as { stock: number }).stock,
    ).toBe(11);

    const movements = raw()
      .prepare("SELECT delta, reason, actor FROM inventory_movements WHERE variant_id = 'v1' ORDER BY rowid")
      .all() as Array<{ delta: number; reason: string; actor: string }>;
    expect(movements).toEqual([
      { delta: 3, reason: "Counted shelf", actor: "admin@example.com" },
      { delta: -2, reason: "Damaged in storage", actor: "admin@example.com" },
    ]);

    const bad = new FormData();
    bad.set("variant_id", "v1");
    bad.set("delta", "0");
    bad.set("reason", "no");
    const result = await adjustStock(bad);
    expect(result.error).toBeTruthy();
  });
});

describe("saveBundle admin action", () => {
  function seedBundleParts() {
    const sqlite = raw();
    sqlite
      .prepare(
        `INSERT INTO products (id, handle, title, created_at, updated_at)
         VALUES ('pb', 'bundle', 'Bundle', 1, 1), ('pc', 'parts', 'Parts', 1, 1)`,
      )
      .run();
    sqlite
      .prepare(
        `INSERT INTO variants (id, product_id, sku, title, price_cents, stock, weight_g)
         VALUES ('bundle', 'pb', 'BUNDLE', 'Default', 3000, 0, 100),
                ('c1', 'pc', 'C1', 'Default', 1000, 5, 50),
                ('c2', 'pc', 'C2', 'Default', 500, 4, 50)`,
      )
      .run();
  }

  it("saves components, rejects self-inclusion and clears back to ordinary stock", async () => {
    seedBundleParts();
    const form = new FormData();
    form.set("bundle_variant_id", "bundle");
    form.set(
      "components",
      JSON.stringify([
        { component_variant_id: "c1", qty: 2 },
        { component_variant_id: "c2", qty: 1 },
      ]),
    );
    const saved = await saveBundle(form);
    expect(saved.ok).toContain("now has 2 components");
    const rows = raw()
      .prepare("SELECT component_variant_id, qty FROM bundle_items WHERE bundle_variant_id = 'bundle' ORDER BY component_variant_id")
      .all() as Array<{ component_variant_id: string; qty: number }>;
    expect(rows).toEqual([
      { component_variant_id: "c1", qty: 2 },
      { component_variant_id: "c2", qty: 1 },
    ]);

    const selfForm = new FormData();
    selfForm.set("bundle_variant_id", "c1");
    selfForm.set("components", JSON.stringify([{ component_variant_id: "c1", qty: 1 }]));
    const selfResult = await saveBundle(selfForm);
    expect(selfResult.error).toContain("cannot include itself");

    const clearForm = new FormData();
    clearForm.set("bundle_variant_id", "bundle");
    clearForm.set("intent", "clear");
    const cleared = await saveBundle(clearForm);
    expect(cleared.ok).toContain("cleared");
    const remaining = raw()
      .prepare("SELECT COUNT(*) AS c FROM bundle_items WHERE bundle_variant_id = 'bundle'")
      .get() as { c: number };
    expect(remaining.c).toBe(0);
  });

  it("rejects nested bundles", async () => {
    seedBundleParts();
    const outer = new FormData();
    outer.set("bundle_variant_id", "bundle");
    outer.set("components", JSON.stringify([{ component_variant_id: "c1", qty: 1 }]));
    expect((await saveBundle(outer)).ok).toBeTruthy();

    // Make c1 act as a bundle containing c2.
    const inner = new FormData();
    inner.set("bundle_variant_id", "c1");
    inner.set("components", JSON.stringify([{ component_variant_id: "c2", qty: 1 }]));
    expect((await saveBundle(inner)).error).toContain("already a component");
  });
});
