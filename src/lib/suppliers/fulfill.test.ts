import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StoreEnv } from "@/lib/store/env";
import { createTestD1 } from "@/lib/test-utils/fake-d1";
import { GET as downloadRouteGet } from "@/app/api/downloads/[token]/route";
import { digitalR2Adapter } from "./adapters/digital-r2";
import { manualAdapter } from "./adapters/manual";
import {
  coerceConfigFromFormData,
  getSecretStatuses,
  mergeAdapterConfig,
  parseSupplierConfigJson,
} from "./config";
import {
  hmacSha256Hex,
  issueSignedDownloadToken,
  sha256Hex,
  timingSafeEqual,
  verifyHmacSha256Hex,
  verifySignedDownloadToken,
} from "./crypto";
import {
  applySupplierWebhookEvent,
  approveAndSubmitFulfillment,
  dispatchOrderFulfillments,
  listOrderFulfillments,
  recordWebhookEvent,
  retryFulfillment,
} from "./fulfill";
import {
  getSupplierAdapter,
  isSupplierAdapterKind,
  listSupplierAdapters,
  registerSupplierAdapter,
} from "./registry";
import type { SupplierAdapter, SupplierFulfillmentRequest } from "./types";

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

function createFakeR2(files: Record<string, string>): R2Bucket {
  return {
    async get(key: string) {
      const content = files[key];
      if (content === undefined) {
        return null;
      }
      return {
        key,
        body: new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(content));
            controller.close();
          },
        }),
        httpMetadata: { contentType: "application/octet-stream" },
      } as unknown as R2ObjectBody;
    },
  } as unknown as R2Bucket;
}

function makeEnv(db: D1Database, overrides: Partial<StoreEnv> = {}): StoreEnv {
  return {
    DB: db,
    MEDIA: createFakeR2({ "software/firmware-v1.bin": "FIRMWARE_BYTES" }),
    ASSETS: {} as Fetcher,
    DIGITAL_DOWNLOAD_SECRET: "super-secret-download-signing-key-2026",
    PRINTFUL_API_TOKEN: "pf_live_token",
    PRINTFUL_WEBHOOK_SECRET: "placeholder",
    ...overrides,
  } as StoreEnv;
}

function seedOrderFixture(
  raw: ReturnType<typeof createTestD1>["raw"],
  opts: {
    orderId?: string;
    shippingJson?: string | null;
  } = {},
): string {
  const orderId = opts.orderId ?? "ord_test_1";
  const now = Date.now();
  raw.sqlite
    .prepare(
      `INSERT OR IGNORE INTO products (id, handle, title, brand, description, status, created_at, updated_at)
       VALUES ('prod_1', 'test-prod', 'Test Product', 'Patriotronix', 'Desc', 'active', ?, ?)`,
    )
    .run(now, now);

  raw.sqlite
    .prepare(
      `INSERT INTO orders (id, stripe_session_id, status, email, name, shipping_json, subtotal_cents, shipping_cents, tax_cents, discount_cents, total_cents, currency, placed_at)
       VALUES (?, ?, 'paid', 'buyer@example.com', 'Jane Doe', ?, 5000, 500, 0, 0, 5500, 'usd', ?)`,
    )
    .run(
      orderId,
      `cs_${orderId}`,
      opts.shippingJson ??
        JSON.stringify({
          name: "Jane Doe",
          address: {
            line1: "100 Main St",
            city: "Austin",
            state: "TX",
            postal_code: "78701",
            country: "US",
          },
        }),
      now,
    );

  return orderId;
}

describe("supplier adapters core", () => {
  let dbCtx: ReturnType<typeof createTestD1>;

  beforeEach(() => {
    dbCtx = createTestD1();
    mockedEnv = makeEnv(dbCtx.db);
  });

  afterEach(() => {
    mockedEnv = null;
    dbCtx.close();
  });

  it("applies migration 0005 schema cleanly", () => {
    const tables = dbCtx.raw.sqlite
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('supplier_fulfillments', 'supplier_webhook_events', 'digital_entitlements') ORDER BY name",
      )
      .all() as Array<{ name: string }>;

    expect(tables.map((t) => t.name)).toEqual([
      "digital_entitlements",
      "supplier_fulfillments",
      "supplier_webhook_events",
    ]);

    const supplierCols = dbCtx.raw.sqlite
      .prepare("PRAGMA table_info(suppliers)")
      .all() as Array<{ name: string }>;
    expect(supplierCols.map((c) => c.name)).toEqual(
      expect.arrayContaining(["adapter_kind", "config_json", "webhook_enabled"]),
    );

    const variantCols = dbCtx.raw.sqlite
      .prepare("PRAGMA table_info(variants)")
      .all() as Array<{ name: string }>;
    expect(variantCols.map((c) => c.name)).toEqual(
      expect.arrayContaining(["supplier_sku", "supplier_variant_meta_json", "is_digital"]),
    );
  });

  it("registers manual and digital-r2 by default", () => {
    expect(getSupplierAdapter("manual")).toBe(manualAdapter);
    expect(getSupplierAdapter("digital-r2")).toBe(digitalR2Adapter);
    expect(listSupplierAdapters().map((a) => a.kind)).toEqual(
      expect.arrayContaining(["manual", "digital-r2"]),
    );
    expect(isSupplierAdapterKind("printful")).toBe(true);
    expect(isSupplierAdapterKind("unknown-vendor")).toBe(false);
  });

  it("parses/merges config and never leaks secret values in getSecretStatuses", () => {
    expect(parseSupplierConfigJson("{invalid")).toEqual({});
    const merged = mergeAdapterConfig(
      digitalR2Adapter,
      JSON.stringify({ auto_fulfill: false, download_ttl_hours: "48", max_downloads: 3 }),
    );
    expect(merged).toEqual({
      auto_fulfill: false,
      download_ttl_hours: 48,
      max_downloads: 3,
      base_url_override: "",
    });

    const form = new FormData();
    form.set("download_ttl_hours", "24");
    form.set("max_downloads", "2");
    const coerced = coerceConfigFromFormData(digitalR2Adapter, form);
    expect(coerced.auto_fulfill).toBe(false);
    expect(coerced.download_ttl_hours).toBe(24);
    expect(coerced.max_downloads).toBe(2);

    const env = makeEnv(dbCtx.db, {
      DIGITAL_DOWNLOAD_SECRET: "real-secret-value-never-exposed",
    });
    const statuses = getSecretStatuses(digitalR2Adapter, env);
    expect(statuses).toEqual([{ key: "DIGITAL_DOWNLOAD_SECRET", configured: true }]);
    expect(JSON.stringify(statuses)).not.toContain("real-secret-value-never-exposed");

    const placeholderStatuses = getSecretStatuses(
      {
        ...manualAdapter,
        secretEnvKeys: ["PRINTFUL_API_TOKEN", "PRINTFUL_WEBHOOK_SECRET"],
      },
      env,
    );
    expect(placeholderStatuses).toEqual([
      { key: "PRINTFUL_API_TOKEN", configured: true },
      { key: "PRINTFUL_WEBHOOK_SECRET", configured: false },
    ]);
  });

  it("signs and verifies HMAC-SHA256 and digital download tokens via Web Crypto", async () => {
    const sig = await hmacSha256Hex("secret", "hello");
    expect(await verifyHmacSha256Hex("secret", "hello", `sha256=${sig}`)).toBe(true);
    expect(await verifyHmacSha256Hex("secret", "tampered", sig)).toBe(false);
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abcd")).toBe(false);

    const { token, tokenHash } = await issueSignedDownloadToken("dl-secret");
    expect(await sha256Hex(token)).toBe(tokenHash);
    expect(await verifySignedDownloadToken("dl-secret", token)).toBe(true);
    expect(await verifySignedDownloadToken("wrong-secret", token)).toBe(false);
    expect(await verifySignedDownloadToken("dl-secret", `${token}x`)).toBe(false);
  });

  it("splits multi-supplier orders, respects awaiting_approval vs auto_fulfill, and is idempotent", async () => {
    const submitCalls: SupplierFulfillmentRequest[] = [];
    let shouldFail = false;

    const mockPrintful: SupplierAdapter = {
      ...manualAdapter,
      kind: "printful",
      label: "Printful Mock",
      capabilities: {
        ...manualAdapter.capabilities,
        autoFulfill: true,
      },
      defaultConfig: { auto_fulfill: true, markup_percent: 40, sandbox: false, base_url_override: "" },
      async submitFulfillment(_env, _config, request) {
        submitCalls.push(request);
        if (shouldFail) {
          throw new Error("Printful API 503");
        }
        return {
          status: "submitted",
          externalOrderId: "pf_ord_999",
          rawPayload: { id: "pf_ord_999" },
        };
      },
    };
    registerSupplierAdapter(mockPrintful);

    const now = Date.now();
    const orderId = seedOrderFixture(dbCtx.raw);

    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO suppliers (id, name, email, lead_time_days, notes, adapter_kind, config_json, webhook_enabled, created_at)
         VALUES
           ('sup_manual', 'In-House', 'ops@patriotronix.com', 2, '', 'manual', '{"auto_fulfill":false}', 0, ?),
           ('sup_pf', 'Printful', 'pf@example.com', 4, '', 'printful', '{"auto_fulfill":true}', 1, ?)`,
      )
      .run(now, now);

    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO variants (id, product_id, sku, title, price_cents, cost_cents, stock, weight_g, fulfilment, supplier_id, supplier_sku, is_digital, active)
         VALUES
           ('var_man', 'prod_1', 'SKU-MAN', 'Manual Kit', 2000, 1000, 5, 200, 'self', 'sup_manual', 'MAN-1', 0, 1),
           ('var_pf', 'prod_1', 'SKU-PF', 'Tee', 2500, 1200, 0, 150, 'supplier', 'sup_pf', 'PF-123', 0, 1),
           ('var_dig', 'prod_1', 'SKU-DIG', 'Firmware', 500, 0, 0, 0, 'supplier', NULL, 'software/firmware-v1.bin', 1, 1)`,
      )
      .run();

    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO order_items (id, order_id, variant_id, sku, title, qty, unit_price_cents, unit_cost_cents)
         VALUES
           ('oi_man', ?, 'var_man', 'SKU-MAN', 'Manual Kit', 1, 2000, 1000),
           ('oi_pf', ?, 'var_pf', 'SKU-PF', 'Tee', 2, 2500, 1200),
           ('oi_dig', ?, 'var_dig', 'SKU-DIG', 'Firmware', 1, 500, 0)`,
      )
      .run(orderId, orderId, orderId);

    const first = await dispatchOrderFulfillments(mockedEnv!, dbCtx.db, orderId);
    expect(first.fulfillments).toHaveLength(3);
    expect(first.digitalDownloads).toHaveLength(1);
    expect(submitCalls).toHaveLength(1);
    expect(submitCalls[0]?.items[0]?.supplierSku).toBe("PF-123");

    const byKind = new Map(first.fulfillments.map((f) => [f.adapter_kind, f]));
    expect(byKind.get("manual")?.status).toBe("awaiting_approval");
    expect(byKind.get("printful")?.status).toBe("submitted");
    expect(byKind.get("printful")?.external_order_id).toBe("pf_ord_999");
    expect(byKind.get("digital-r2")?.status).toBe("delivered");

    // Second dispatch (e.g. Stripe webhook retry) must be idempotent.
    const second = await dispatchOrderFulfillments(mockedEnv!, dbCtx.db, orderId);
    expect(second.fulfillments).toHaveLength(3);
    expect(submitCalls).toHaveLength(1);

    // Approve manual fulfillment.
    const manualRow = byKind.get("manual")!;
    const approved = await approveAndSubmitFulfillment(mockedEnv!, dbCtx.db, manualRow.id);
    expect(approved.status).toBe("awaiting_approval");

    // Simulate failed fulfillment + retry.
    shouldFail = true;
    const order2 = seedOrderFixture(dbCtx.raw, { orderId: "ord_retry" });
    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO order_items (id, order_id, variant_id, sku, title, qty, unit_price_cents, unit_cost_cents)
         VALUES ('oi_pf_2', ?, 'var_pf', 'SKU-PF', 'Tee', 1, 2500, 1200)`,
      )
      .run(order2);

    const failedDispatch = await dispatchOrderFulfillments(mockedEnv!, dbCtx.db, order2);
    expect(failedDispatch.fulfillments[0]?.status).toBe("failed");
    expect(failedDispatch.fulfillments[0]?.error_message).toContain("Printful API 503");

    shouldFail = false;
    const retried = await retryFulfillment(
      mockedEnv!,
      dbCtx.db,
      failedDispatch.fulfillments[0]!.id,
    );
    expect(retried.status).toBe("submitted");
    expect(retried.error_message).toBeNull();
  });

  it("handles digital-r2 missing bindings, token expiry, and atomic download cap", async () => {
    const missingSecretEnv = makeEnv(dbCtx.db, { DIGITAL_DOWNLOAD_SECRET: "placeholder" });
    expect((await digitalR2Adapter.testConnection(missingSecretEnv, {})).ok).toBe(false);

    mockedEnv = missingSecretEnv;
    const unconfiguredRes = await downloadRouteGet(new Request("https://store.patriotronix.com/api/downloads/abc.def"), {
      params: Promise.resolve({ token: "abc.def" }),
    });
    expect(unconfiguredRes.status).toBe(503);
    expect(unconfiguredRes.headers.get("Cache-Control")).toBe("no-store");

    // Now test real digital download lifecycle.
    mockedEnv = makeEnv(dbCtx.db);
    const orderId = seedOrderFixture(dbCtx.raw, { orderId: "ord_dig" });
    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO variants (id, product_id, sku, title, price_cents, cost_cents, stock, weight_g, fulfilment, supplier_id, supplier_sku, is_digital, active)
         VALUES ('var_dig_2', 'prod_1', 'SKU-DIG-2', 'Firmware', 500, 0, 0, 0, 'supplier', NULL, 'software/firmware-v1.bin', 1, 1)`,
      )
      .run();
    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO order_items (id, order_id, variant_id, sku, title, qty, unit_price_cents, unit_cost_cents)
         VALUES ('oi_dig_2', ?, 'var_dig_2', 'SKU-DIG-2', 'Firmware', 1, 500, 0)`,
      )
      .run(orderId);

    const dispatched = await dispatchOrderFulfillments(mockedEnv, dbCtx.db, orderId);
    expect(dispatched.digitalDownloads).toHaveLength(1);
    const link = dispatched.digitalDownloads[0]!;

    // Set max_downloads = 1 on the entitlement row to verify cap enforcement.
    dbCtx.raw.sqlite
      .prepare("UPDATE digital_entitlements SET max_downloads = 1 WHERE order_item_id = 'oi_dig_2'")
      .run();

    const okRes = await downloadRouteGet(
      new Request(`https://store.patriotronix.com${link.downloadPath}`),
      { params: Promise.resolve({ token: link.token }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect(okRes.headers.get("Content-Disposition")).toContain("firmware-v1.bin");
    expect(await okRes.text()).toBe("FIRMWARE_BYTES");

    // Second download exceeds max_downloads -> 403.
    const cappedRes = await downloadRouteGet(
      new Request(`https://store.patriotronix.com${link.downloadPath}`),
      { params: Promise.resolve({ token: link.token }) },
    );
    expect(cappedRes.status).toBe(403);

    // Expired link -> 410.
    dbCtx.raw.sqlite
      .prepare("UPDATE digital_entitlements SET expires_at = ? WHERE order_item_id = 'oi_dig_2'")
      .run(Date.now() - 1000);
    const expiredRes = await downloadRouteGet(
      new Request(`https://store.patriotronix.com${link.downloadPath}`),
      { params: Promise.resolve({ token: link.token }) },
    );
    expect(expiredRes.status).toBe(410);
  });

  it("deduplicates webhook events, updates tracking, and marks order fulfilled", async () => {
    const first = await recordWebhookEvent(dbCtx.db, "printful", "evt_1");
    expect(first.deduplicated).toBe(false);
    const second = await recordWebhookEvent(dbCtx.db, "printful", "evt_1");
    expect(second.deduplicated).toBe(true);
    expect(second.id).toBe(first.id);

    const orderId = seedOrderFixture(dbCtx.raw, { orderId: "ord_wh" });
    const now = Date.now();
    dbCtx.raw.sqlite
      .prepare(
        `INSERT INTO supplier_fulfillments
           (id, order_id, supplier_id, adapter_kind, idempotency_key, status, external_order_id, payload_json, created_at, updated_at)
         VALUES ('ful_wh_1', ?, NULL, 'printful', 'ord_wh:sup_pf', 'submitted', 'pf_ext_1', '{}', ?, ?)`,
      )
      .run(orderId, now, now);

    const applied = await applySupplierWebhookEvent(dbCtx.db, {
      provider: "printful",
      externalEventId: "evt_1",
      eventType: "package_shipped",
      externalOrderId: "pf_ext_1",
      status: "shipped",
      trackingCarrier: "USPS",
      trackingNumber: "9400111899223344556677",
      trackingUrl: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899223344556677",
      rawPayload: {},
    });

    expect(applied).toEqual({
      updated: true,
      fulfillmentId: "ful_wh_1",
      orderId,
    });

    const fulfillments = await listOrderFulfillments(dbCtx.db, orderId);
    expect(fulfillments[0]?.status).toBe("shipped");
    expect(fulfillments[0]?.tracking_carrier).toBe("USPS");
    expect(fulfillments[0]?.tracking_number).toBe("9400111899223344556677");

    const orderRow = dbCtx.raw.sqlite
      .prepare("SELECT status, tracking_carrier, tracking_number FROM orders WHERE id = ?")
      .get(orderId) as { status: string; tracking_carrier: string; tracking_number: string };
    expect(orderRow.status).toBe("fulfilled");
    expect(orderRow.tracking_carrier).toBe("USPS");
    expect(orderRow.tracking_number).toBe("9400111899223344556677");
  });
});
