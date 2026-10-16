-- Apply only after David approves the prod migration.
-- Verification links authorize one destination; only server routes can access them.
create table public.account_migrations (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  source_user_id text not null,
  destination_user_id text not null,
  source_email text not null,
  destination_email text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes',
  completed_at timestamptz,
  source_before jsonb,
  destination_before jsonb,
  check (source_user_id <> destination_user_id)
);
alter table public.account_migrations enable row level security;
revoke all on public.account_migrations from public, anon, authenticated;
grant select, insert, update, delete on public.account_migrations to service_role;
create index account_migrations_recent_source on public.account_migrations (source_user_id, created_at);
create index account_migrations_recent_destination on public.account_migrations (destination_user_id, created_at);
create unique index account_migrations_completed_source on public.account_migrations (source_user_id) where completed_at is not null;

create function public.complete_account_migration(p_token_hash text, p_destination_user_id text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  intent public.account_migrations%rowtype;
  source public.profiles%rowtype;
  destination public.profiles%rowtype;
begin
  select * into intent from public.account_migrations
    where token_hash = p_token_hash and destination_user_id = p_destination_user_id for update;
  if not found then raise exception 'Invalid verification link'; end if;
  if intent.completed_at is not null then return jsonb_build_object('success', true); end if;
  if intent.expires_at <= now() then raise exception 'Verification link expired'; end if;
  perform user_id from public.profiles
    where user_id in (intent.source_user_id, intent.destination_user_id) order by user_id for update;
  select * into source from public.profiles where user_id = intent.source_user_id;
  if not found then raise exception 'Source account missing'; end if;
  select * into destination from public.profiles where user_id = intent.destination_user_id;
  if not found then raise exception 'Destination account missing'; end if;
  if lower(coalesce(source.email, '')) <> lower(intent.source_email)
    or lower(coalesce(destination.email, '')) <> lower(intent.destination_email) then
    raise exception 'Account email changed';
  end if;
  if source.tier = 'admin' or source.is_internal is true then raise exception 'Account requires support'; end if;
  if source.team_id is null and not (
    coalesce(source.tier in ('pro','max','team'), false)
    and coalesce(source.subscription_status in ('active','trialing','past_due'), false)
    and (source.subscription_cancel_at is null or source.subscription_cancel_at > now())
  ) then raise exception 'No active subscription to transfer'; end if;
  if destination.tier = 'admin' or destination.is_internal is true
    or destination.team_id is not null or destination.stripe_customer_id is not null
    or destination.stripe_subscription_id is not null
    or destination.subscription_status in ('active','trialing','past_due') then
    raise exception 'Destination already has a subscription';
  end if;
  if exists (select 1 from public.profiles p where p.user_id not in (source.user_id, destination.user_id)
    and ((source.stripe_customer_id is not null and p.stripe_customer_id = source.stripe_customer_id)
      or (source.stripe_subscription_id is not null and p.stripe_subscription_id = source.stripe_subscription_id))) then
    raise exception 'Subscription already linked to another account';
  end if;
  update public.account_migrations set source_before = to_jsonb(source),
    destination_before = to_jsonb(destination) where token_hash = p_token_hash;
  update public.profiles set tier = 'free', subscription_status = 'inactive',
    stripe_customer_id = null, stripe_subscription_id = null, team_id = null,
    billing_cycle = null, trial_end_at = null, subscription_cancel_at = null,
    cancel_at_period_end = false, map_access_granted_at = null,
    zipcodes = '{}', total_zips = '{}', unlimited_zipcodes = false,
    enrichment_tier = null, newsletter_hidden = true
    where user_id = source.user_id;
  update public.profiles set
    tier = source.tier,
    team_id = source.team_id,
    subscription_status = source.subscription_status,
    subscription_cancel_at = source.subscription_cancel_at,
    stripe_customer_id = source.stripe_customer_id,
    stripe_subscription_id = source.stripe_subscription_id,
    billing_cycle = source.billing_cycle,
    trial_end_at = source.trial_end_at,
    zipcodes = source.zipcodes,
    total_zips = source.total_zips,
    unlimited_zipcodes = source.unlimited_zipcodes,
    cancel_at_period_end = source.cancel_at_period_end,
    enrichment_tier = source.enrichment_tier,
    company_name = source.company_name,
    industry = source.industry,
    target_types = source.target_types,
    lead_timing = source.lead_timing,
    current_sourcing = source.current_sourcing,
    lead_priorities = source.lead_priorities,
    notification_preferences = source.notification_preferences,
    notification_preferences_completed_at = source.notification_preferences_completed_at,
    newsletter_hidden = source.newsletter_hidden,
    onboarding_survey_responses = source.onboarding_survey_responses,
    full_name = source.full_name,
    job_position = source.job_position,
    demo_completed = source.demo_completed,
    demo_completed_at = source.demo_completed_at,
    operator_types_wanted = source.operator_types_wanted,
    service_styles_wanted = source.service_styles_wanted,
    monthly_enrichment_count = coalesce(source.monthly_enrichment_count, 0) + coalesce(destination.monthly_enrichment_count, 0),
    map_access_granted_at = coalesce(source.map_access_granted_at, now()),
    utm_source = 'migration', utm_medium = 'email', utm_campaign = 'account_transfer'
    where user_id = destination.user_id;
  update public.teams set owner_id = destination.user_id where owner_id = source.user_id;
  update public.teams set members_emails = array_replace(members_emails, source.email, destination.email)
    where id = source.team_id;
  update public.account_migrations set completed_at = now() where token_hash = p_token_hash;
  return jsonb_build_object('success', true);
end;
$$;
revoke all on function public.complete_account_migration(text, text) from public, anon, authenticated;
grant execute on function public.complete_account_migration(text, text) to service_role;

-- A delayed checkout event must not restore billing on the former login.
create function public.protect_transferred_billing()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Do not disclose whether another account exists to a caller.
  if exists (
    select 1 from public.account_migrations m
    where m.completed_at is not null and m.source_user_id = new.user_id
      and ((new.stripe_customer_id is not null and m.source_before->>'stripe_customer_id' = new.stripe_customer_id)
        or (new.stripe_subscription_id is not null and m.source_before->>'stripe_subscription_id' = new.stripe_subscription_id))
  ) then raise exception 'Billing belongs to a migrated account'; end if;
  return new;
end;
$$;
revoke all on function public.protect_transferred_billing() from public, anon, authenticated;
create trigger protect_transferred_billing before insert or update of stripe_customer_id, stripe_subscription_id
  on public.profiles for each row execute function public.protect_transferred_billing();
