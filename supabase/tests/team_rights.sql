-- Proof for 20261223220000_team_rights.sql. Local, throwaway Postgres 17 only:
--   psql -h <socket dir> -U postgres -d <new empty database> -f supabase/tests/team_rights.sql
-- Builds the tables with the policies and grants prod had on 2026-12-23, prints
-- what each account can do before and after, and stops on the first wrong answer.
\set ON_ERROR_STOP on
\pset footer off
set client_min_messages = warning;

-- Roles belong to the server, so an earlier test may have made them.
do $$
begin
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
exception when duplicate_object then null;
end $$;

create extension dblink;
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
  id bigserial primary key, user_id text not null unique, email text, tier text default 'free', team_id uuid
);
create table public.teams (
  id uuid primary key default gen_random_uuid(), name text not null default 'My Team', owner_id text not null,
  seat_count integer not null default 5 check (seat_count >= 1 and seat_count <= 99),
  stripe_subscription_id text unique, stripe_customer_id text
);
create table public.user_contact_enrichments (
  id bigserial primary key, user_id uuid not null, restaurant_id text not null, person_name text not null,
  created_at timestamptz not null default now(), unique (user_id, restaurant_id, person_name)
);
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.user_contact_enrichments enable row level security;

create policy select_own_profile on public.profiles for select to authenticated using (auth.uid()::text = user_id);
create policy "Owners can update their teams" on public.teams for update using (owner_id = auth.uid()::text);
create policy "Users can view teams they own or belong to" on public.teams for select using (
  owner_id = auth.uid()::text
  or id in (select profiles.team_id from public.profiles where profiles.user_id = auth.uid()::text)
);
create policy "Users can insert own enrichments" on public.user_contact_enrichments for insert with check (auth.uid() = user_id);
create policy "Users can read own enrichments" on public.user_contact_enrichments for select using (auth.uid() = user_id);

create function public.get_monthly_enrichment_count(p_user_id uuid) returns integer
language sql stable security definer as $$
  SELECT COUNT(*)::INTEGER
  FROM user_contact_enrichments
  WHERE user_id = p_user_id
    AND created_at >= date_trunc('month', now() AT TIME ZONE 'UTC');
$$;

-- Prod also counts from inside a trigger that runs as the table owner.
create table public.usage_alert (user_id uuid, seen integer);
create function public.notify_enrichment_usage_threshold() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into usage_alert values (new.user_id, get_monthly_enrichment_count(new.user_id));
  return new;
end $$;
create trigger notify_enrichment_usage_threshold after insert on public.user_contact_enrichments
  for each row execute function public.notify_enrichment_usage_threshold();

grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
revoke all on public.usage_alert from anon, authenticated;

-- A team of 2 paid seats: the owner takes none, one member, one seat free.
create schema proof;
create table proof.who (n int, label text, uid uuid default gen_random_uuid(), role text);
insert into proof.who (n, label, role) values
  (1, 'team owner', 'authenticated'), (2, 'team member', 'authenticated'), (3, 'signed in, no team', 'authenticated'),
  (5, 'website server', 'service_role'), (11, 'joins first', null), (12, 'joins second', null);
insert into proof.who values (4, 'signed out', null, 'anon');
insert into public.teams (owner_id, seat_count) select uid::text, 2 from proof.who where n = 1;
insert into public.profiles (user_id, team_id)
  select uid::text, case when n in (1, 2) then (select id from public.teams) end from proof.who where n in (1, 2, 3, 11, 12);
-- "victim" is the account whose count other people ask for.
insert into public.user_contact_enrichments (user_id, restaurant_id, person_name)
  select uid, 'lead-' || g, 'Person' from proof.who, generate_series(1, 2) g where n = 12 or (n = 2 and g = 1);

create table proof.result (phase text, n int, label text, raise_seats text, unlock_for_free text,
  own_count text, other_count text, reads_team text);

-- Runs one statement as the current role and undoes it.
create function proof.try(q text) returns text language plpgsql as $$
declare v text;
begin
  begin
    execute q into v;
    raise exception 'undo' using errcode = 'P0UND', detail = coalesce(v, 'nothing');
  exception
    when sqlstate 'P0UND' then get stacked diagnostics v = pg_exception_detail; return v;
    when insufficient_privilege then return 'refused';
  end;
end $$;
grant usage on schema proof to public;

create procedure proof.measure(p text) language plpgsql as $$
declare a record; r text[]; team uuid := (select id from public.teams);
  victim uuid := (select uid from proof.who where n = 12);
begin
  for a in select * from proof.who where n < 10 order by n loop
    perform set_config('request.jwt.claims', coalesce(json_build_object('sub', a.uid)::text, ''), true);
    execute format('set local role %I', a.role);
    r := array[
      proof.try(format('update public.teams set seat_count = 99 where id = %L returning seat_count', team)),
      proof.try(format('insert into public.user_contact_enrichments (user_id, restaurant_id, person_name) values (%L, ''x'', ''y'') returning ''written''', coalesce(a.uid, victim))),
      proof.try(format('select public.get_monthly_enrichment_count(%L)', a.uid)),
      proof.try(format('select public.get_monthly_enrichment_count(%L)', victim)),
      proof.try('select count(*) from public.teams')
    ];
    reset role;
    insert into proof.result values (p, a.n, a.label, r[1], r[2], r[3], r[4], r[5]);
  end loop;
end $$;

call proof.measure('before');

-- How teams/join worked: count, then write. Two people at the same time both see a free seat.
create function proof.connect(c text) returns text language sql as $$
  select public.dblink_connect(c, format('host=%s port=%s dbname=%s user=%s',
    split_part(current_setting('unix_socket_directories'), ',', 1), current_setting('port'), current_database(), current_user))
$$;
select proof.connect('a'), proof.connect('b') \g /dev/null
select uid as first_uid from proof.who where n = 11 \gset
select uid as second_uid from proof.who where n = 12 \gset
select id as team from public.teams \gset
create table proof.joins (phase text, first_person text, second_person text, second_waited boolean, members int, paid_seats int);

select count(*) < 2 as a_sees_free from dblink('a', format('select user_id from public.profiles where team_id = %L and user_id <> (select owner_id from public.teams)', :'team')) t(u text) \gset
select count(*) < 2 as b_sees_free from dblink('b', format('select user_id from public.profiles where team_id = %L and user_id <> (select owner_id from public.teams)', :'team')) t(u text) \gset
update public.profiles set team_id = :'team' where (user_id = :'first_uid' and :'a_sees_free') or (user_id = :'second_uid' and :'b_sees_free');
insert into proof.joins select 'before', 'joined', 'joined', false, count(p.*), t.seat_count
  from public.teams t join public.profiles p on p.team_id = t.id and p.user_id <> t.owner_id group by t.seat_count;
update public.profiles set team_id = null where user_id in (:'first_uid', :'second_uid');

\ir ../migrations/20261223220000_team_rights.sql

call proof.measure('after');

-- The first join holds the seat and has not committed when the second one arrives.
select dblink_exec('a', 'set role service_role'), dblink_exec('b', 'set role service_role') \g /dev/null
select dblink_exec('a', 'begin') \g /dev/null
select r as first_result from dblink('a', format('select public.join_team(%L, %L, null)', :'team', :'first_uid')) t(r text) \gset
select dblink_send_query('b', format('select public.join_team(%L, %L, null)', :'team', :'second_uid')) \g /dev/null
select pg_sleep(0.5) \g /dev/null
select dblink_is_busy('b') = 1 as waited \gset
select dblink_exec('a', 'commit') \g /dev/null
select r as second_result from dblink_get_result('b') t(r text) \gset
insert into proof.joins select 'after', :'first_result', :'second_result', :'waited', count(p.*), t.seat_count
  from public.teams t join public.profiles p on p.team_id = t.id and p.user_id <> t.owner_id group by t.seat_count;

\echo
\echo '== What each account can do through the database API'
select phase, label, raise_seats, unlock_for_free, own_count, other_count, reads_team
from proof.result order by n, phase desc;
\echo '== Two people join at the same time, one seat is free'
select * from proof.joins order by phase desc;

-- Every other answer of join_team, as the website server.
set role service_role;
create temp table answer as
select
  public.join_team(gen_random_uuid(), 'nobody', null) as no_such_team,
  public.join_team(:'team', :'second_uid', null) as full_team;
update public.teams set seat_count = 3 where id = :'team';
insert into public.user_contact_enrichments (user_id, restaurant_id, person_name) values (:'first_uid', 'z', 'z');
create temp table answer2 as
select
  public.join_team(:'team', :'first_uid', null) as already_in,
  public.join_team(:'team', '00000000-0000-4000-8000-000000000001', 'new@example.com') as no_profile_yet;
reset role;

do $$
declare bad text;
begin
  select string_agg(format('%s / %s', phase, label), ', ') into bad from proof.result
  where phase = 'after' and array[raise_seats, unlock_for_free, own_count, other_count, reads_team] is distinct from (case n
    when 1 then array['refused', 'refused', '0', '0', '1']
    when 2 then array['refused', 'refused', '1', '0', '1']
    when 3 then array['refused', 'refused', '0', '0', '0']
    when 4 then array['refused', 'refused', 'refused', 'refused', '0']
    when 5 then array['99', 'written', '0', '2', '1'] end);
  if bad is not null then raise exception 'wrong rights: %', bad; end if;

  if (select array[raise_seats, unlock_for_free, other_count] from proof.result where phase = 'before' and n = 1) is distinct from array['99', 'written', '2']
    or (select other_count from proof.result where phase = 'before' and n = 4) is distinct from '2'
    or (select members from proof.joins where phase = 'before') <> 3 then
    raise exception 'the test no longer shows the holes that prod had';
  end if;

  if not exists (select 1 from proof.joins where phase = 'after' and first_person = 'joined' and second_person = 'team_full'
    and second_waited and members = 2) then raise exception 'two joins passed the last seat'; end if;
  if (select array[no_such_team, full_team] from answer) is distinct from array['team_not_found', 'team_full']
    or (select array[already_in, no_profile_yet] from answer2) is distinct from array['already_in_team', 'joined']
    or not exists (select 1 from public.profiles where email = 'new@example.com' and team_id is not null) then
    raise exception 'join_team gave a wrong answer';
  end if;
  if has_function_privilege('anon', 'public.join_team(uuid, text, text)', 'execute')
    or has_function_privilege('authenticated', 'public.join_team(uuid, text, text)', 'execute') then
    raise exception 'users can call join_team';
  end if;
  if (select seen from public.usage_alert order by seen desc limit 1) < 1 then raise exception 'the usage alert lost its count'; end if;
end $$;

-- The live check: no rows after the migration, rows for each hole put back.
create temp table problems (problem text, object text);
\set check `cat supabase/checks/user_write_rights.sql 2>/dev/null || cat ../checks/user_write_rights.sql`
insert into problems :check
do $$ begin
  if exists (select 1 from problems) then raise exception 'the live check reports: %', (select string_agg(problem || ' ' || object, '; ') from problems); end if;
end $$;
create policy "Owners can update their teams" on public.teams for update using (owner_id = auth.uid()::text);
grant update on public.teams to authenticated;
alter function public.get_monthly_enrichment_count(uuid) security definer;
grant execute on function public.join_team(uuid, text, text) to authenticated;
insert into problems :check
do $$ begin
  if (select count(*) from problems) <> 3 then raise exception 'the live check misses a hole'; end if;
end $$;
\echo 'team rights: all checks passed'
