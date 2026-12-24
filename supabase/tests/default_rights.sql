-- Proof for 20261224180000_default_rights.sql. Local, throwaway Postgres 17 only:
--   psql -h <socket dir> -U postgres -d <new empty database> -f supabase/tests/default_rights.sql
-- Builds the user tables with the policies and default rights prod had on
-- 2026-12-23, prints what each account can do before and after, and stops on the
-- first wrong answer.
\set ON_ERROR_STOP on
\pset footer off
set client_min_messages = warning;

-- Roles belong to the server, so an earlier test may have made them.
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role', 'supabase_auth_admin'] loop
    if to_regrole(r) is null then execute format('create role %I nologin', r); end if;
  end loop;
  alter role service_role bypassrls;
end $$;

create schema auth;
create schema extensions;
grant usage on schema auth, extensions, public to anon, authenticated, service_role, supabase_auth_admin;

-- Prod's default rights, so every object below starts as open as on prod.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;

create table public.profiles (
  id bigserial primary key, user_id text not null unique, email text, tier text not null default 'free',
  team_id uuid, updated_at timestamptz
);
create table public.teams (id uuid primary key default gen_random_uuid(), owner_id text not null);
create table public.user_contact_enrichments (id bigserial primary key, user_id uuid not null, created_at timestamptz not null default now());
create table public.territory_jobs (id uuid primary key default gen_random_uuid(), user_id uuid not null);
create table public.contact_enrichment_api_calls (id bigserial primary key, user_id uuid);
create table public.user_saved_restaurants (user_id uuid, restaurant_id text, primary key (user_id, restaurant_id));
create table public.user_restaurant_pipeline (user_id uuid, restaurant_id text, pipeline_stage text, primary key (user_id, restaurant_id));
-- Two tables that no user needs, one of them read through a view.
create table public.links (id serial primary key, from_page_id int, to_page_id int);
create table public.prospects (id serial primary key, email text);
create view public.page_links as select id, from_page_id, to_page_id from public.links;

do $$
declare t text;
begin
  for t in select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy select_own_profile on public.profiles for select to authenticated using (auth.uid()::text = user_id);
create policy insert_own_profile on public.profiles for insert to authenticated with check (auth.uid()::text = user_id);
create policy update_own_profile on public.profiles for update to authenticated using (auth.uid()::text = user_id);
create policy "Users can view teams they own or belong to" on public.teams for select using (
  owner_id = auth.uid()::text
  or id in (select profiles.team_id from public.profiles where profiles.user_id = auth.uid()::text)
);
create policy "Users can read own enrichments" on public.user_contact_enrichments for select using (auth.uid() = user_id);
create policy "Users see own jobs" on public.territory_jobs for select to authenticated using (auth.uid() = user_id);
create policy "Users create own jobs" on public.territory_jobs for insert to authenticated with check (auth.uid() = user_id);
create policy "Users can insert own contact enrichment api calls" on public.contact_enrichment_api_calls for insert with check (auth.uid() = user_id);
create policy s1 on public.user_saved_restaurants for select using (auth.uid() = user_id);
create policy s2 on public.user_saved_restaurants for insert with check (auth.uid() = user_id);
create policy s3 on public.user_saved_restaurants for update using (auth.uid() = user_id);
create policy s4 on public.user_saved_restaurants for delete using (auth.uid() = user_id);
create policy p1 on public.user_restaurant_pipeline for select using (auth.uid() = user_id);
create policy p2 on public.user_restaurant_pipeline for insert with check (auth.uid() = user_id);
create policy p3 on public.user_restaurant_pipeline for update using (auth.uid() = user_id);
create policy p4 on public.user_restaurant_pipeline for delete using (auth.uid() = user_id);

create function public.can_read_leads() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles me where me.user_id = auth.uid()::text and (me.tier <> 'free' or me.team_id is not null))
$$;
create function public.get_monthly_enrichment_count(p_user_id uuid) returns integer language sql stable set search_path = public as $$
  select count(*)::integer from user_contact_enrichments where user_id = p_user_id
$$;
revoke all on function public.can_read_leads(), public.get_monthly_enrichment_count(uuid) from public, anon;
-- Prod has more trigger functions like this one; they must still run when no user may call them.
create function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger set_updated_at before insert or update on public.profiles for each row execute function public.set_updated_at();
create function public.refresh_restaurant_signals(uuid) returns void language plpgsql as $$ begin end $$;
-- The sign-up path: Auth writes its own table and a trigger of ours runs.
create table auth.users (id uuid primary key);
grant insert, select on auth.users to supabase_auth_admin;
create function public.reject_oauth_user_insert() returns trigger language plpgsql security definer set search_path = public as $$ begin return new; end $$;
create trigger reject_oauth_user_insert before insert on auth.users for each row execute function public.reject_oauth_user_insert();

create schema proof;
grant usage on schema proof to public;
create table proof.who (n int, label text, uid uuid default gen_random_uuid(), role text);
insert into proof.who (n, label, role) values
  (2, 'free user', 'authenticated'), (3, 'plan holder', 'authenticated'), (4, 'team member', 'authenticated'), (5, 'website server', 'service_role');
insert into proof.who values (1, 'signed out', null, 'anon');
insert into public.teams (owner_id) select uid::text from proof.who where n = 3;
insert into public.profiles (user_id, email, tier, team_id)
  select uid::text, 'user' || n || '@example.com', case n when 3 then 'team' else 'free' end, case n when 4 then (select id from public.teams) end
  from proof.who where n in (2, 3, 4);
insert into public.user_contact_enrichments (user_id) select uid from proof.who where n in (2, 3, 4);
insert into public.territory_jobs (user_id) select uid from proof.who where n in (2, 3, 4);
insert into public.user_saved_restaurants select uid, 'old' from proof.who where n in (2, 3, 4);
insert into public.links (from_page_id, to_page_id) values (1, 2);
insert into public.prospects (email) values ('lead@example.com');

-- Runs one statement as the current role and undoes it.
create function proof.try(q text) returns text language plpgsql as $$
declare v text;
begin
  begin
    if q like 'truncate%' then execute q; v := 'ok'; else execute q into v; end if;
    raise exception 'undo' using errcode = 'P0UND', detail = coalesce(v, 'no row');
  exception
    when sqlstate 'P0UND' then get stacked diagnostics v = pg_exception_detail; return v;
    when insufficient_privilege then return 'refused';
  end;
end $$;

-- "%1$s" is the user's own id. want: signed out, the three users, the server.
create table proof.act (k int generated always as identity, act text, q text, want text[]);
insert into proof.act (act, q, want) values
  -- What the website does with the user's token. Unchanged for users.
  ('read own profile', 'select count(*) from public.profiles', '{refused,1,1,1,3}'),
  ('read own team', 'select count(*) from public.teams', '{refused,0,1,1,1}'),
  ('read own unlocks', 'select count(*) from public.user_contact_enrichments', '{refused,1,1,1,3}'),
  ('read own jobs', 'select count(*) from public.territory_jobs', '{refused,1,1,1,3}'),
  ('save a lead', 'insert into public.user_saved_restaurants values (%1$L, ''new'') returning ''ok''', '{refused,ok,ok,ok,ok}'),
  ('remove a saved lead', 'delete from public.user_saved_restaurants where user_id = %1$L and restaurant_id = ''old'' returning ''ok''', '{refused,ok,ok,ok,ok}'),
  ('set a pipeline stage', 'insert into public.user_restaurant_pipeline values (%1$L, ''a'', ''won'') on conflict (user_id, restaurant_id) do update set pipeline_stage = ''won'' returning ''ok''', '{refused,ok,ok,ok,ok}'),
  ('ask: may I read leads', 'select public.can_read_leads()', '{refused,false,true,true,false}'),
  ('ask: my unlock count', 'select public.get_monthly_enrichment_count(%1$L)', '{refused,1,1,1,0}'),
  -- What nobody but the server needs.
  ('change the mail address', 'update public.profiles set email = ''x'' where user_id = %1$L or current_user = ''service_role'' returning ''ok''', '{refused,refused,refused,refused,ok}'),
  ('write a lookup log', 'insert into public.contact_enrichment_api_calls (user_id) values (%1$L) returning ''ok''', '{refused,refused,refused,refused,ok}'),
  ('add a job', 'insert into public.territory_jobs (user_id) values (coalesce(%1$L, gen_random_uuid())) returning ''ok''', '{refused,refused,refused,refused,ok}'),
  ('read a closed table', 'select count(*) from public.prospects', '{refused,refused,refused,refused,1}'),
  ('empty a closed table', 'truncate public.prospects', '{refused,refused,refused,refused,ok}'),
  ('empty the profiles', 'truncate public.profiles', '{refused,refused,refused,refused,ok}'),
  ('read the page_links view', 'select count(*) from public.page_links', '{refused,refused,refused,refused,1}'),
  ('call another function', 'select ''ok'' from public.refresh_restaurant_signals(gen_random_uuid())', '{refused,refused,refused,refused,ok}'),
  ('move a sequence', 'select nextval(''public.prospects_id_seq'') > 0', '{refused,refused,refused,refused,true}');

create table proof.result (phase text, k int, n int, got text);

create procedure proof.measure(p text) language plpgsql as $$
declare w record; a record; v text;
begin
  for w in select * from proof.who order by n loop
    for a in select * from proof.act order by k loop
      perform set_config('request.jwt.claims', coalesce(json_build_object('sub', w.uid)::text, ''), true);
      execute format('set local role %I', w.role);
      v := proof.try(format(a.q, w.uid));
      reset role;
      insert into proof.result values (p, a.k, w.n, v);
    end loop;
  end loop;
end $$;

insert into public.user_saved_restaurants select uid, 'old' from proof.who where n = 5;
grant select on proof.who to service_role;

call proof.measure('before');

\ir ../migrations/20261224180000_default_rights.sql
-- It must be safe to run twice.
\ir ../migrations/20261224180000_default_rights.sql

call proof.measure('after');

create view proof.shown as
select r.phase, a.act,
  max(got) filter (where n = 1) as signed_out, max(got) filter (where n = 2) as free_user,
  max(got) filter (where n = 3) as plan_holder, max(got) filter (where n = 4) as team_member,
  max(got) filter (where n = 5) as website_server, a.want, a.k
from proof.result r join proof.act a using (k) group by r.phase, a.act, a.want, a.k;

\echo '== Before'
select act, signed_out, free_user, plan_holder, team_member, website_server from proof.shown where phase = 'before' order by k;
\echo '== After'
select act, signed_out, free_user, plan_holder, team_member, website_server from proof.shown where phase = 'after' order by k;

do $$
declare bad text;
begin
  select string_agg(act, ', ') into bad from proof.shown
  where phase = 'after' and array[signed_out, free_user, plan_holder, team_member, website_server] is distinct from want;
  if bad is not null then raise exception 'wrong rights after: %', bad; end if;

  -- The website's own calls answer the same before and after, for users and for the server.
  select string_agg(b.act, ', ') into bad from proof.shown b join proof.shown a on a.k = b.k and a.phase = 'after'
  where b.phase = 'before' and ((b.k <= 9 and (b.free_user, b.plan_holder, b.team_member) is distinct from (a.free_user, a.plan_holder, a.team_member))
    or b.website_server is distinct from a.website_server);
  if bad is not null then raise exception 'the website lost: %', bad; end if;

  if (select count(*) from proof.shown where phase = 'before' and signed_out = 'ok' and act like 'empty%') <> 2 then
    raise exception 'the test no longer shows the open rights that prod had';
  end if;
end $$;

-- New objects: closed to users, open to the server.
create table public.new_table (id bigserial primary key);
create function public.new_function() returns int language sql as 'select 1';
do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if (has_table_privilege(r, 'public.new_table', 'select, insert, update, delete, truncate, references, trigger, maintain')
      or has_function_privilege(r, 'public.new_function()', 'execute')
      or has_sequence_privilege(r, 'public.new_table_id_seq', 'usage, select, update')) <> (r = 'service_role') then
      raise exception 'a new object has wrong rights for %', r;
    end if;
  end loop;
  if exists (select 1 from public.public_rights_problems()) then raise exception 'the check reports a closed new object'; end if;
end $$;

-- Triggers still run: for a new account, and for a profile the server saves.
set role supabase_auth_admin;
insert into auth.users values (gen_random_uuid());
reset role;
set role service_role;
update public.profiles set email = 'new@example.com' where tier = 'team';
reset role;

-- The check sees each kind of mistake.
create procedure proof.must_report(change text, part text) language plpgsql as $$
begin
  begin
    execute change;
    if not exists (select 1 from public.public_rights_problems() where problem || ' ' || object like '%' || part || '%') then
      raise exception 'the check misses: %', change;
    end if;
    raise exception 'undo' using errcode = 'P0UND';
  exception when sqlstate 'P0UND' then null;
  end;
end $$;
call proof.must_report('grant select on public.prospects to anon', 'anon SELECT prospects');
call proof.must_report('grant select on public.profiles to anon', 'anon SELECT profiles');
call proof.must_report('grant update (email) on public.profiles to authenticated', 'authenticated UPDATE profiles.email');
call proof.must_report('grant truncate on public.profiles to authenticated', 'authenticated TRUNCATE profiles');
call proof.must_report('grant select on public.page_links to public', 'everyone SELECT page_links');
call proof.must_report('grant usage on sequence public.prospects_id_seq to authenticated', 'USAGE prospects_id_seq');
call proof.must_report('grant execute on function public.new_function() to public', 'everyone EXECUTE new_function()');
call proof.must_report('revoke select on public.teams from authenticated', 'does not have it SELECT teams');
call proof.must_report('drop function public.can_read_leads()', 'does not have it EXECUTE can_read_leads()');
call proof.must_report('alter table public.teams disable row level security', 'without row security teams');
call proof.must_report('alter default privileges in schema public grant select on tables to anon', 'new object would be open to users anon SELECT r');
call proof.must_report('alter default privileges grant execute on functions to public', 'default rights of postgres');

do $$ begin
  if has_function_privilege('authenticated', 'public.public_rights_problems()', 'execute') then raise exception 'users can call the check'; end if;
end $$;
set role service_role;
\ir ../checks/public_rights.sql
reset role;
\ir ../checks/user_write_rights.sql
\echo 'PASS'
