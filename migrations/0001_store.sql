-- Store schema: catalog, carts, reservations, orders, inventory audit, suppliers.
-- Everything is integer cents and Unix milliseconds; formatting happens in the UI.

CREATE TABLE suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  lead_time_days INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE products (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  specs_json TEXT NOT NULL DEFAULT '{}',
  datasheet_key TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT 'Default',
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  cost_cents INTEGER NOT NULL DEFAULT 0 CHECK (cost_cents >= 0),
  stock INTEGER NOT NULL DEFAULT 0,
  weight_g INTEGER NOT NULL DEFAULT 0,
  fulfilment TEXT NOT NULL DEFAULT 'self' CHECK (fulfilment IN ('self', 'supplier')),
  supplier_id TEXT REFERENCES suppliers(id) ON DELETE SET NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  handle TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE product_collections (
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, collection_id)
);

CREATE TABLE media (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  r2_key TEXT NOT NULL,
  alt TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE carts (
  id TEXT PRIMARY KEY,
  discount_code TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE cart_items (
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 99),
  PRIMARY KEY (cart_id, variant_id)
);

-- Stock held for a cart while a Stripe Checkout Session is open.
CREATE TABLE reservations (
  id TEXT PRIMARY KEY,
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL CHECK (qty > 0),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (cart_id, variant_id)
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  stripe_session_id TEXT NOT NULL UNIQUE,
  stripe_payment_intent TEXT,
  cart_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'fulfilled', 'refunded', 'cancelled')),
  email TEXT NOT NULL,
  name TEXT,
  shipping_json TEXT,
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  tax_cents INTEGER NOT NULL DEFAULT 0,
  discount_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'usd',
  stock_committed INTEGER NOT NULL DEFAULT 0,
  restocked INTEGER NOT NULL DEFAULT 0,
  placed_at INTEGER NOT NULL,
  fulfilled_at INTEGER,
  refunded_at INTEGER,
  tracking_carrier TEXT,
  tracking_number TEXT,
  supplier_po_id TEXT,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id TEXT,
  sku TEXT NOT NULL,
  title TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price_cents INTEGER NOT NULL,
  unit_cost_cents INTEGER NOT NULL DEFAULT 0,
  UNIQUE (order_id, sku)
);

-- Append-only stock audit. variants.stock is the projection of this table.
CREATE TABLE inventory_movements (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  order_id TEXT,
  actor TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE purchase_orders (
  id TEXT PRIMARY KEY,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'received', 'cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  sent_at INTEGER
);

CREATE TABLE po_items (
  po_id TEXT NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  order_item_id TEXT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL CHECK (qty > 0),
  PRIMARY KEY (po_id, order_item_id)
);

CREATE TABLE discounts (
  code TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('percent', 'fixed')),
  value INTEGER NOT NULL CHECK (value > 0),
  min_subtotal_cents INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER,
  max_uses INTEGER,
  used INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at INTEGER NOT NULL
);

CREATE TABLE notify_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  notified_at INTEGER,
  UNIQUE (email, variant_id)
);

CREATE TABLE shipping_rates (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  rate_cents INTEGER NOT NULL CHECK (rate_cents >= 0),
  min_weight_g INTEGER NOT NULL DEFAULT 0,
  max_weight_g INTEGER NOT NULL DEFAULT 1000000,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX products_status_idx ON products (status);
CREATE INDEX variants_product_idx ON variants (product_id);
CREATE INDEX media_product_idx ON media (product_id, sort);
CREATE INDEX reservations_expiry_idx ON reservations (expires_at);
CREATE INDEX orders_status_idx ON orders (status, placed_at);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX movements_variant_idx ON inventory_movements (variant_id, created_at);
CREATE INDEX notify_variant_idx ON notify_requests (variant_id, notified_at);

-- Collections come from the approved plan (six shelves). Products start empty.
INSERT INTO collections (id, handle, title, description, sort) VALUES
  ('col_dev', 'dev-boards-sensors', 'Dev boards & sensors', 'ESP32-S3, breakouts, logic analysers', 1),
  ('col_pc', 'pc-components', 'PC components & peripherals', 'Storage, switches, thermal', 2),
  ('col_iot', 'smart-home-iot', 'Smart home & IoT', 'Zigbee, mmWave presence', 3),
  ('col_audio', 'audio-gadgets-edc', 'Audio, gadgets & EDC', 'DACs, meters, lights', 4),
  ('col_robotics', 'robotics-drones-power', 'Robotics, drones & power', 'Servos, packs, converters', 5),
  ('col_tools', 'cables-tools-test-gear', 'Cables, tools & test gear', 'Wire, crimpers, probes', 6);

-- Store switches. Checkout stays off until Stripe keys and shipping rates exist.
INSERT INTO settings (key, value) VALUES
  ('checkout_enabled', '0'),
  ('owner_email', 'ops@patriotronix.com'),
  ('from_email', ''),
  ('store_notice', ''),
  ('tax_code', '');
