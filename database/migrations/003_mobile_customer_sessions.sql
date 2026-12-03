-- HTET KABAR mobile customer ownership and refresh sessions.
-- Additive only: existing guest orders and customer records are preserved.
BEGIN;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS customer_id INTEGER
  REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_customer_created_idx
  ON orders(customer_id, created_at DESC)
  WHERE customer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS customer_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  replaced_by UUID REFERENCES customer_sessions(id)
);

CREATE INDEX IF NOT EXISTS customer_sessions_customer_idx
  ON customer_sessions(customer_id, expires_at DESC);

COMMIT;
