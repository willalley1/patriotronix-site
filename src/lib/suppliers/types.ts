import type { StoreEnv } from "@/lib/store/env";

export type SupplierAdapterKind =
  | "manual"
  | "digital-r2"
  | "printful"
  | "printify"
  | "prodigi"
  | "mouser"
  | "cjdropshipping";

export type SupplierFulfillmentStatus =
  | "awaiting_approval"
  | "submitted"
  | "in_production"
  | "shipped"
  | "delivered"
  | "failed"
  | "cancelled";

export type SupplierCapabilities = {
  catalogLookup: boolean;
  liveInventory: boolean;
  shippingQuote: boolean;
  autoFulfill: boolean;
  webhooks: boolean;
  sandbox: boolean;
  isDigital: boolean;
};

export type SupplierConfigFieldOption = {
  label: string;
  value: string;
};

export type SupplierConfigFieldDescriptor = {
  key: string;
  label: string;
  type: "boolean" | "string" | "number" | "select";
  defaultValue: boolean | string | number;
  helpText: string;
  options?: readonly SupplierConfigFieldOption[];
};

export type ConnectionTestResult = {
  ok: boolean;
  message: string;
  latencyMs?: number;
  details?: Record<string, unknown>;
};

export type SupplierVariantDraft = {
  supplierSku: string;
  title: string;
  costCents: number;
  suggestedPriceCents?: number;
  weightG: number;
  isDigital: boolean;
  meta: Record<string, unknown>;
};

export type SupplierProductDraft = {
  externalId: string;
  title: string;
  brand: string;
  description: string;
  manufacturer?: string;
  countryOfOrigin?: string;
  datasheetUrl?: string;
  imageUrls: string[];
  specs: Record<string, string>;
  variants: SupplierVariantDraft[];
};

export type SupplierSkuRef = {
  variantId: string;
  sku: string;
  supplierSku: string;
  meta?: Record<string, unknown>;
};

export type SupplierAvailability = {
  supplierSku: string;
  available: boolean;
  stockQty: number | null;
  leadTimeDays?: number;
  unitCostCents?: number;
  message?: string;
};

export type SupplierQuoteItem = {
  supplierSku: string;
  qty: number;
  weightG: number;
  meta?: Record<string, unknown>;
};

export type ShippingAddress = {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone?: string;
};

export type SupplierQuote = {
  carrier: string;
  service: string;
  rateCents: number;
  estimatedDaysMin?: number;
  estimatedDaysMax?: number;
};

export type SupplierFulfillmentLineItem = {
  orderItemId: string;
  variantId: string | null;
  sku: string;
  supplierSku: string;
  title: string;
  qty: number;
  unitPriceCents: number;
  unitCostCents: number;
  isDigital: boolean;
  meta?: Record<string, unknown>;
};

export type SupplierFulfillmentRequest = {
  orderId: string;
  fulfillmentId: string;
  idempotencyKey: string;
  email: string;
  shippingAddress: ShippingAddress | null;
  items: SupplierFulfillmentLineItem[];
  notes?: string;
};

export type SupplierFulfillmentResult = {
  status: SupplierFulfillmentStatus;
  externalOrderId?: string;
  trackingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  errorMessage?: string;
  rawPayload?: unknown;
};

export type SupplierWebhookEvent = {
  provider: SupplierAdapterKind;
  externalEventId: string;
  eventType: string;
  externalOrderId?: string;
  fulfillmentId?: string;
  status?: SupplierFulfillmentStatus;
  trackingCarrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  errorMessage?: string;
  rawPayload: unknown;
};

export interface SupplierAdapter {
  readonly kind: SupplierAdapterKind;
  readonly label: string;
  readonly description: string;
  readonly capabilities: SupplierCapabilities;
  /** Env var names on StoreEnv (never values); used for Configured/Missing badges in /admin. */
  readonly secretEnvKeys: readonly (keyof StoreEnv)[];
  readonly configSchema: readonly SupplierConfigFieldDescriptor[];
  readonly defaultConfig: Record<string, unknown>;

  testConnection(
    env: StoreEnv,
    config: Record<string, unknown>,
  ): Promise<ConnectionTestResult>;

  lookupProduct(
    env: StoreEnv,
    config: Record<string, unknown>,
    query: string,
  ): Promise<SupplierProductDraft[]>;

  checkAvailability(
    env: StoreEnv,
    config: Record<string, unknown>,
    refs: SupplierSkuRef[],
  ): Promise<SupplierAvailability[]>;

  quoteShipping(
    env: StoreEnv,
    config: Record<string, unknown>,
    items: SupplierQuoteItem[],
    address: ShippingAddress,
  ): Promise<SupplierQuote[]>;

  submitFulfillment(
    env: StoreEnv,
    config: Record<string, unknown>,
    request: SupplierFulfillmentRequest,
  ): Promise<SupplierFulfillmentResult>;

  verifyAndParseWebhook(
    env: StoreEnv,
    config: Record<string, unknown>,
    rawBody: string,
    headers: Headers,
  ): Promise<SupplierWebhookEvent | null>;
}
