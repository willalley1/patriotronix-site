import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

const mocks = vi.hoisted(() => ({
  db: null as D1Database | null,
  host: "store.patriotronix.com",
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    connection: async () => undefined,
  };
});

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: mocks.host }),
}));

vi.mock("@/lib/store/db", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store/db")>();
  return {
    ...actual,
    getDb: async () => {
      if (!mocks.db) {
        throw new Error("Test database not initialised.");
      }
      return mocks.db;
    },
  };
});

import sitemap from "./sitemap";

let closeDb: (() => void) | null = null;

beforeEach(() => {
  mocks.host = "store.patriotronix.com";
  const test = createTestD1();
  mocks.db = test.db;
  closeDb = test.close;

  test.raw.exec(`
    UPDATE departments SET status = 'active' WHERE handle = 'electronics';
    INSERT INTO departments (id, handle, title, description, sort, status)
      VALUES ('dept_test_hidden', 'test-hidden', 'Test Hidden', '', 99, 'hidden');
    INSERT INTO collections (id, handle, title, description, sort, department_id) VALUES
      ('col_visible', 'visible-shelf', 'Visible Shelf', '', 1, 'dept_electronics'),
      ('col_hidden', 'hidden-shelf', 'Hidden Shelf', '', 2, 'dept_test_hidden'),
      ('col_empty', 'empty-shelf', 'Empty Shelf', '', 3, 'dept_electronics');
    INSERT INTO products (id, handle, title, status, created_at, updated_at) VALUES
      ('prod_visible', 'visible-widget', 'Visible Widget', 'active', 1, 2),
      ('prod_hidden', 'hidden-widget', 'Hidden Widget', 'active', 1, 3);
    INSERT INTO variants
      (id, product_id, sku, title, price_cents, cost_cents, stock, weight_g, fulfilment, active, sort)
      VALUES
      ('var_visible', 'prod_visible', 'SKU-VIS', 'Default', 1000, 500, 5, 100, 'self', 1, 0),
      ('var_hidden', 'prod_hidden', 'SKU-HID', 'Default', 2000, 1000, 5, 100, 'self', 1, 0);
    INSERT INTO product_collections (product_id, collection_id) VALUES
      ('prod_visible', 'col_visible'),
      ('prod_hidden', 'col_hidden');
  `);
});

afterEach(() => {
  closeDb?.();
  closeDb = null;
  mocks.db = null;
});

test("the store sitemap lists only visible departments, their collections and products", async () => {
  const entries = await sitemap();
  const urls = entries.map((entry) => entry.url);

  expect(urls).toContain("https://store.patriotronix.com/");
  expect(urls).toContain("https://store.patriotronix.com/electronics");
  expect(urls).toContain("https://store.patriotronix.com/electronics/visible-shelf");
  expect(urls).toContain("https://store.patriotronix.com/products/visible-widget");

  expect(urls).not.toContain("https://store.patriotronix.com/test-hidden");
  expect(urls).not.toContain("https://store.patriotronix.com/test-hidden/hidden-shelf");
  expect(urls).not.toContain("https://store.patriotronix.com/products/hidden-widget");
  expect(urls.some((url) => url.includes("/meridian"))).toBe(false);
  expect(urls.some((url) => url.includes("/legal/"))).toBe(false);
});

test("the apex sitemap adds the legal pages only when the indexing gate is on", async () => {
  const original = process.env.NEXT_PUBLIC_LEGAL_INDEXED;
  process.env.NEXT_PUBLIC_LEGAL_INDEXED = "on";
  try {
    mocks.host = "patriotronix.com";
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toContain("https://patriotronix.com/meridian");
    expect(urls).toContain("https://patriotronix.com/legal");
    expect(urls).toContain("https://patriotronix.com/legal/privacy");
    expect(urls).toContain("https://patriotronix.com/legal/claims");
  } finally {
    if (original === undefined) {
      delete process.env.NEXT_PUBLIC_LEGAL_INDEXED;
    } else {
      process.env.NEXT_PUBLIC_LEGAL_INDEXED = original;
    }
  }
});

test("the apex sitemap lists marketing pages only and never noindex routes", async () => {
  mocks.host = "patriotronix.com";
  const entries = await sitemap();
  const urls = entries.map((entry) => entry.url);

  expect(urls).toContain("https://patriotronix.com/");
  expect(urls).toContain("https://patriotronix.com/software");
  expect(urls).toContain("https://patriotronix.com/about");
  expect(urls).toContain("https://patriotronix.com/contact");
  expect(urls).not.toContain("https://patriotronix.com/store");
  expect(urls).toContain("https://patriotronix.com/meridian");
  expect(urls).toContain("https://blog.patriotronix.com/");
  expect(urls.some((url) => url.includes("/legal"))).toBe(false);
  expect(urls.some((url) => url.includes("/waitlist"))).toBe(false);
});