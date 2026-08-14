-- Lifetime unique ZIP tracking.
--
-- profiles.total_zips accumulates every unique ZIP a user has ever added to
-- their territory. Removing a ZIP from the active list (profiles.zipcodes)
-- does NOT remove it from total_zips — the tier limit (pro: 30, max: 100)
-- applies to this lifetime set, while editing/removal of the active list is
-- unrestricted.
--
-- Run this in the Supabase SQL editor (or psql) against the live project.
-- NOTE: migrations in this repo are not CLI-managed; this file is the record.

alter table public.profiles
  add column if not exists total_zips text[] not null default '{}'::text[];

-- Initialize with the user's current active ZIP list, deduplicated.
-- Only touches rows that don't already have a lifetime list, so re-running is safe.
update public.profiles
set total_zips = coalesce(
  (
    select array_agg(distinct z order by z)
    from unnest(coalesce(zipcodes, '{}'::text[])) as z
    where z ~ '^\d{5}$'
  ),
  '{}'::text[]
)
where coalesce(array_length(total_zips, 1), 0) = 0
  and coalesce(array_length(zipcodes, 1), 0) > 0;
