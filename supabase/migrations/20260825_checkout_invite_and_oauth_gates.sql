-- Close the self-serve Stripe trial hole and stop OAuth from minting users.
--
-- 1. Persist demo_completed on profiles (users cannot self-set via RLS).
-- 2. Email-keyed demo_completions so Matt/admin can grant access before signup.
-- 3. Reject first-time OAuth inserts into auth.users (Google cannot create accounts).
-- Existing paid/trialing subscribers — including the live Square Max trial —
-- are not mutated here.

alter table public.profiles
  add column if not exists demo_completed boolean not null default false;

alter table public.profiles
  add column if not exists demo_completed_at timestamptz;

comment on column public.profiles.demo_completed is
  'Server-side fact: Matt/admin marked this user as having completed a demo. Not derived from UTMs or sessionStorage.';

create table if not exists public.demo_completions (
  email text not null,
  token text not null,
  user_id text,
  completed_at timestamptz not null default now(),
  completed_by text,
  notes text,
  constraint demo_completions_email_key unique (email),
  constraint demo_completions_token_key unique (token)
);

create unique index if not exists demo_completions_email_lower_idx
  on public.demo_completions (lower(email));

comment on table public.demo_completions is
  'Admin-granted demo completion, keyed by email so it exists before the user signs up. Token is an unguessable signup unlock, not utm_source=demo.';

alter table public.demo_completions enable row level security;

revoke all on table public.demo_completions from anon, authenticated, public;
grant all on table public.demo_completions to service_role;
grant all on table public.demo_completions to supabase_auth_admin;

-- Prevent authenticated users from flipping demo_completed via update_own_profile.
create or replace function public.protect_demo_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if coalesce(auth.role(), '') <> 'service_role' then
      new.demo_completed := false;
      new.demo_completed_at := null;
    end if;
    return new;
  end if;

  if new.demo_completed is distinct from old.demo_completed
     or new.demo_completed_at is distinct from old.demo_completed_at then
    if coalesce(auth.role(), '') <> 'service_role' then
      new.demo_completed := old.demo_completed;
      new.demo_completed_at := old.demo_completed_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_demo_completed on public.profiles;
create trigger protect_demo_completed
  before insert or update on public.profiles
  for each row
  execute function public.protect_demo_completed();

-- Official before-user-created hook. Enable it under Authentication > Hooks
-- as a Postgres function if the auth.users trigger below is not available.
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

grant execute
  on function public.hook_reject_oauth_signups(jsonb)
  to supabase_auth_admin;

revoke execute
  on function public.hook_reject_oauth_signups(jsonb)
  from authenticated, anon, public;

-- Durable enforcement: first-time OAuth cannot insert into auth.users.
-- Existing Google users are unaffected (sign-in is not an INSERT).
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

drop trigger if exists reject_oauth_user_insert on auth.users;
create trigger reject_oauth_user_insert
  before insert on auth.users
  for each row
  execute function public.reject_oauth_user_insert();
