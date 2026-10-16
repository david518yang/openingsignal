-- Local isolated test schema, copied from the prod column types on 2026-10-16.
\set ON_ERROR_STOP on
do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if; end $$;
do $$ begin if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; end $$;
do $$ begin if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role bypassrls; end if; end $$;
create table public.profiles (
 id bigint, user_id text primary key, email text, tier text, subscription_status text,
 stripe_customer_id text, stripe_subscription_id text, created_at timestamptz, updated_at timestamptz,
 zipcodes text[], team_id uuid, company_name text, industry text, target_types text[], lead_timing text[],
 current_sourcing text[], billing_cycle text, lead_priorities text[], utm_source text, utm_medium text,
 utm_campaign text, monthly_enrichment_count integer, trial_end_at timestamptz, notification_preferences jsonb,
 notification_preferences_completed_at timestamptz, map_access_granted_at timestamptz, newsletter_hidden boolean,
 cancel_at_period_end boolean, subscription_cancel_at timestamptz, unlimited_zipcodes boolean,
 onboarding_survey_responses jsonb, full_name text, job_position text, total_zips text[], demo_completed boolean,
 demo_completed_at timestamptz, enrichment_tier text, is_internal boolean, operator_types_wanted text[], service_styles_wanted text[]
);
create table public.teams (id uuid primary key, owner_id text, members_emails text[]);
grant usage on schema public to service_role;
grant all on public.profiles, public.teams to service_role;
\ir ../migrations/20261016170649_verified_account_migration.sql
insert into profiles (user_id,email,tier,subscription_status,stripe_customer_id,stripe_subscription_id,zipcodes,total_zips,enrichment_tier,notification_preferences,monthly_enrichment_count)
values ('old','old@example.com','pro','active','cus_test','sub_test',array['10001','10002'],array['10001','10002','10003'],'unlimited','{"email":true}',7),
       ('new','new@example.com','free','inactive',null,null,'{}','{}',null,null,1),
       ('other','other@example.com','free','inactive',null,null,'{}','{}',null,null,0);
insert into account_migrations (token_hash,source_user_id,destination_user_id,source_email,destination_email)
values (repeat('a',64),'old','new','old@example.com','new@example.com'),
       (repeat('b',64),'old','other','old@example.com','other@example.com');
set role service_role;
select complete_account_migration(repeat('a',64),'new');
select complete_account_migration(repeat('a',64),'new');
reset role;
do $$
begin
 if (select stripe_customer_id from profiles where user_id='old') is not null then raise exception 'old still billed'; end if;
 if (select subscription_status from profiles where user_id='old') <> 'inactive' then raise exception 'old still active'; end if;
 if not exists (select 1 from profiles where user_id='new' and tier='pro' and subscription_status='active'
   and stripe_customer_id='cus_test' and stripe_subscription_id='sub_test'
   and zipcodes=array['10001','10002'] and total_zips=array['10001','10002','10003']
   and enrichment_tier='unlimited' and monthly_enrichment_count=8 and map_access_granted_at is not null
   and notification_preferences='{"email":true}'::jsonb) then raise exception 'fields lost'; end if;
 if not exists (select 1 from account_migrations where completed_at is not null and source_before->>'tier'='pro'
   and destination_before->>'tier'='free') then raise exception 'missing audit'; end if;
 begin
   perform complete_account_migration(repeat('b',64),'other');
   raise exception 'second claimant succeeded';
 exception when raise_exception then
   if SQLERRM = 'second claimant succeeded' then raise; end if;
 end;
 begin
   perform complete_account_migration(repeat('a',64),'other');
   raise exception 'wrong destination succeeded';
 exception when raise_exception then
   if SQLERRM = 'wrong destination succeeded' then raise; end if;
 end;
 begin
   update profiles set stripe_customer_id='cus_test' where user_id='old';
   raise exception 'stale billing restored';
 exception when raise_exception then
   if SQLERRM = 'stale billing restored' then raise; end if;
 end;
 if has_function_privilege('authenticated','public.complete_account_migration(text,text)','EXECUTE') then raise exception 'public RPC'; end if;
 if has_table_privilege('authenticated','public.account_migrations','SELECT') then raise exception 'public tokens'; end if;
end $$;
select 'account migration SQL checks passed' as result;

-- Failure paths must leave both profiles unchanged.
insert into profiles(user_id,email,tier,subscription_status,stripe_customer_id,stripe_subscription_id,team_id)
values ('team-old','team-old@example.com','team','active','cus_team','sub_team','11111111-1111-4111-8111-111111111111'),
       ('team-new','team-new@example.com','free','inactive',null,null,null),
       ('expired-new','expired@example.com','free','inactive',null,null,null),
       ('paid-new','paid@example.com','pro','active','cus_existing','sub_existing',null);
insert into teams values ('11111111-1111-4111-8111-111111111111','team-old',array['team-old@example.com','member@example.com']);
insert into account_migrations(token_hash,source_user_id,destination_user_id,source_email,destination_email,expires_at)
values (repeat('c',64),'team-old','expired-new','team-old@example.com','expired@example.com',now()-interval '1 minute'),
       (repeat('d',64),'team-old','paid-new','team-old@example.com','paid@example.com',now()+interval '30 minutes'),
       (repeat('e',64),'team-old','team-new','team-old@example.com','team-new@example.com',now()+interval '30 minutes');
do $$
begin
 begin
  perform complete_account_migration(repeat('c',64),'expired-new');
  raise exception 'expired succeeded';
 exception when raise_exception then if SQLERRM='expired succeeded' then raise; end if; end;
 begin
  perform complete_account_migration(repeat('d',64),'paid-new');
  raise exception 'occupied destination succeeded';
 exception when raise_exception then if SQLERRM='occupied destination succeeded' then raise; end if; end;
 if (select stripe_customer_id from profiles where user_id='team-old') <> 'cus_team' then raise exception 'source changed on failure'; end if;
 if (select stripe_customer_id from profiles where user_id='paid-new') <> 'cus_existing' then raise exception 'destination overwritten'; end if;
 perform complete_account_migration(repeat('e',64),'team-new');
 if not exists(select 1 from teams where owner_id='team-new' and members_emails=array['team-new@example.com','member@example.com']) then raise exception 'team ownership not transferred'; end if;
end $$;
select 'expiration, occupied destination and team checks passed' as result;
