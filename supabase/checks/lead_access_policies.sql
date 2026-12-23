-- Read-only. Returns one row per problem; no rows = the database opens lead data
-- only through public.can_read_leads(). Run it against prod after
-- 20261223200000_enterprise_lead_access.sql, for example each night.
with lead_tables as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity, c.reloptions
  from pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r', 'p', 'v', 'm')
    and c.relname ~ '^(restaurants|restaurant_evidence|restaurant_watchlist|retail_|lead_|killed_leads|synthesis_evidence|outbound_leads|contact_enrichment_results|prod_evidence)'
),
expected (tablename, policyname) as (
  values
    ('restaurants_prod', 'authenticated_read'),
    ('restaurant_evidence_prod', 'authenticated_read'),
    ('lead_photos_prod', 'authenticated_read'),
    ('lead_photo_occurrences_prod', 'lead_photo_occurrences_prod_authenticated_read'),
    ('lead_classifications', 'lead_classifications_authenticated_visible_read')
),
user_policies as (
  select p.tablename, p.policyname, p.cmd, p.roles,
    regexp_replace(coalesce(p.qual, ''), '\s+', ' ', 'g') as qual
  from pg_policies p
  join lead_tables t on t.relname = p.tablename
  where p.schemaname = 'public'
    and p.permissive = 'PERMISSIVE'
    and p.roles && array['public', 'anon', 'authenticated']::name[]
),
gate as (
  select p.oid, p.prosecdef, p.proconfig, p.provolatile, lower(p.prosrc) as src
  from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname = 'can_read_leads' and p.pronargs = 0
)
select 'row security is off' as problem, relname::text as object
from lead_tables where relkind in ('r', 'p') and not relrowsecurity

union all
select 'policy for users that is not on the list', tablename || '.' || policyname
from user_policies u
where not exists (
  select 1 from expected e where e.tablename = u.tablename and e.policyname = u.policyname
)

union all
select 'policy does not follow the plan rule', tablename || '.' || policyname
from user_policies
where cmd <> 'SELECT'
  or roles <> array['authenticated']::name[]
  or not (
    qual ~ '^\( ?SELECT (public\.)?can_read_leads\(\) AS can_read_leads\)$'
    or (tablename = 'lead_classifications'
      and qual ~ '^\(\( ?SELECT (public\.)?can_read_leads\(\) AS can_read_leads\) AND \(EXISTS \(')
  )

union all
select 'expected policy is missing', e.tablename || '.' || e.policyname
from expected e
where not exists (
  select 1 from user_policies u where u.tablename = e.tablename and u.policyname = e.policyname
)

union all
select 'users can read this view with its owner''s rights', relname::text
from lead_tables
where (relkind = 'm' or (relkind = 'v'
    and not coalesce(reloptions, '{}') && array['security_invoker=true', 'security_invoker=on', 'security_invoker=1']))
  and (has_table_privilege('anon', oid, 'select') or has_table_privilege('authenticated', oid, 'select'))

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
