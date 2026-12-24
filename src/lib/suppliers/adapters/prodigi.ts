import { isPlaceholder, type StoreEnv } from "@/lib/store/env";
import {
  getConfigSchemaForKind,
  getDefaultConfigForKind,
  mergeAdapterConfig,
} from "../config";
import { verifyHmacSha256Base64, verifyHmacSha256Hex } from "../crypto";
import type {
  ConnectionTestResult,
  ShippingAddress,
  SupplierAdapter,
  SupplierAvailability,
  SupplierFulfillmentRequest,
  SupplierFulfillmentResult,
  SupplierFulfillmentStatus,
  SupplierProductDraft,
  SupplierQuote,
  SupplierQuoteItem,
  SupplierSkuRef,
  SupplierWebhookEvent,
} from "../types";

const PRODIGI_PROD_BASE_URL = "https://api.prodigi.com/v4.0";
const PRODIGI_SANDBOX_BASE_URL = "https://api.sandbox.prodigi.com/v4.0";

function resolveBaseUrl(config: Record<string, unknown>): string {
  const override =
    typeof config.base_url_override === "string"
      ? config.base_url_override.trim().replace(/\/+$/, "")
      : "";
  if (override.length > 0) {
    return override;
  }
  return Boolean(config.sandbox) ? PRODIGI_SANDBOX_BASE_URL : PRODIGI_PROD_BASE_URL;
}

function getApiKey(env: StoreEnv): string | null {
  if (isPlaceholder(env.PRODIGI_API_KEY)) {
    return null;
  }
  return env.PRODIGI_API_KEY!.trim();
}

function parseCentsFromDecimal(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0) {
    return Math.round(value * 100);
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.round(parsed * 100);
    }
  }
  return 0;
}

function computeSuggestedPrice(costCents: number, markupPercent: unknown): number | undefined {
  if (costCents <= 0) {
    return undefined;
  }
  const pct = typeof markupPercent === "number" && Number.isFinite(markupPercent) ? markupPercent : 40;
  return Math.max(0, Math.round(costCents * (1 + pct / 100)));
}

function mapProdigiStage(stage: string | undefined): SupplierFulfillmentStatus | undefined {
  switch ((stage ?? "").toLowerCase()) {
    case "inprogress":
    case "in_progress":
      return "in_production";
    case "complete":
      return "shipped";
    case "cancelled":
    case "canceled":
      return "cancelled";
    case "error":
      return "failed";
    default:
      return undefined;
  }
}

async function prodigiFetch<T>(
  baseUrl: string,
  apiKey: string,
  path: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const headers = new Headers(init.headers);
  headers.set("X-API-Key", apiKey);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    return { ok: false, status: res.status, data: null };
  }

  const data = (await res.json().catch(() => null)) as T | null;
  return { ok: true, status: res.status, data };
}

type ProdigiProductPayload = {
  sku?: string;
  description?: string;
  attributes?: Record<string, unknown>;
  variants?: Array<{
    sku?: string;
    attributes?: Record<string, unknown>;
    price?: { amount?: string | number };
  }>;
  price?: { amount?: string | number };
};

export const prodigiAdapter: SupplierAdapter = {
  kind: "prodigi",
  label: "Prodigi",
  description: "Fine art prints, canvases, and home decor via Prodigi v4.0 API.",
  capabilities: {
    catalogLookup: true,
    liveInventory: false,
    shippingQuote: true,
    autoFulfill: true,
    webhooks: true,
    sandbox: true,
    isDigital: false,
  },
  secretEnvKeys: ["PRODIGI_API_KEY", "PRODIGI_WEBHOOK_SECRET"],
  configSchema: getConfigSchemaForKind("prodigi"),
  defaultConfig: getDefaultConfigForKind("prodigi"),

  async testConnection(
    env: StoreEnv,
    config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    const apiKey = getApiKey(env);
    if (!apiKey) {
      return {
        ok: false,
        message: "PRODIGI_API_KEY is missing or placeholder.",
      };
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const isSandbox = Boolean(merged.sandbox);
    const started = Date.now();

    try {
      const res = await prodigiFetch<{ outcome?: string }>(baseUrl, apiKey, "/orders?top=1");
      const latencyMs = Date.now() - started;

      if (!res.ok) {
        return {
          ok: false,
          message: `Prodigi API returned HTTP ${res.status}.`,
          latencyMs,
        };
      }

      return {
        ok: true,
        message: isSandbox
          ? "Connected to Prodigi Sandbox API."
          : "Connected to Prodigi Live API.",
        latencyMs,
        details: { sandbox: isSandbox },
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Prodigi connection failed.",
        latencyMs: Date.now() - started,
      };
    }
  },

  async lookupProduct(
    env: StoreEnv,
    config: Record<string, unknown>,
    query: string,
  ): Promise<SupplierProductDraft[]> {
    const apiKey = getApiKey(env);
    if (!apiKey) {
      throw new Error("PRODIGI_API_KEY is missing or placeholder.");
    }

    const sku = query.trim();
    if (!sku) {
      return [];
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);

    const res = await prodigiFetch<{ product?: ProdigiProductPayload } & ProdigiProductPayload>(
      baseUrl,
      apiKey,
      `/products/${encodeURIComponent(sku)}`,
    );

    if (res.status === 404) {
      return [];
    }
    if (!res.ok || !res.data) {
      throw new Error(`Prodigi product lookup failed (HTTP ${res.status}).`);
    }

    const product = res.data.product ?? res.data;
    const productSku = product.sku ?? sku;
    const baseCostCents = parseCentsFromDecimal(product.price?.amount);

    const variants =
      Array.isArray(product.variants) && product.variants.length > 0
        ? product.variants.map((v) => {
            const vSku = v.sku ?? productSku;
            const vCost = parseCentsFromDecimal(v.price?.amount ?? product.price?.amount);
            return {
              supplierSku: vSku,
              title: vSku,
              costCents: vCost,
              suggestedPriceCents: computeSuggestedPrice(vCost, merged.markup_percent),
              weightG: 0,
              isDigital: false,
              meta: {
                sku: vSku,
                attributes: v.attributes ?? {},
              },
            };
          })
        : [
            {
              supplierSku: productSku,
              title: productSku,
              costCents: baseCostCents,
              suggestedPriceCents: computeSuggestedPrice(baseCostCents, merged.markup_percent),
              weightG: 0,
              isDigital: false,
              meta: {
                sku: productSku,
                attributes: product.attributes ?? {},
              },
            },
          ];

    return [
      {
        externalId: productSku,
        title: product.description ?? productSku,
        brand: "Prodigi",
        description: product.description ?? "",
        imageUrls: [],
        specs: {},
        variants,
      },
    ];
  },

  async checkAvailability(
    _env: StoreEnv,
    _config: Record<string, unknown>,
    refs: SupplierSkuRef[],
  ): Promise<SupplierAvailability[]> {
    return refs.map((ref) => ({
      supplierSku: ref.supplierSku,
      available: true,
      stockQty: null,
      message: "Print-on-demand (made to order).",
    }));
  },

  async quoteShipping(
    env: StoreEnv,
    config: Record<string, unknown>,
    items: SupplierQuoteItem[],
    address: ShippingAddress,
  ): Promise<SupplierQuote[]> {
    const apiKey = getApiKey(env);
    if (!apiKey) {
      throw new Error("PRODIGI_API_KEY is missing or placeholder.");
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);

    const payload = {
      shippingMethod: "Standard",
      destinationCountryCode: address.country,
      currencyCode: "USD",
      items: items.map((item) => ({
        sku: item.supplierSku,
        copies: item.qty,
        sizing: "fillPrintArea",
      })),
    };

    const res = await prodigiFetch<{
      quotes?: Array<{
        shipmentMethod?: string;
        costSummary?: { shipping?: { amount?: string | number } };
      }>;
    }>(baseUrl, apiKey, "/quotes", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`Prodigi shipping quote failed (HTTP ${res.status}).`);
    }

    const quotes = Array.isArray(res.data?.quotes) ? res.data.quotes : [];
    return quotes.map((q) => ({
      carrier: "Prodigi",
      service: q.shipmentMethod ?? "Standard",
      rateCents: parseCentsFromDecimal(q.costSummary?.shipping?.amount),
    }));
  },

  async submitFulfillment(
    env: StoreEnv,
    config: Record<string, unknown>,
    request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult> {
    const apiKey = getApiKey(env);
    if (!apiKey) {
      return {
        status: "failed",
        errorMessage: "PRODIGI_API_KEY is missing or placeholder.",
      };
    }

    if (!request.shippingAddress) {
      return {
        status: "failed",
        errorMessage: "Shipping address is required for Prodigi fulfillment.",
      };
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const address = request.shippingAddress;

    const payload = {
      merchantReference: request.orderId,
      idempotencyKey: request.idempotencyKey,
      shippingMethod: "Standard",
      recipient: {
        name: address.name,
        email: request.email,
        phoneNumber: address.phone,
        address: {
          line1: address.line1,
          line2: address.line2,
          townOrCity: address.city,
          stateOrCounty: address.state,
          postalOrZipCode: address.postalCode,
          countryCode: address.country,
        },
      },
      items: request.items.map((item) => ({
        merchantReference: item.orderItemId,
        sku: item.supplierSku,
        copies: item.qty,
        sizing: "fillPrintArea",
        ...(item.meta?.assets ? { assets: item.meta.assets } : {}),
      })),
    };

    try {
      const res = await prodigiFetch<{
        order?: { id?: string; status?: { stage?: string } };
      }>(baseUrl, apiKey, "/orders", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        return {
          status: "failed",
          errorMessage: `Prodigi order submission failed (HTTP ${res.status}).`,
        };
      }

      return {
        status: "submitted",
        externalOrderId: res.data?.order?.id,
        rawPayload: res.data,
      };
    } catch (error) {
      return {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Prodigi submission error.",
      };
    }
  },

  async verifyAndParseWebhook(
    env: StoreEnv,
    _config: Record<string, unknown>,
    rawBody: string,
    headers: Headers,
  ): Promise<SupplierWebhookEvent | null> {
    if (isPlaceholder(env.PRODIGI_WEBHOOK_SECRET)) {
      return null;
    }

    const signature = headers.get("x-prodigi-signature");
    if (!signature) {
      return null;
    }

    const secret = env.PRODIGI_WEBHOOK_SECRET!.trim();
    const validHex = await verifyHmacSha256Hex(secret, rawBody, signature);
    const validBase64 = validHex ? true : await verifyHmacSha256Base64(secret, rawBody, signature);
    if (!validBase64) {
      return null;
    }

    let parsed: Record<string, unknown>;
    try {
      const raw: unknown = JSON.parse(rawBody);
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return null;
      }
      parsed = raw as Record<string, unknown>;
    } catch {
      return null;
    }

    const data =
      parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data)
        ? (parsed.data as Record<string, unknown>)
        : {};
    const order =
      data.order && typeof data.order === "object" && !Array.isArray(data.order)
        ? (data.order as Record<string, unknown>)
        : parsed.order && typeof parsed.order === "object" && !Array.isArray(parsed.order)
          ? (parsed.order as Record<string, unknown>)
          : data;

    const eventType =
      typeof parsed.type === "string"
        ? parsed.type
        : typeof parsed.event === "string"
          ? parsed.event
          : "prodigi.order.updated";
    const externalOrderId = typeof order.id === "string" ? order.id : undefined;
    const statusObj =
      order.status && typeof order.status === "object" && !Array.isArray(order.status)
        ? (order.status as Record<string, unknown>)
        : {};
    const stage = typeof statusObj.stage === "string" ? statusObj.stage : undefined;

    const shipments = Array.isArray(order.shipments)
      ? (order.shipments as Array<Record<string, unknown>>)
      : [];
    const firstShipment = shipments[0] ?? {};
    const carrierObj =
      firstShipment.carrier &&
      typeof firstShipment.carrier === "object" &&
      !Array.isArray(firstShipment.carrier)
        ? (firstShipment.carrier as Record<string, unknown>)
        : {};
    const trackingObj =
      firstShipment.tracking &&
      typeof firstShipment.tracking === "object" &&
      !Array.isArray(firstShipment.tracking)
        ? (firstShipment.tracking as Record<string, unknown>)
        : {};

    const externalEventId =
      typeof parsed.id === "string"
        ? parsed.id
        : `${eventType}:${externalOrderId ?? "unknown"}:${stage ?? "unknown"}`;

    return {
      provider: "prodigi",
      externalEventId,
      eventType,
      externalOrderId,
      status: mapProdigiStage(stage),
      trackingCarrier:
        typeof carrierObj.name === "string"
          ? carrierObj.name
          : typeof firstShipment.carrier === "string"
            ? firstShipment.carrier
            : undefined,
      trackingNumber: typeof trackingObj.number === "string" ? trackingObj.number : undefined,
      trackingUrl: typeof trackingObj.url === "string" ? trackingObj.url : undefined,
      rawPayload: parsed,
    };
  },
};
