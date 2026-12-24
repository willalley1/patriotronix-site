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
