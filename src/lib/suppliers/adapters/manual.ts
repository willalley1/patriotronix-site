import type { StoreEnv } from "@/lib/store/env";
import { getConfigSchemaForKind, getDefaultConfigForKind } from "../config";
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

export const manualAdapter: SupplierAdapter = {
  kind: "manual",
  label: "Manual / Self-Stocked",
  description: "In-house fulfillment and manual purchase orders.",
  capabilities: {
    catalogLookup: false,
    liveInventory: false,
    shippingQuote: false,
    autoFulfill: false,
    webhooks: false,
    sandbox: false,
    isDigital: false,
  },
  secretEnvKeys: [],
  configSchema: getConfigSchemaForKind("manual"),
  defaultConfig: getDefaultConfigForKind("manual"),

  async testConnection(
    _env: StoreEnv,
    _config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    return {
      ok: true,
      message: "Manual fulfillment requires no external connection.",
    };
  },

  async lookupProduct(
    _env: StoreEnv,
    _config: Record<string, unknown>,
    _query: string,
  ): Promise<SupplierProductDraft[]> {
    return [];
  },

  async checkAvailability(
    _env: StoreEnv,
    _config: Record<string, unknown>,
    _refs: SupplierSkuRef[],
  ): Promise<SupplierAvailability[]> {
    return [];
  },

  async quoteShipping(
    _env: StoreEnv,
    _config: Record<string, unknown>,
    _items: SupplierQuoteItem[],
    _address: ShippingAddress,
  ): Promise<SupplierQuote[]> {
    return [];
  },

  async submitFulfillment(
    _env: StoreEnv,
    _config: Record<string, unknown>,
    _request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult> {
    return {
      status: "awaiting_approval",
    };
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
