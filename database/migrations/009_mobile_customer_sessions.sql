BEGIN;

-- Mobile customer ownership and refresh-session storage.
-- Renumbered to 009 because PR #1 already owns migration versions 003-008.
-- Additive only: existing guest orders remain valid (customer_id stays nullable).

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS customer_id INTEGER
  REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_customer_created_idx
  ON orders(customer_id, created_at DESC)
  WHERE customer_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS customer_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id INTEGER NOT NULL
    REFERENCES customers(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE
    CHECK (refresh_token_hash ~ '^[a-f0-9]{64}$'),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  replaced_by UUID REFERENCES customer_sessions(id),
  CHECK (replaced_by IS NULL OR replaced_by <> id)
);

CREATE INDEX IF NOT EXISTS customer_sessions_customer_idx
  ON customer_sessions(customer_id, expires_at DESC);

CREATE INDEX IF NOT EXISTS customer_sessions_active_expiry_idx
  ON customer_sessions(expires_at)
  WHERE revoked_at IS NULL;

COMMIT;
