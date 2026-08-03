-- One-time backfill: unstick paid profiles that were gated on /welcome from
-- before the newsletter-driven unlock existed. Going forward, map access is
-- deliberately gated — the admin panel's newsletter sender flips
-- map_access_granted_at when a subscriber's first newsletter goes out
-- (quality control on their territory first). Direct-checkout payment-link
-- customers (unlimited_zipcodes) remain the only instant-access path.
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
