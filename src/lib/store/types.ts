import type {
  SupplierAdapterKind,
  SupplierFulfillmentStatus,
} from "@/lib/suppliers/types";

export type { SupplierAdapterKind, SupplierFulfillmentStatus };

export type ProductStatus = "draft" | "active" | "archived";
export type Fulfilment = "self" | "supplier";
export type OrderStatus = "pending" | "paid" | "fulfilled" | "refunded" | "cancelled";
export type DepartmentStatus = "hidden" | "active";

export type DepartmentRow = {
  id: string;
  handle: string;
  title: string;
  description: string;
  sort: number;
  status: DepartmentStatus;
};

export type ProductRow = {
  id: string;
  handle: string;
  title: string;
  brand: string;
  description: string;
  specs_json: string;
  datasheet_key: string | null;
  box_contents: string;
  compatibility_notes: string;
  country_of_origin: string;
  hs_code: string;
  // Added by migrations/0004_departments.sql: JSON array of US state codes
  // (empty = unrestricted outside Defense & Protection, ships nowhere inside
  // it), any export-control note, and the manufacturer of record.
  allowed_states: string;
  export_note: string;
  manufacturer: string | null;
  featured: number;
  status: ProductStatus;
  created_at: number;
  updated_at: number;
};

export type BundleComponentRow = {
  bundle_variant_id: string;
  component_variant_id: string;
  component_sku: string;
  component_title: string;
  component_product_title: string;
  qty: number;
  component_stock: number;
  component_active: number;
};

export type VariantRow = {
  id: string;
  product_id: string;
  sku: string;
  title: string;
  price_cents: number;
  cost_cents: number;
  stock: number;
  weight_g: number;
  fulfilment: Fulfilment;
  supplier_id: string | null;
  supplier_sku?: string | null;
  supplier_variant_meta_json?: string;
  is_digital?: number;
  active: number;
  sort: number;
  supplier_name?: string | null;
  bundle_components?: BundleComponentRow[];
};

export type CollectionRow = {
  id: string;
  handle: string;
  title: string;
  description: string;
  sort: number;
  // Null until admin assigns the collection to a department (0004).
  department_id: string | null;
};

export type MediaRow = {
  id: string;
  product_id: string;
  r2_key: string;
  alt: string;
  sort: number;
  created_at: number;
};

export type SupplierRow = {
  id: string;
  name: string;
  email: string;
  lead_time_days: number;
  notes: string;
  adapter_kind?: SupplierAdapterKind;
  config_json?: string;
  webhook_enabled?: number;
  created_at: number;
};

export type SupplierFulfillmentRow = {
  id: string;
  order_id: string;
  supplier_id: string | null;
  adapter_kind: SupplierAdapterKind;
  idempotency_key: string;
  status: SupplierFulfillmentStatus;
  external_order_id: string | null;
  tracking_carrier: string | null;
  tracking_number: string | null;
  tracking_url: string | null;
  error_message: string | null;
  payload_json: string;
  created_at: number;
  updated_at: number;
};

export type SupplierWebhookEventRow = {
  id: string;
  provider: string;
  external_event_id: string;
  received_at: number;
  processed_at: number | null;
  status: "received" | "processed" | "ignored" | "failed";
  error_message: string | null;
};

export type DigitalEntitlementRow = {
  id: string;
  order_id: string;
  order_item_id: string;
  r2_key: string;
  token_hash: string;
  max_downloads: number;
  download_count: number;
  expires_at: number;
  created_at: number;
};

export type OrderRow = {
  id: string;
  stripe_session_id: string;
  stripe_payment_intent: string | null;
  status: OrderStatus;
  email: string;
  name: string | null;
  shipping_json: string | null;
  subtotal_cents: number;
  shipping_cents: number;
  tax_cents: number;
  discount_cents: number;
  total_cents: number;
  currency: string;
  stock_committed: number;
  restocked: number;
  discount_code?: string | null;
  placed_at: number;
  fulfilled_at: number | null;
  refunded_at: number | null;
  tracking_carrier: string | null;
  tracking_number: string | null;
  supplier_po_id: string | null;
  notes: string;
};

export type OrderItemRow = {
  id: string;
  order_id: string;
  variant_id: string | null;
  sku: string;
  title: string;
  qty: number;
  unit_price_cents: number;
  unit_cost_cents: number;
};

export type ProductWithRelations = ProductRow & {
  variants: VariantRow[];
  media: MediaRow[];
  collections: CollectionRow[];
};

export type CartLine = {
  variant_id: string;
  product_id: string;
  handle: string;
  product_title: string;
  variant_title: string;
  sku: string;
  price_cents: number;
  cost_cents: number;
  weight_g: number;
  qty: number;
  stock: number;
  reserved: number;
  available?: number;
  is_digital?: number;
};

export type CartView = {
  id: string | null;
  lines: CartLine[];
  subtotal_cents: number;
  discount_code: string | null;
  discount_cents: number;
  discount_problem: string | null;
};

export type DiscountRow = {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  min_subtotal_cents: number;
  expires_at: number | null;
  max_uses: number | null;
  used: number;
  active: number;
  created_at: number;
};

export type ShippingRateRow = {
  id: string;
  label: string;
  rate_cents: number;
  min_weight_g: number;
  max_weight_g: number;
  active: number;
  sort: number;
};

export type ProductCard = {
  id: string;
  handle: string;
  title: string;
  brand: string;
  description: string;
  status: ProductStatus;
  featured: number;
  updated_at: number;
  image_key: string | null;
  image_alt: string | null;
  min_price_cents: number | null;
  stock_total?: number | null;
  variant_prices?: number[];
};
