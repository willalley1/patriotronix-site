import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as supplierWebhookPost } from "@/app/api/webhooks/suppliers/[provider]/route";
import type { StoreEnv } from "@/lib/store/env";
import { createTestD1 } from "@/lib/test-utils/fake-d1";
import { hmacSha256Base64, hmacSha256Hex } from "../crypto";
import type { SupplierFulfillmentRequest } from "../types";
import { printfulAdapter } from "./printful";
import { printifyAdapter } from "./printify";
import { prodigiAdapter } from "./prodigi";

let mockedEnv: StoreEnv | null = null;

vi.mock("@/lib/store/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store/env")>();
  return {
    ...actual,
    getEnv: async () => {
      if (!mockedEnv) {
        throw new Error("mockedEnv not set in test");
      }
      return mockedEnv;
    },
  };
});

function makeEnv(db: D1Database, overrides: Partial<StoreEnv> = {}): StoreEnv {
  return {
    DB: db,
    MEDIA: {} as R2Bucket,
    ASSETS: {} as Fetcher,
    PRINTFUL_API_TOKEN: "pf_test_token_123",
    PRINTFUL_WEBHOOK_SECRET: "pf_wh_secret_abc",
    PRINTFUL_STORE_ID: "19270887",
    PRINTIFY_API_TOKEN: "pfy_test_token_123",
    PRINTIFY_WEBHOOK_SECRET: "pfy_wh_secret_abc",
    PRODIGI_API_KEY: "prodigi_test_key_123",
    PRODIGI_WEBHOOK_SECRET: "prodigi_wh_secret_abc",
    ...overrides,
  } as StoreEnv;
}

function makeFulfillmentRequest(): SupplierFulfillmentRequest {
  return {
    orderId: "ord_100",
    fulfillmentId: "ful_100",
    idempotencyKey: "ord_100:sup_1",
    email: "buyer@example.com",
    shippingAddress: {
      name: "Jane Doe",
      line1: "100 Main St",
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
      phone: "512-555-0100",
    },
    items: [
      {
        orderItemId: "oi_1",
        variantId: "var_1",
        sku: "TEE-BLK-L",
        supplierSku: "9001",
        title: "Patriotronix Tee",
        qty: 2,
        unitPriceCents: 2800,
        unitCostCents: 1500,
        isDigital: false,
        meta: {
          sync_variant_id: 9001,
          catalog_variant_id: 4012,
          product_id: "prod_pfy_1",
          variant_id: 555,
        },
      },
    ],
  };
}

describe("POD adapters (Printful, Printify, Prodigi)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    mockedEnv = null;
  });

  describe("testConnection", () => {
    it("Printful: verifies token via /store and fails cleanly when token is missing", async () => {
      const { db } = createTestD1();
      const missingEnv = makeEnv(db, { PRINTFUL_API_TOKEN: "placeholder" });
      const missingRes = await printfulAdapter.testConnection(missingEnv, {});
      expect(missingRes.ok).toBe(false);

      const fetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ code: 200, result: { id: 42, name: "Patriotronix" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const env = makeEnv(db);
      const okRes = await printfulAdapter.testConnection(env, {});
      expect(okRes.ok).toBe(true);
      expect(okRes.details).toEqual({ storeCount: 1, storeId: 42 });
      expect(fetchMock).toHaveBeenCalledWith(
        "https://api.printful.com/stores",
        expect.objectContaining({
          headers: expect.any(Headers),
        }),
      );
    });

    it("Printify: verifies /shops.json and checks configured shop_id", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      globalThis.fetch = vi.fn(async () =>
        new Response(JSON.stringify([{ id: 777, title: "Main Shop" }]), { status: 200 }),
      ) as unknown as typeof fetch;

      const okRes = await printifyAdapter.testConnection(env, { shop_id: "777" });
      expect(okRes.ok).toBe(true);

      const badShopRes = await printifyAdapter.testConnection(env, { shop_id: "999" });
      expect(badShopRes.ok).toBe(false);
    });

    it("Prodigi: routes to sandbox vs live URL based on config.sandbox", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      const fetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ outcome: "Ok", orders: [] }), { status: 200 }),
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      await prodigiAdapter.testConnection(env, { sandbox: true });
      expect(fetchMock).toHaveBeenLastCalledWith(
        "https://api.sandbox.prodigi.com/v4.0/orders?top=1",
        expect.anything(),
      );

      await prodigiAdapter.testConnection(env, { sandbox: false });
      expect(fetchMock).toHaveBeenLastCalledWith(
        "https://api.prodigi.com/v4.0/orders?top=1",
        expect.anything(),
      );
    });
  });

  describe("lookupProduct (Draft only, no invented prices)", () => {
    it("Printful: maps sync products and computes markup_percent without inventing missing prices", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);

      globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
        const u = String(url);
        if (u.includes("/store/products?")) {
          return new Response(
            JSON.stringify({
              result: [{ id: 101, name: "Flag Tee", thumbnail_url: "https://cdn.example/tee.png" }],
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            result: {
              sync_product: { id: 101, name: "Flag Tee", thumbnail_url: "https://cdn.example/tee.png" },
              sync_variants: [
                { id: 9001, name: "Flag Tee - L", retail_price: "20.00", product: { variant_id: 4012 } },
                { id: 9002, name: "Flag Tee - XL", product: { variant_id: 4013 } },
              ],
            },
          }),
          { status: 200 },
        );
      }) as unknown as typeof fetch;

      const drafts = await printfulAdapter.lookupProduct(env, { markup_percent: 50 }, "Flag");
      expect(drafts).toHaveLength(1);
      expect(drafts[0]!.variants[0]).toMatchObject({
        supplierSku: "9001",
        costCents: 2000,
        suggestedPriceCents: 3000,
        isDigital: false,
      });
      // Missing price must stay 0 / undefined, never invented
      expect(drafts[0]!.variants[1]!.costCents).toBe(0);
      expect(drafts[0]!.variants[1]!.suggestedPriceCents).toBeUndefined();
    });

    it("Printify: requires shop_id and maps productId:variantId compound SKU", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);

      await expect(printifyAdapter.lookupProduct(env, {}, "mug")).rejects.toThrow(/shop_id/);

      globalThis.fetch = vi.fn(async () =>
        new Response(
          JSON.stringify({
            data: [
              {
                id: "prod_pfy_1",
                title: "Patriot Mug",
                description: "Ceramic mug",
                images: [{ src: "https://cdn.example/mug.png" }],
                variants: [{ id: 555, title: "11oz", cost: 1000, grams: 320, is_enabled: true }],
              },
            ],
          }),
          { status: 200 },
        ),
      ) as unknown as typeof fetch;

      const drafts = await printifyAdapter.lookupProduct(
        env,
        { shop_id: "777", markup_percent: 40 },
        "Mug",
      );
      expect(drafts).toHaveLength(1);
      expect(drafts[0]!.variants[0]).toMatchObject({
        supplierSku: "prod_pfy_1:555",
        costCents: 1000,
        suggestedPriceCents: 1400,
        weightG: 320,
      });
    });

    it("Prodigi: looks up SKU and returns empty array on 404", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);

      globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
        if (String(url).includes("MISSING")) {
          return new Response("Not Found", { status: 404 });
        }
        return new Response(
          JSON.stringify({
            product: {
              sku: "GLOBAL-CAN-16X20",
              description: "16x20 Canvas",
              price: { amount: "25.00" },
            },
          }),
          { status: 200 },
        );
      }) as unknown as typeof fetch;

      expect(await prodigiAdapter.lookupProduct(env, {}, "MISSING")).toEqual([]);
      const found = await prodigiAdapter.lookupProduct(env, {}, "GLOBAL-CAN-16X20");
      expect(found).toHaveLength(1);
      expect(found[0]!.variants[0]!.costCents).toBe(2500);
      expect(found[0]!.variants[0]!.suggestedPriceCents).toBe(3500);
    });
  });

  describe("submitFulfillment (sandbox vs live)", () => {
    it("Printful: sends confirm=false when sandbox=true and confirm=true when sandbox=false", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      const bodies: Array<Record<string, unknown>> = [];

      globalThis.fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
        return new Response(JSON.stringify({ result: { id: 88801 } }), { status: 200 });
      }) as unknown as typeof fetch;

      const req = makeFulfillmentRequest();
      const sandboxRes = await printfulAdapter.submitFulfillment(env, { sandbox: true }, req);
      expect(sandboxRes.status).toBe("submitted");
      expect(sandboxRes.externalOrderId).toBe("88801");
      expect(bodies[0]!.confirm).toBe(false);

      const liveRes = await printfulAdapter.submitFulfillment(env, { sandbox: false }, req);
      expect(liveRes.status).toBe("submitted");
      expect(bodies[1]!.confirm).toBe(true);
    });

    it("Printify: submits to /shops/{shop_id}/orders.json with send_shipping_notification=false", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      let capturedBody: Record<string, unknown> = {};

      globalThis.fetch = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(JSON.stringify({ id: "pfy_ord_9" }), { status: 200 });
      }) as unknown as typeof fetch;

      const res = await printifyAdapter.submitFulfillment(
        env,
        { shop_id: "777" },
        makeFulfillmentRequest(),
      );
      expect(res.status).toBe("submitted");
      expect(res.externalOrderId).toBe("pfy_ord_9");
      expect(capturedBody.send_shipping_notification).toBe(false);
    });

    it("Prodigi: submits to sandbox vs production endpoint based on sandbox flag", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      const urls: string[] = [];

      globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
        urls.push(String(url));
        return new Response(JSON.stringify({ order: { id: "pro_ord_1" } }), { status: 200 });
      }) as unknown as typeof fetch;

      await prodigiAdapter.submitFulfillment(env, { sandbox: true }, makeFulfillmentRequest());
      await prodigiAdapter.submitFulfillment(env, { sandbox: false }, makeFulfillmentRequest());

      expect(urls[0]).toBe("https://api.sandbox.prodigi.com/v4.0/orders");
      expect(urls[1]).toBe("https://api.prodigi.com/v4.0/orders");
    });
  });

  describe("HMAC webhook verification & /api/webhooks/suppliers/[provider]", () => {
    it("verifies valid and rejects invalid HMAC signatures across all 3 POD adapters", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);

      // Printful
      const pfBody = JSON.stringify({
        type: "package_shipped",
        created: 1700000000,
        data: {
          order: { id: 88801 },
          shipment: { carrier: "USPS", tracking_number: "9400111", tracking_url: "https://track.usps/1" },
        },
      });
      const pfSig = await hmacSha256Hex(env.PRINTFUL_WEBHOOK_SECRET!, pfBody);
      expect(
        await printfulAdapter.verifyAndParseWebhook(
          env,
          {},
          pfBody,
          new Headers({ "x-pf-webhook-signature": pfSig }),
        ),
      ).toMatchObject({
        provider: "printful",
        externalOrderId: "88801",
        status: "shipped",
        trackingCarrier: "USPS",
        trackingNumber: "9400111",
      });
      expect(
        await printfulAdapter.verifyAndParseWebhook(
          env,
          {},
          pfBody,
          new Headers({ "x-pf-webhook-signature": "0".repeat(64) }),
        ),
      ).toBeNull();

      // Printify (sha256=<hex>)
      const pfyBody = JSON.stringify({
        id: "evt_pfy_1",
        type: "order:shipment:delivered",
        resource: { id: "pfy_ord_9", data: { shipments: [{ carrier: "UPS", number: "1Z999" }] } },
      });
      const pfySig = `sha256=${await hmacSha256Hex(env.PRINTIFY_WEBHOOK_SECRET!, pfyBody)}`;
      expect(
        await printifyAdapter.verifyAndParseWebhook(
          env,
          {},
          pfyBody,
          new Headers({ "x-pfy-signature": pfySig }),
        ),
      ).toMatchObject({
        provider: "printify",
        externalEventId: "evt_pfy_1",
        externalOrderId: "pfy_ord_9",
        status: "delivered",
      });

      // Prodigi (base64)
      const proBody = JSON.stringify({
        id: "evt_pro_1",
        type: "com.prodigi.order.status.stage.changed",
        data: { order: { id: "pro_ord_1", status: { stage: "InProgress" } } },
      });
      const proSig = await hmacSha256Base64(env.PRODIGI_WEBHOOK_SECRET!, proBody);
      expect(
        await prodigiAdapter.verifyAndParseWebhook(
          env,
          {},
          proBody,
          new Headers({ "x-prodigi-signature": proSig }),
        ),
      ).toMatchObject({
        provider: "prodigi",
        externalEventId: "evt_pro_1",
        externalOrderId: "pro_ord_1",
        status: "in_production",
      });
    });

    it("POST /api/webhooks/suppliers/[provider] enforces signature, updates fulfillment, and deduplicates", async () => {
      const { db, raw } = createTestD1();
      mockedEnv = makeEnv(db);
      const now = Date.now();

      raw.sqlite
        .prepare(
          `INSERT INTO suppliers (id, name, email, lead_time_days, notes, adapter_kind, config_json, webhook_enabled, created_at)
           VALUES ('sup_pf', 'Printful', 'pf@example.com', 3, '', 'printful', '{"auto_fulfill":true}', 1, ?)`,
        )
        .run(now);
      raw.sqlite
        .prepare(
          `INSERT INTO orders (id, stripe_session_id, status, email, name, subtotal_cents, shipping_cents, tax_cents, discount_cents, total_cents, currency, placed_at)
           VALUES ('ord_wh_1', 'cs_wh_1', 'paid', 'buyer@example.com', 'Buyer', 2500, 500, 0, 0, 3000, 'usd', ?)`,
        )
        .run(now);
      raw.sqlite
        .prepare(
          `INSERT INTO supplier_fulfillments (id, order_id, supplier_id, adapter_kind, idempotency_key, status, external_order_id, payload_json, created_at, updated_at)
           VALUES ('ful_wh_1', 'ord_wh_1', 'sup_pf', 'printful', 'ord_wh_1:sup_pf', 'submitted', '88801', '{}', ?, ?)`,
        )
        .run(now, now);

      // Unknown provider -> 404
      const unknownRes = await supplierWebhookPost(
        new Request("https://patriotronix.com/api/webhooks/suppliers/unknown", {
          method: "POST",
          body: "{}",
        }),
        { params: Promise.resolve({ provider: "unknown" }) },
      );
      expect(unknownRes.status).toBe(404);

      // Invalid signature -> 401
      const badSigRes = await supplierWebhookPost(
        new Request("https://patriotronix.com/api/webhooks/suppliers/printful", {
          method: "POST",
          headers: { "x-pf-webhook-signature": "bad" },
          body: JSON.stringify({ type: "package_shipped", data: { order: { id: 88801 } } }),
        }),
        { params: Promise.resolve({ provider: "printful" }) },
      );
      expect(badSigRes.status).toBe(401);

      // Unhandled event with valid signature -> 200 ignored
      const ignoredBody = JSON.stringify({ id: "evt_ign_1", type: "product_synced", data: {} });
      const ignoredSig = await hmacSha256Hex(mockedEnv.PRINTFUL_WEBHOOK_SECRET!, ignoredBody);
      const ignoredRes = await supplierWebhookPost(
        new Request("https://patriotronix.com/api/webhooks/suppliers/printful", {
          method: "POST",
          headers: { "x-pf-webhook-signature": ignoredSig },
          body: ignoredBody,
        }),
        { params: Promise.resolve({ provider: "printful" }) },
      );
      expect(ignoredRes.status).toBe(200);
      expect(await ignoredRes.json()).toMatchObject({ ignored: true });

      // Valid shipped event -> 200 processed + updates fulfillment & order
      const shippedBody = JSON.stringify({
        id: "evt_ship_1",
        type: "package_shipped",
        data: {
          order: { id: 88801 },
          shipment: {
            carrier: "USPS",
            tracking_number: "9400111222",
            tracking_url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111222",
          },
        },
      });
      const shippedSig = await hmacSha256Hex(mockedEnv.PRINTFUL_WEBHOOK_SECRET!, shippedBody);

      const okRes = await supplierWebhookPost(
        new Request("https://patriotronix.com/api/webhooks/suppliers/printful", {
          method: "POST",
          headers: { "x-pf-webhook-signature": shippedSig },
          body: shippedBody,
        }),
        { params: Promise.resolve({ provider: "printful" }) },
      );
      expect(okRes.status).toBe(200);
      expect(await okRes.json()).toMatchObject({
        received: true,
        processed: true,
        fulfillmentId: "ful_wh_1",
        orderId: "ord_wh_1",
      });

      const fulRow = raw.sqlite
        .prepare("SELECT status, tracking_carrier, tracking_number FROM supplier_fulfillments WHERE id = 'ful_wh_1'")
        .get() as { status: string; tracking_carrier: string; tracking_number: string };
      expect(fulRow).toEqual({
        status: "shipped",
        tracking_carrier: "USPS",
        tracking_number: "9400111222",
      });

      const ordRow = raw.sqlite
        .prepare("SELECT status, tracking_number FROM orders WHERE id = 'ord_wh_1'")
        .get() as { status: string; tracking_number: string };
      expect(ordRow).toEqual({ status: "fulfilled", tracking_number: "9400111222" });

      // Replay same event -> 200 deduplicated
      const replayRes = await supplierWebhookPost(
        new Request("https://patriotronix.com/api/webhooks/suppliers/printful", {
          method: "POST",
          headers: { "x-pf-webhook-signature": shippedSig },
          body: shippedBody,
        }),
        { params: Promise.resolve({ provider: "printful" }) },
      );
      expect(replayRes.status).toBe(200);
      expect(await replayRes.json()).toMatchObject({
        received: true,
        deduplicated: true,
        eventId: "evt_ship_1",
      });
    });
  });
  describe("Printful X-PF-Store-Id header", () => {
    it("Printful: sends X-PF-Store-Id from env PRINTFUL_STORE_ID on API calls", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      const fetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ code: 200, result: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      await printfulAdapter.testConnection(env, {});
      await printfulAdapter.lookupProduct(env, {}, "");
      expect(fetchMock.mock.calls.length).toBeGreaterThanOrEqual(2);
      for (const call of fetchMock.mock.calls) {
        const headers = (call as unknown as [string, RequestInit])[1].headers as Headers;
        expect(headers.get("X-PF-Store-Id")).toBe("19270887");
      }
    });

    it("Printful: prefers a store id from supplier config over the env value", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db);
      const fetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ code: 200, result: [] }), { status: 200 }),
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      await printfulAdapter.testConnection(env, { store_id: "555" });
      const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]
        .headers as Headers;
      expect(headers.get("X-PF-Store-Id")).toBe("555");
    });

    it("Printful: returns a clear error and makes no request when no store id is set", async () => {
      const { db } = createTestD1();
      const env = makeEnv(db, {
        PRINTFUL_STORE_ID: "placeholder",
      } as unknown as Partial<StoreEnv>);
      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const res = await printfulAdapter.testConnection(env, {});
      expect(res.ok).toBe(false);
      expect(res.message).toContain("PRINTFUL_STORE_ID");
      await expect(printfulAdapter.lookupProduct(env, {}, "Flag")).rejects.toThrow(
        /PRINTFUL_STORE_ID/,
      );
      const submit = await printfulAdapter.submitFulfillment(env, {}, makeFulfillmentRequest());
      expect(submit.status).toBe("failed");
      expect(submit.errorMessage).toContain("PRINTFUL_STORE_ID");
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
