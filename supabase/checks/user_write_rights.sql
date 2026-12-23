-- Read-only. Returns one row per problem; no rows = users can write only the
-- tables listed here, and the team and unlock functions are closed. Run it
-- against prod after 20261223220000_team_rights.sql.
with allowed (tablename, cmd) as (
  values
    -- protect_* triggers pin the billing and rights columns of profiles.
    ('profiles', 'INSERT'), ('profiles', 'UPDATE'),
    ('user_restaurant_pipeline', 'INSERT'), ('user_restaurant_pipeline', 'UPDATE'), ('user_restaurant_pipeline', 'DELETE'),
    ('user_saved_restaurants', 'INSERT'), ('user_saved_restaurants', 'UPDATE'), ('user_saved_restaurants', 'DELETE'),
    -- Logs that decide nothing.
    ('contact_enrichment_api_calls', 'INSERT'), ('territory_jobs', 'INSERT')
)
select 'users can write this table' as problem, p.tablename || ': ' || p.policyname as object
from pg_policies p
where p.schemaname = 'public'
  and p.permissive = 'PERMISSIVE'
  and p.cmd <> 'SELECT'
  and p.roles && array['public', 'anon', 'authenticated']::name[]
  and not exists (select 1 from allowed a where a.tablename = p.tablename and a.cmd = p.cmd)

union all
select 'row security is off and users can write', c.relname
from pg_class c
where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity
  and (has_table_privilege('anon', c.oid, 'insert, update, delete')
    or has_table_privilege('authenticated', c.oid, 'insert, update, delete'))

union all
select 'users can read the unlock count of other people', 'get_monthly_enrichment_count'
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname = 'get_monthly_enrichment_count'
  and (p.prosecdef or has_function_privilege('anon', p.oid, 'execute'))

union all
select 'users can call this function', p.proname
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.proname = 'join_team'
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));
