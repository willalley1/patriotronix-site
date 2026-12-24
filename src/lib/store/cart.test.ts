import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

const cookieState = vi.hoisted(() => ({ cartId: "cart-a" }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "ptrx_cart" && cookieState.cartId ? { value: cookieState.cartId } : undefined,
    set: () => undefined,
  }),
}));

import { getCart, reserveCart } from "./cart";

let closeDb: (() => void) | null = null;
let db: D1Database;
let raw: ReturnType<typeof createTestD1>["raw"];

function seed() {
  raw.sqlite
    .prepare(
      `INSERT INTO products (id, handle, title, status, created_at, updated_at)
       VALUES ('p1', 'board', 'Board', 'active', 1, 1)`,
    )
    .run();
  raw.sqlite
    .prepare(
      `INSERT INTO variants (id, product_id, sku, title, price_cents, stock, weight_g, active)
       VALUES ('v1', 'p1', 'BOARD-1', 'Default', 1000, 3, 50, 1)`,
    )
    .run();
  for (const cartId of ["cart-a", "cart-b"]) {
    raw.sqlite
      .prepare("INSERT INTO carts (id, created_at, updated_at) VALUES (?, ?, ?)")
      .run(cartId, Date.now(), Date.now());
  }
  raw.sqlite
    .prepare("INSERT INTO cart_items (cart_id, variant_id, qty) VALUES ('cart-a', 'v1', 2), ('cart-b', 'v1', 1)")
    .run();
}

beforeEach(() => {
  const test = createTestD1();
  db = test.db;
  raw = test.raw as unknown as ReturnType<typeof createTestD1>["raw"];
  closeDb = test.close;
  cookieState.cartId = "cart-a";
  seed();
});

afterEach(() => {
  closeDb?.();
  closeDb = null;
});

describe("cart resume and checkout hold", () => {
  it("excludes the cart's own reservation from availability and allows a resume", async () => {
    raw.sqlite
      .prepare(
        "INSERT INTO reservations (id, cart_id, variant_id, qty, expires_at, created_at) VALUES ('own', 'cart-a', 'v1', 2, ?, ?)",
      )
      .run(Date.now() + 60_000, Date.now());

    const cart = await getCart(db);
    expect(cart.id).toBe("cart-a");
    expect(cart.lines[0]?.available).toBe(3);

    await expect(reserveCart(db, "cart-a")).resolves.toBeUndefined();
    const hold = raw.sqlite
      .prepare("SELECT qty, expires_at FROM reservations WHERE cart_id = 'cart-a' AND variant_id = 'v1'")
      .get() as { qty: number; expires_at: number };
    expect(hold.qty).toBe(2);
    expect(hold.expires_at).toBeGreaterThan(Date.now());
  });

  it("fails with a clean cart error when another cart holds the remaining stock", async () => {
    raw.sqlite
      .prepare(
        "INSERT INTO reservations (id, cart_id, variant_id, qty, expires_at, created_at) VALUES ('other', 'cart-a', 'v1', 3, ?, ?)",
      )
      .run(Date.now() + 60_000, Date.now());
    cookieState.cartId = "cart-b";

    const cart = await getCart(db);
    expect(cart.lines[0]?.available).toBe(0);
    await expect(reserveCart(db, "cart-b")).rejects.toThrow(/has 0 left/);
  });
});
