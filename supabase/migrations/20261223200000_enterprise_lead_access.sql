-- DAVID-GATED. Run after 20261223180000_lead_read_access.sql and BEFORE the
-- frontend of the same PR is deployed: that frontend asks this function whether
-- a team member may open the map, and would show an Enterprise owner an empty
-- map while the database still refuses tier `team`. The older frontend is not
-- affected: it still refuses Enterprise by itself.
--
-- Rule (David, 2026-12-23): Enterprise (tier `team`) opens lead data too.
--   1. The account's own current plan: pro, max, local, regional, national or
--      team. An admin needs no status.
--   2. A member of a team whose OWNER has a current `team` plan. An owner with
--      any other tier, admin included, gives members nothing. A
--      newsletter_advocate gets nothing from a team.
-- Current = status active, trialing or past_due, and subscription_cancel_at not
-- passed.
--
-- Replaces the function only. No table, policy or row changes, so no table lock.
begin;

set local lock_timeout = '2s';
set local statement_timeout = '15s';

create or replace function public.can_read_leads()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  -- p is the plan that counts: of the caller, or of the owner of the team.
  select exists (
    select 1
    from public.profiles me
    left join public.teams t on t.id = me.team_id
    join public.profiles p
      on p.user_id = me.user_id
      or (
        p.user_id = t.owner_id
        and lower(btrim(p.tier)) = 'team'
        and (lower(btrim(me.tier)) in ('newsletter_advocate', 'advocate')) is not true
      )
    where me.user_id = (select auth.uid())::text
      and (
        lower(btrim(p.tier)) = 'admin'
        or (
          lower(btrim(p.tier)) in ('pro', 'max', 'local', 'regional', 'national', 'team')
          and lower(btrim(p.subscription_status)) in ('active', 'trialing', 'past_due')
          and (p.subscription_cancel_at is null or p.subscription_cancel_at > now())
        )
      )
  );
$$;

comment on function public.can_read_leads() is
  'True when the signed-in user is admin, has a current pro, max, local, regional, national or team plan, or is a member of a team whose owner has a current team plan. canReadLeads() in the frontend applies the same list and calls this function for team members. Call it as (select public.can_read_leads()) in a policy, so it runs once per query.';

revoke all on function public.can_read_leads() from public, anon;
grant execute on function public.can_read_leads() to authenticated, service_role;

commit;
