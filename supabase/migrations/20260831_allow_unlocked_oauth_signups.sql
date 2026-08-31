-- First-time Google inserts must succeed for Matt's demo link and /migrate.
-- The previous reject_oauth_user_insert trigger blocked ALL OAuth inserts
-- before app code could see a demo/migration unlock. Enforcement moves to
-- /api/auth/oauth-guard, which deletes minted OAuth users unless that unlock
-- is present. Public self-serve Google signup stays closed.

create or replace function public.hook_reject_oauth_signups(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow the insert. oauth-guard is the remaining gate.
  return '{}'::jsonb;
end;
$$;

grant execute
  on function public.hook_reject_oauth_signups(jsonb)
  to supabase_auth_admin;

revoke execute
  on function public.hook_reject_oauth_signups(jsonb)
  from authenticated, anon, public;

drop trigger if exists reject_oauth_user_insert on auth.users;

-- Keep a no-op in case the trigger is reattached from an old migration.
create or replace function public.reject_oauth_user_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  return new;
end;
$$;
