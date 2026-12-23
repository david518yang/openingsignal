-- DAVID-GATED. Apply only AFTER the frontend of the same PR is deployed. The old
-- frontend fills its shared pin and ZIP-count caches with the asking user's
-- token: a plan that ended seconds ago would then cache an empty map for all.
--
-- Rule (David, 2026-12-23): lead data opens for a current pro, max, local,
-- regional or national plan, and for admins. Current = status active, trialing
-- or past_due, and subscription_cancel_at not passed. An admin needs no status.
-- Nothing else opens it: no team membership, no free, basic, trial, team or
-- newsletter_advocate tier.
--
-- The website applies the same rule in canReadLeads(),
-- frontend/src/lib/plan-access.ts. Change both together.
--
-- Locks: ALTER/DROP POLICY and REVOKE need an exclusive lock on each table for
-- an instant (catalog only, no table scan). lock_timeout makes the whole file
-- fail and roll back, instead of queueing map reads behind a long pipeline
-- write. If it fails with "lock timeout", nothing changed: run it again.
begin;

set local lock_timeout = '2s';
set local statement_timeout = '15s';

-- SECURITY DEFINER so it can read the caller's profile whatever the policies on
-- profiles are. It takes no argument, so nobody can ask about another user.
create or replace function public.can_read_leads()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())::text
      and (
        lower(btrim(p.tier)) = 'admin'
        or (
          lower(btrim(p.tier)) in ('pro', 'max', 'local', 'regional', 'national')
          and lower(btrim(p.subscription_status)) in ('active', 'trialing', 'past_due')
          and (p.subscription_cancel_at is null or p.subscription_cancel_at > now())
        )
      )
  );
$$;

comment on function public.can_read_leads() is
  'True when the signed-in user has a current pro, max, local, regional or national plan, or is admin. Twin of canReadLeads() in the frontend. Call it as (select public.can_read_leads()) in a policy, so it runs once per query.';

revoke all on function public.can_read_leads() from public, anon;
grant execute on function public.can_read_leads() to authenticated, service_role;

-- 1. Tables that a plan holder reads. `(select ...)` runs the function once per
--    query, not once per row. ALTER keeps the policy names, so an older
--    "create if not exists" script that runs again cannot bring back the open one.
alter policy authenticated_read on public.restaurants_prod
  using ((select public.can_read_leads()));

alter policy authenticated_read on public.restaurant_evidence_prod
  using ((select public.can_read_leads()));

alter policy authenticated_read on public.lead_photos_prod
  using ((select public.can_read_leads()));

alter policy lead_photo_occurrences_prod_authenticated_read on public.lead_photo_occurrences_prod
  using ((select public.can_read_leads()));

alter policy lead_classifications_authenticated_visible_read on public.lead_classifications
  using (
    (select public.can_read_leads())
    and exists (
      select 1
      from public.restaurants_prod rp
      where rp.id = lead_classifications.restaurant_id
        and rp.display_eligible is true
    )
  );

-- Plan holders only read. Users never write these tables, and a signed-out
-- visitor has no use for them.
revoke all on public.restaurants_prod, public.restaurant_evidence_prod,
  public.lead_photos_prod, public.lead_photo_occurrences_prod,
  public.lead_classifications
  from anon, authenticated;

grant select on public.restaurants_prod, public.restaurant_evidence_prod,
  public.lead_photos_prod, public.lead_photo_occurrences_prod,
  public.lead_classifications
  to authenticated;

-- 2. Tables that only the server reads (service role). No user policy at all.
drop policy "Authenticated read restaurants" on public.restaurants;
drop policy retail_photos_prod_authenticated_read on public.retail_photos_prod;

revoke all on public.restaurants, public.retail_photos_prod from anon, authenticated;

commit;
