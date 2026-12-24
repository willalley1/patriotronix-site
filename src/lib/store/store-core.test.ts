import { afterEach, describe, expect, it } from "vitest";

import { createTestD1 } from "@/lib/test-utils/fake-d1";

import {
  bundleAvailable,
  cartAvailabilityMap,
  explodeToStockUnits,
  loadAvailabilityMap,
} from "./availability";
import {
  consumeDiscountHold,
  holdDiscount,
  releaseDiscountHold,
  releaseExpiredDiscountHolds,
  stripeCouponId,
} from "./discounts";
import type { StoreEnv } from "./env";
import {
  pickAvailableNotifyRows,
  restockEmailMessage,
  sendRestockAlerts,
} from "./notifications";
import {
  cancelPendingOrder,
  commitStock,
  insertPendingOrder,
  markOrderPaid,
  restockOrder,
} from "./orders";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function insertProduct(
  raw: ReturnType<typeof createTestD1>["raw"],
  input: {
    id: string;
    handle?: string;
    title?: string;
    status?: "draft" | "active" | "archived";
    description?: string;
  },
): void {
  raw.sqlite
    .prepare(
      `INSERT INTO products (id, handle, title, brand, description, status, created_at, updated_at)
       VALUES (?, ?, ?, '', ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.handle ?? input.id,
      input.title ?? "Test product",
      input.description ?? "A test product description that is long enough for the data standard.",
      input.status ?? "active",
      Date.now(),
      Date.now(),
    );
}

function insertVariant(
  raw: ReturnType<typeof createTestD1>["raw"],
  input: {
    id: string;
    productId: string;
    sku?: string;
    stock: number;
    active?: number;
    title?: string;
    price?: number;
  },
): void {
  raw.sqlite
    .prepare(
      `INSERT INTO variants (id, product_id, sku, title, price_cents, cost_cents, stock, weight_g, active)
       VALUES (?, ?, ?, ?, ?, 100, ?, 100, ?)`,
    )
    .run(
      input.id,
      input.productId,
      input.sku ?? input.id.toUpperCase(),
      input.title ?? "Default",
      input.price ?? 1000,
      input.stock,
      input.active ?? 1,
    );
}

function insertCart(raw: ReturnType<typeof createTestD1>["raw"], id: string): void {
  raw.sqlite
    .prepare("INSERT INTO carts (id, created_at, updated_at) VALUES (?, ?, ?)")
    .run(id, Date.now(), Date.now());
}

function insertReservation(
  raw: ReturnType<typeof createTestD1>["raw"],
  input: { id: string; cartId: string; variantId: string; qty: number; expiresAt?: number },
): void {
  raw.sqlite
    .prepare(
      `INSERT INTO reservations (id, cart_id, variant_id, qty, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.id,
      input.cartId,
      input.variantId,
      input.qty,
      input.expiresAt ?? Date.now() + 60_000,
      Date.now(),
    );
}

function insertDiscount(
  raw: ReturnType<typeof createTestD1>["raw"],
  input: { code: string; maxUses: number | null; used?: number },
): void {
  raw.sqlite
    .prepare(
      `INSERT INTO discounts (code, kind, value, min_subtotal_cents, expires_at, max_uses, used, active, created_at)
       VALUES (?, 'percent', 10, 0, NULL, ?, ?, 1, ?)`,
    )
    .run(input.code, input.maxUses, input.used ?? 0, Date.now());
}

function insertPendingOrderRow(
  raw: ReturnType<typeof createTestD1>["raw"],
  input: { id: string; sessionId?: string; discountCode?: string | null; cartId?: string | null },
): void {
  raw.sqlite
    .prepare(
      `INSERT INTO orders (id, stripe_session_id, cart_id, status, email, discount_code, placed_at)
       VALUES (?, ?, ?, 'pending', 'buyer@example.com', ?, ?)`,
    )
    .run(
      input.id,
      input.sessionId ?? `sess_${input.id}`,
      input.cartId ?? null,
      input.discountCode ?? null,
      Date.now(),
    );
}

describe("availability and holds", () => {
  it("does not subtract a cart's own reservation from available stock", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "p1" });
      insertVariant(raw, { id: "v1", productId: "p1", stock: 5 });
      insertCart(raw, "cart-a");
      insertCart(raw, "cart-b");
      insertReservation(raw, { id: "r1", cartId: "cart-a", variantId: "v1", qty: 3 });

      const own = await cartAvailabilityMap(db, ["v1"], "cart-a");
      expect(own.get("v1")?.available).toBe(5);

      const other = await cartAvailabilityMap(db, ["v1"], "cart-b");
      expect(other.get("v1")?.available).toBe(2);

      const anonymous = await cartAvailabilityMap(db, ["v1"], null);
      expect(anonymous.get("v1")?.available).toBe(2);

      expect((await loadAvailabilityMap(db, ["v1"])).get("v1")?.available).toBe(5);
    } finally {
      close();
    }
  });

  it("ignores expired reservations and never reports negative availability", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "p1" });
      insertVariant(raw, { id: "v1", productId: "p1", stock: 2 });
      insertCart(raw, "cart-a");
      insertReservation(raw, {
        id: "r-expired",
        cartId: "cart-a",
        variantId: "v1",
        qty: 2,
        expiresAt: Date.now() - 1_000,
      });
      expect((await cartAvailabilityMap(db, ["v1"], "cart-b")).get("v1")?.available).toBe(2);

      insertCart(raw, "cart-b");
      insertReservation(raw, { id: "r-live", cartId: "cart-b", variantId: "v1", qty: 9 });
      expect((await cartAvailabilityMap(db, ["v1"], "cart-a")).get("v1")?.available).toBe(0);
    } finally {
      close();
    }
  });

  it("derives bundle availability from component stock and other-cart holds", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "pb", handle: "bundle" });
      insertProduct(raw, { id: "pc", handle: "components" });
      insertVariant(raw, { id: "bundle", productId: "pb", stock: 0 });
      insertVariant(raw, { id: "c1", productId: "pc", stock: 4 });
      insertVariant(raw, { id: "c2", productId: "pc", stock: 3 });
      raw.sqlite
        .prepare(
          "INSERT INTO bundle_items (bundle_variant_id, component_variant_id, qty) VALUES (?, ?, ?), (?, ?, ?)",
        )
        .run("bundle", "c1", 2, "bundle", "c2", 1);

      expect(bundleAvailable([{ qty: 2, stock: 4, active: 1 }, { qty: 1, stock: 3, active: 1 }])).toBe(2);
      expect(bundleAvailable([{ qty: 2, stock: 4, active: 0 }])).toBe(0);
      expect(bundleAvailable([])).toBe(0);

      const available = await cartAvailabilityMap(db, ["bundle"], null);
      expect(available.get("bundle")).toMatchObject({ is_bundle: true, available: 2 });

      insertCart(raw, "cart-a");
      insertCart(raw, "cart-b");
      insertReservation(raw, { id: "r1", cartId: "cart-a", variantId: "c1", qty: 3 });
      const blocked = await cartAvailabilityMap(db, ["bundle"], "cart-b");
      expect(blocked.get("bundle")?.available).toBe(0);
      const ownHold = await cartAvailabilityMap(db, ["bundle"], "cart-a");
      expect(ownHold.get("bundle")?.available).toBe(2);

      const exploded = await explodeToStockUnits(db, [{ variant_id: "bundle", qty: 2 }]);
      expect(Object.fromEntries(exploded)).toEqual({ c1: 4, c2: 2 });
    } finally {
      close();
    }
  });
});

describe("discount limits", () => {
  it("enforces max_uses atomically across live holds and frees released holds", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertDiscount(raw, { code: "LIMIT2", maxUses: 2 });
      insertPendingOrderRow(raw, { id: "o1", discountCode: "LIMIT2" });
      insertPendingOrderRow(raw, { id: "o2", discountCode: "LIMIT2" });
      insertPendingOrderRow(raw, { id: "o3", discountCode: "LIMIT2" });
      const expires = Date.now() + 60_000;

      expect(await holdDiscount(db, "limit2", "o1", expires)).toBe(true);
      expect(await holdDiscount(db, "LIMIT2", "o2", expires)).toBe(true);
      expect(await holdDiscount(db, "LIMIT2", "o3", expires)).toBe(false);

      // Releasing one hold frees that use.
      await releaseDiscountHold(db, "o1");
      expect(await holdDiscount(db, "LIMIT2", "o3", expires)).toBe(true);
      expect(await holdDiscount(db, "LIMIT2", "o3", expires)).toBe(false);

      // Expired holds stop counting after the lazy sweep.
      const future = Date.now() + 120_000;
      expect(await releaseExpiredDiscountHolds(db, future)).toBeGreaterThan(0);
      insertPendingOrderRow(raw, { id: "o4", discountCode: "LIMIT2" });
      expect(await holdDiscount(db, "LIMIT2", "o4", future, future)).toBe(true);
    } finally {
      close();
    }
  });

  it("consumes a use once on payment and is idempotent", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertDiscount(raw, { code: "ONCE", maxUses: 5 });
      insertPendingOrderRow(raw, { id: "o1", discountCode: "ONCE" });
      expect(await holdDiscount(db, "ONCE", "o1", Date.now() + 60_000)).toBe(true);

      expect(await consumeDiscountHold(db, "o1")).toBe(true);
      expect(await consumeDiscountHold(db, "o1")).toBe(false);

      const used = raw.sqlite.prepare("SELECT used FROM discounts WHERE code = 'ONCE'").get() as {
        used: number;
      };
      expect(used.used).toBe(1);
      const hold = raw.sqlite
        .prepare("SELECT status FROM discount_holds WHERE order_id = 'o1'")
        .get() as { status: string };
      expect(hold.status).toBe("used");
    } finally {
      close();
    }
  });

  it("cancelling a pending order releases its discount hold and cart reservation", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "p1" });
      insertVariant(raw, { id: "v1", productId: "p1", stock: 5 });
      insertCart(raw, "cart-a");
      insertDiscount(raw, { code: "CANCEL", maxUses: 1 });
      insertPendingOrderRow(raw, {
        id: "o1",
        sessionId: "sess_cancel",
        discountCode: "CANCEL",
        cartId: "cart-a",
      });
      insertReservation(raw, { id: "r1", cartId: "cart-a", variantId: "v1", qty: 1 });
      expect(await holdDiscount(db, "CANCEL", "o1", Date.now() + 60_000)).toBe(true);

      await cancelPendingOrder(db, "sess_cancel");
      const order = raw.sqlite
        .prepare("SELECT status FROM orders WHERE id = 'o1'")
        .get() as { status: string };
      expect(order.status).toBe("cancelled");
      const hold = raw.sqlite
        .prepare("SELECT status FROM discount_holds WHERE order_id = 'o1'")
        .get() as { status: string };
      expect(hold.status).toBe("released");
      expect(
        (raw.sqlite.prepare("SELECT COUNT(*) AS c FROM reservations WHERE cart_id = 'cart-a'").get() as {
          c: number;
        }).c,
      ).toBe(0);
    } finally {
      close();
    }
  });

  it("versions Stripe coupon ids when discount terms change", () => {
    const base = {
      code: "BENCH10",
      kind: "percent" as const,
      value: 10,
      min_subtotal_cents: 0,
      expires_at: null,
      max_uses: null,
      used: 0,
      active: 1 as const,
      created_at: 0,
    };
    expect(stripeCouponId(base)).toBe(stripeCouponId({ ...base }));
    expect(stripeCouponId(base)).not.toBe(stripeCouponId({ ...base, value: 15 }));
    expect(stripeCouponId(base)).not.toBe(stripeCouponId({ ...base, max_uses: 10 }));
    expect(stripeCouponId(base)).not.toBe(stripeCouponId({ ...base, min_subtotal_cents: 5000 }));
  });
});

describe("idempotent stock commit and refund", () => {
  it("commits a sale once, clears the cart and restocks a refund once", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "p1" });
      insertVariant(raw, { id: "v1", productId: "p1", stock: 10 });
      insertCart(raw, "cart-a");
      raw.sqlite
        .prepare("INSERT INTO cart_items (cart_id, variant_id, qty) VALUES ('cart-a', 'v1', 2)")
        .run();
      insertReservation(raw, { id: "r1", cartId: "cart-a", variantId: "v1", qty: 2 });

      await insertPendingOrder(db, {
        id: "order-1",
        sessionId: "sess_1",
        cartId: "cart-a",
        email: "buyer@example.com",
        name: "Test Buyer",
        shippingJson: null,
        totals: { subtotal: 2000, shipping: 0, tax: 0, discount: 0, total: 2000, currency: "usd" },
        items: [
          { variantId: "v1", sku: "V1", title: "Test product", qty: 2, unitPrice: 1000, unitCost: 100 },
        ],
      });

      const paidInput = {
        sessionId: "sess_1",
        paymentIntent: "pi_1",
        email: "buyer@example.com",
        name: "Test Buyer",
        shippingJson: null,
        subtotal: 2000,
        shipping: 0,
        tax: 0,
        discount: 0,
        total: 2000,
        currency: "usd",
      };
      const first = await markOrderPaid(db, paidInput);
      expect(first).toEqual({ orderId: "order-1", committed: true });
      const second = await markOrderPaid(db, paidInput);
      expect(second.committed).toBe(false);

      const variant = raw.sqlite.prepare("SELECT stock FROM variants WHERE id = 'v1'").get() as {
        stock: number;
      };
      expect(variant.stock).toBe(8);
      const saleMovements = raw.sqlite
        .prepare("SELECT delta, reason FROM inventory_movements WHERE order_id = 'order-1'")
        .all() as Array<{ delta: number; reason: string }>;
      expect(saleMovements).toEqual([{ delta: -2, reason: "sale" }]);
      expect(
        (raw.sqlite.prepare("SELECT COUNT(*) AS c FROM reservations WHERE cart_id = 'cart-a'").get() as {
          c: number;
        }).c,
      ).toBe(0);
      expect(
        (raw.sqlite.prepare("SELECT COUNT(*) AS c FROM cart_items WHERE cart_id = 'cart-a'").get() as {
          c: number;
        }).c,
      ).toBe(0);

      expect(await restockOrder(db, "order-1", "admin@example.com")).toBe(true);
      expect(await restockOrder(db, "order-1", "admin@example.com")).toBe(false);
      const restocked = raw.sqlite.prepare("SELECT stock FROM variants WHERE id = 'v1'").get() as {
        stock: number;
      };
      expect(restocked.stock).toBe(10);
      const order = raw.sqlite
        .prepare("SELECT status, restocked FROM orders WHERE id = 'order-1'")
        .get() as { status: string; restocked: number };
      expect(order).toEqual({ status: "refunded", restocked: 1 });
      const refundMovements = raw.sqlite
        .prepare("SELECT delta, reason FROM inventory_movements WHERE order_id = 'order-1'")
        .all() as Array<{ delta: number; reason: string }>;
      expect(refundMovements).toEqual([
        { delta: -2, reason: "sale" },
        { delta: 2, reason: "refund" },
      ]);
    } finally {
      close();
    }
  });

  it("commits and restocks bundle component stock, not the bundle variant", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "pb", handle: "bundle" });
      insertProduct(raw, { id: "pc", handle: "components" });
      insertVariant(raw, { id: "bundle", productId: "pb", stock: 0 });
      insertVariant(raw, { id: "c1", productId: "pc", stock: 5 });
      insertVariant(raw, { id: "c2", productId: "pc", stock: 3 });
      raw.sqlite
        .prepare(
          "INSERT INTO bundle_items (bundle_variant_id, component_variant_id, qty) VALUES (?, ?, ?), (?, ?, ?)",
        )
        .run("bundle", "c1", 2, "bundle", "c2", 1);

      await insertPendingOrder(db, {
        id: "order-b",
        sessionId: "sess_b",
        cartId: "",
        email: "buyer@example.com",
        name: null,
        shippingJson: null,
        totals: { subtotal: 3000, shipping: 0, tax: 0, discount: 0, total: 3000, currency: "usd" },
        items: [
          { variantId: "bundle", sku: "BUNDLE", title: "Bundle", qty: 2, unitPrice: 1500, unitCost: 100 },
        ],
      });
      const commit = await commitStock(db, "order-b");
      expect(commit).toBe(true);
      const stock = () => {
        const rows = raw.sqlite
          .prepare("SELECT id, stock FROM variants WHERE id IN ('bundle', 'c1', 'c2') ORDER BY id")
          .all() as Array<{ id: string; stock: number }>;
        return Object.fromEntries(rows.map((row) => [row.id, row.stock]));
      };
      expect(stock()).toEqual({ bundle: 0, c1: 1, c2: 1 });
      expect(await restockOrder(db, "order-b", "admin@example.com")).toBe(true);
      expect(stock()).toEqual({ bundle: 0, c1: 5, c2: 3 });
    } finally {
      close();
    }
  });
});

describe("restock alerts", () => {
  const env = { RESEND_API_KEY: "re_test_key" } as unknown as StoreEnv;

  function seedNotify(
    raw: ReturnType<typeof createTestD1>["raw"],
    input: { id: string; email: string; variantId: string; createdAt?: number },
  ): void {
    raw.sqlite
      .prepare(
        "INSERT INTO notify_requests (id, email, variant_id, created_at, notified_at) VALUES (?, ?, ?, ?, NULL)",
      )
      .run(input.id, input.email, input.variantId, input.createdAt ?? Date.now());
    raw.sqlite
      .prepare("UPDATE settings SET value = 'store@patriotronix.com' WHERE key = 'from_email'")
      .run();
  }

  it("selects only rows whose variant is available and builds a one-time message", () => {
    const base = {
      email: "waiting@example.com",
      variant_title: "Default",
      variant_sku: "SKU",
      product_title: "Product",
      product_handle: "product",
    };
    const rows = [
      { id: "n1", variant_id: "v1", ...base },
      { id: "n2", variant_id: "v2", ...base },
    ];
    const map = new Map([
      ["v1", { available: 0 }],
      ["v2", { available: 2 }],
    ]);
    expect(pickAvailableNotifyRows(rows, map).map((row) => row.id)).toEqual(["n2"]);

    const message = restockEmailMessage({
      productTitle: "Dev board",
      variantTitle: "Default",
      productHandle: "dev-board",
      origin: "https://patriotronix.com/",
    });
    expect(message.subject).toBe("Dev board is back in stock");
    expect(message.text).toContain("https://patriotronix.com/store/products/dev-board");
    expect(message.text).toContain("No further messages");
  });

  it("sends once, marks notified_at, and leaves failed sends pending for retry", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "p1", title: "Dev board" });
      insertVariant(raw, { id: "v1", productId: "p1", stock: 0, title: "Default" });
      seedNotify(raw, {
        id: "n1",
        email: "waiting@example.com",
        variantId: "v1",
        createdAt: Date.now() - 2_000,
      });
      seedNotify(raw, {
        id: "n2",
        email: "fails@example.com",
        variantId: "v1",
        createdAt: Date.now() - 1_000,
      });

      let calls = 0;
      let failFailsOnce = true;
      globalThis.fetch = (async (_url, init) => {
        calls += 1;
        const body = JSON.parse(String(init?.body ?? "{}")) as { to?: string[] };
        if (body.to?.includes("fails@example.com") && failFailsOnce) {
          failFailsOnce = false;
          return new Response("down", { status: 503 });
        }
        return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
      }) as typeof fetch;

      // Nothing available yet: no email and nothing marked.
      expect(await sendRestockAlerts(env, db)).toEqual({ sent: 0, pending: 2 });
      expect(calls).toBe(0);
      expect(
        (raw.sqlite.prepare("SELECT COUNT(*) AS c FROM notify_requests WHERE notified_at IS NOT NULL").get() as { c: number }).c,
      ).toBe(0);

      // Stock arrives: the first address sends; the second provider call fails and stays pending.
      raw.sqlite.prepare("UPDATE variants SET stock = 4 WHERE id = 'v1'").run();
      expect(await sendRestockAlerts(env, db)).toEqual({ sent: 1, pending: 1 });
      expect(calls).toBe(2);
      const rows = raw.sqlite
        .prepare("SELECT id, notified_at FROM notify_requests ORDER BY id")
        .all() as Array<{ id: string; notified_at: number | null }>;
      expect(rows[0]?.notified_at).not.toBeNull();
      expect(rows[1]?.notified_at).toBeNull();

      // Retry sends the failed one only.
      expect(await sendRestockAlerts(env, db)).toEqual({ sent: 1, pending: 0 });
      expect(calls).toBe(3);
      expect(await sendRestockAlerts(env, db)).toEqual({ sent: 0, pending: 0 });
    } finally {
      close();
    }
  });

  it("does not mark rows when email is not configured", async () => {
    const { db, raw, close } = createTestD1();
    try {
      insertProduct(raw, { id: "p1" });
      insertVariant(raw, { id: "v1", productId: "p1", stock: 5 });
      raw.sqlite
        .prepare("INSERT INTO notify_requests (id, email, variant_id, created_at) VALUES ('n1', 'a@example.com', 'v1', ?)")
        .run(Date.now());
      expect(await sendRestockAlerts({} as StoreEnv, db)).toEqual({ sent: 0, pending: 0 });
      const row = raw.sqlite
        .prepare("SELECT notified_at FROM notify_requests WHERE id = 'n1'")
        .get() as { notified_at: number | null };
      expect(row.notified_at).toBeNull();
    } finally {
      close();
    }
  });
});

