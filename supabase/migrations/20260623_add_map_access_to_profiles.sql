-- Gate RestaurantMap access until a user's first newsletter is sent.
-- NULL = not yet sent (gated). Non-null = unlocked and records when.
alter table public.profiles
  add column if not exists map_access_granted_at timestamptz;

-- Backfill every existing row so no current user is locked out.
-- Only signups created after this migration start gated by default.
update public.profiles
  set map_access_granted_at = now()
  where map_access_granted_at is null;
