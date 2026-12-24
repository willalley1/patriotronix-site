import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StoreEnv } from "@/lib/store/env";
import { hmacSha256Hex } from "../crypto";
import type { SupplierFulfillmentRequest } from "../types";
import { cjdropshippingAdapter, clearCjAccessTokenCache } from "./cjdropshipping";
import { mouserAdapter } from "./mouser";

function makeEnv(overrides: Partial<StoreEnv> = {}): StoreEnv {
  return {
    DB: {} as D1Database,
    MEDIA: {} as R2Bucket,
    ASSETS: {} as Fetcher,
    ...overrides,
  } as StoreEnv;
}

const SAMPLE_ADDRESS = {
  name: "Jane Doe",
  line1: "100 Main St",
  city: "Austin",
  state: "TX",
  postalCode: "78701",
  country: "US",
  phone: "555-0100",
};

function makeFulfillmentRequest(
  overrides: Partial<SupplierFulfillmentRequest> = {},
): SupplierFulfillmentRequest {
  return {
    orderId: "ord_123",
    fulfillmentId: "ful_123",
    idempotencyKey: "ord_123:sup_1",
    email: "buyer@example.com",
    shippingAddress: SAMPLE_ADDRESS,
    items: [
      {
        orderItemId: "oi_1",
        variantId: "var_1",
        sku: "PTX-ESP32-1",
        supplierSku: "595-LM358AP",
        title: "Dual Op-Amp",
        qty: 2,
        unitPriceCents: 250,
        unitCostCents: 120,
        isDigital: false,
      },
    ],
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("mouserAdapter", () => {
  it("exposes live-only, approval-gated defaults", () => {
    expect(mouserAdapter.kind).toBe("mouser");
    expect(mouserAdapter.capabilities.sandbox).toBe(false);
    expect(mouserAdapter.capabilities.webhooks).toBe(false);
    expect(mouserAdapter.defaultConfig.auto_fulfill).toBe(false);
    expect(mouserAdapter.secretEnvKeys).toEqual([
      "MOUSER_SEARCH_API_KEY",
      "MOUSER_ORDER_API_KEY",
    ]);
  });

  it("handles missing or placeholder API keys cleanly without leaking values", async () => {
    const env = makeEnv({
      MOUSER_SEARCH_API_KEY: "placeholder-key",
      MOUSER_ORDER_API_KEY: "",
    });

    const conn = await mouserAdapter.testConnection(env, {});
    expect(conn.ok).toBe(false);
    expect(conn.message).toContain("MOUSER_SEARCH_API_KEY");
    expect(conn.message).not.toContain("placeholder-key");

    await expect(mouserAdapter.lookupProduct(env, {}, "LM358")).rejects.toThrow(
      /MOUSER_SEARCH_API_KEY/,
    );

    const ful = await mouserAdapter.submitFulfillment(env, {}, makeFulfillmentRequest());
    expect(ful.status).toBe("failed");
    expect(ful.errorMessage).toContain("MOUSER_ORDER_API_KEY");
  });

  it("normalizes search results (datasheet, RoHS, specs, stock, costCents)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          Errors: [],
          SearchResults: {
            NumberOfResult: 1,
            Parts: [
              {
                MouserPartNumber: "595-LM358AP",
                ManufacturerPartNumber: "LM358AP",
                Manufacturer: "Texas Instruments",
                Description: "Dual Operational Amplifier",
                Category: "Operational Amplifiers",
                DataSheetUrl: "https://www.ti.com/lit/ds/symlink/lm358.pdf",
                ImagePath: "https://www.mouser.com/images/ti/lm358.jpg",
                ROHSStatus: "RoHS Compliant",
                LifecycleStatus: "Active",
                LeadTime: "14 Days",
                Availability: "145 In Stock",
                AvailabilityInStock: "145",
                Min: "1",
                Mult: "1",
                PriceBreaks: [
                  { Quantity: 10, Price: "$0.95", Currency: "USD" },
                  { Quantity: 1, Price: "$1.20", Currency: "USD" },
                ],
                ProductAttributes: [
                  { AttributeName: "Package / Case", AttributeValue: "PDIP-8" },
                ],
              },
            ],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ MOUSER_SEARCH_API_KEY: "mouser_search_live" });
    const drafts = await mouserAdapter.lookupProduct(env, {}, "LM358AP");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "https://api.mouser.com/api/v1/search/keyword?apiKey=mouser_search_live",
    );

    expect(drafts).toHaveLength(1);
    const draft = drafts[0]!;
    expect(draft.externalId).toBe("595-LM358AP");
    expect(draft.manufacturer).toBe("Texas Instruments");
    expect(draft.datasheetUrl).toBe("https://www.ti.com/lit/ds/symlink/lm358.pdf");
    expect(draft.specs.mpn).toBe("LM358AP");
    expect(draft.specs.rohs_status).toBe("RoHS Compliant");
    expect(draft.specs["Package / Case"]).toBe("PDIP-8");

    expect(draft.variants).toHaveLength(1);
    const variant = draft.variants[0]!;
    expect(variant.supplierSku).toBe("595-LM358AP");
    expect(variant.costCents).toBe(120);
    expect(variant.suggestedPriceCents).toBe(150);
    expect(variant.isDigital).toBe(false);
    expect(variant.meta.availabilityInStock).toBe(145);
    expect(variant.meta.leadTimeDays).toBe(14);
  });

  it("checks live availability via /search/partnumber", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          Errors: [],
          SearchResults: {
            Parts: [
              {
                MouserPartNumber: "595-LM358AP",
                ManufacturerPartNumber: "LM358AP",
                Availability: "250 In Stock",
                AvailabilityInStock: "250",
                LeadTime: "2 Weeks",
                PriceBreaks: [{ Quantity: 1, Price: "$1.25", Currency: "USD" }],
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ MOUSER_SEARCH_API_KEY: "mouser_search_live" });
    const avail = await mouserAdapter.checkAvailability(env, {}, [
      { variantId: "v1", sku: "SKU1", supplierSku: "595-LM358AP" },
    ]);

    expect(avail).toEqual([
      {
        supplierSku: "595-LM358AP",
        available: true,
        stockQty: 250,
        leadTimeDays: 14,
        unitCostCents: 125,
        message: "250 In Stock",
      },
    ]);
  });

  it("quotes shipping via /order/options/query when MOUSER_ORDER_API_KEY is configured", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          Errors: [],
          ShippingMethods: [
            {
              Carrier: "UPS",
              ShippingMethod: "UPS Ground",
              Rate: "$12.50",
              EstimatedDaysMin: 3,
              EstimatedDaysMax: 5,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ MOUSER_ORDER_API_KEY: "mouser_order_live" });
    const quotes = await mouserAdapter.quoteShipping(
      env,
      {},
      [{ supplierSku: "595-LM358AP", qty: 2, weightG: 10 }],
      SAMPLE_ADDRESS,
    );

    expect(quotes).toEqual([
      {
        carrier: "UPS",
        service: "UPS Ground",
        rateCents: 1250,
        estimatedDaysMin: 3,
        estimatedDaysMax: 5,
      },
    ]);
  });

  it("refuses live ordering cleanly if sandbox=true is forced", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ MOUSER_ORDER_API_KEY: "mouser_order_live" });
    const res = await mouserAdapter.submitFulfillment(
      env,
      { sandbox: true },
      makeFulfillmentRequest(),
    );

    expect(res.status).toBe("failed");
    expect(res.errorMessage).toContain("no order sandbox");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps live order payload to /order/create and returns submitted result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          Errors: [],
          OrderNumber: "MO-987654",
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ MOUSER_ORDER_API_KEY: "mouser_order_live" });
    const res = await mouserAdapter.submitFulfillment(env, {}, makeFulfillmentRequest());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain("/order/create?apiKey=mouser_order_live");
    const sentBody = JSON.parse(String(init?.body));
    expect(sentBody.OrderDetail.SubmitOrder).toBe(true);
    expect(sentBody.OrderDetail.PurchaseOrderNumber).toBe("ord_123:sup_1");
    expect(sentBody.OrderDetail.OrderLines).toEqual([
      { MouserPartNumber: "595-LM358AP", Quantity: 2, CustomerPartNumber: "PTX-ESP32-1" },
    ]);

    expect(res.status).toBe("submitted");
    expect(res.externalOrderId).toBe("MO-987654");
  });

  it("returns null for verifyAndParseWebhook", async () => {
    const res = await mouserAdapter.verifyAndParseWebhook(
      makeEnv(),
      {},
      "{}",
      new Headers(),
    );
    expect(res).toBeNull();
  });
});

describe("cjdropshippingAdapter", () => {
  beforeEach(() => {
    clearCjAccessTokenCache();
  });

  function mockCjFetch(handler: (url: string, init?: RequestInit) => Response) {
    return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/authentication/getAccessToken")) {
        return new Response(
          JSON.stringify({
            code: 200,
            result: true,
            data: {
              accessToken: "cj_access_tok_test",
              accessTokenExpiryDate: new Date(Date.now() + 3600_000).toISOString(),
            },
          }),
          { status: 200 },
        );
      }
      return handler(url, init);
    });
  }

  it("exposes us_warehouse_only=true and auto_fulfill=false defaults", () => {
    expect(cjdropshippingAdapter.kind).toBe("cjdropshipping");
    expect(cjdropshippingAdapter.defaultConfig.auto_fulfill).toBe(false);
    expect(cjdropshippingAdapter.defaultConfig.us_warehouse_only).toBe(true);
    expect(cjdropshippingAdapter.secretEnvKeys).toEqual(["CJ_API_KEY", "CJ_WEBHOOK_SECRET"]);
  });

  it("enforces us_warehouse_only=true by default and flags missing manufacturer/origin", async () => {
    const fetchMock = mockCjFetch(() =>
      new Response(
        JSON.stringify({
          code: 200,
          result: true,
          data: {
            list: [
              {
                pid: "pid_us_1",
                productNameEn: "USB-C Bench Power Cable",
                productSku: "CJ-US-001",
                sellPrice: "8.00",
                productWeight: 120,
                countryCode: "US",
                variants: [
                  {
                    vid: "vid_us_1",
                    variantSku: "CJ-US-001-BLK",
                    variantNameEn: "Black 1m",
                    variantSellPrice: "8.00",
                    variantWeight: 120,
                    countryCode: "US",
                  },
                ],
              },
              {
                pid: "pid_cn_1",
                productNameEn: "Overseas Only Gadget",
                productSku: "CJ-CN-999",
                sellPrice: "5.00",
                countryCode: "CN",
                variants: [
                  {
                    vid: "vid_cn_1",
                    variantSku: "CJ-CN-999-A",
                    countryCode: "CN",
                  },
                ],
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ CJ_API_KEY: "cj_live_key" });
    const drafts = await cjdropshippingAdapter.lookupProduct(env, {}, "USB-C");

    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/authentication/getAccessToken");
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain("countryCode=US");
    expect((fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>)?.["CJ-Access-Token"]).toBe(
      "cj_access_tok_test",
    );
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.externalId).toBe("pid_us_1");
    expect(drafts[0]!.manufacturer).toBeUndefined();
    expect(drafts[0]!.countryOfOrigin).toBeUndefined();
    expect(drafts[0]!.specs.admin_review_warnings).toContain("Missing manufacturer");
    expect(drafts[0]!.specs.admin_review_warnings).toContain("Missing country of origin");
    expect(drafts[0]!.variants[0]!.costCents).toBe(800);
    expect(drafts[0]!.variants[0]!.suggestedPriceCents).toBe(1160);
  });

  it("quotes freight via /logistic/freightCalculate", async () => {
    const fetchMock = mockCjFetch(() =>
      new Response(
        JSON.stringify({
          code: 200,
          result: true,
          data: [
            {
              logisticName: "USPS Priority",
              logisticPrice: 6.75,
              logisticAging: "2-5 days",
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ CJ_API_KEY: "cj_live_key" });
    const quotes = await cjdropshippingAdapter.quoteShipping(
      env,
      {},
      [{ supplierSku: "vid_us_1", qty: 1, weightG: 120 }],
      SAMPLE_ADDRESS,
    );

    expect(quotes).toEqual([
      {
        carrier: "CJ Dropshipping",
        service: "USPS Priority",
        rateCents: 675,
        estimatedDaysMin: 2,
        estimatedDaysMax: 5,
      },
    ]);
  });

  it("submits idempotent order via /shopping/order/createOrderV2 and rejects non-US warehouse items", async () => {
    const env = makeEnv({ CJ_API_KEY: "cj_live_key" });

    // Non-US warehouse item rejected when us_warehouse_only is true
    const rejected = await cjdropshippingAdapter.submitFulfillment(
      env,
      {},
      makeFulfillmentRequest({
        items: [
          {
            orderItemId: "oi_1",
            variantId: "v1",
            sku: "SKU1",
            supplierSku: "vid_cn_1",
            title: "Item",
            qty: 1,
            unitPriceCents: 1000,
            unitCostCents: 500,
            isDigital: false,
            meta: { countryCode: "CN" },
          },
        ],
      }),
    );
    expect(rejected.status).toBe("failed");
    expect(rejected.errorMessage).toContain("us_warehouse_only");

    // Valid US order submission
    const fetchMock = mockCjFetch(() =>
      new Response(
        JSON.stringify({
          code: 200,
          result: true,
          data: { orderId: "CJ_ORD_555", orderNum: "ord_123:sup_1" },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const submitted = await cjdropshippingAdapter.submitFulfillment(
      env,
      {},
      makeFulfillmentRequest({
        items: [
          {
            orderItemId: "oi_1",
            variantId: "v1",
            sku: "SKU1",
            supplierSku: "vid_us_1",
            title: "USB-C Cable",
            qty: 1,
            unitPriceCents: 1500,
            unitCostCents: 800,
            isDigital: false,
            meta: { countryCode: "US" },
          },
        ],
      }),
    );

    expect(submitted.status).toBe("submitted");
    expect(submitted.externalOrderId).toBe("CJ_ORD_555");
    const sentBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(sentBody.orderNumber).toBe("ord_123:sup_1");
    expect(sentBody.fromCountryCode).toBe("US");
  });

  it("verifies CJ webhook HMAC-SHA256 signature (valid and invalid)", async () => {
    const secret = "cj_webhook_secret_2026";
    const env = makeEnv({ CJ_WEBHOOK_SECRET: secret });
    const rawBody = JSON.stringify({
      messageId: "msg_cj_1",
      type: "LOGISTIC",
      params: {
        orderId: "CJ_ORD_555",
        orderStatus: "SHIPPED",
        logisticName: "USPS",
        trackNumber: "9400111899223344556677",
      },
    });

    const validSig = await hmacSha256Hex(secret, rawBody);
    const validEvent = await cjdropshippingAdapter.verifyAndParseWebhook(
      env,
      {},
      rawBody,
      new Headers({ "x-cj-signature": validSig }),
    );

    expect(validEvent).not.toBeNull();
    expect(validEvent?.provider).toBe("cjdropshipping");
    expect(validEvent?.externalEventId).toBe("msg_cj_1");
    expect(validEvent?.externalOrderId).toBe("CJ_ORD_555");
    expect(validEvent?.status).toBe("shipped");
    expect(validEvent?.trackingCarrier).toBe("USPS");
    expect(validEvent?.trackingNumber).toBe("9400111899223344556677");

    const invalidEvent = await cjdropshippingAdapter.verifyAndParseWebhook(
      env,
      {},
      rawBody,
      new Headers({ "x-cj-signature": "0".repeat(64) }),
    );
    expect(invalidEvent).toBeNull();
  });
  it("keeps products whose shippingCountryCodes includes US and falls back to legacy fields", async () => {
    const fetchMock = mockCjFetch(() =>
      new Response(
        JSON.stringify({
          code: 200,
          result: true,
          data: {
            list: [
              {
                pid: "pid_scc_us",
                productNameEn: "US Stocked Cable",
                productSku: "CJ-SCC-US",
                sellPrice: "8.00",
                shippingCountryCodes: ["CN", "US"],
                variants: [
                  { vid: "vid_scc_us", variantSku: "CJ-SCC-US-1", variantSellPrice: "8.00" },
                ],
              },
              {
                pid: "pid_scc_cn",
                productNameEn: "China Only Cable",
                productSku: "CJ-SCC-CN",
                sellPrice: "5.00",
                shippingCountryCodes: ["CN"],
                variants: [{ vid: "vid_scc_cn", variantSku: "CJ-SCC-CN-1" }],
              },
              {
                pid: "pid_legacy_us",
                productNameEn: "Legacy US Cable",
                productSku: "CJ-LEG-US",
                sellPrice: "6.00",
                countryCode: "US",
                variants: [{ vid: "vid_legacy_us", variantSku: "CJ-LEG-US-1" }],
              },
            ],
          },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = makeEnv({ CJ_API_KEY: "cj_live_key" });
    const drafts = await cjdropshippingAdapter.lookupProduct(env, {}, "cable");

    expect(drafts.map((d) => d.externalId).sort()).toEqual(["pid_legacy_us", "pid_scc_us"]);
    const usDraft = drafts.find((d) => d.externalId === "pid_scc_us");
    expect(usDraft!.variants.map((v) => v.supplierSku)).toEqual(["vid_scc_us"]);
  });
});
