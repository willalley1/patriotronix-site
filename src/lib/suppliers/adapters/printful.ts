import { isPlaceholder, type StoreEnv } from "@/lib/store/env";
import {
  getConfigSchemaForKind,
  getDefaultConfigForKind,
  mergeAdapterConfig,
} from "../config";
import { verifyHmacSha256Hex } from "../crypto";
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
  SupplierVariantDraft,
  SupplierWebhookEvent,
} from "../types";

const PRINTFUL_DEFAULT_BASE_URL = "https://api.printful.com";

function resolveBaseUrl(config: Record<string, unknown>): string {
  const override =
    typeof config.base_url_override === "string"
      ? config.base_url_override.trim().replace(/\/+$/, "")
      : "";
  return override.length > 0 ? override : PRINTFUL_DEFAULT_BASE_URL;
}

function getApiToken(env: StoreEnv): string | null {
  if (isPlaceholder(env.PRINTFUL_API_TOKEN)) {
    return null;
  }
  return env.PRINTFUL_API_TOKEN!.trim();
}

const PRINTFUL_STORE_ID_MISSING_MESSAGE =
  "Printful store ID is not set. Add PRINTFUL_STORE_ID to .dev.vars (or the Worker secrets), or set store_id in the Printful supplier config.";

function normalizeStoreId(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return String(Math.trunc(value));
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length > 0 && !isPlaceholder(trimmed)) {
      return trimmed;
    }
  }
  return null;
}

/**
 * Resolve the Printful store ID sent as the X-PF-Store-Id header.
 * Order: supplier config (store_id / storeId / printful_store_id), then env PRINTFUL_STORE_ID.
 * Note: mergeAdapterConfig drops config keys that are not in the adapter's config schema,
 * so PRINTFUL_STORE_ID is the practical source for admin and fulfillment calls.
 */
function resolveStoreId(env: StoreEnv, config: Record<string, unknown>): string | null {
  for (const key of ["store_id", "storeId", "printful_store_id"]) {
    const fromConfig = normalizeStoreId(config?.[key]);
    if (fromConfig) {
      return fromConfig;
    }
  }
  const envValue = (env as StoreEnv & { PRINTFUL_STORE_ID?: string }).PRINTFUL_STORE_ID;
  return normalizeStoreId(envValue);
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

function mapPrintfulWebhookStatus(eventType: string): SupplierFulfillmentStatus | undefined {
  switch (eventType) {
    case "package_shipped":
      return "shipped";
    case "order_failed":
      return "failed";
    case "order_canceled":
      return "cancelled";
    case "order_put_hold":
    case "order_updated":
      return "in_production";
    default:
      return undefined;
  }
}

async function printfulFetch<T>(
  baseUrl: string,
  token: string,
  storeId: string,
  path: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: T | null; errorText?: string }> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("X-PF-Store-Id", storeId);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return {
      ok: false,
      status: res.status,
      data: null,
      errorText: text.slice(0, 300),
    };
  }

  const data = (await res.json().catch(() => null)) as T | null;
  return { ok: true, status: res.status, data };
}

type PrintfulSyncVariant = {
  id: number | string;
  variant_id?: number;
  name?: string;
  retail_price?: string | number;
  price?: string | number;
  sku?: string;
  product?: {
    variant_id?: number;
    product_id?: number;
    image?: string;
    name?: string;
  };
};

type PrintfulSyncProduct = {
  id: number | string;
  external_id?: string;
  name?: string;
  thumbnail_url?: string;
  variants?: number | PrintfulSyncVariant[];
  sync_variants?: PrintfulSyncVariant[];
};

function mapSyncProductToDraft(
  product: PrintfulSyncProduct,
  variantsInput: PrintfulSyncVariant[],
  markupPercent: unknown,
): SupplierProductDraft {
  const imageUrls: string[] = [];
  if (product.thumbnail_url) {
    imageUrls.push(product.thumbnail_url);
  }

  const variants: SupplierVariantDraft[] = variantsInput.map((v) => {
    const costCents = parseCentsFromDecimal(v.retail_price ?? v.price);
    const catalogVariantId = v.variant_id ?? v.product?.variant_id ?? null;
    if (v.product?.image && !imageUrls.includes(v.product.image)) {
      imageUrls.push(v.product.image);
    }
    return {
      supplierSku: String(v.id),
      title: v.name ?? v.product?.name ?? String(v.id),
      costCents,
      suggestedPriceCents: computeSuggestedPrice(costCents, markupPercent),
      weightG: 0,
      isDigital: false,
      meta: {
        sync_variant_id: v.id,
        catalog_variant_id: catalogVariantId,
      },
    };
  });

  return {
    externalId: String(product.id),
    title: product.name ?? `Printful Product ${product.id}`,
    brand: "Printful",
    description: "",
    imageUrls,
    specs: {},
    variants,
  };
}

export const printfulAdapter: SupplierAdapter = {
  kind: "printful",
  label: "Printful",
  description: "Print-on-demand apparel, home decor, and wall art via Printful API.",
  capabilities: {
    catalogLookup: true,
    liveInventory: false,
    shippingQuote: true,
    autoFulfill: true,
    webhooks: true,
    sandbox: false,
    isDigital: false,
  },
  secretEnvKeys: ["PRINTFUL_API_TOKEN", "PRINTFUL_WEBHOOK_SECRET"],
  configSchema: getConfigSchemaForKind("printful"),
  defaultConfig: getDefaultConfigForKind("printful"),

  async testConnection(
    env: StoreEnv,
    config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    const token = getApiToken(env);
    if (!token) {
      return {
        ok: false,
        message: "PRINTFUL_API_TOKEN is missing or placeholder.",
      };
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const storeId = resolveStoreId(env, config);
    if (!storeId) {
      return { ok: false, message: PRINTFUL_STORE_ID_MISSING_MESSAGE };
    }
    const started = Date.now();

    try {
      const storeRes = await printfulFetch<{
        result?: { id?: number; name?: string } | Array<{ id?: number; name?: string }>;
      }>(baseUrl, token, storeId, "/stores");
      const res =
        !storeRes.ok && storeRes.status === 404
          ? await printfulFetch<{
              result?: { id?: number; name?: string } | Array<{ id?: number; name?: string }>;
            }>(baseUrl, token, storeId, "/store")
          : storeRes;
      const latencyMs = Date.now() - started;
      if (!res.ok) {
        return {
          ok: false,
          message: `Printful API returned HTTP ${res.status}.`,
          latencyMs,
        };
      }
      const stores = Array.isArray(res.data?.result)
        ? res.data.result
        : res.data?.result
          ? [res.data.result]
          : [];
      const store = stores[0];
      return {
        ok: true,
        message: store?.name
          ? `Connected to Printful store "${store.name}" (${stores.length} store${stores.length === 1 ? "" : "s"}).`
          : `Connected to Printful API (${stores.length} store${stores.length === 1 ? "" : "s"}).`,
        latencyMs,
        details: {
          storeCount: stores.length,
          ...(store?.id ? { storeId: store.id } : {}),
        },
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Printful connection failed.",
        latencyMs: Date.now() - started,
      };
    }
  },

  async lookupProduct(
    env: StoreEnv,
    config: Record<string, unknown>,
    query: string,
  ): Promise<SupplierProductDraft[]> {
    const token = getApiToken(env);
    if (!token) {
      throw new Error("PRINTFUL_API_TOKEN is missing or placeholder.");
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const storeId = resolveStoreId(env, config);
    if (!storeId) {
      throw new Error(PRINTFUL_STORE_ID_MISSING_MESSAGE);
    }
    const trimmed = query.trim();
    const searchParam = trimmed ? `?search=${encodeURIComponent(trimmed)}` : "";

    const res = await printfulFetch<{ result?: PrintfulSyncProduct[] }>(
      baseUrl,
      token,
      storeId, `/store/products${searchParam}`,
    );

    if (!res.ok) {
      throw new Error(`Printful catalog lookup failed (HTTP ${res.status}).`);
    }

    const products = Array.isArray(res.data?.result) ? res.data.result : [];
    const drafts: SupplierProductDraft[] = [];

    for (const item of products) {
      if (
        trimmed &&
        item.name &&
        !item.name.toLowerCase().includes(trimmed.toLowerCase()) &&
        String(item.id) !== trimmed
      ) {
        continue;
      }

      if (Array.isArray(item.sync_variants)) {
        drafts.push(mapSyncProductToDraft(item, item.sync_variants, merged.markup_percent));
      } else if (Array.isArray(item.variants)) {
        drafts.push(mapSyncProductToDraft(item, item.variants, merged.markup_percent));
      } else {
        const detail = await printfulFetch<{
          result?: { sync_product?: PrintfulSyncProduct; sync_variants?: PrintfulSyncVariant[] };
        }>(baseUrl, token, storeId, `/store/products/${encodeURIComponent(String(item.id))}`);
        const syncProduct = detail.data?.result?.sync_product ?? item;
        const syncVariants = Array.isArray(detail.data?.result?.sync_variants)
          ? detail.data.result.sync_variants
          : [];
        drafts.push(mapSyncProductToDraft(syncProduct, syncVariants, merged.markup_percent));
      }
    }

    return drafts;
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
    const token = getApiToken(env);
    if (!token) {
      throw new Error("PRINTFUL_API_TOKEN is missing or placeholder.");
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const storeId = resolveStoreId(env, config);
    if (!storeId) {
      throw new Error(PRINTFUL_STORE_ID_MISSING_MESSAGE);
    }

    const payload = {
      recipient: {
        address1: address.line1,
        address2: address.line2,
        city: address.city,
        state_code: address.state,
        country_code: address.country,
        zip: address.postalCode,
      },
      items: items.map((item) => {
        const catalogId = item.meta?.catalog_variant_id;
        return {
          variant_id:
            typeof catalogId === "number" || typeof catalogId === "string"
              ? Number(catalogId) || catalogId
              : Number(item.supplierSku) || item.supplierSku,
          quantity: item.qty,
        };
      }),
    };

    const res = await printfulFetch<{
      result?: Array<{
        id?: string;
        name?: string;
        rate?: string | number;
        minDeliveryDays?: number;
        maxDeliveryDays?: number;
      }>;
    }>(baseUrl, token, storeId, "/shipping/rates", {
      method: "POST",
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw new Error(`Printful shipping quote failed (HTTP ${res.status}).`);
    }

    const rates = Array.isArray(res.data?.result) ? res.data.result : [];
    return rates.map((rate) => ({
      carrier: "Printful",
      service: rate.name ?? rate.id ?? "Standard",
      rateCents: parseCentsFromDecimal(rate.rate),
      estimatedDaysMin: rate.minDeliveryDays,
      estimatedDaysMax: rate.maxDeliveryDays,
    }));
  },

  async submitFulfillment(
    env: StoreEnv,
    config: Record<string, unknown>,
    request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult> {
    const token = getApiToken(env);
    if (!token) {
      return {
        status: "failed",
        errorMessage: "PRINTFUL_API_TOKEN is missing or placeholder.",
      };
    }

    if (!request.shippingAddress) {
      return {
        status: "failed",
        errorMessage: "Shipping address is required for Printful fulfillment.",
      };
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const storeId = resolveStoreId(env, config);
    if (!storeId) {
      return { status: "failed", errorMessage: PRINTFUL_STORE_ID_MISSING_MESSAGE };
    }
    const confirm = !Boolean(merged.sandbox);
    const address = request.shippingAddress;

    const payload = {
      external_id: request.idempotencyKey,
      confirm,
      recipient: {
        name: address.name,
        address1: address.line1,
        address2: address.line2,
        city: address.city,
        state_code: address.state,
        country_code: address.country,
        zip: address.postalCode,
        phone: address.phone,
        email: request.email,
      },
      items: request.items.map((item) => {
        const syncId = item.meta?.sync_variant_id;
        if (syncId !== undefined && syncId !== null) {
          return {
            sync_variant_id: Number(syncId) || syncId,
            quantity: item.qty,
          };
        }
        return {
          sync_variant_id: Number(item.supplierSku) || item.supplierSku,
          quantity: item.qty,
        };
      }),
    };

    try {
      const res = await printfulFetch<{
        result?: { id?: number | string; status?: string };
      }>(baseUrl, token, storeId, `/orders?confirm=${confirm ? "true" : "false"}`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        return {
          status: "failed",
          errorMessage: `Printful order submission failed (HTTP ${res.status}).`,
        };
      }

      const externalId = res.data?.result?.id;
      return {
        status: "submitted",
        externalOrderId: externalId !== undefined ? String(externalId) : undefined,
        rawPayload: res.data,
      };
    } catch (error) {
      return {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Printful submission error.",
      };
    }
  },

  async verifyAndParseWebhook(
    env: StoreEnv,
    _config: Record<string, unknown>,
    rawBody: string,
    headers: Headers,
  ): Promise<SupplierWebhookEvent | null> {
    if (isPlaceholder(env.PRINTFUL_WEBHOOK_SECRET)) {
      return null;
    }

    const signature =
      headers.get("x-pf-webhook-signature") ?? headers.get("x-printful-signature");
    if (!signature) {
      return null;
    }

    const valid = await verifyHmacSha256Hex(
      env.PRINTFUL_WEBHOOK_SECRET!.trim(),
      rawBody,
      signature,
    );
    if (!valid) {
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

    const eventType = typeof parsed.type === "string" ? parsed.type : "unknown";
    const data =
      parsed.data && typeof parsed.data === "object" && !Array.isArray(parsed.data)
        ? (parsed.data as Record<string, unknown>)
        : {};
    const order =
      data.order && typeof data.order === "object" && !Array.isArray(data.order)
        ? (data.order as Record<string, unknown>)
        : {};
    const shipment =
      data.shipment && typeof data.shipment === "object" && !Array.isArray(data.shipment)
        ? (data.shipment as Record<string, unknown>)
        : {};

    const externalOrderId = order.id !== undefined ? String(order.id) : undefined;
    const created = parsed.created !== undefined ? String(parsed.created) : "";
    const externalEventId =
      typeof parsed.id === "string" || typeof parsed.id === "number"
        ? String(parsed.id)
        : `${eventType}:${externalOrderId ?? "unknown"}:${created}`;

    return {
      provider: "printful",
      externalEventId,
      eventType,
      externalOrderId,
      status: mapPrintfulWebhookStatus(eventType),
      trackingCarrier: typeof shipment.carrier === "string" ? shipment.carrier : undefined,
      trackingNumber:
        typeof shipment.tracking_number === "string" ? shipment.tracking_number : undefined,
      trackingUrl: typeof shipment.tracking_url === "string" ? shipment.tracking_url : undefined,
      errorMessage: typeof data.reason === "string" ? data.reason : undefined,
      rawPayload: parsed,
    };
  },
};
