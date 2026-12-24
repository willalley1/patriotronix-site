import { isPlaceholder, type StoreEnv } from "@/lib/store/env";
import { getConfigSchemaForKind, getDefaultConfigForKind } from "../config";
import { issueSignedDownloadToken } from "../crypto";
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

export type IssuedDigitalEntitlement = {
  orderItemId: string;
  r2Key: string;
  token: string;
  tokenHash: string;
  maxDownloads: number;
  expiresAt: number;
};

function readPositiveNumber(value: unknown, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (Number.isFinite(num) && num >= 1) {
    return Math.floor(num);
  }
  return fallback;
}

function checkDigitalReadiness(env: StoreEnv): { ok: true; secret: string } | { ok: false; message: string } {
  if (!env.MEDIA) {
    return { ok: false, message: "R2 MEDIA binding is not configured." };
  }
  if (isPlaceholder(env.DIGITAL_DOWNLOAD_SECRET)) {
    return { ok: false, message: "DIGITAL_DOWNLOAD_SECRET is missing or placeholder." };
  }
  return { ok: true, secret: env.DIGITAL_DOWNLOAD_SECRET! };
}

/**
 * Issue signed download tokens and hashes for all items in a digital
 * fulfillment request. Callers persist `tokenHash` in `digital_entitlements`
 * and never store raw `token` in D1.
 */
export async function issueDigitalEntitlements(
  env: StoreEnv,
  config: Record<string, unknown>,
  request: SupplierFulfillmentRequest,
): Promise<
  | { ok: true; entitlements: IssuedDigitalEntitlement[] }
  | { ok: false; errorMessage: string }
> {
  const readiness = checkDigitalReadiness(env);
  if (!readiness.ok) {
    return { ok: false, errorMessage: readiness.message };
  }

  const ttlHours = readPositiveNumber(config.download_ttl_hours, 72);
  const maxDownloads = readPositiveNumber(config.max_downloads, 5);
  const expiresAt = Date.now() + ttlHours * 3_600_000;
  const entitlements: IssuedDigitalEntitlement[] = [];

  for (const item of request.items) {
    const r2Key = item.supplierSku.trim();
    if (!r2Key) {
      return {
        ok: false,
        errorMessage: `Missing R2 object key (supplier_sku) for item ${item.sku}.`,
      };
    }
    const { token, tokenHash } = await issueSignedDownloadToken(readiness.secret);
    entitlements.push({
      orderItemId: item.orderItemId,
      r2Key,
      token,
      tokenHash,
      maxDownloads,
      expiresAt,
    });
  }

  return { ok: true, entitlements };
}

export const digitalR2Adapter: SupplierAdapter = {
  kind: "digital-r2",
  label: "Digital Downloads (R2)",
  description: "Expiring, download-capped HMAC links backed by Cloudflare R2.",
  capabilities: {
    catalogLookup: false,
    liveInventory: false,
    shippingQuote: false,
    autoFulfill: true,
    webhooks: false,
    sandbox: false,
    isDigital: true,
  },
  secretEnvKeys: ["DIGITAL_DOWNLOAD_SECRET"],
  configSchema: getConfigSchemaForKind("digital-r2"),
  defaultConfig: getDefaultConfigForKind("digital-r2"),

  async testConnection(
    env: StoreEnv,
    _config: Record<string, unknown>,
  ): Promise<ConnectionTestResult> {
    const readiness = checkDigitalReadiness(env);
    if (!readiness.ok) {
      return { ok: false, message: readiness.message };
    }
    return {
      ok: true,
      message: "R2 MEDIA binding and DIGITAL_DOWNLOAD_SECRET are configured.",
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
    env: StoreEnv,
    config: Record<string, unknown>,
    request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult> {
    const issued = await issueDigitalEntitlements(env, config, request);
    if (!issued.ok) {
      return {
        status: "failed",
        errorMessage: issued.errorMessage,
      };
    }

    return {
      status: "delivered",
      rawPayload: {
        entitlements: issued.entitlements.map((entry) => ({
          orderItemId: entry.orderItemId,
          r2Key: entry.r2Key,
          tokenHash: entry.tokenHash,
          maxDownloads: entry.maxDownloads,
          expiresAt: entry.expiresAt,
        })),
      },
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
