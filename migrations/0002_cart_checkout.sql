-- Link a cart to the one open Stripe Checkout Session so a double submit
-- cannot create two payable sessions for the same stock hold.
ALTER TABLE carts ADD COLUMN checkout_session_id TEXT;
ALTER TABLE carts ADD COLUMN checkout_started_at INTEGER;
ALTER TABLE carts ADD COLUMN checkout_order_id TEXT;

CREATE INDEX orders_cart_idx ON orders (cart_id);
