-- CRM authorization depends on membership that browsers cannot self-assign.
begin;
alter table public.teams add column if not exists owner_uses_seat boolean not null default true;
create or replace function public.guard_crm_membership_identity() returns trigger
language plpgsql security invoker set search_path = public, pg_temp as $$
begin
  if current_user in ('anon', 'authenticated') then
    if TG_TABLE_NAME = 'profiles' then
      if TG_OP = 'INSERT' then
        if new.team_id is not null then raise exception 'Team membership requires an invitation' using errcode='42501'; end if;
      elsif new.team_id is distinct from old.team_id or new.user_id is distinct from old.user_id then
        raise exception 'Team membership must be changed through the team API' using errcode='42501';
      end if;
    elsif TG_OP = 'UPDATE' and (new.owner_id is distinct from old.owner_id or new.id is distinct from old.id) then
      raise exception 'Team ownership cannot be reassigned by clients' using errcode='42501';
    end if;
  end if;
  return new;
end $$;
create trigger guard_crm_profile_membership before insert or update on public.profiles for each row execute function public.guard_crm_membership_identity();
create trigger guard_crm_team_identity before update on public.teams for each row execute function public.guard_crm_membership_identity();

-- Unlike team UUIDs, invitation tokens are not exposed to ordinary members.
create table public.team_join_tokens (
 team_id uuid primary key references public.teams(id) on delete cascade,
 token text not null unique check (token ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now()
);
alter table public.team_join_tokens enable row level security;
revoke all on public.team_join_tokens from public, anon, authenticated;
grant all on public.team_join_tokens to service_role;

-- Caller authenticates the user server-side. Clients cannot invoke this RPC.
create function public.join_team_with_token(p_user_id text, p_email text, p_token text)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare target public.teams; current_team uuid; member_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 49217));
  select t.* into target from public.teams t join public.team_join_tokens i on i.team_id=t.id where i.token=p_token for update of t;
  if not found then return jsonb_build_object('error', 'invalid_invite'); end if;
  -- Lock/recheck the invitation too, so regeneration serializes with a join.
  perform 1 from public.team_join_tokens where team_id=target.id and token=p_token for update;
  if not found then return jsonb_build_object('error', 'invalid_invite'); end if;
  select team_id into current_team from public.profiles where user_id=p_user_id for update;
  if current_team is not null or exists(select 1 from public.teams where owner_id=p_user_id) then
    return jsonb_build_object('error', 'already_in_team');
  end if;
  select count(*) into member_count from public.profiles where team_id=target.id and user_id<>target.owner_id;
  if member_count + (case when target.owner_uses_seat then 1 else 0 end) >= target.seat_count then
    return jsonb_build_object('error', 'team_full');
  end if;
  insert into public.profiles(user_id,email,team_id) values(p_user_id,p_email,target.id)
  on conflict(user_id) do update set team_id=excluded.team_id;
  return jsonb_build_object('id',target.id,'name',target.name);
end $$;
revoke all on function public.join_team_with_token(text,text,text) from public,anon,authenticated;
grant execute on function public.join_team_with_token(text,text,text) to service_role;
commit;
