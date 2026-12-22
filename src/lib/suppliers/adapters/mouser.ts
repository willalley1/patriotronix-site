import { isPlaceholder, type StoreEnv } from "@/lib/store/env";
import {
  getConfigSchemaForKind,
  getDefaultConfigForKind,
  mergeAdapterConfig,
} from "../config";
import type {
  ConnectionTestResult,
  ShippingAddress,
  SupplierAdapter,
  SupplierAvailability,
  SupplierFulfillmentRequest,
  SupplierFulfillmentResult,
  SupplierProductDraft,
  SupplierQuote,
  SupplierQuoteItem,
  SupplierSkuRef,
  SupplierWebhookEvent,
} from "../types";

const MOUSER_DEFAULT_BASE_URL = "https://api.mouser.com/api/v1";

type MouserPriceBreak = {
  Quantity?: number;
  Price?: string;
  Currency?: string;
};

type MouserProductAttribute = {
  AttributeName?: string;
  AttributeValue?: string;
};

type MouserPart = {
  MouserPartNumber?: string;
  ManufacturerPartNumber?: string;
  Manufacturer?: string;
  Description?: string;
  Category?: string;
  DataSheetUrl?: string;
  ImagePath?: string;
  ROHSStatus?: string;
  LifecycleStatus?: string;
  LeadTime?: string;
  Availability?: string;
  AvailabilityInStock?: string | null;
  Min?: string;
  Mult?: string;
  CountryOfOrigin?: string;
  PriceBreaks?: MouserPriceBreak[];
  ProductAttributes?: MouserProductAttribute[];
};

type MouserApiError = {
  Id?: number;
  Code?: string;
  Message?: string;
  ResourceKey?: string;
  PropertyName?: string;
};

type MouserSearchResponse = {
  Errors?: MouserApiError[];
  SearchResults?: {
    NumberOfResult?: number;
    Parts?: MouserPart[];
  };
};

type MouserOrderOption = {
  Carrier?: string;
  ShippingMethod?: string;
  Method?: string;
  Rate?: number | string;
  Cost?: number | string;
  EstimatedDaysMin?: number;
  EstimatedDaysMax?: number;
};

type MouserOrderOptionsResponse = {
  Errors?: MouserApiError[];
  ShippingMethods?: MouserOrderOption[];
  OrderOptions?: MouserOrderOption[];
};

type MouserCreateOrderResponse = {
  Errors?: MouserApiError[];
  OrderNumber?: string;
  SalesOrderNumber?: string;
  WebOrderId?: string;
  OrderId?: string;
};

function resolveMouserConfig(config: Record<string, unknown>): Record<string, unknown> {
  return mergeAdapterConfig(mouserAdapter, JSON.stringify(config ?? {}));
}

function getBaseUrl(config: Record<string, unknown>): string {
  const override = typeof config.base_url_override === "string" ? config.base_url_override.trim() : "";
  const base = override.length > 0 ? override : MOUSER_DEFAULT_BASE_URL;
  return base.replace(/\/+$/, "");
}

function parsePriceToCents(price: string | number | undefined): number {
  if (typeof price === "number") {
    return Number.isFinite(price) && price > 0 ? Math.round(price * 100) : 0;
  }
  if (typeof price !== "string") {
    return 0;
  }
  const cleaned = price.replace(/[^0-9.]/g, "");
  if (!cleaned) {
    return 0;
  }
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) : 0;
}

function extractUnitCostCents(priceBreaks: MouserPriceBreak[] | undefined): number {
  if (!Array.isArray(priceBreaks) || priceBreaks.length === 0) {
    return 0;
  }
  const sorted = [...priceBreaks].sort(
    (a, b) => (a.Quantity ?? Number.MAX_SAFE_INTEGER) - (b.Quantity ?? Number.MAX_SAFE_INTEGER),
  );
  return parsePriceToCents(sorted[0]?.Price);
}

function parseStockQty(part: MouserPart): number | null {
  if (part.AvailabilityInStock !== undefined && part.AvailabilityInStock !== null) {
    const raw = String(part.AvailabilityInStock).replace(/[^0-9]/g, "");
    if (raw.length > 0) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  if (typeof part.Availability === "string") {
    const match = part.Availability.match(/(\d[\d,]*)\s+in\s+stock/i);
    if (match?.[1]) {
      const parsed = Number.parseInt(match[1].replace(/,/g, ""), 10);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    if (/none|out\s+of\s+stock|0\s+in\s+stock/i.test(part.Availability)) {
      return 0;
    }
  }
  return null;
}

function parseLeadTimeDays(leadTime: string | undefined): number | undefined {
  if (!leadTime) {
    return undefined;
  }
  const daysMatch = leadTime.match(/(\d+)\s*day/i);
  if (daysMatch?.[1]) {
    return Number.parseInt(daysMatch[1], 10);
  }
  const weeksMatch = leadTime.match(/(\d+)\s*week/i);
  if (weeksMatch?.[1]) {
    return Number.parseInt(weeksMatch[1], 10) * 7;
  }
  return undefined;
}

function formatMouserErrors(errors: MouserApiError[] | undefined): string | null {
  if (!Array.isArray(errors) || errors.length === 0) {
    return null;
  }
  return errors
    .map((err) => err.Message || err.Code || "Unknown Mouser API error")
    .join("; ");
}

function mapPartToDraft(part: MouserPart, markupPercent: number): SupplierProductDraft {
  const mouserPartNumber = (part.MouserPartNumber ?? "").trim();
  const mpn = (part.ManufacturerPartNumber ?? "").trim();
  const externalId = mouserPartNumber || mpn;
  const manufacturer = (part.Manufacturer ?? "").trim();
  const description = (part.Description ?? "").trim();
  const costCents = extractUnitCostCents(part.PriceBreaks);
  const suggestedPriceCents =
    costCents > 0 ? Math.round(costCents * (1 + markupPercent / 100)) : undefined;

  const specs: Record<string, string> = {};
  if (mpn) specs.mpn = mpn;
  if (mouserPartNumber) specs.mouser_part_number = mouserPartNumber;
  if (part.Category) specs.category = part.Category;
  if (part.ROHSStatus) specs.rohs_status = part.ROHSStatus;
  if (part.LifecycleStatus) specs.lifecycle_status = part.LifecycleStatus;
  if (part.LeadTime) specs.lead_time = part.LeadTime;
  if (part.Availability) specs.availability = part.Availability;
  if (part.Min) specs.min_order_qty = part.Min;
  if (part.Mult) specs.mult_order_qty = part.Mult;
  if (Array.isArray(part.ProductAttributes)) {
    for (const attr of part.ProductAttributes) {
      if (attr.AttributeName && attr.AttributeValue) {
        specs[attr.AttributeName] = attr.AttributeValue;
      }
    }
  }

  const stockQty = parseStockQty(part);
  const leadTimeDays = parseLeadTimeDays(part.LeadTime);

  return {
    externalId,
    title: description || mpn || mouserPartNumber,
    brand: manufacturer || "Unknown",
    description,
    manufacturer: manufacturer || undefined,
    countryOfOrigin: part.CountryOfOrigin?.trim() || undefined,
    datasheetUrl: part.DataSheetUrl?.trim() || undefined,
    imageUrls: part.ImagePath?.trim() ? [part.ImagePath.trim()] : [],
    specs,
    variants: [
      {
        supplierSku: mouserPartNumber || mpn,
        title: mpn && mouserPartNumber ? `${mpn} (${mouserPartNumber})` : externalId,
        costCents,
        suggestedPriceCents,
        weightG: 0,
        isDigital: false,
        meta: {
          mouserPartNumber,
          manufacturerPartNumber: mpn,
          rohsStatus: part.ROHSStatus ?? null,
          availabilityInStock: stockQty,
          leadTimeDays: leadTimeDays ?? null,
          priceBreaks: (part.PriceBreaks ?? []).map((pb) => ({
            quantity: pb.Quantity ?? 1,
            costCents: parsePriceToCents(pb.Price),
            currency: pb.Currency ?? "USD",
          })),
        },
      },
    ],
  };
}

async function mouserPost<T>(
  baseUrl: string,
  path: string,
  apiKey: string,
  body: unknown,
): Promise<{ ok: boolean; status: number; data: T | null; errorText?: string }> {
  const url = `${baseUrl}${path}?apiKey=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let data: T | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as T;
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data,
      errorText: `Mouser API HTTP ${response.status}`,
    };
  }

  return { ok: true, status: response.status, data };
}

export const mouserAdapter: SupplierAdapter = {
  kind: "mouser",
  label: "Mouser Electronics",
  description:
    "Electronic components distributor. Live-only order API (no sandbox); approval-gated by default.",
  capabilities: {
    catalogLookup: true,
    liveInventory: true,
    shippingQuote: false,
    autoFulfill: false,
    webhooks: false,
    sandbox: false,
    isDigital: false,
  },
  secretEnvKeys: ["MOUSER_SEARCH_API_KEY", "MOUSER_ORDER_API_KEY"],
  configSchema: getConfigSchemaForKind("mouser"),
  defaultConfig: getDefaultConfigForKind("mouser"),

  async testConnection(
    env: StoreEnv,
    config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    if (isPlaceholder(env.MOUSER_SEARCH_API_KEY)) {
      return {
        ok: false,
        message: "MOUSER_SEARCH_API_KEY is missing or placeholder.",
      };
    }

    const merged = resolveMouserConfig(config);
    const baseUrl = getBaseUrl(merged);
    const start = Date.now();

    try {
      const res = await mouserPost<MouserSearchResponse>(
        baseUrl,
        "/search/partnumber",
        env.MOUSER_SEARCH_API_KEY!,
        { SearchByPartRequest: { mouserPartNumber: "LM358" } },
      );
      const latencyMs = Date.now() - start;

      if (!res.ok) {
        return {
          ok: false,
          latencyMs,
          message: res.errorText ?? "Mouser search API request failed.",
        };
      }

      const apiError = formatMouserErrors(res.data?.Errors);
      if (apiError) {
        return {
          ok: false,
          latencyMs,
          message: `Mouser API error: ${apiError}`,
        };
      }

      return {
        ok: true,
        latencyMs,
        message: "Mouser Search API connected.",
        details: {
          orderApiConfigured: !isPlaceholder(env.MOUSER_ORDER_API_KEY),
          sandboxSupported: false,
        },
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : "Mouser connection test failed.",
      };
    }
  },

  async lookupProduct(
    env: StoreEnv,
    config: Record<string, unknown>,
    query: string,
  ): Promise<SupplierProductDraft[]> {
    if (isPlaceholder(env.MOUSER_SEARCH_API_KEY)) {
      throw new Error("MOUSER_SEARCH_API_KEY is missing or placeholder.");
    }

    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }

    const merged = resolveMouserConfig(config);
    const baseUrl = getBaseUrl(merged);
    const markupPercent =
      typeof merged.markup_percent === "number" && Number.isFinite(merged.markup_percent)
        ? merged.markup_percent
        : 25;

    const res = await mouserPost<MouserSearchResponse>(
      baseUrl,
      "/search/keyword",
      env.MOUSER_SEARCH_API_KEY!,
      {
        SearchByKeywordRequest: {
          keyword: trimmed,
          records: 25,
          startingRecord: 0,
        },
      },
    );

    if (!res.ok) {
      throw new Error(res.errorText ?? "Mouser catalog lookup failed.");
    }

    const apiError = formatMouserErrors(res.data?.Errors);
    if (apiError) {
      throw new Error(`Mouser search error: ${apiError}`);
    }

    const parts = res.data?.SearchResults?.Parts ?? [];
    return parts
      .filter((part) => Boolean(part.MouserPartNumber || part.ManufacturerPartNumber))
      .map((part) => mapPartToDraft(part, markupPercent));
  },

  async checkAvailability(
    env: StoreEnv,
    config: Record<string, unknown>,
    refs: SupplierSkuRef[],
  ): Promise<SupplierAvailability[]> {
    if (refs.length === 0) {
      return [];
    }
    if (isPlaceholder(env.MOUSER_SEARCH_API_KEY)) {
      throw new Error("MOUSER_SEARCH_API_KEY is missing or placeholder.");
    }

    const merged = resolveMouserConfig(config);
    const baseUrl = getBaseUrl(merged);
    const partMap = new Map<string, MouserPart>();

    for (let i = 0; i < refs.length; i += 10) {
      const chunk = refs.slice(i, i + 10);
      const joined = chunk.map((r) => r.supplierSku).join("|");
      const res = await mouserPost<MouserSearchResponse>(
        baseUrl,
        "/search/partnumber",
        env.MOUSER_SEARCH_API_KEY!,
        {
          SearchByPartRequest: {
            mouserPartNumber: joined,
          },
        },
      );

      if (!res.ok) {
        throw new Error(res.errorText ?? "Mouser availability check failed.");
      }

      const apiError = formatMouserErrors(res.data?.Errors);
      if (apiError) {
        throw new Error(`Mouser availability error: ${apiError}`);
      }

      for (const part of res.data?.SearchResults?.Parts ?? []) {
        if (part.MouserPartNumber) {
          partMap.set(part.MouserPartNumber.toUpperCase(), part);
        }
        if (part.ManufacturerPartNumber) {
          partMap.set(part.ManufacturerPartNumber.toUpperCase(), part);
        }
      }
    }

    return refs.map((ref) => {
      const part = partMap.get(ref.supplierSku.toUpperCase());
      if (!part) {
        return {
          supplierSku: ref.supplierSku,
          available: false,
          stockQty: 0,
          message: "Part not found in Mouser response.",
        };
      }
      const stockQty = parseStockQty(part);
      const unitCostCents = extractUnitCostCents(part.PriceBreaks);
      return {
        supplierSku: ref.supplierSku,
        available: stockQty !== null ? stockQty > 0 : false,
        stockQty,
        leadTimeDays: parseLeadTimeDays(part.LeadTime),
        unitCostCents: unitCostCents > 0 ? unitCostCents : undefined,
        message: part.Availability,
      };
    });
  },

  async quoteShipping(
    env: StoreEnv,
    config: Record<string, unknown>,
    items: SupplierQuoteItem[],
    address: ShippingAddress,
  ): Promise<SupplierQuote[]> {
    if (isPlaceholder(env.MOUSER_ORDER_API_KEY) || items.length === 0) {
      return [];
    }

    const merged = resolveMouserConfig(config);
    const baseUrl = getBaseUrl(merged);

    const res = await mouserPost<MouserOrderOptionsResponse>(
      baseUrl,
      "/order/options/query",
      env.MOUSER_ORDER_API_KEY!,
      {
        OrderOptionsRequest: {
          CurrencyCode: "USD",
          ShippingAddress: {
            CountryCode: address.country.toUpperCase(),
            PostalCode: address.postalCode,
            StateOrProvince: address.state,
            City: address.city,
          },
          OrderItems: items.map((item) => ({
            MouserPartNumber: item.supplierSku,
            Quantity: item.qty,
          })),
        },
      },
    );

    if (!res.ok || formatMouserErrors(res.data?.Errors)) {
      return [];
    }

    const options = res.data?.ShippingMethods ?? res.data?.OrderOptions ?? [];
    return options.map((opt) => ({
      carrier: opt.Carrier?.trim() || "Mouser",
      service: opt.ShippingMethod?.trim() || opt.Method?.trim() || "Standard",
      rateCents: parsePriceToCents(opt.Rate ?? opt.Cost),
      estimatedDaysMin: opt.EstimatedDaysMin,
      estimatedDaysMax: opt.EstimatedDaysMax,
    }));
  },

  async submitFulfillment(
    env: StoreEnv,
    config: Record<string, unknown>,
    request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult> {
    if (config.sandbox === true || config.sandbox === "true") {
      return {
        status: "failed",
        errorMessage:
          "Mouser has no order sandbox; live ordering is refused when sandbox mode is enabled.",
      };
    }

    const merged = resolveMouserConfig(config);
    if (isPlaceholder(env.MOUSER_ORDER_API_KEY)) {
      return {
        status: "failed",
        errorMessage: "MOUSER_ORDER_API_KEY is missing or placeholder.",
      };
    }

    if (!request.shippingAddress) {
      return {
        status: "failed",
        errorMessage: "Shipping address is required for Mouser order submission.",
      };
    }

    const baseUrl = getBaseUrl(merged);
    const addr = request.shippingAddress;

    const payload = {
      OrderDetail: {
        SubmitOrder: true,
        PurchaseOrderNumber: request.idempotencyKey,
        CurrencyCode: "USD",
        PrimaryContact: {
          FirstName: addr.name.split(/\s+/)[0] || addr.name,
          LastName: addr.name.split(/\s+/).slice(1).join(" ") || addr.name,
          EmailAddress: request.email,
          PhoneNumber: addr.phone ?? "",
        },
        ShippingAddress: {
          AttentionLine: addr.name,
          AddressOne: addr.line1,
          AddressTwo: addr.line2 ?? "",
          City: addr.city,
          StateOrProvince: addr.state,
          PostalCode: addr.postalCode,
          CountryCode: addr.country.toUpperCase(),
        },
        OrderLines: request.items.map((item) => ({
          MouserPartNumber: item.supplierSku,
          Quantity: item.qty,
          CustomerPartNumber: item.sku,
        })),
      },
    };

    try {
      const res = await mouserPost<MouserCreateOrderResponse>(
        baseUrl,
        "/order/create",
        env.MOUSER_ORDER_API_KEY!,
        payload,
      );

      const apiError = formatMouserErrors(res.data?.Errors);
      if (!res.ok || apiError) {
        return {
          status: "failed",
          errorMessage: apiError ?? res.errorText ?? "Mouser order creation failed.",
          rawPayload: res.data ?? undefined,
        };
      }

      const externalOrderId =
        res.data?.OrderNumber ||
        res.data?.SalesOrderNumber ||
        res.data?.WebOrderId ||
        res.data?.OrderId;

      return {
        status: "submitted",
        externalOrderId,
        rawPayload: res.data ?? undefined,
      };
    } catch (error) {
      return {
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Mouser order request failed.",
      };
    }
  },

  async verifyAndParseWebhook(
    _env: StoreEnv,
    _config: Record<string, unknown>,
    _rawBody: string,
    _headers: Headers,
  ): Promise<SupplierWebhookEvent | null> {
    return null;
  },
};
