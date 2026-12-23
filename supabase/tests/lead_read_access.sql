-- Proof for 20261223180000_lead_read_access.sql,
-- 20261223200000_enterprise_lead_access.sql and
-- 20261223210000_server_only_lead_reads.sql. Local, throwaway Postgres 17 only:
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
  subscription_status text, subscription_cancel_at timestamptz,
  company_name text, zipcodes text[], total_zips text[] not null default '{}'
);
create table public.teams (id uuid primary key default gen_random_uuid(), name text, owner_id text not null, seat_count int);
alter table public.teams enable row level security;
alter table public.profiles enable row level security;
create policy own_profile on public.profiles for select using ((select auth.uid())::text = user_id);
create policy own_profile_update on public.profiles for update using ((select auth.uid())::text = user_id);
create policy own_profile_insert on public.profiles for insert with check ((select auth.uid())::text = user_id);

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
  (5, 'team_id of a team that does not exist', false, 'free', gen_random_uuid(), 'inactive', null),
  (6, 'Enterprise owner (team), active', true, 'team', null, 'active', null),
  (7, 'basic, active', false, 'basic', null, 'active', null),
  (8, 'trial tier, trialing', false, 'trial', null, 'trialing', null),
  (9, 'pro, no status', false, 'pro', null, null, null),
  (11, 'pro, active', true, 'pro', null, 'active', null),
  (12, 'max, trialing', true, 'max', null, 'trialing', null),
  (13, 'local, past_due', true, 'local', null, 'past_due', null),
  (14, 'regional, active, ends tomorrow', true, 'regional', null, 'active', now() + interval '1 day'),
  (15, 'national, active', true, 'national', null, 'active', null),
  (16, 'team member with own pro plan', true, 'pro', gen_random_uuid(), 'active', null),
  (17, 'admin, no status', true, 'admin', null, null, null),
  (18, 'Enterprise owner, trialing, ends tomorrow', true, 'team', null, 'trialing', now() + interval '1 day'),
  (19, 'Enterprise owner, cancel date passed', false, 'team', null, 'active', now() - interval '1 minute'),
  (20, 'Enterprise owner, canceled', false, 'team', null, 'canceled', null);
insert into proof.account (n, label, allowed, has_profile) values (10, 'signed in, no profile row', false, false);

-- Members: each joins the team of the owner account given by its number.
create table proof.member (n int, owner_n int, label text, allowed boolean, tier text, status text);
insert into proof.member values
  (30, 6, 'free member, Enterprise owner active', true, 'free', 'inactive'),
  (31, 18, 'free member, Enterprise owner trialing', true, 'free', 'inactive'),
  (32, 6, 'member with no tier, Enterprise owner active', true, null, null),
  (33, 6, 'member with an ended pro plan, Enterprise owner active', true, 'pro', 'canceled'),
  (34, 6, 'newsletter_advocate, Enterprise owner active', false, 'newsletter_advocate', 'active'),
  (35, 6, 'advocate, Enterprise owner active', false, ' Advocate ', 'active'),
  (36, 19, 'free member, Enterprise owner expired', false, 'free', 'inactive'),
  (37, 20, 'free member, Enterprise owner canceled', false, 'free', 'inactive'),
  (38, 17, 'free member, owner is admin', false, 'free', 'inactive'),
  (39, 11, 'free member, owner has pro', false, 'free', 'inactive'),
  (40, 12, 'free member, owner has max', false, 'free', 'inactive'),
  (41, 15, 'free member, owner has national', false, 'free', 'inactive'),
  (42, 1, 'free member, owner is free', false, 'free', 'inactive'),
  (43, 19, 'member with own max plan, Enterprise owner expired', true, 'max', 'active');
insert into public.teams (name, owner_id)
  select 'Team ' || n, uid::text from proof.account where n in (select owner_n from proof.member);
insert into proof.account (n, label, allowed, tier, team, status)
  select m.n, m.label, m.allowed, m.tier, t.id, m.status
  from proof.member m
  join proof.account o on o.n = m.owner_n
  join public.teams t on t.owner_id = o.uid::text;
-- Owners carry the team id too, as the Stripe webhook writes it.
update proof.account a set team = t.id from public.teams t where t.owner_id = a.uid::text;

insert into public.profiles (user_id, tier, team_id, subscription_status, subscription_cancel_at)
  select uid::text, tier, team, status, cancel_at from proof.account where has_profile;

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

begin; call proof.measure('first rule'); commit;

\ir ../migrations/20261223200000_enterprise_lead_access.sql

begin; call proof.measure('after'); commit;

\echo '== rows each account can read (-1 = permission denied)'
select phase, label, allowed, food, view_, evidence, photos, occurrences, classes, staging, retail_photos
from proof.result where phase = 'after' order by n;

\echo '== accounts whose access the Enterprise migration changes (all must gain)'
select a.n, a.label, f.food as first_rule, a.food as after
from proof.result a join proof.result f on f.n = a.n and f.phase = 'first rule'
where a.phase = 'after' and a.food <> f.food order by 1;

do $$
declare bad text;
begin
  select string_agg(label, ', ') into bad from proof.result where phase = 'after' and (
    (allowed and (food, view_, evidence, photos, occurrences, classes) is distinct from (20000, 20000, 100, 100, 100, 100))
    or (not allowed and greatest(food, view_, evidence, photos, occurrences, classes) > 0)
    or greatest(staging, retail_photos) > 0);
  if bad is not null then raise exception 'wrong rows for: %', bad; end if;
end $$;

\set account 11
\echo '== a plan holder: one map query; the plan function is InitPlan 1, loops=1'
begin;
select set_config('request.jwt.claims', json_build_object('sub', uid)::text, true) as ignore from proof.account where n = :account \gset
set local role authenticated;
explain (analyze, costs off, timing off, summary off) select id, restaurant_name from public.restaurants_prod where display_eligible and zip_code like '%99912%' order by id limit 1000;
rollback;

\set account 30
\echo '== an Enterprise member: the same, InitPlan 1, loops=1'
begin;
select set_config('request.jwt.claims', json_build_object('sub', uid)::text, true) as ignore from proof.account where n = :account \gset
set local role authenticated;
explain (analyze, costs off, timing off, summary off) select id, restaurant_name from public.restaurants_prod where display_eligible and zip_code like '%99912%' order by id limit 1000;
rollback;

-- Which user edits of the ZIP columns reach the row. Account 13 is a Local plan.
create table proof.zip_write (phase text, action text, zipcodes text[], total_zips text[], company_name text);
create procedure proof.try_zip_writes(p text) language plpgsql as $$
declare
  me text := (select uid::text from proof.account where n = 13);
  fresh text := gen_random_uuid()::text;
begin
  -- The website's own save.
  update public.profiles set zipcodes = '{90001}', total_zips = '{90001}', company_name = 'Old' where user_id = me;

  perform set_config('request.jwt.claims', json_build_object('sub', me, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.profiles set zipcodes = '{02108}', total_zips = '{}', company_name = 'New' where user_id = me;
  reset role;
  insert into proof.zip_write select p, 'user updates the row', zipcodes, total_zips, company_name from public.profiles where user_id = me;

  set local role authenticated;
  insert into public.profiles (user_id, zipcodes, total_zips, company_name) values (me, '{60601}', '{}', 'Upsert')
    on conflict (user_id) do update set zipcodes = excluded.zipcodes, total_zips = excluded.total_zips, company_name = excluded.company_name;
  reset role;
  insert into proof.zip_write select p, 'user upserts the row', zipcodes, total_zips, company_name from public.profiles where user_id = me;

  perform set_config('request.jwt.claims', json_build_object('sub', fresh, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.profiles (user_id, zipcodes, total_zips, company_name) values (fresh, '{02108}', '{02108}', 'First');
  reset role;
  insert into proof.zip_write select p, 'user inserts a new row', zipcodes, total_zips, company_name from public.profiles where user_id = fresh;

  set local role service_role;
  update public.profiles set zipcodes = '{90002}', total_zips = '{90001,90002}' where user_id = me;
  reset role;
  insert into proof.zip_write select p, 'website saves ZIPs', zipcodes, total_zips, company_name from public.profiles where user_id = me;
  delete from public.profiles where user_id = fresh;
end $$;

begin; call proof.try_zip_writes('before'); commit;

\ir ../migrations/20261223210000_server_only_lead_reads.sql

begin; call proof.measure('server only'); commit;
begin; call proof.try_zip_writes('server only'); commit;

\echo '== server-only migration: rows each account can read (-1 = permission denied)'
select s.label, a.food as food_before, s.food, s.view_, s.evidence, s.photos, s.occurrences, s.classes
from proof.result s join proof.result a on a.n = s.n and a.phase = 'after'
where s.phase = 'server only' order by s.n;

\echo '== ZIP columns after each write'
select * from proof.zip_write order by action, phase;

do $$
declare bad text;
begin
  select string_agg(label, ', ') into bad from proof.result
  where phase = 'server only' and (food, view_, evidence, photos, occurrences, classes) is distinct from (-1, -1, -1, -1, -1, -1);
  if bad is not null then raise exception 'users still read leads: %', bad; end if;

  select string_agg(action, ', ') into bad from proof.zip_write w
  where phase = 'server only' and (zipcodes, total_zips, company_name) is distinct from (
    case action when 'user inserts a new row' then '{}' when 'website saves ZIPs' then '{90002}' else '{90001}' end::text[],
    case action when 'user inserts a new row' then '{}' when 'website saves ZIPs' then '{90001,90002}' else '{90001}' end::text[],
    case action when 'user updates the row' then 'New' when 'user inserts a new row' then 'First' else 'Upsert' end);
  if bad is not null then raise exception 'wrong ZIP columns after: %', bad; end if;
end $$;

\echo '== check after the migrations (must be empty)'
\ir ../checks/lead_access_policies.sql
select :ROW_COUNT = 0 as clean \gset
\if :clean
\else
  do $$ begin raise exception 'the check lists problems'; end $$;
\endif

\echo '== a user cannot write; nobody can ask about another user; service role reads all'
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
