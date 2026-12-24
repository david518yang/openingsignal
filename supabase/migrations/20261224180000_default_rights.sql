-- DAVID-GATED. Apply only AFTER the website of the same PR is live. The old
-- website saves survey answers, notification choices and lookup logs with the
-- user's token: with this file those saves fail.
--
-- Rule: signed-out visitors (anon) reach nothing in schema public. Signed-in
-- users (authenticated) hold only the rights granted below, and row policies
-- limit those to their own rows. The website, the admin map and the pipeline do
-- everything else with the service role.
--
-- A NEW TABLE OR FUNCTION IS CLOSED BY DEFAULT. service_role still gets its
-- rights by default. If the browser must read a new table, its migration grants
-- the right, adds a row policy, and adds the right to public_rights_problems().
-- A function used in a row policy needs an EXECUTE grant too; a trigger function
-- does not.
--
-- Locks: catalog changes only, no table scan. If it fails with "lock timeout" or
-- "tuple concurrently updated", nothing changed: run it again.
begin;

set local lock_timeout = '2s';
set local statement_timeout = '30s';

-- 1. Close every table, view, sequence and function to users.
revoke all on all tables in schema public from public, anon, authenticated;
revoke all on all sequences in schema public from public, anon, authenticated;

-- Extension functions (vector) belong to supabase_admin and only do math.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and not exists (
        select 1 from pg_depend d
        where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'
      )
  loop
    execute format('revoke all on routine %s from public, anon, authenticated', f);
  end loop;
end $$;

-- 2. Give back what the website uses with the user's token.
grant select on
  public.profiles, -- also Realtime, which needs the right on the whole table
  public.teams,
  public.territory_jobs,
  public.user_contact_enrichments
  to authenticated;

grant select, insert, update, delete on
  public.user_restaurant_pipeline,
  public.user_saved_restaurants
  to authenticated;

grant execute on function
  public.can_read_leads(),
  public.get_monthly_enrichment_count(uuid)
  to authenticated;

-- 3. The website now writes these with the service role.
drop policy if exists insert_own_profile on public.profiles;
drop policy if exists update_own_profile on public.profiles;
drop policy if exists "Users create own jobs" on public.territory_jobs;
drop policy if exists "Users can insert own contact enrichment api calls" on public.contact_enrichment_api_calls;

-- 4. New objects are closed by default. PostgreSQL itself lets everyone run a
-- new function; only the default without a schema can remove that.
alter default privileges for role postgres in schema public revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from public, anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from public, anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- 5. The view obeys the rights and row policies of the reader.
alter view public.page_links set (security_invoker = on);

-- 6. Fixed search path, equal to the one these functions run with today. Only
-- PL/pgSQL: on an SQL function a fixed path stops inlining and can slow a query.
do $$
declare
  f regprocedure;
begin
  for f in
    select p.oid
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proconfig is null
      and p.proname in (
        '_signal_from_business_license', '_signal_from_mapped', '_signal_from_sos',
        '_signal_seattle_date', '_signal_seattle_value',
        'lead_photos_set_updated_at', 'lead_qa_decisions_append_only',
        'load_restaurant_evidence_from_staging', 'newsletter_drafts_set_updated_at',
        'refresh_restaurant_latest_official_filing', 'refresh_restaurant_signals',
        'reject_snapshot_mutation', 'restaurant_evidence_extract_identity', 'set_updated_at',
        'sync_compact_lead_json', 'sync_lead_photo_to_prod',
        'sync_restaurant_signal_from_evidence', 'sync_retail_evidence_row_to_prod',
        'upsert_retail_evidence_if_changed'
      )
  loop
    execute format('alter function %s set search_path = public, extensions', f);
  end loop;
end $$;

-- 7. The check: one row per problem, no rows = good. A function, so that a
-- nightly job can call it with the service role.
create or replace function public.public_rights_problems()
returns table (problem text, object text)
language sql stable
set search_path = ''
as $$
  with allowed (name, privilege) as (
    values
      ('profiles', 'SELECT'), ('teams', 'SELECT'), ('territory_jobs', 'SELECT'), ('user_contact_enrichments', 'SELECT'),
      ('user_restaurant_pipeline', 'SELECT'), ('user_restaurant_pipeline', 'INSERT'),
      ('user_restaurant_pipeline', 'UPDATE'), ('user_restaurant_pipeline', 'DELETE'),
      ('user_saved_restaurants', 'SELECT'), ('user_saved_restaurants', 'INSERT'),
      ('user_saved_restaurants', 'UPDATE'), ('user_saved_restaurants', 'DELETE'),
      ('can_read_leads()', 'EXECUTE'), ('get_monthly_enrichment_count(uuid)', 'EXECUTE')
  ),
  -- 0 is PUBLIC: every role.
  users (oid, role) as (
    select 0::oid, 'everyone'
    union all
    select r.oid, r.rolname::text from pg_catalog.pg_roles r where r.rolname in ('anon', 'authenticated')
  ),
  held as (
    select c.relname::text as name, a.privilege_type as privilege, a.grantee
    from pg_catalog.pg_class c, pg_catalog.aclexplode(c.relacl) a
    where c.relnamespace = 'public'::regnamespace
    union all
    select c.relname || '.' || t.attname, a.privilege_type, a.grantee
    from pg_catalog.pg_attribute t
    join pg_catalog.pg_class c on c.oid = t.attrelid, pg_catalog.aclexplode(t.attacl) a
    where c.relnamespace = 'public'::regnamespace
    union all
    select p.proname || '(' || pg_catalog.oidvectortypes(p.proargtypes) || ')', a.privilege_type, a.grantee
    from pg_catalog.pg_proc p,
      pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) a
    where p.pronamespace = 'public'::regnamespace
      and not exists (
        select 1 from pg_catalog.pg_depend d
        where d.classid = 'pg_catalog.pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e'
      )
  )
  select 'users hold a right that the website does not use', u.role || ' ' || h.privilege || ' ' || h.name
  from held h
  join users u on u.oid = h.grantee
  where u.role <> 'authenticated'
    or not exists (
      select 1 from allowed w
      where w.privilege = h.privilege and w.name = h.name
    )

  union all
  select 'the website needs this right and does not have it', w.privilege || ' ' || w.name
  from allowed w
  where not case w.privilege
    when 'EXECUTE' then coalesce(pg_catalog.has_function_privilege('authenticated', pg_catalog.to_regprocedure('public.' || w.name), 'EXECUTE'), false)
    else coalesce(pg_catalog.has_table_privilege('authenticated', pg_catalog.to_regclass('public.' || w.name), w.privilege), false)
  end

  union all
  select 'users can reach a table without row security', c.relname::text
  from pg_catalog.pg_class c
  join allowed w on w.name = c.relname and w.privilege = 'SELECT'
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity

  -- supabase_admin has open defaults too. Only Supabase can change them, and we
  -- make no objects as that role; an object it makes shows up above.
  union all
  select 'a new object would be open to users', u.role || ' ' || a.privilege_type || ' ' || d.defaclobjtype::text
  from pg_catalog.pg_default_acl d, pg_catalog.aclexplode(d.defaclacl) a, users u
  where u.oid = a.grantee
    and d.defaclrole = 'postgres'::regrole
    and d.defaclnamespace in (0::oid, 'public'::regnamespace::oid)

  union all
  select 'a new function would be open to users', 'default rights of postgres'
  where not exists (
    select 1 from pg_catalog.pg_default_acl d
    where d.defaclrole = 'postgres'::regrole and d.defaclnamespace = 0 and d.defaclobjtype = 'f'
  )

  -- Files are read by public link or by the service role; no user lists them.
  union all
  select 'users can reach stored files by policy', p.tablename || ': ' || p.policyname
  from pg_catalog.pg_policies p
  where p.schemaname = 'storage'

  order by 1, 2;
$$;

grant execute on function public.public_rights_problems() to service_role;

-- 8. Stop, and change nothing, if the result is not the one above.
do $$
declare
  found text;
begin
  select string_agg(problem || ': ' || object, '; ') into found from public.public_rights_problems();
  if found is not null then
    raise exception 'rights are not as planned: %', left(found, 1500);
  end if;
end $$;

commit;
