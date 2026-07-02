-- Stores Stripe checkout sessions completed before a Supabase account exists.
-- Used by guest/direct checkout flows (e.g. Payment Links) until the user
-- creates an account and claims the subscription on /checkout/activate.

CREATE TABLE IF NOT EXISTS public.pending_checkouts (
  checkout_session_id TEXT PRIMARY KEY,
  stripe_customer_id TEXT NOT NULL,
  stripe_subscription_id TEXT,
  customer_email TEXT,
  tier TEXT NOT NULL DEFAULT 'max',
  billing_cycle TEXT,
  subscription_status TEXT,
  trial_end_at TIMESTAMPTZ,
  claimed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pending_checkouts_customer_email_idx
  ON public.pending_checkouts (customer_email);

CREATE INDEX IF NOT EXISTS pending_checkouts_stripe_customer_id_idx
  ON public.pending_checkouts (stripe_customer_id);

CREATE INDEX IF NOT EXISTS pending_checkouts_claimed_by_user_id_idx
  ON public.pending_checkouts (claimed_by_user_id)
  WHERE claimed_by_user_id IS NOT NULL;

ALTER TABLE public.pending_checkouts ENABLE ROW LEVEL SECURITY;

-- No policies: only the service role (webhooks / server routes) should access this table.
