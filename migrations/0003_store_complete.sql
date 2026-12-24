-- Complete the store data standard, bundle stock, discount holds, rate limits
-- and cookieless analytics events.

ALTER TABLE products ADD COLUMN box_contents TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN compatibility_notes TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN country_of_origin TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN hs_code TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1));

ALTER TABLE orders ADD COLUMN discount_code TEXT;

-- A bundle variant has no stock of its own; availability comes from these
-- components, and a sale moves component stock.
CREATE TABLE bundle_items (
  bundle_variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE CASCADE,
  component_variant_id TEXT NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
  qty INTEGER NOT NULL CHECK (qty > 0 AND qty <= 99),
  PRIMARY KEY (bundle_variant_id, component_variant_id),
  CHECK (bundle_variant_id <> component_variant_id)
);

CREATE INDEX bundle_items_component_idx ON bundle_items (component_variant_id);

-- One hold per pending order so a limited-use discount cannot be oversold.
CREATE TABLE discount_holds (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  code TEXT NOT NULL REFERENCES discounts(code) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'used', 'released')),
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  settled_at INTEGER
);

CREATE INDEX discount_holds_code_idx ON discount_holds (code, status, expires_at);

-- Small fixed-window counters. Buckets use a daily hash, never a raw IP.
CREATE TABLE rate_limits (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK (count >= 0)
);

-- Cookieless event rows. No email, name, free text or full referrer URL.
CREATE TABLE analytics_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  referrer_host TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX analytics_events_created_idx ON analytics_events (created_at);
