-- Read-only. Returns one row per problem; no rows = users reach lead data only
-- through the website. Run it against prod after
-- 20261223210000_server_only_lead_reads.sql, for example each night.
with lead_tables as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity, c.reloptions
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r', 'p', 'v', 'm')
    and c.relname ~ '^(restaurants|restaurant_evidence|restaurant_watchlist|retail_|lead_|killed_leads|synthesis_evidence|outbound_leads|contact_enrichment_results|prod_evidence)'
),
-- Tables whose rights the migration removed. Other lead tables may keep an old
-- grant: row security without a policy already returns no rows there.
closed (relname) as (
  values ('restaurants_prod'), ('restaurant_evidence_prod'), ('lead_photos_prod'),
    ('lead_photo_occurrences_prod'), ('lead_classifications'), ('restaurants_with_latest_filing')
),
gate as (
  select p.oid, p.prosecdef, p.proconfig, p.provolatile, lower(p.prosrc) as src
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname = 'can_read_leads' and p.pronargs = 0
)
select 'row security is off' as problem, relname::text as object
from lead_tables where relkind in ('r', 'p') and not relrowsecurity

union all
select 'policy for users on a lead table', p.tablename || '.' || p.policyname
from pg_policies p
join lead_tables t on t.relname = p.tablename
where p.schemaname = 'public'
  and p.permissive = 'PERMISSIVE'
  and p.roles && array['public', 'anon', 'authenticated']::name[]

union all
select 'users have rights on this lead table', c.relname || ' ' || r.role
from closed c
cross join (values ('anon'), ('authenticated')) r (role)
where has_table_privilege(r.role, format('public.%I', c.relname), 'select, insert, update, delete, truncate')
  or has_any_column_privilege(r.role, format('public.%I', c.relname), 'select, insert, update')

union all
select 'users can read this view with its owner''s rights', relname::text
from lead_tables
where (relkind = 'm' or (relkind = 'v'
    and not coalesce(reloptions, '{}') && array['security_invoker=true', 'security_invoker=on', 'security_invoker=1']))
  and (has_table_privilege('anon', oid, 'select') or has_table_privilege('authenticated', oid, 'select'))

union all
select 'users can write the ZIPs that set their metros', 'profiles'
where not exists (
  select 1
  from pg_trigger t
  join pg_proc p on p.oid = t.tgfoid
  where t.tgrelid = 'public.profiles'::regclass
    and t.tgname = 'protect_plan_zips'
    and t.tgenabled in ('O', 'A')
    and not p.prosecdef
    and p.prosrc ~ 'new\.zipcodes := old\.zipcodes'
    and p.prosrc ~ 'new\.total_zips := old\.total_zips'
)

union all
select 'can_read_leads() is missing', 'can_read_leads'
where not exists (select 1 from gate)

union all
select 'can_read_leads() changed', 'can_read_leads'
from gate
where not prosecdef
  or provolatile <> 's'
  or not coalesce(proconfig, '{}') && array['search_path=""', 'search_path=']
  or has_function_privilege('anon', oid, 'execute')
  -- Every quoted word in the body, so an added tier or status shows up.
  or (select array_agg(distinct m[1] order by m[1]) from regexp_matches(src, '''([^'']*)''', 'g') m)
    <> array['active', 'admin', 'advocate', 'local', 'max', 'national', 'newsletter_advocate', 'past_due', 'pro', 'regional', 'team', 'trialing']

order by 1, 2;
