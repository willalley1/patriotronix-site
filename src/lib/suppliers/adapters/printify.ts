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

const PRINTIFY_DEFAULT_BASE_URL = "https://api.printify.com/v1";

function resolveBaseUrl(config: Record<string, unknown>): string {
  const override =
    typeof config.base_url_override === "string"
      ? config.base_url_override.trim().replace(/\/+$/, "")
      : "";
  return override.length > 0 ? override : PRINTIFY_DEFAULT_BASE_URL;
}

function getApiToken(env: StoreEnv): string | null {
  if (isPlaceholder(env.PRINTIFY_API_TOKEN)) {
    return null;
  }
  return env.PRINTIFY_API_TOKEN!.trim();
}

function getShopId(config: Record<string, unknown>): string {
  return typeof config.shop_id === "string" ? config.shop_id.trim() : "";
}

function computeSuggestedPrice(costCents: number, markupPercent: unknown): number | undefined {
  if (costCents <= 0) {
    return undefined;
  }
  const pct = typeof markupPercent === "number" && Number.isFinite(markupPercent) ? markupPercent : 40;
  return Math.max(0, Math.round(costCents * (1 + pct / 100)));
}

function parseCompoundSku(
  supplierSku: string,
  meta?: Record<string, unknown>,
): { productId: string; variantId: number | string } {
  const metaProductId = meta?.product_id;
  const metaVariantId = meta?.variant_id;
  if (metaProductId && metaVariantId !== undefined) {
    return {
      productId: String(metaProductId),
      variantId:
        typeof metaVariantId === "number"
          ? metaVariantId
          : Number(metaVariantId) || String(metaVariantId),
    };
  }
  const colonIdx = supplierSku.indexOf(":");
  if (colonIdx > 0) {
    const productId = supplierSku.slice(0, colonIdx);
    const rawVariant = supplierSku.slice(colonIdx + 1);
    return {
      productId,
      variantId: Number(rawVariant) || rawVariant,
    };
  }
  return {
    productId: supplierSku,
    variantId: supplierSku,
  };
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: "Customer", lastName: "Order" };
  }
  if (parts.length === 1) {
    return { firstName: parts[0]!, lastName: "-" };
  }
  return {
    firstName: parts[0]!,
    lastName: parts.slice(1).join(" "),
  };
}

async function printifyFetch<T>(
  baseUrl: string,
  token: string,
  path: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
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

type PrintifyVariant = {
  id: number | string;
  sku?: string;
  title?: string;
  cost?: number;
  price?: number;
  grams?: number;
  is_enabled?: boolean;
};

type PrintifyProduct = {
  id: string | number;
  title?: string;
  description?: string;
  blueprint_id?: number;
  print_provider_id?: number;
  images?: Array<{ src?: string }>;
  variants?: PrintifyVariant[];
};

function mapPrintifyStatus(
  eventType: string,
  resourceStatus?: string,
): SupplierFulfillmentStatus | undefined {
  switch (eventType) {
    case "order:shipment:created":
      return "shipped";
    case "order:shipment:delivered":
      return "delivered";
    case "order:updated": {
      const normalized = (resourceStatus ?? "").toLowerCase();
      if (normalized === "in-production" || normalized === "in_production") {
        return "in_production";
      }
      if (normalized === "canceled" || normalized === "cancelled") {
        return "cancelled";
      }
      if (normalized === "fulfilled") {
        return "shipped";
      }
      return undefined;
    }
    default:
      return undefined;
  }
}

export const printifyAdapter: SupplierAdapter = {
  kind: "printify",
  label: "Printify",
  description: "Print-on-demand catalog and fulfillment via Printify API.",
  capabilities: {
    catalogLookup: true,
    liveInventory: false,
    shippingQuote: true,
    autoFulfill: true,
    webhooks: true,
    sandbox: false,
    isDigital: false,
  },
  secretEnvKeys: ["PRINTIFY_API_TOKEN", "PRINTIFY_WEBHOOK_SECRET"],
  configSchema: getConfigSchemaForKind("printify"),
  defaultConfig: getDefaultConfigForKind("printify"),

  async testConnection(
    env: StoreEnv,
    config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    const token = getApiToken(env);
    if (!token) {
      return {
        ok: false,
        message: "PRINTIFY_API_TOKEN is missing or placeholder.",
      };
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const baseUrl = resolveBaseUrl(merged);
    const shopId = getShopId(merged);
    const started = Date.now();

    try {
      const res = await printifyFetch<Array<{ id: number | string; title?: string }>>(
        baseUrl,
        token,
        "/shops.json",
      );
      const latencyMs = Date.now() - started;

      if (!res.ok) {
        return {
          ok: false,
          message: `Printify API returned HTTP ${res.status}.`,
          latencyMs,
        };
      }

      const shops = Array.isArray(res.data) ? res.data : [];
      if (shopId && !shops.some((s) => String(s.id) === shopId)) {
        return {
          ok: false,
          message: `Connected to Printify, but shop_id "${shopId}" was not found.`,
          latencyMs,
          details: { shopCount: shops.length },
        };
      }

      return {
        ok: true,
        message: shopId
          ? `Connected to Printify shop ${shopId}.`
          : `Connected to Printify (${shops.length} shop(s) accessible).`,
        latencyMs,
        details: { shopCount: shops.length, shopId: shopId || null },
      };
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "Printify connection failed.",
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
      throw new Error("PRINTIFY_API_TOKEN is missing or placeholder.");
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const shopId = getShopId(merged);
    if (!shopId) {
      throw new Error("Printify shop_id is required in supplier config.");
    }

    const baseUrl = resolveBaseUrl(merged);
    const res = await printifyFetch<{ data?: PrintifyProduct[] } | PrintifyProduct[]>(
      baseUrl,
      token,
      `/shops/${encodeURIComponent(shopId)}/products.json`,
    );

    if (!res.ok) {
      throw new Error(`Printify catalog lookup failed (HTTP ${res.status}).`);
    }

    const rawProducts = Array.isArray(res.data)
      ? res.data
      : Array.isArray(res.data?.data)
        ? res.data.data
        : [];
    const trimmed = query.trim().toLowerCase();

    return rawProducts
      .filter((product) => {
        if (!trimmed) {
          return true;
        }
        return (
          (product.title ?? "").toLowerCase().includes(trimmed) ||
          String(product.id).toLowerCase() === trimmed
        );
      })
      .map((product) => {
        const productId = String(product.id);
        const imageUrls = (product.images ?? [])
          .map((img) => img.src)
          .filter((src): src is string => typeof src === "string" && src.length > 0);

        const variants: SupplierVariantDraft[] = (product.variants ?? [])
          .filter((v) => v.is_enabled !== false)
          .map((v) => {
            const rawCost =
              typeof v.cost === "number" && Number.isFinite(v.cost) && v.cost >= 0
                ? Math.round(v.cost)
                : typeof v.price === "number" && Number.isFinite(v.price) && v.price >= 0
                  ? Math.round(v.price)
                  : 0;
            return {
              supplierSku: `${productId}:${v.id}`,
              title: v.title ?? String(v.id),
              costCents: rawCost,
              suggestedPriceCents: computeSuggestedPrice(rawCost, merged.markup_percent),
              weightG: typeof v.grams === "number" && Number.isFinite(v.grams) ? v.grams : 0,
              isDigital: false,
              meta: {
                product_id: productId,
                variant_id: v.id,
                blueprint_id: product.blueprint_id ?? null,
                print_provider_id: product.print_provider_id ?? null,
              },
            };
          });

        return {
          externalId: productId,
          title: product.title ?? `Printify Product ${productId}`,
          brand: "Printify",
          description: product.description ?? "",
          imageUrls,
          specs: {},
          variants,
        };
      });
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
      throw new Error("PRINTIFY_API_TOKEN is missing or placeholder.");
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const shopId = getShopId(merged);
    if (!shopId) {
      throw new Error("Printify shop_id is required in supplier config.");
    }

    const baseUrl = resolveBaseUrl(merged);
    const { firstName, lastName } = splitName(address.name);

    const payload = {
      line_items: items.map((item) => {
        const parsed = parseCompoundSku(item.supplierSku, item.meta);
        return {
          product_id: parsed.productId,
          variant_id: parsed.variantId,
          quantity: item.qty,
        };
      }),
      address_to: {
        first_name: firstName,
        last_name: lastName,
        address1: address.line1,
        address2: address.line2,
        city: address.city,
        region: address.state,
        zip: address.postalCode,
        country: address.country,
      },
    };

    const res = await printifyFetch<Record<string, unknown>>(
      baseUrl,
      token,
      `/shops/${encodeURIComponent(shopId)}/orders/shipping.json`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );

    if (!res.ok || !res.data) {
      throw new Error(`Printify shipping quote failed (HTTP ${res.status}).`);
    }

    const quotes: SupplierQuote[] = [];
    for (const [service, rate] of Object.entries(res.data)) {
      if (typeof rate === "number" && Number.isFinite(rate) && rate >= 0) {
        quotes.push({
          carrier: "Printify",
          service,
          rateCents: Math.round(rate),
        });
      }
    }
    return quotes;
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
        errorMessage: "PRINTIFY_API_TOKEN is missing or placeholder.",
      };
    }

    const merged = mergeAdapterConfig(this, JSON.stringify(config));
    const shopId = getShopId(merged);
    if (!shopId) {
      return {
        status: "failed",
        errorMessage: "Printify shop_id is required in supplier config.",
      };
    }

    if (!request.shippingAddress) {
      return {
        status: "failed",
        errorMessage: "Shipping address is required for Printify fulfillment.",
      };
    }

    const baseUrl = resolveBaseUrl(merged);
    const address = request.shippingAddress;
    const { firstName, lastName } = splitName(address.name);

    const payload = {
      external_id: request.idempotencyKey,
      send_shipping_notification: false,
      line_items: request.items.map((item) => {
        const parsed = parseCompoundSku(item.supplierSku, item.meta);
        return {
          product_id: parsed.productId,
          variant_id: parsed.variantId,
          quantity: item.qty,
        };
      }),
      address_to: {
        first_name: firstName,
        last_name: lastName,
        email: request.email,
        phone: address.phone,
        address1: address.line1,
        address2: address.line2,
        city: address.city,
        region: address.state,
        zip: address.postalCode,
        country: address.country,
      },
    };

    try {
      const res = await printifyFetch<{ id?: string | number }>(
        baseUrl,
        token,
        `/shops/${encodeURIComponent(shopId)}/orders.json`,
        {
          method: "POST",
          body: JSON.stringify(payload),
        },
      );

      if (!res.ok) {
        return {
          status: "failed",
          errorMessage: `Printify order submission failed (HTTP ${res.status}).`,
        };
      }

      return {
        status: "submitted",
        externalOrderId: res.data?.id !== undefined ? String(res.data.id) : undefined,
        rawPayload: res.data,
      };
    } catch (error) {
      return {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Printify submission error.",
      };
    }
  },

  async verifyAndParseWebhook(
    env: StoreEnv,
    _config: Record<string, unknown>,
    rawBody: string,
    headers: Headers,
  ): Promise<SupplierWebhookEvent | null> {
    if (isPlaceholder(env.PRINTIFY_WEBHOOK_SECRET)) {
      return null;
    }

    const signature = headers.get("x-pfy-signature");
    if (!signature) {
      return null;
    }

    const valid = await verifyHmacSha256Hex(
      env.PRINTIFY_WEBHOOK_SECRET!.trim(),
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
    const resource =
      parsed.resource && typeof parsed.resource === "object" && !Array.isArray(parsed.resource)
        ? (parsed.resource as Record<string, unknown>)
        : {};
    const resourceData =
      resource.data && typeof resource.data === "object" && !Array.isArray(resource.data)
        ? (resource.data as Record<string, unknown>)
        : {};

    const externalOrderId =
      resource.id !== undefined
        ? String(resource.id)
        : resourceData.id !== undefined
          ? String(resourceData.id)
          : undefined;
    const externalEventId =
      typeof parsed.id === "string" || typeof parsed.id === "number"
        ? String(parsed.id)
        : `${eventType}:${externalOrderId ?? "unknown"}`;

    const shipments = Array.isArray(resourceData.shipments)
      ? (resourceData.shipments as Array<Record<string, unknown>>)
      : [];
    const firstShipment = shipments[0] ?? {};
    const trackingCarrier =
      typeof firstShipment.carrier === "string"
        ? firstShipment.carrier
        : typeof resourceData.carrier === "string"
          ? resourceData.carrier
          : undefined;
    const trackingNumber =
      typeof firstShipment.number === "string"
        ? firstShipment.number
        : typeof resourceData.tracking_number === "string"
          ? resourceData.tracking_number
          : undefined;
    const trackingUrl =
      typeof firstShipment.url === "string"
        ? firstShipment.url
        : typeof resourceData.tracking_url === "string"
          ? resourceData.tracking_url
          : undefined;

    const resourceStatus =
      typeof resourceData.status === "string" ? resourceData.status : undefined;

    return {
      provider: "printify",
      externalEventId,
      eventType,
      externalOrderId,
      status: mapPrintifyStatus(eventType, resourceStatus),
      trackingCarrier,
      trackingNumber,
      trackingUrl,
      rawPayload: parsed,
    };
  },
};
