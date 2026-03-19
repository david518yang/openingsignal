-- Ensure Stripe team subscriptions stay idempotent at the database layer.
-- If retries already created duplicate rows, keep one row per subscription before
-- adding the uniqueness guard.
DELETE FROM public.teams a
USING public.teams b
WHERE a.stripe_subscription_id IS NOT NULL
  AND a.stripe_subscription_id = b.stripe_subscription_id
  AND a.ctid < b.ctid;

CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_stripe_subscription_id_unique
ON public.teams (stripe_subscription_id);
