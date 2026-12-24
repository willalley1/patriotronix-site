import { isPlaceholder, type StoreEnv } from "@/lib/store/env";
import {
  getConfigSchemaForKind,
  getDefaultConfigForKind,
  mergeAdapterConfig,
} from "../config";
import { sha256Hex, verifyHmacSha256Hex } from "../crypto";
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

const CJ_DEFAULT_BASE_URL = "https://developers.cjdropshipping.com/api2.0/v1";

type CjEnvelope<T> = {
  code?: number;
  result?: boolean;
  message?: string;
  data?: T;
};

type CjInventoryItem = {
  countryCode?: string;
  areaEn?: string;
  totalInventoryNum?: number;
  storageNum?: number;
};

type CjVariantItem = {
  vid?: string;
  variantSku?: string;
  variantNameEn?: string;
  variantSellPrice?: number | string;
  variantWeight?: number | string;
  variantImage?: string;
  countryCode?: string;
  inventories?: CjInventoryItem[];
  shippingCountryCodes?: string[] | string;
};

type CjProductItem = {
  pid?: string;
  productNameEn?: string;
  productSku?: string;
  productImage?: string;
  description?: string;
  sellPrice?: number | string;
  productWeight?: number | string;
  categoryName?: string;
  countryCode?: string;
  warehouseCode?: string;
  manufacturer?: string;
  countryOfOrigin?: string;
  inventories?: CjInventoryItem[];
  variants?: CjVariantItem[];
  /** Countries the product ships from / is stocked for, e.g. ["CN", "US"]. */
  shippingCountryCodes?: string[] | string;
};

type CjProductListData = {
  list?: CjProductItem[];
  total?: number;
};

type CjFreightOption = {
  logisticName?: string;
  logisticPrice?: number | string;
  logisticAging?: string;
};

type CjCreateOrderData = {
  orderId?: string;
  orderNum?: string;
};

function resolveCjConfig(config: Record<string, unknown>): Record<string, unknown> {
  return mergeAdapterConfig(cjdropshippingAdapter, JSON.stringify(config ?? {}));
}

function getBaseUrl(config: Record<string, unknown>): string {
  const override = typeof config.base_url_override === "string" ? config.base_url_override.trim() : "";
  const base = override.length > 0 ? override : CJ_DEFAULT_BASE_URL;
  return base.replace(/\/+$/, "");
}

function isUsWarehouseOnly(config: Record<string, unknown>): boolean {
  return config.us_warehouse_only !== false;
}

function parseCents(value: number | string | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : 0;
  }
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.]/g, "");
    if (!cleaned) return 0;
    const parsed = Number.parseFloat(cleaned);
    return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) : 0;
  }
  return 0;
}

function parseWeightG(value: number | string | undefined): number {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
  }
  if (typeof value === "string") {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0;
  }
  return 0;
}

function hasUsInventory(inventories: CjInventoryItem[] | undefined): boolean {
  if (!Array.isArray(inventories) || inventories.length === 0) {
    return false;
  }
  return inventories.some((inv) => {
    const cc = (inv.countryCode ?? "").trim().toUpperCase();
    const qty = inv.totalInventoryNum ?? inv.storageNum ?? 0;
    return cc === "US" && qty > 0;
  });
}

/**
 * True when CJ's shippingCountryCodes (array, or a comma-separated string) includes "US".
 */
function hasUsShippingCountry(codes: unknown): boolean {
  if (Array.isArray(codes)) {
    return codes.some(
      (code) => typeof code === "string" && code.trim().toUpperCase() === "US",
    );
  }
  if (typeof codes === "string") {
    return codes
      .split(/[,;|\s]+/)
      .some((code) => code.trim().toUpperCase() === "US");
  }
  return false;
}

function isUsWarehouseProduct(product: CjProductItem): boolean {
  // CJ's product list API reports warehouse availability via shippingCountryCodes.
  if (hasUsShippingCountry(product.shippingCountryCodes)) {
    return true;
  }
  if (
    Array.isArray(product.variants) &&
    product.variants.some((v) => hasUsShippingCountry(v.shippingCountryCodes))
  ) {
    return true;
  }
  // Fallback to the older countryCode / inventories fields.
  if ((product.countryCode ?? "").trim().toUpperCase() === "US") {
    return true;
  }
  if (hasUsInventory(product.inventories)) {
    return true;
  }
  if (Array.isArray(product.variants)) {
    return product.variants.some(
      (v) =>
        (v.countryCode ?? "").trim().toUpperCase() === "US" ||
        hasUsInventory(v.inventories),
    );
  }
  return false;
}

function parseAgingRange(aging: string | undefined): { min?: number; max?: number } {
  if (!aging) return {};
  const range = aging.match(/(\d+)\s*[-~]\s*(\d+)/);
  if (range?.[1] && range[2]) {
    return {
      min: Number.parseInt(range[1], 10),
      max: Number.parseInt(range[2], 10),
    };
  }
  const single = aging.match(/(\d+)/);
  if (single?.[1]) {
    const days = Number.parseInt(single[1], 10);
    return { min: days, max: days };
  }
  return {};
}

const cjTokenCache = new Map<string, { accessToken: string; expiresAtMs: number }>();

/** Clear the in-memory CJ access token cache (primarily for tests). */
export function clearCjAccessTokenCache(): void {
  cjTokenCache.clear();
}

type CjAuthTokenData = {
  accessToken?: string;
  accessTokenExpiryDate?: string;
};

async function exchangeCjAccessToken(
  baseUrl: string,
  apiKey: string,
): Promise<{ ok: true; accessToken: string } | { ok: false; status: number; errorText: string }> {
  const cacheKey = `${baseUrl}::${apiKey}`;
  const cached = cjTokenCache.get(cacheKey);
  if (cached && cached.expiresAtMs > Date.now() + 5 * 60 * 1000) {
    return { ok: true, accessToken: cached.accessToken };
  }

  const response = await fetch(`${baseUrl}/authentication/getAccessToken`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ apiKey }),
  });

  const text = await response.text();
  let envelope: CjEnvelope<CjAuthTokenData> | null = null;
  if (text) {
    try {
      envelope = JSON.parse(text) as CjEnvelope<CjAuthTokenData>;
    } catch {
      envelope = null;
    }
  }

  if (!response.ok || (envelope && envelope.result === false) || !envelope?.data?.accessToken) {
    return {
      ok: false,
      status: response.status,
      errorText: envelope?.message || `CJ Dropshipping auth failed (HTTP ${response.status}).`,
    };
  }

  const accessToken = envelope.data.accessToken;
  const parsedExpiry = envelope.data.accessTokenExpiryDate
    ? Date.parse(envelope.data.accessTokenExpiryDate)
    : Number.NaN;
  const expiresAtMs = Number.isFinite(parsedExpiry)
    ? parsedExpiry
    : Date.now() + 12 * 60 * 60 * 1000;

  cjTokenCache.set(cacheKey, { accessToken, expiresAtMs });
  return { ok: true, accessToken };
}

async function cjRequest<T>(
  baseUrl: string,
  path: string,
  apiKey: string,
  init?: { method?: "GET" | "POST"; body?: unknown },
  retriedAuth = false,
): Promise<{ ok: boolean; status: number; envelope: CjEnvelope<T> | null; errorText?: string }> {
  const auth = await exchangeCjAccessToken(baseUrl, apiKey);
  if (!auth.ok) {
    return {
      ok: false,
      status: auth.status,
      envelope: null,
      errorText: auth.errorText,
    };
  }

  const method = init?.method ?? "GET";
  const headers: Record<string, string> = {
    "CJ-Access-Token": auth.accessToken,
    Accept: "application/json",
  };
  if (method === "POST") {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  });

  const text = await response.text();
  let envelope: CjEnvelope<T> | null = null;
  if (text) {
    try {
      envelope = JSON.parse(text) as CjEnvelope<T>;
    } catch {
      envelope = null;
    }
  }

  // If the cached access token expired or was invalidated remotely, re-exchange once.
  const tokenInvalid =
    response.status === 401 || envelope?.code === 1600001 || envelope?.code === 1600002;
  if (tokenInvalid && !retriedAuth) {
    cjTokenCache.delete(`${baseUrl}::${apiKey}`);
    return cjRequest<T>(baseUrl, path, apiKey, init, true);
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      envelope,
      errorText: envelope?.message || `CJ Dropshipping HTTP ${response.status}`,
    };
  }

  if (envelope && envelope.result === false) {
    return {
      ok: false,
      status: response.status,
      envelope,
      errorText: envelope.message || "CJ Dropshipping API returned failure.",
    };
  }

  return { ok: true, status: response.status, envelope };
}

function mapCjProductToDraft(
  product: CjProductItem,
  markupPercent: number,
  usOnly: boolean,
): SupplierProductDraft | null {
  if (usOnly && !isUsWarehouseProduct(product)) {
    return null;
  }

  const manufacturer = product.manufacturer?.trim() || undefined;
  const countryOfOrigin = product.countryOfOrigin?.trim() || undefined;

  const warnings: string[] = [];
  if (!manufacturer) {
    warnings.push("Missing manufacturer");
  }
  if (!countryOfOrigin) {
    warnings.push("Missing country of origin");
  }

  const specs: Record<string, string> = {};
  if (product.pid) specs.cj_pid = product.pid;
  if (product.productSku) specs.cj_sku = product.productSku;
  if (product.categoryName) specs.category = product.categoryName;
  if (product.countryCode) specs.warehouse_country = product.countryCode;
  if (warnings.length > 0) {
    specs.admin_review_warnings = `${warnings.join("; ")} — verify before activating.`;
  }

  const rawVariants = Array.isArray(product.variants) ? product.variants : [];
  const productShipsFromUs = hasUsShippingCountry(product.shippingCountryCodes);
  const filteredVariants = usOnly
    ? rawVariants.filter((v) => {
        if (hasUsShippingCountry(v.shippingCountryCodes)) {
          return true;
        }
        if (
          Array.isArray(v.shippingCountryCodes) &&
          v.shippingCountryCodes.length > 0
        ) {
          // Variant explicitly lists its shipping countries and US is not one of them.
          return false;
        }
        if (productShipsFromUs) {
          return true;
        }
        return (
          (v.countryCode ?? product.countryCode ?? "").trim().toUpperCase() === "US" ||
          hasUsInventory(v.inventories) ||
          hasUsInventory(product.inventories)
        );
      })
    : rawVariants;

  const variants: SupplierVariantDraft[] =
    filteredVariants.length > 0
      ? filteredVariants.map((v) => {
          const costCents = parseCents(v.variantSellPrice ?? product.sellPrice);
          return {
            supplierSku: (v.vid || v.variantSku || product.pid || "").trim(),
            title: (v.variantNameEn || product.productNameEn || v.variantSku || "Default").trim(),
            costCents,
            suggestedPriceCents:
              costCents > 0 ? Math.round(costCents * (1 + markupPercent / 100)) : undefined,
            weightG: parseWeightG(v.variantWeight ?? product.productWeight),
            isDigital: false,
            meta: {
              pid: product.pid ?? null,
              vid: v.vid ?? null,
              variantSku: v.variantSku ?? null,
              countryCode: v.countryCode ?? product.countryCode ?? null,
            },
          };
        })
      : [
          {
            supplierSku: (product.productSku || product.pid || "").trim(),
            title: (product.productNameEn || product.productSku || "Default").trim(),
            costCents: parseCents(product.sellPrice),
            suggestedPriceCents:
              parseCents(product.sellPrice) > 0
                ? Math.round(parseCents(product.sellPrice) * (1 + markupPercent / 100))
                : undefined,
            weightG: parseWeightG(product.productWeight),
            isDigital: false,
            meta: {
              pid: product.pid ?? null,
              countryCode: product.countryCode ?? null,
            },
          },
        ];

  const imageUrls: string[] = [];
  if (product.productImage?.trim()) {
    imageUrls.push(product.productImage.trim());
  }

  return {
    externalId: (product.pid || product.productSku || "").trim(),
    title: (product.productNameEn || product.productSku || "Untitled CJ Product").trim(),
    brand: manufacturer || "CJ Dropshipping",
    description: (product.description || "").trim(),
    manufacturer,
    countryOfOrigin,
    imageUrls,
    specs,
    variants: variants.filter((v) => v.supplierSku.length > 0),
  };
}

function mapCjWebhookStatus(rawStatus: string | undefined): SupplierFulfillmentStatus | undefined {
  if (!rawStatus) return undefined;
  const normalized = rawStatus.trim().toUpperCase();
  if (normalized === "DELIVERED" || normalized === "COMPLETED") {
    return "delivered";
  }
  if (normalized === "SHIPPED" || normalized === "IN_TRANSIT" || normalized === "DISPATCHED") {
    return "shipped";
  }
  if (normalized === "CANCELLED" || normalized === "CANCELED") {
    return "cancelled";
  }
  if (normalized === "FAILED" || normalized === "ERROR") {
    return "failed";
  }
  if (normalized === "IN_PRODUCTION" || normalized === "PROCESSING") {
    return "in_production";
  }
  return undefined;
}

export const cjdropshippingAdapter: SupplierAdapter = {
  kind: "cjdropshipping",
  label: "CJ Dropshipping",
  description:
    "US-warehouse-first dropshipping catalog & fulfillment (us_warehouse_only=true and approval-gated by default).",
  capabilities: {
    catalogLookup: true,
    liveInventory: true,
    shippingQuote: true,
    autoFulfill: false,
    webhooks: true,
    sandbox: true,
    isDigital: false,
  },
  secretEnvKeys: ["CJ_API_KEY", "CJ_WEBHOOK_SECRET"],
  configSchema: getConfigSchemaForKind("cjdropshipping"),
  defaultConfig: getDefaultConfigForKind("cjdropshipping"),

  async testConnection(
    env: StoreEnv,
    config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    if (isPlaceholder(env.CJ_API_KEY)) {
      return {
        ok: false,
        message: "CJ_API_KEY is missing or placeholder.",
      };
    }

    const merged = resolveCjConfig(config);
    const baseUrl = getBaseUrl(merged);
    const usOnly = isUsWarehouseOnly(merged);
    const start = Date.now();

    try {
      const queryPath = `/product/list?pageNum=1&pageSize=1${usOnly ? "&countryCode=US" : ""}`;
      const res = await cjRequest<CjProductListData>(baseUrl, queryPath, env.CJ_API_KEY!);
      const latencyMs = Date.now() - start;

      if (!res.ok) {
        return {
          ok: false,
          latencyMs,
          message: res.errorText ?? "CJ Dropshipping connection test failed.",
        };
      }

      return {
        ok: true,
        latencyMs,
        message: "CJ Dropshipping API connected.",
        details: {
          usWarehouseOnly: usOnly,
          webhookSecretConfigured: !isPlaceholder(env.CJ_WEBHOOK_SECRET),
        },
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : "CJ Dropshipping connection error.",
      };
    }
  },

  async lookupProduct(
    env: StoreEnv,
    config: Record<string, unknown>,
    query: string,
  ): Promise<SupplierProductDraft[]> {
    if (isPlaceholder(env.CJ_API_KEY)) {
      throw new Error("CJ_API_KEY is missing or placeholder.");
    }

    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const merged = resolveCjConfig(config);
    const baseUrl = getBaseUrl(merged);
    const usOnly = isUsWarehouseOnly(merged);
    const markupPercent =
      typeof merged.markup_percent === "number" && Number.isFinite(merged.markup_percent)
        ? merged.markup_percent
        : 45;

    const path = `/product/list?productNameEn=${encodeURIComponent(trimmed)}&pageNum=1&pageSize=20${
      usOnly ? "&countryCode=US" : ""
    }`;

    const res = await cjRequest<CjProductListData>(baseUrl, path, env.CJ_API_KEY!);
    if (!res.ok) {
      throw new Error(res.errorText ?? "CJ Dropshipping catalog lookup failed.");
    }

    const list = res.envelope?.data?.list ?? [];
    const drafts: SupplierProductDraft[] = [];
    for (const item of list) {
      const mapped = mapCjProductToDraft(item, markupPercent, usOnly);
      if (mapped && mapped.variants.length > 0) {
        drafts.push(mapped);
      }
    }
    return drafts;
  },

  async checkAvailability(
    env: StoreEnv,
    config: Record<string, unknown>,
    refs: SupplierSkuRef[],
  ): Promise<SupplierAvailability[]> {
    if (refs.length === 0) {
      return [];
    }
    if (isPlaceholder(env.CJ_API_KEY)) {
      throw new Error("CJ_API_KEY is missing or placeholder.");
    }

    const merged = resolveCjConfig(config);
    const baseUrl = getBaseUrl(merged);
    const usOnly = isUsWarehouseOnly(merged);

    const results: SupplierAvailability[] = [];
    for (const ref of refs) {
      const res = await cjRequest<CjInventoryItem[]>(
        baseUrl,
        `/product/stock/queryByVid?vid=${encodeURIComponent(ref.supplierSku)}`,
        env.CJ_API_KEY!,
      );

      if (!res.ok) {
        results.push({
          supplierSku: ref.supplierSku,
          available: false,
          stockQty: null,
          message: res.errorText ?? "Failed to query CJ stock.",
        });
        continue;
      }

      const records = Array.isArray(res.envelope?.data) ? res.envelope.data : [];
      const matching = usOnly
        ? records.filter((inv) => (inv.countryCode ?? "").trim().toUpperCase() === "US")
        : records;

      const totalQty = matching.reduce(
        (sum, inv) => sum + (inv.totalInventoryNum ?? inv.storageNum ?? 0),
        0,
      );

      results.push({
        supplierSku: ref.supplierSku,
        available: totalQty > 0,
        stockQty: totalQty,
        message:
          usOnly && totalQty === 0
            ? "No US warehouse stock available (us_warehouse_only=true)."
            : undefined,
      });
    }

    return results;
  },

  async quoteShipping(
    env: StoreEnv,
    config: Record<string, unknown>,
    items: SupplierQuoteItem[],
    address: ShippingAddress,
  ): Promise<SupplierQuote[]> {
    if (isPlaceholder(env.CJ_API_KEY) || items.length === 0) {
      return [];
    }

    const merged = resolveCjConfig(config);
    const baseUrl = getBaseUrl(merged);
    const usOnly = isUsWarehouseOnly(merged);
    const destCountry = address.country.trim().toUpperCase();

    if (usOnly && destCountry !== "US") {
      return [];
    }

    const res = await cjRequest<CjFreightOption[]>(
      baseUrl,
      "/logistic/freightCalculate",
      env.CJ_API_KEY!,
      {
        method: "POST",
        body: {
          startCountryCode: usOnly ? "US" : undefined,
          endCountryCode: destCountry,
          zip: address.postalCode,
          products: items.map((item) => ({
            quantity: item.qty,
            vid: item.supplierSku,
          })),
        },
      },
    );

    if (!res.ok) {
      return [];
    }

    const options = Array.isArray(res.envelope?.data) ? res.envelope.data : [];
    return options.map((opt) => {
      const aging = parseAgingRange(opt.logisticAging);
      return {
        carrier: "CJ Dropshipping",
        service: opt.logisticName?.trim() || "Standard",
        rateCents: parseCents(opt.logisticPrice),
        estimatedDaysMin: aging.min,
        estimatedDaysMax: aging.max,
      };
    });
  },

  async submitFulfillment(
    env: StoreEnv,
    config: Record<string, unknown>,
    request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult> {
    if (isPlaceholder(env.CJ_API_KEY)) {
      return {
        status: "failed",
        errorMessage: "CJ_API_KEY is missing or placeholder.",
      };
    }

    if (!request.shippingAddress) {
      return {
        status: "failed",
        errorMessage: "Shipping address is required for CJ Dropshipping fulfillment.",
      };
    }

    const merged = resolveCjConfig(config);
    const baseUrl = getBaseUrl(merged);
    const usOnly = isUsWarehouseOnly(merged);
    const addr = request.shippingAddress;
    const destCountry = addr.country.trim().toUpperCase();

    if (usOnly) {
      if (destCountry !== "US") {
        return {
          status: "failed",
          errorMessage:
            "CJ Dropshipping us_warehouse_only is enabled: non-US shipping destination is rejected.",
        };
      }
      for (const item of request.items) {
        const warehouseCountry =
          typeof item.meta?.countryCode === "string"
            ? item.meta.countryCode.trim().toUpperCase()
            : typeof item.meta?.warehouseCountryCode === "string"
              ? item.meta.warehouseCountryCode.trim().toUpperCase()
              : undefined;
        if (warehouseCountry && warehouseCountry !== "US") {
          return {
            status: "failed",
            errorMessage: `CJ Dropshipping us_warehouse_only is enabled: item ${item.supplierSku} is stocked in ${warehouseCountry}, not US.`,
          };
        }
      }
    }

    try {
      const res = await cjRequest<CjCreateOrderData>(
        baseUrl,
        "/shopping/order/createOrderV2",
        env.CJ_API_KEY!,
        {
          method: "POST",
          body: {
            orderNumber: request.idempotencyKey,
            shippingZip: addr.postalCode,
            shippingCountryCode: destCountry,
            shippingProvince: addr.state,
            shippingCity: addr.city,
            shippingAddress: addr.line1,
            shippingAddress2: addr.line2 ?? "",
            shippingCustomerName: addr.name,
            shippingPhone: addr.phone ?? "",
            fromCountryCode: usOnly ? "US" : undefined,
            remark: request.notes ?? "",
            products: request.items.map((item) => ({
              vid: item.supplierSku,
              quantity: item.qty,
            })),
          },
        },
      );

      if (!res.ok) {
        return {
          status: "failed",
          errorMessage: res.errorText ?? "CJ Dropshipping order creation failed.",
          rawPayload: res.envelope ?? undefined,
        };
      }

      const externalOrderId = res.envelope?.data?.orderId || res.envelope?.data?.orderNum;
      return {
        status: "submitted",
        externalOrderId,
        rawPayload: res.envelope ?? undefined,
      };
    } catch (error) {
      return {
        status: "failed",
        errorMessage:
          error instanceof Error ? error.message : "CJ Dropshipping order request failed.",
      };
    }
  },

  async verifyAndParseWebhook(
    env: StoreEnv,
    _config: Record<string, unknown>,
    rawBody: string,
    headers: Headers,
  ): Promise<SupplierWebhookEvent | null> {
    if (isPlaceholder(env.CJ_WEBHOOK_SECRET)) {
      return null;
    }

    const signature = headers.get("x-cj-signature");
    if (!signature) {
      return null;
    }

    const valid = await verifyHmacSha256Hex(env.CJ_WEBHOOK_SECRET!, rawBody, signature);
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

    const params =
      parsed.params && typeof parsed.params === "object" && !Array.isArray(parsed.params)
        ? (parsed.params as Record<string, unknown>)
        : {};

    const eventType =
      typeof parsed.type === "string"
        ? parsed.type
        : typeof parsed.eventType === "string"
          ? parsed.eventType
          : "LOGISTIC";

    const externalEventId =
      typeof parsed.messageId === "string" && parsed.messageId.trim().length > 0
        ? parsed.messageId.trim()
        : typeof parsed.eventId === "string" && parsed.eventId.trim().length > 0
          ? parsed.eventId.trim()
          : await sha256Hex(rawBody);

    const externalOrderId =
      typeof params.orderId === "string"
        ? params.orderId
        : typeof params.orderNum === "string"
          ? params.orderNum
          : typeof parsed.orderId === "string"
            ? parsed.orderId
            : undefined;

    const trackingNumber =
      typeof params.trackNumber === "string"
        ? params.trackNumber
        : typeof params.trackingNumber === "string"
          ? params.trackingNumber
          : undefined;

    const trackingCarrier =
      typeof params.logisticName === "string"
        ? params.logisticName
        : typeof params.carrier === "string"
          ? params.carrier
          : undefined;

    const trackingUrl =
      typeof params.trackingUrl === "string" ? params.trackingUrl : undefined;

    const rawStatus =
      typeof params.orderStatus === "string"
        ? params.orderStatus
        : typeof params.trackingStatus === "string"
          ? params.trackingStatus
          : typeof parsed.status === "string"
            ? parsed.status
            : undefined;

    let status = mapCjWebhookStatus(rawStatus);
    if (!status && eventType.toUpperCase() === "LOGISTIC" && trackingNumber) {
      status = "shipped";
    }

    return {
      provider: "cjdropshipping",
      externalEventId,
      eventType,
      externalOrderId,
      status,
      trackingCarrier,
      trackingNumber,
      trackingUrl,
      rawPayload: parsed,
    };
  },
};
