-- DAVID-GATED. Apply only AFTER the frontend that moves every billing write to
-- the service role (branch sm-billing-20261107) is deployed. Applied earlier,
-- this trigger silently drops the old user-JWT writes (Stripe customer id at
-- checkout, survey map access, team join/remove).
--
-- Problem: update_own_profile plus column grants let any signed-in user PATCH
-- their own profile to tier 'admin' (or any plan) through PostgREST, and the
-- server gates trust those columns.
--
-- Fix: for PostgREST user roles (anon, authenticated), keep the old billing
-- values on UPDATE and force column defaults on INSERT. The service role
-- (Stripe webhook, server routes) and direct SQL (postgres, migrations) pass.
-- Modeled on protect_demo_completed, but keyed on current_user rather than
-- auth.role(): auth.role() is empty for direct SQL, which would pin ops writes.
-- SECURITY INVOKER on purpose, so current_user is the calling role.
create or replace function public.protect_billing_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.tier := 'free';
    new.subscription_status := 'inactive';
    new.stripe_customer_id := null;
    new.stripe_subscription_id := null;
    new.billing_cycle := null;
    new.trial_end_at := null;
    new.subscription_cancel_at := null;
    new.cancel_at_period_end := false;
    new.map_access_granted_at := null;
    new.unlimited_zipcodes := false;
    new.team_id := null;
    return new;
  end if;

  new.tier := old.tier;
  new.subscription_status := old.subscription_status;
  new.stripe_customer_id := old.stripe_customer_id;
  new.stripe_subscription_id := old.stripe_subscription_id;
  new.billing_cycle := old.billing_cycle;
  new.trial_end_at := old.trial_end_at;
  new.subscription_cancel_at := old.subscription_cancel_at;
  new.cancel_at_period_end := old.cancel_at_period_end;
  new.map_access_granted_at := old.map_access_granted_at;
  new.unlimited_zipcodes := old.unlimited_zipcodes;
  new.team_id := old.team_id;
  return new;
end;
$$;

drop trigger if exists protect_billing_columns on public.profiles;
create trigger protect_billing_columns
  before insert or update on public.profiles
  for each row
  execute function public.protect_billing_columns();
