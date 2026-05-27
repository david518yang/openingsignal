-- Internal outbox for operational notifications that need delivery by
-- Hetzner/OpenClaw workers instead of the public frontend runtime.

CREATE TABLE IF NOT EXISTS public.internal_notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  topic TEXT NOT NULL,
  target TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sending', 'sent', 'failed', 'dead')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ,
  locked_by TEXT,
  delivered_at TIMESTAMPTZ,
  last_error TEXT,
  dedupe_key TEXT NOT NULL,
  checkout_session_id TEXT,
  user_id TEXT,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  message TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_internal_notification_deliveries_dedupe
  ON public.internal_notification_deliveries (dedupe_key);

CREATE INDEX IF NOT EXISTS idx_internal_notification_deliveries_due
  ON public.internal_notification_deliveries (status, next_attempt_at, created_at)
  WHERE status IN ('pending', 'failed');

CREATE INDEX IF NOT EXISTS idx_internal_notification_deliveries_checkout
  ON public.internal_notification_deliveries (checkout_session_id, target);

ALTER TABLE public.internal_notification_deliveries ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_internal_notification_deliveries_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SET search_path = public;

DROP TRIGGER IF EXISTS trg_internal_notification_deliveries_updated_at
  ON public.internal_notification_deliveries;

CREATE TRIGGER trg_internal_notification_deliveries_updated_at
  BEFORE UPDATE ON public.internal_notification_deliveries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_internal_notification_deliveries_updated_at();

COMMENT ON TABLE public.internal_notification_deliveries IS
'Internal notification outbox drained by OpenClaw/Hetzner workers. RLS intentionally has no public policies; service-role clients enqueue and deliver rows.';
