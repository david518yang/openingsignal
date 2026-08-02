-- Map access is now granted automatically when a subscription becomes active
-- (Stripe webhook / confirm-checkout-session) or when a paid-access user
-- completes the onboarding survey. Backfill the paid profiles that were stuck
-- gated on /welcome because nothing ever set map_access_granted_at for them.
--
-- NOTE: migrations are applied manually against the live DB (project
-- ophczyptgannnsfpiylm), not via the Supabase CLI. Applied on 2026-08-02.
update public.profiles
set map_access_granted_at = now()
where map_access_granted_at is null
  and (
    lower(coalesce(tier, '')) = 'admin'
    or team_id is not null
    or (
      lower(coalesce(tier, '')) in ('pro', 'max', 'team')
      and lower(coalesce(subscription_status, '')) in ('active', 'trialing', 'past_due')
    )
  );
