-- Proof for 20261223180000_lead_read_access.sql. Local, throwaway Postgres 17 only:
--   psql -h <socket dir> -U postgres -f supabase/tests/lead_read_access.sql
-- Builds the seven tables with the policies and grants prod had on 2026-12-23,
-- prints who can read what before and after, and stops on the first wrong row.
\set ON_ERROR_STOP on
\pset footer off
set client_min_messages = warning;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
grant usage on schema auth, public to anon, authenticated, service_role;

-- Copied from prod.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

create table public.profiles (
  user_id text not null unique, tier text, team_id uuid,
  subscription_status text, subscription_cancel_at timestamptz
);
alter table public.profiles enable row level security;
create policy own_profile on public.profiles for select using ((select auth.uid())::text = user_id);

create table public.restaurants_prod (id uuid primary key default gen_random_uuid(), restaurant_name text, zip_code text, display_eligible boolean default true);
create table public.restaurants (like public.restaurants_prod including all);
create table public.restaurant_evidence_prod (id bigserial primary key, restaurant_id uuid);
create table public.lead_photos_prod (like public.restaurant_evidence_prod including all);
create table public.lead_photo_occurrences_prod (like public.restaurant_evidence_prod including all);
create table public.retail_photos_prod (like public.restaurant_evidence_prod including all);
create table public.lead_classifications (like public.restaurant_evidence_prod including all);
-- As in prod: the view follows the reader's rights.
create view public.restaurants_with_latest_filing with (security_invoker = true) as select * from public.restaurants_prod;

insert into public.restaurants_prod (restaurant_name, zip_code)
  select 'Lead ' || g, lpad((g % 500)::text, 5, '9') from generate_series(1, 20000) g;
insert into public.restaurants select * from public.restaurants_prod;
insert into public.restaurant_evidence_prod (restaurant_id) select id from public.restaurants_prod limit 100;
insert into public.lead_photos_prod (restaurant_id) select id from public.restaurants_prod limit 100;
insert into public.lead_photo_occurrences_prod (restaurant_id) select id from public.restaurants_prod limit 100;
insert into public.retail_photos_prod (restaurant_id) select id from public.restaurants_prod limit 100;
insert into public.lead_classifications (restaurant_id) select restaurant_id from public.restaurant_evidence_prod;

do $$
declare t text;
begin
  foreach t in array array['restaurants_prod', 'restaurants', 'restaurant_evidence_prod', 'lead_photos_prod',
    'lead_photo_occurrences_prod', 'retail_photos_prod', 'lead_classifications'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy authenticated_read on public.restaurants_prod for select to authenticated using (true);
create policy authenticated_read on public.restaurant_evidence_prod for select to authenticated using (true);
create policy authenticated_read on public.lead_photos_prod for select to authenticated using (true);
create policy lead_photo_occurrences_prod_authenticated_read on public.lead_photo_occurrences_prod for select to authenticated using (true);
create policy retail_photos_prod_authenticated_read on public.retail_photos_prod for select to authenticated using (true);
create policy "Authenticated read restaurants" on public.restaurants for select to authenticated using (true);
create policy lead_classifications_authenticated_visible_read on public.lead_classifications for select to authenticated
  using (exists (select 1 from public.restaurants_prod rp where rp.id = lead_classifications.restaurant_id and rp.display_eligible is true));
grant all on all tables in schema public to anon, authenticated, service_role;
analyze;

-- One account per type. `allowed` is what the rule says.
create schema proof;
create table proof.account (n int, label text, uid uuid default gen_random_uuid(), allowed boolean, has_profile boolean default true,
  tier text, team uuid, status text, cancel_at timestamptz);
insert into proof.account (n, label, allowed, tier, team, status, cancel_at) values
  (1, 'free', false, 'free', null, 'inactive', null),
  (2, 'canceled pro', false, 'pro', null, 'canceled', null),
  (3, 'expired pro (active, cancel date passed)', false, 'pro', null, 'active', now() - interval '1 minute'),
  (4, 'newsletter_advocate, active', false, 'newsletter_advocate', null, 'active', null),
  (5, 'team member without own plan', false, 'free', gen_random_uuid(), 'inactive', null),
  (6, 'team tier, active', false, 'team', gen_random_uuid(), 'active', null),
  (7, 'basic, active', false, 'basic', null, 'active', null),
  (8, 'trial tier, trialing', false, 'trial', null, 'trialing', null),
  (9, 'pro, no status', false, 'pro', null, null, null),
  (11, 'pro, active', true, 'pro', null, 'active', null),
  (12, 'max, trialing', true, 'max', null, 'trialing', null),
  (13, 'local, past_due', true, 'local', null, 'past_due', null),
  (14, 'regional, active, ends tomorrow', true, 'regional', null, 'active', now() + interval '1 day'),
  (15, 'national, active', true, 'national', null, 'active', null),
  (16, 'team member with own pro plan', true, 'pro', gen_random_uuid(), 'active', null),
  (17, 'admin, no status', true, 'admin', null, null, null);
insert into proof.account (n, label, allowed, has_profile) values (10, 'signed in, no profile row', false, false);
insert into public.profiles select uid::text, tier, team, status, cancel_at from proof.account where has_profile;

create table proof.result (phase text, n int, label text, allowed boolean, food bigint, view_ bigint, evidence bigint,
  photos bigint, occurrences bigint, classes bigint, staging bigint, retail_photos bigint);

-- Rows the current role sees; -1 = permission denied.
create function proof.rows_of(t text) returns bigint language plpgsql as $$
declare c bigint;
begin
  execute format('select count(*) from public.%I', t) into c;
  return c;
exception when insufficient_privilege then return -1;
end $$;

create procedure proof.measure(p text) language plpgsql as $$
declare a record; r bigint[]; t text;
begin
  for a in select n, label, allowed, uid from proof.account
    union all select 0, 'signed out', false, null order by 1 loop
    perform set_config('request.jwt.claims', coalesce(json_build_object('sub', a.uid, 'role', 'authenticated')::text, ''), true);
    execute format('set local role %I', case when a.uid is null then 'anon' else 'authenticated' end);
    r := '{}';
    foreach t in array array['restaurants_prod', 'restaurants_with_latest_filing', 'restaurant_evidence_prod', 'lead_photos_prod',
      'lead_photo_occurrences_prod', 'lead_classifications', 'restaurants', 'retail_photos_prod'] loop
      r := r || proof.rows_of(t);
    end loop;
    reset role;
    insert into proof.result values (p, a.n, a.label, a.allowed, r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]);
  end loop;
end $$;
grant usage on schema proof to anon, authenticated;

begin; call proof.measure('before'); commit;

\echo '== check before the migration (must list problems)'
\ir ../checks/lead_access_policies.sql

\ir ../migrations/20261223180000_lead_read_access.sql

begin; call proof.measure('after'); commit;

\echo '== rows each account can read (-1 = permission denied)'
select phase, label, allowed, food, view_, evidence, photos, occurrences, classes, staging, retail_photos
from proof.result order by phase desc, n;

do $$
declare bad text;
begin
  select string_agg(label, ', ') into bad from proof.result where phase = 'after' and (
    (allowed and (food, view_, evidence, photos, occurrences, classes) is distinct from (20000, 20000, 100, 100, 100, 100))
    or (not allowed and greatest(food, view_, evidence, photos, occurrences, classes) > 0)
    or greatest(staging, retail_photos) > 0);
  if bad is not null then raise exception 'wrong rows for: %', bad; end if;
end $$;

\echo '== check after the migration (must be empty)'
\ir ../checks/lead_access_policies.sql

\echo '== a plan holder: one map query; the plan function is InitPlan 1, loops=1'
begin;
select set_config('request.jwt.claims', json_build_object('sub', uid)::text, true) as ignore from proof.account where n = 11 \gset
set local role authenticated;
explain (analyze, costs off, timing off, summary off) select id, restaurant_name from public.restaurants_prod where display_eligible and zip_code like '%99912%' order by id limit 1000;
rollback;

\echo '== a plan holder cannot write; nobody can ask about another user; service role reads all'
do $$
begin
  set local role authenticated;
  begin
    update public.restaurants_prod set restaurant_name = 'x';
    raise exception 'a user could write leads';
  exception when insufficient_privilege then null;
  end;
  set local role anon;
  begin
    perform public.can_read_leads();
    raise exception 'anon could call can_read_leads()';
  exception when insufficient_privilege then null;
  end;
  set local role service_role;
  if (select count(*) from public.restaurants_prod) <> 20000 or (select count(*) from public.restaurants) <> 20000 then
    raise exception 'the service role lost rows';
  end if;
end $$;
\echo 'PASS'
