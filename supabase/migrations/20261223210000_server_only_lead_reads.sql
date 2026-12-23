-- DAVID-GATED. Apply only AFTER the website of the same PR is live. The old
-- website reads lead cards and saves ZIPs with the user's token: with this file
-- it shows no lead details and loses ZIP changes without an error.
--
-- Rule: a Local plan reads the leads of 1 metro and a Regional plan of 5. The
-- metro list lives in the website (frontend/src/lib/metros.ts), so the website
-- applies the rule (frontend/src/lib/plan-zip-scope.ts). The database API cannot:
-- it knows the plan, not the metros. So it stops giving leads to user tokens.
-- The website reads leads with the service role, after its own plan check.
--
-- Also: profiles.zipcodes and profiles.total_zips say which metros a plan
-- covers. A user could edit both with their own token and so change metros.
--
-- can_read_leads() stays: the website asks it for members of Enterprise teams.
--
-- Locks: catalog changes only, no table scan. With lock_timeout the whole file
-- fails and rolls back instead of holding up the map. If it fails with "lock
-- timeout", nothing changed: run it again.
begin;

set local lock_timeout = '2s';
set local statement_timeout = '15s';

drop policy if exists authenticated_read on public.restaurants_prod;
drop policy if exists authenticated_read on public.restaurant_evidence_prod;
drop policy if exists authenticated_read on public.lead_photos_prod;
drop policy if exists lead_photo_occurrences_prod_authenticated_read on public.lead_photo_occurrences_prod;
drop policy if exists lead_classifications_authenticated_visible_read on public.lead_classifications;

revoke all on
  public.restaurants_prod,
  public.restaurant_evidence_prod,
  public.lead_photos_prod,
  public.lead_photo_occurrences_prod,
  public.lead_classifications,
  public.restaurants_with_latest_filing
from public, anon, authenticated;

-- Its own function, so a later change of protect_billing_columns() cannot drop
-- this rule. Invoker rights: current_user is the role of the caller.
create or replace function public.protect_plan_zips()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.zipcodes := '{}';
    new.total_zips := '{}';
    return new;
  end if;

  new.zipcodes := old.zipcodes;
  new.total_zips := old.total_zips;
  return new;
end;
$$;

revoke all on function public.protect_plan_zips() from public, anon, authenticated;

drop trigger if exists protect_plan_zips on public.profiles;
create trigger protect_plan_zips
  before insert or update on public.profiles
  for each row execute function public.protect_plan_zips();

commit;
