# Supplier Adapters Architecture & Specification

Status: **Approved Contract (Phase A Docs-First Gate)**
Target repo: `patriotronix-site` (Cloudflare Workers + OpenNext + D1 + R2 + Stripe Checkout)

Every subsequent implementation worker (`core-builder`, `pod-adapters`, `tech-adapters`, `admin-wiring`, `hydrogen-verifier`) implements directly against this document. If code and this contract disagree, fix the code or update this document via the coordinator before merging.

---

## 1. Architecture & Seamless Store Principles

### 1.1 Workers-Native Supplier-Agnostic Contract
All supplier integrations live under `src/lib/suppliers/` and implement a single TypeScript interface (`SupplierAdapter`).
- **Pure Web APIs only:** Use standard Web `fetch()`, `Headers`, `Request`, `Response`, and Web Crypto (`crypto.subtle`, `crypto.randomUUID()`, `crypto.getRandomValues()`).
- **Zero Node-only SDKs:** Do not install vendor npm packages that rely on `node:fs`, `node:net`, or Node-only HTTP agents. Everything must run cleanly inside Cloudflare Workers (`nodejs_compat` enabled, `wrangler` / `@opennextjs/cloudflare`).

### 1.2 One Storefront, One Cart, One Checkout, One Admin
The customer sees a single unified store on `store.patriotronix.com`, regardless of fulfillment source:
- **Physical Print-on-Demand (POD):** `printful`, `printify`, `prodigi` (Apparel, Home & Decor, Arts)
- **Electronics Distributors:** `mouser` (Electronics, Maker Lab, Comms & RF, Field & Power)
- **Dropshipping:** `cjdropshipping` (Home & Decor, Field & Power, Maker Lab accessories)
- **Self-Stocked / Manual PO:** `manual` (in-house kits, custom hardware, or manual supplier POs)
- **Digital Downloads:** `digital-r2` (Software: apps, firmware, digital guides stored in R2 `MEDIA`)

One cart can hold items from multiple suppliers and mix physical + digital items. At checkout completion, `POST /api/stripe/webhook` commits stock and splits fulfillment into per-supplier rows in `supplier_fulfillments` (and `digital_entitlements` for digital items). `/admin` manages all suppliers, catalog imports, approvals, and tracking from one interface.

### 1.3 Non-Negotiables
1. **Secrets never touch D1 or git:** API tokens, API keys, and webhook signing secrets live strictly in `StoreEnv` (`.dev.vars` locally, `wrangler secret put` in production). `suppliers.config_json` in D1 holds **only** non-secret operational settings (`sandbox`, `auto_fulfill`, `markup_percent`, etc.).
2. **Draft-only imports:** `lookupProduct()` returns `SupplierProductDraft[]`. Importing a supplier product into D1 **always** sets `products.status = 'draft'`. Never auto-publish (`active`), and never invent prices, stock counts, certifications, or performance claims.
3. **Regulated departments stay `hidden`:** Per `docs/store-departments.md` §5 and `docs/defense-mission.md` §3, `comms-rf`, `field-power`, `security-privacy`, and `defense-protection` stay `hidden` until counsel sign-off.
4. **Defense & Protection rules:** Passive and protective only. US addresses only, with per-product `allowed_states` (empty = ships nowhere inside `defense-protection`).
5. **American, never partisan:** Product selection, titles, and descriptions must follow `AGENTS.md` (no partisan symbols, slogans, or commentary).
6. **LF line endings:** Keep `\n` line endings across all files (`.gitattributes` enforces LF for `tokens:check`).

---

## 2. Core TypeScript Contract (`src/lib/suppliers/types.ts`)

All types below are exported from `src/lib/suppliers/types.ts`.

```typescript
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
```

### 2.1 Supporting `StoreEnv` & `src/lib/store/types.ts` Additions
`src/lib/store/env.ts` adds optional secret keys to `StoreEnv`:
- `PRINTFUL_API_TOKEN?: string`
- `PRINTFUL_WEBHOOK_SECRET?: string`
- `PRINTIFY_API_TOKEN?: string`
- `PRINTIFY_WEBHOOK_SECRET?: string`
- `PRODIGI_API_KEY?: string`
- `PRODIGI_WEBHOOK_SECRET?: string`
- `MOUSER_SEARCH_API_KEY?: string`
- `MOUSER_ORDER_API_KEY?: string`
- `CJ_API_KEY?: string`
- `CJ_WEBHOOK_SECRET?: string`
- `DIGITAL_DOWNLOAD_SECRET?: string`

`src/lib/store/types.ts` updates/adds:
- `SupplierRow`: add `adapter_kind: SupplierAdapterKind`, `config_json: string`, `webhook_enabled: number`
- `VariantRow`: add `supplier_sku: string | null`, `supplier_variant_meta_json: string`, `is_digital: number`
- `CartLine`: add `is_digital: number` (default `0`)
- `SupplierFulfillmentRow`, `SupplierWebhookEventRow`, `DigitalEntitlementRow` matching `0005_supplier_adapters.sql`.

---

## 3. Exact Additive D1 Schema (`migrations/0005_supplier_adapters.sql`)

Never edit `0001`–`0004`. All changes live in `migrations/0005_supplier_adapters.sql`.

```sql
-- Supplier adapters, per-supplier fulfillment splits, webhook deduplication,
-- and digital download entitlements.
--
-- Down note: D1 migrations do not roll back automatically. To undo this file
-- by hand, in order:
--   DROP INDEX IF EXISTS digital_entitlements_order_idx;
--   DROP INDEX IF EXISTS supplier_fulfillments_external_idx;
--   DROP INDEX IF EXISTS supplier_fulfillments_status_idx;
--   DROP INDEX IF EXISTS supplier_fulfillments_order_idx;
--   DROP TABLE IF EXISTS digital_entitlements;
--   DROP TABLE IF EXISTS supplier_webhook_events;
--   DROP TABLE IF EXISTS supplier_fulfillments;
--   ALTER TABLE variants DROP COLUMN is_digital;
--   ALTER TABLE variants DROP COLUMN supplier_variant_meta_json;
--   ALTER TABLE variants DROP COLUMN supplier_sku;
--   ALTER TABLE suppliers DROP COLUMN webhook_enabled;
--   ALTER TABLE suppliers DROP COLUMN config_json;
--   ALTER TABLE suppliers DROP COLUMN adapter_kind;

ALTER TABLE suppliers ADD COLUMN adapter_kind TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE suppliers ADD COLUMN config_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE suppliers ADD COLUMN webhook_enabled INTEGER NOT NULL DEFAULT 0;

ALTER TABLE variants ADD COLUMN supplier_sku TEXT;
ALTER TABLE variants ADD COLUMN supplier_variant_meta_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE variants ADD COLUMN is_digital INTEGER NOT NULL DEFAULT 0;

CREATE TABLE supplier_fulfillments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  adapter_kind TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'awaiting_approval'
    CHECK (status IN (
      'awaiting_approval',
      'submitted',
      'in_production',
      'shipped',
      'delivered',
      'failed',
      'cancelled'
    )),
  external_order_id TEXT,
  tracking_carrier TEXT,
  tracking_number TEXT,
  tracking_url TEXT,
  error_message TEXT,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE supplier_webhook_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  external_event_id TEXT NOT NULL,
  received_at INTEGER NOT NULL,
  processed_at INTEGER,
  status TEXT NOT NULL DEFAULT 'received'
    CHECK (status IN ('received', 'processed', 'ignored', 'failed')),
  error_message TEXT,
  UNIQUE (provider, external_event_id)
);

CREATE TABLE digital_entitlements (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  max_downloads INTEGER NOT NULL DEFAULT 5,
  download_count INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX supplier_fulfillments_order_idx
  ON supplier_fulfillments (order_id);

CREATE INDEX supplier_fulfillments_status_idx
  ON supplier_fulfillments (status, updated_at);

CREATE INDEX supplier_fulfillments_external_idx
  ON supplier_fulfillments (adapter_kind, external_order_id);

CREATE INDEX digital_entitlements_order_idx
  ON digital_entitlements (order_id);
```

---

## 4. Admin-First No-Code Configuration Contract (`src/lib/suppliers/config.ts`)

### 4.1 Zero-Code Operational Toggles
Every operational setting on a supplier row is stored in `suppliers.config_json` and described by `adapter.configSchema`.
`/admin/suppliers` renders form controls dynamically from `adapter.configSchema`:
- `boolean` -> checkbox / toggle switch
- `string` -> text input
- `number` -> numeric input
- `select` -> `<select>` dropdown using `field.options`

When an admin saves `/admin/suppliers`, `src/lib/suppliers/config.ts` validates and coerces the submitted fields against `adapter.configSchema` and writes the resulting JSON to `suppliers.config_json`.
Because every adapter method receives `config = mergeAdapterConfig(adapter, row.config_json)` at request time:
- Turning `auto_fulfill` on/off for `mouser` or `cjdropshipping` takes effect on the very next order without code changes or redeploys.
- Toggling `sandbox` for `prodigi` or `cjdropshipping` switches the target API base URL immediately.
- Adjusting `markup_percent` updates suggested retail prices on the next `lookupProduct()` import.
- Changing `download_ttl_hours` or `max_downloads` on `digital-r2` applies immediately to all newly issued `digital_entitlements`.

### 4.2 Standard Config Keys & Per-Adapter Defaults

| Config Key | Type | Description | Defaults by Adapter |
|---|---|---|---|
| `sandbox` | `boolean` | Use vendor sandbox/test environment when supported | `prodigi`: `true`, `cjdropshipping`: `false`, others: `false` (or omitted if `capabilities.sandbox === false`) |
| `auto_fulfill` | `boolean` | Submit order automatically on payment; `false` creates `awaiting_approval` | `printful`, `printify`, `prodigi`, `digital-r2`: `true`; `mouser`, `cjdropshipping`, `manual`: `false` |
| `markup_percent` | `number` | Suggested retail markup % over supplier cost during `lookupProduct` | `printful`, `printify`, `prodigi`: `40`; `mouser`: `25`; `cjdropshipping`: `45`; `manual`, `digital-r2`: `0` |
| `us_warehouse_only` | `boolean` | Restrict catalog/fulfillment to US-stocked warehouses | `cjdropshipping`: `true` |
| `shop_id` | `string` | Vendor store/shop identifier required by API | `printify`: `""` |
| `store_id` | `string` | Optional Printful store ID sent as `X-PF-Store-Id` (falls back to `PRINTFUL_STORE_ID` env var) | `printful`: `""` |
| `download_ttl_hours` | `number` | Signed download link validity window (hours) | `digital-r2`: `72` |
| `max_downloads` | `number` | Maximum downloads per entitlement | `digital-r2`: `5` |
| `origin_warehouse_note` | `string` | Operator note shown on PO / fulfillment card | `manual`: `""` |
| `base_url_override` | `string` | Optional HTTPS base URL override for proxy/testing | All adapters: `""` (empty = use built-in prod/sandbox URL) |

Helper functions required in `src/lib/suppliers/config.ts`:
- `parseSupplierConfigJson(raw: string): Record<string, unknown>` (safe JSON parse, returns `{}` on invalid JSON)
- `mergeAdapterConfig(adapter: SupplierAdapter, rawJson: string): Record<string, unknown>` (merges `adapter.defaultConfig` with parsed JSON, preserving schema types)
- `coerceConfigFromFormData(adapter: SupplierAdapter, formData: FormData): Record<string, unknown>` (validates & coerces admin form submissions)
- `getSecretStatuses(adapter: SupplierAdapter, env: StoreEnv): Array<{ key: keyof StoreEnv; configured: boolean }>` (uses `isPlaceholder(env[key] as string | undefined)` — **never** returns the secret value)

### 4.3 Configured / Missing Badges in `/admin`
`/admin/suppliers` calls `getSecretStatuses(adapter, env)` and renders:
- **Configured** badge (green/positive) when `!isPlaceholder(env[key])`
- **Missing** badge (amber/warning) when `isPlaceholder(env[key])`
Secret values are never serialized into HTML, props, RSC payloads, or D1.

---

## 5. All 7 Phase 1 Adapters Specification

### 5.1 Summary Matrix

| `kind` | Target Departments | Secret Env Keys (`StoreEnv`) | Production Base URL | Sandbox Base URL | Auth Header | `auto_fulfill` Default |
|---|---|---|---|---|---|---|
| `printful` | `apparel`, `home-decor`, `arts` | `PRINTFUL_API_TOKEN`, `PRINTFUL_WEBHOOK_SECRET`, `PRINTFUL_STORE_ID` | `https://api.printful.com` | N/A (draft orders) | `Authorization: Bearer <token>` + `X-PF-Store-Id` | `true` |
| `printify` | `apparel`, `home-decor`, `arts` | `PRINTIFY_API_TOKEN`, `PRINTIFY_WEBHOOK_SECRET` | `https://api.printify.com/v1` | N/A | `Authorization: Bearer <token>` | `true` |
| `prodigi` | `arts`, `home-decor` | `PRODIGI_API_KEY`, `PRODIGI_WEBHOOK_SECRET` | `https://api.prodigi.com/v4.0` | `https://api.sandbox.prodigi.com/v4.0` | `X-API-Key: <key>` | `true` |
| `mouser` | `electronics`, `maker-lab`, `comms-rf`, `field-power` | `MOUSER_SEARCH_API_KEY`, `MOUSER_ORDER_API_KEY` | `https://api.mouser.com/api/v1` | **None** (live-only) | Query param `apiKey=<key>` | `false` |
| `cjdropshipping` | `home-decor`, `field-power`, `maker-lab` | `CJ_API_KEY`, `CJ_WEBHOOK_SECRET` | `https://developers.cjdropshipping.com/api2.0/v1` | `https://developers.cjdropshipping.com/api2.0/v1` (test flag) | `CJ-Access-Token: <token>` | `false` |
| `digital-r2` | `software` | `DIGITAL_DOWNLOAD_SECRET` (+ `env.MEDIA` R2) | Internal R2 (`env.MEDIA`) | N/A | Internal HMAC-SHA256 | `true` |
| `manual` | All departments (self-stocked kits/POs) | None (`[]`) | N/A | N/A | N/A | `false` |

### 5.2 Per-Adapter Contracts & Guardrails

#### 1. `printful` (`src/lib/suppliers/adapters/printful.ts`)
- **Capabilities:** `catalogLookup: true`, `liveInventory: false`, `shippingQuote: true`, `autoFulfill: true`, `webhooks: true`, `sandbox: false`, `isDigital: false`
- **Connection test:** `GET /stores` (with `GET /store` fallback on 404) using `Authorization: Bearer ${PRINTFUL_API_TOKEN}` and `X-PF-Store-Id` from `config.store_id` or `PRINTFUL_STORE_ID`.
- **Catalog lookup:** `GET /store/products` / `GET /products?search=...`; maps variants with `supplierSku = String(variant.id)` and `meta = { sync_variant_id, catalog_variant_id }`. Always `draft`.
- **Shipping quote:** `POST /shipping/rates` with recipient address + items.
- **Submit fulfillment:** `POST /orders` with `external_id: request.idempotencyKey`, `confirm: true` (or `false` if `sandbox` testing is desired). Returns `status: "submitted"`, `externalOrderId`.
- **Webhook verification:** Header `x-pf-webhook-signature` (or `x-printful-signature`). HMAC-SHA256 hex digest of `rawBody` using `PRINTFUL_WEBHOOK_SECRET`, compared via constant-time comparison (`timingSafeEqual`). Maps `package_shipped` -> `shipped`, `order_failed` -> `failed`, `order_canceled` -> `cancelled`.

#### 2. `printify` (`src/lib/suppliers/adapters/printify.ts`)
- **Capabilities:** `catalogLookup: true`, `liveInventory: false`, `shippingQuote: true`, `autoFulfill: true`, `webhooks: true`, `sandbox: false`, `isDigital: false`
- **Config:** Requires `shop_id` (string) in `config_json` for store-scoped calls (`/shops/{shop_id}/...`).
- **Connection test:** `GET /shops.json` with `Authorization: Bearer ${PRINTIFY_API_TOKEN}` (and verifies `shop_id` if configured).
- **Catalog lookup:** `GET /shops/{shop_id}/products.json`; maps variants with `supplierSku = "${productId}:${variantId}"` and `meta = { product_id, variant_id }`.
- **Shipping quote:** `POST /shops/{shop_id}/orders/shipping.json`.
- **Submit fulfillment:** `POST /shops/{shop_id}/orders.json` with `external_id: request.idempotencyKey`, `send_shipping_notification: false` (Patriotronix sends its own branded Resend notification).
- **Webhook verification:** Header `x-pfy-signature` (`sha256=<hex>`). HMAC-SHA256 of `rawBody` using `PRINTIFY_WEBHOOK_SECRET` with constant-time compare. Maps `order:shipment:created` -> `shipped`, `order:shipment:delivered` -> `delivered`, `order:updated` (`in-production` / `canceled`).

#### 3. `prodigi` (`src/lib/suppliers/adapters/prodigi.ts`)
- **Capabilities:** `catalogLookup: true`, `liveInventory: false`, `shippingQuote: true`, `autoFulfill: true`, `webhooks: true`, `sandbox: true`, `isDigital: false`
- **Base URL:** `config.sandbox ? "https://api.sandbox.prodigi.com/v4.0" : "https://api.prodigi.com/v4.0"` (unless `base_url_override` is set). Note: live API keys return `401` against the sandbox URL; uncheck **Sandbox / Test Mode** in `/admin/suppliers` when using a live key.
- **Connection test:** `GET /orders?top=1` with `X-API-Key: ${PRODIGI_API_KEY}`.
- **Catalog lookup:** `GET /products/{sku}` or `GET /products` details; maps `supplierSku = sku`.
- **Shipping quote:** `POST /quotes` with destination country/address and items.
- **Submit fulfillment:** `POST /orders` with `idempotencyKey: request.idempotencyKey`, `merchantReference: request.orderId`, `shippingMethod: "Standard"`.
- **Webhook verification:** Header `x-prodigi-signature` (HMAC-SHA256 hex or base64 of `rawBody` with `PRODIGI_WEBHOOK_SECRET`, constant-time compare). Maps CloudEvents/Prodigi `stage` (`InProgress` -> `in_production`, `Complete` -> `shipped`, `Cancelled` -> `cancelled`).

#### 4. `mouser` (`src/lib/suppliers/adapters/mouser.ts`)
- **Capabilities:** `catalogLookup: true`, `liveInventory: true`, `shippingQuote: false`, `autoFulfill: false` (can be overridden by `config.auto_fulfill` once operator enables it, though default is `false`), `webhooks: false`, `sandbox: false`, `isDigital: false`
- **No-sandbox guardrail:** Mouser has **no sandbox order endpoint**. `capabilities.sandbox` MUST be `false`. `auto_fulfill` MUST default to `false` so orders enter `awaiting_approval` and an operator reviews the BOM/cost before calling `POST /order` with `MOUSER_ORDER_API_KEY`.
- **Connection test:** `POST /search/partnumber?apiKey=${MOUSER_SEARCH_API_KEY}` with a lightweight known query (or key presence + search ping).
- **Catalog lookup:** `POST /search/keyword?apiKey=${MOUSER_SEARCH_API_KEY}`; extracts Mouser Part Number (`supplierSku`), manufacturer, datasheet URL, price breaks (`costCents`), and stock (`AvailabilityInStock`). Always creates `draft` products.
- **Availability check:** `POST /search/partnumber?apiKey=${MOUSER_SEARCH_API_KEY}` returning live `stockQty` and `unitCostCents`.
- **Submit fulfillment:** When approved (or `auto_fulfill: true`), `POST /order?apiKey=${MOUSER_ORDER_API_KEY}` using `SubmitOrder` payload; otherwise returns `status: "awaiting_approval"`.

#### 5. `cjdropshipping` (`src/lib/suppliers/adapters/cjdropshipping.ts`)
- **Capabilities:** `catalogLookup: true`, `liveInventory: true`, `shippingQuote: true`, `autoFulfill: false` (overrideable via `config.auto_fulfill`), `webhooks: true`, `sandbox: true`, `isDigital: false`
- **US-warehouse guardrail:** `us_warehouse_only` defaults to `true`. `lookupProduct()` and `checkAvailability()` MUST filter/flag inventory to US warehouses (`countryCode === "US"`) when `us_warehouse_only` is `true`, and `submitFulfillment()` MUST reject non-US warehouse fulfillment when `us_warehouse_only` is `true`.
- **Auth:** Exchange `CJ_API_KEY` via `POST /authentication/getAccessToken` (`{ apiKey }`) to obtain a short-lived `accessToken` for the `CJ-Access-Token` header. Tokens are cached in memory per Worker isolate with a 5-minute expiry margin and retried once on HTTP 401 or CJ codes `1600001`/`1600002`.
- **Catalog lookup:** `GET /product/list` + `GET /product/query`; maps `vid` / `variantSku` to `supplierSku`.
- **Shipping quote:** `POST /logistic/freightCalculate` with `endCountryCode: "US"`.
- **Submit fulfillment:** `POST /shopping/order/createOrderV2` with `orderNumber: request.idempotencyKey`.
- **Webhook verification:** Header `x-cj-signature` (HMAC-SHA256 of `rawBody` with `CJ_WEBHOOK_SECRET`, constant-time compare). Maps `LOGISTIC` / `ORDER` tracking updates to `shipped` / `delivered`.

#### 6. `digital-r2` (`src/lib/suppliers/adapters/digital-r2.ts`)
- **Capabilities:** `catalogLookup: false`, `liveInventory: false`, `shippingQuote: false`, `autoFulfill: true`, `webhooks: false`, `sandbox: false`, `isDigital: true`
- **Missing-binding / secret guardrail:** `testConnection()` and `submitFulfillment()` MUST check that `env.MEDIA` (R2 bucket) is bound and `!isPlaceholder(env.DIGITAL_DOWNLOAD_SECRET)`. If either is missing, fail cleanly with `{ ok: false, message: "..." }` or `{ status: "failed", errorMessage: "..." }` — never throw unhandled exceptions or issue unsigned URLs.
- **Submit fulfillment:** For each digital item (`variant.supplier_sku` holds the `r2_key` in `MEDIA`), generates a cryptographically random 32-byte URL-safe token + HMAC-SHA256 signature, stores `SHA-256(token)` in `digital_entitlements.token_hash` with `expires_at = Date.now() + download_ttl_hours * 3600_000` and `max_downloads = config.max_downloads`, and returns `status: "delivered"`.

#### 7. `manual` (`src/lib/suppliers/adapters/manual.ts`)
- **Capabilities:** `catalogLookup: false`, `liveInventory: false`, `shippingQuote: false`, `autoFulfill: false`, `webhooks: false`, `sandbox: false`, `isDigital: false`
- **Secrets:** `[]` (always configured).
- **Behavior:** Used for self-stocked kits (`fulfilment = 'self'`) and manual PO suppliers. `submitFulfillment()` returns `{ status: "awaiting_approval" }` so `/admin/orders/[id]` shows the fulfillment card for manual packing/tracking entry.

---

## 6. Multi-Supplier Cart, Order Splitting, Webhooks & Digital Delivery Lifecycle

### 6.1 Cart & Checkout (`src/app/api/checkout/route.ts`)
1. **Digital weight & shipping:**
   - Digital variants (`variants.is_digital = 1`) have `weight_g = 0`.
   - If **every** line in the cart has `is_digital === 1` (`isDigitalOnlyCart`), checkout **skips** `shippingRatesForWeight()` and **omits** `shipping_options` and `shipping_address_collection` from `stripe.checkout.sessions.create(...)`.
   - If the cart contains **any** physical item (`is_digital === 0`), checkout requires at least one matching `shipping_rates` row for `cartWeightG(physicalLines)` and enforces `shipping_address_collection: { allowed_countries: ["US"] }`.
2. **State & export compliance:**
   - Physical orders in regulated/defense departments continue to validate `allowed_states` before fulfillment/checkout.

### 6.2 Payment Commit & Order Splitting (`src/app/api/stripe/webhook/route.ts`)
On `checkout.session.completed` (`payment_status === "paid"`):
1. Call `markOrderPaid(db, ...)` (idempotent stock commit).
2. Only when `result.committed && result.orderId`:
   - Call `await dispatchOrderFulfillments(env, db, result.orderId)` inside a **non-fatal `try / catch`**:
     - A supplier API outage MUST NOT cause `POST /api/stripe/webhook` to return 500 or roll back the paid order.
     - Any adapter error is recorded in `supplier_fulfillments` (`status = 'failed'`, `error_message`) so `/admin/orders/[id]` can retry.
   - Call `await sendOrderNotifications(env, db, result.orderId)` (receipt email includes signed digital download links if `digital_entitlements` were created for the order).

### 6.3 Idempotent Per-Supplier Split (`src/lib/suppliers/fulfill.ts`)
`dispatchOrderFulfillments(env, db, orderId)`:
1. Queries `order_items` joined with `variants` and `suppliers`.
2. Groups items by `supplier_id ?? "__manual__"` (with `adapter_kind` derived from `suppliers.adapter_kind`, or `"digital-r2"` if `variant.is_digital === 1 && !supplier_id`, or `"manual"`).
3. For each group:
   - Computes deterministic `idempotencyKey = "${orderId}:${groupKey}"`.
   - Inserts into `supplier_fulfillments` with `ON CONFLICT(idempotency_key) DO NOTHING` (safe under webhook retries).
   - If the row already existed and is not `awaiting_approval` / `failed`, skips re-submission.
   - Checks `config.auto_fulfill`:
     - If `false`: leaves `status = 'awaiting_approval'`.
     - If `true`: calls `adapter.submitFulfillment(env, config, request)` and updates `supplier_fulfillments` (`status`, `external_order_id`, `tracking_*`, `error_message`, `payload_json`, `updated_at`).
   - For `digital-r2`, inserts rows into `digital_entitlements` for each digital order item.

### 6.4 Inbound Supplier Webhooks (`POST /api/webhooks/suppliers/[provider]`)
1. Validates `[provider]` is a known `SupplierAdapterKind` (`404` otherwise).
2. Reads `rawBody = await request.text()`.
3. Loads supplier config(s) for that `adapter_kind` from D1 (`WHERE adapter_kind = ? AND webhook_enabled = 1`).
4. Calls `adapter.verifyAndParseWebhook(env, config, rawBody, request.headers)`. Returns `401` if signature verification fails or `null` if invalid.
5. Inserts into `supplier_webhook_events (id, provider, external_event_id, received_at, status)` with `ON CONFLICT(provider, external_event_id) DO NOTHING`. If already processed, returns `200 { deduplicated: true }`.
6. Updates matching `supplier_fulfillments` row (by `external_order_id` or `fulfillmentId`) with new `status`, `tracking_carrier`, `tracking_number`, `tracking_url`, `error_message`, `updated_at`.
7. If all `supplier_fulfillments` for `order_id` are in `('shipped', 'delivered')`, updates `orders.status = 'fulfilled'`, `orders.fulfilled_at`, and primary `tracking_carrier` / `tracking_number`.
8. Marks `supplier_webhook_events.status = 'processed'`, `processed_at = Date.now()`.

### 6.5 Digital Delivery (`GET /api/downloads/[token]`)
1. Validates token format and verifies `DIGITAL_DOWNLOAD_SECRET` is configured (`503` if missing).
2. Computes `tokenHash = sha256Hex(token)` via Web Crypto.
3. Queries `digital_entitlements WHERE token_hash = ?`. Returns `404` if not found.
4. Checks `entitlement.expires_at > Date.now()` (`410 Gone` if expired) and `entitlement.download_count < entitlement.max_downloads` (`403 Forbidden` if limit reached).
5. Atomically increments `download_count` (`UPDATE digital_entitlements SET download_count = download_count + 1 WHERE id = ? AND download_count < max_downloads`).
6. Fetches object from `env.MEDIA.get(entitlement.r2_key)` (`404` if missing in R2).
7. Streams `object.body` with `Content-Disposition: attachment; filename="..."` and `Cache-Control: private, no-store`.

### 6.6 Admin Order Operations (`/admin/orders/[id]`)
- Displays each `supplier_fulfillments` row for the order: supplier name, `adapter_kind`, `status` badge, `external_order_id`, tracking carrier/number/URL, `error_message`, and any `digital_entitlements` (download count / expiry).
- Actions:
  - **Approve & Submit:** visible when `status === 'awaiting_approval'`; calls `submitFulfillmentById(env, db, fulfillmentId)`.
  - **Retry:** visible when `status === 'failed'`; re-runs `submitFulfillmentById(env, db, fulfillmentId)`.
  - **Cancel:** marks `status = 'cancelled'` locally.

---

## 7. Cross-Model Extension Playbook

### 7.1 Adding a Future Adapter (1 File + 1 Registry Entry)
To add a future adapter (`digikey`, `dh`, `ingram`, `flxpoint`, `shipbob`, `easypost`, `keygen`, etc.):
1. Add the new literal to `SupplierAdapterKind` in `src/lib/suppliers/types.ts`.
2. Create `src/lib/suppliers/adapters/<name>.ts` exporting an object implementing `SupplierAdapter` (pure Web `fetch()` + Web Crypto).
3. Register it in `src/lib/suppliers/registry.ts` (`ADAPTER_REGISTRY`).
4. If it needs secrets, add optional `KEY?: string` to `StoreEnv` in `src/lib/store/env.ts` and placeholder lines to `.dev.vars.example`.
5. **Do not** modify storefront pages, cart, checkout, or `/admin/suppliers` UI — the registry and `configSchema` drive everything automatically.

### 7.2 Parallel Multi-Model Ownership Boundaries (Phase B)

| Worker | Owned Files / Directories | Must NOT Touch |
|---|---|---|
| `core-builder` | `migrations/0005_supplier_adapters.sql`, `src/lib/store/env.ts`, `src/lib/store/types.ts`, `src/lib/suppliers/types.ts`, `src/lib/suppliers/config.ts`, `src/lib/suppliers/crypto.ts`, `src/lib/suppliers/registry.ts`, `src/lib/suppliers/fulfill.ts`, `src/lib/suppliers/adapters/manual.ts`, `src/lib/suppliers/adapters/digital-r2.ts`, core unit tests | `pod-adapters` files, `tech-adapters` files, `src/app/**` |
| `pod-adapters` | `src/lib/suppliers/adapters/printful.ts`, `src/lib/suppliers/adapters/printify.ts`, `src/lib/suppliers/adapters/prodigi.ts`, `src/lib/suppliers/adapters/__tests__/pod-adapters.test.ts` | `core-builder` files, `tech-adapters` files, `src/app/**` |
| `tech-adapters` | `src/lib/suppliers/adapters/mouser.ts`, `src/lib/suppliers/adapters/cjdropshipping.ts`, `src/lib/suppliers/adapters/__tests__/tech-adapters.test.ts` | `core-builder` files, `pod-adapters` files, `src/app/**` |
| `admin-wiring` | `src/app/api/checkout/route.ts`, `src/app/api/stripe/webhook/route.ts`, `src/app/api/webhooks/suppliers/[provider]/route.ts`, `src/app/api/downloads/[token]/route.ts`, `src/app/admin/suppliers/**`, `src/app/admin/orders/**`, `src/app/admin/actions.ts`, `src/lib/store/cart.ts`, `src/lib/store/notifications.ts` | `src/lib/suppliers/adapters/**`, `migrations/**` |
| `hydrogen-verifier` | Verification & audit only (or small targeted fixes if assigned) | Unrelated docs or Meridian repo |

### 7.3 Verification Commands (Windows PowerShell 5.1)
On Windows PowerShell 5.1:
- Use `npm.cmd` (not `npm`, which can be blocked by PowerShell execution policy for `npm.ps1`).
- Chain commands with `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` (PowerShell 5.1 does not support `&&`).
- If `workerd` / `wrangler` needs the VC++ runtime (`vcruntime140.dll`), ensure the `vcrt` directory is on `PATH` before running `db:migrate:local` or `cf:build`.

Required verification gate:
```powershell
npm.cmd run tokens:check; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run db:migrate:local; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm.cmd run build; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```
