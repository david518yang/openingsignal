-- FM-OS-089: restore the #108 OAuth mint gate.
--
-- 20260831_allow_unlocked_oauth_signups.sql replaced both functions with
-- no-ops and DROPPED the auth.users trigger so first-time Google inserts
-- could succeed for Matt's demo UTM / /migrate. Live prod still has those
-- no-ops, so Google mints auth.users, oauth-guard only runs on
-- /auth/callback, and Site URL `/?code=` on `/` bypasses the guard.
--
-- This migration is idempotent: CREATE OR REPLACE + DROP/CREATE trigger.
-- It does not change checkout, email signup, or lead_status.
-- Existing Google users are unaffected (sign-in is not an INSERT).

create or replace function public.hook_reject_oauth_signups(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  provider text;
begin
  provider := lower(coalesce(event->'user'->'app_metadata'->>'provider', ''));

  if provider <> '' and provider <> 'email' and provider <> 'phone' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'message', 'Google sign-in is only available for existing Opening Signal accounts. Book a demo to get access.',
        'http_code', 403
      )
    );
  end if;

  return '{}'::jsonb;
end;
$$;

comment on function public.hook_reject_oauth_signups(jsonb) is
  'Auth before-user-created hook: reject first-time OAuth inserts. Email/phone allowed. Enable under Authentication → Hooks.';

grant execute
  on function public.hook_reject_oauth_signups(jsonb)
  to supabase_auth_admin;

revoke execute
  on function public.hook_reject_oauth_signups(jsonb)
  from authenticated, anon, public;

create or replace function public.reject_oauth_user_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  provider text;
begin
  provider := lower(coalesce(new.raw_app_meta_data->>'provider', ''));

  if provider <> '' and provider <> 'email' and provider <> 'phone' then
    raise exception 'Google sign-in is only available for existing Opening Signal accounts'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

comment on function public.reject_oauth_user_insert() is
  'BEFORE INSERT on auth.users: reject Google/OAuth first-time mints. Sign-in of existing users is not an INSERT.';

drop trigger if exists reject_oauth_user_insert on auth.users;
create trigger reject_oauth_user_insert
  before insert on auth.users
  for each row
  execute function public.reject_oauth_user_insert();
