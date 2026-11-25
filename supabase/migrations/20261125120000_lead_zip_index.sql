-- Lead ZIP index for the map and lead list (food and retail).
--
-- The territory read used `zip_code LIKE '%90210%' OR ...` once per ZIP. No
-- index can serve that, so every load scanned all eligible leads. On a copy of
-- restaurants_prod with a 94-ZIP territory: 201 ms with LIKE, 38 ms with this
-- index, same 816 rows.
--
-- The app filters on the `zip5s` computed field (PostgREST `zip5s=ov.{...}`)
-- and falls back to the old LIKE filter until this file has run.
--
-- Run in the Supabase SQL editor. CREATE INDEX CONCURRENTLY cannot run inside a
-- transaction, so run each numbered step as its own statement (or run the file
-- with psql, which sends statements one at a time).

-- No `set search_path` on these functions: a SET clause stops Postgres from
-- inlining zip5s(), and then the planner cannot match the index. Every name in
-- the bodies is schema-qualified instead.

-- 1. Every 5-digit ZIP in a zip_code value ("90210", "90210-1234",
--    "90210, 90211"). Same matches as the old substring rule for clean ZIPs.
create or replace function public.zip5_array(zip text)
returns text[]
language sql
immutable
parallel safe
as $$
  select coalesce(pg_catalog.array_agg(distinct m[1] order by m[1]), '{}'::text[])
  from pg_catalog.regexp_matches(coalesce(zip, ''), '(?<![0-9])([0-9]{5})', 'g') as m
$$;

-- 2. Computed fields, so PostgREST can filter `zip5s=ov.{...}` on each table.
create or replace function public.zip5s(public.restaurants_prod)
returns text[]
language sql
immutable
parallel safe
as $$ select public.zip5_array($1.zip_code) $$;

create or replace function public.zip5s(public.retail_leads_prod)
returns text[]
language sql
immutable
parallel safe
as $$ select public.zip5_array($1.zip_code) $$;

-- 3. Indexes on eligible leads only. CONCURRENTLY keeps the tables writable.
create index concurrently if not exists restaurants_prod_zip5_eligible_gin
  on public.restaurants_prod using gin (public.zip5_array(zip_code))
  where display_eligible;

create index concurrently if not exists retail_leads_prod_zip5_eligible_gin
  on public.retail_leads_prod using gin (public.zip5_array(zip_code))
  where display_eligible;

-- 4. Let PostgREST see the new computed fields.
notify pgrst, 'reload schema';

-- Check (optional): both should say "Bitmap Index Scan on ..._zip5_eligible_gin".
-- explain select id from public.restaurants_prod
--   where display_eligible and public.zip5_array(zip_code) && '{90210,90211}';
-- explain select id from public.retail_leads_prod
--   where display_eligible and public.zip5_array(zip_code) && '{90210,90211}';
