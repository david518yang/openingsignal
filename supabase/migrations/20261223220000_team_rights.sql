-- DAVID-GATED. Apply AFTER the website that ships with this file is live: the
-- website before it writes contact unlocks with the user's own token, and this
-- migration stops that. Until it is applied, teams/join answers "Failed to join
-- team" (today it answers "Team not found").
--
-- Prod on 2026-12-23: an owner could set teams.seat_count, a signed-in user
-- could insert own contact unlocks, and anybody could read the unlock count of
-- any user. Undo: TEAMS_REVERSE.sql in the audit folder.
begin;
set local lock_timeout = '5s';

-- 1. Join a team. The lock on the team row makes joins queue up, so the last
-- paid seat goes to one person. All seats are for members: the owner takes none,
-- as the page after checkout says ("Manager stays admin-only").
create function public.join_team(p_team_id uuid, p_user_id text, p_email text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  team public.teams%rowtype;
begin
  select * into team from public.teams where id = p_team_id for update;
  if not found then return 'team_not_found'; end if;

  if (select count(*) from public.profiles
      where team_id = team.id and user_id <> team.owner_id) >= team.seat_count then
    return 'team_full';
  end if;

  insert into public.profiles as p (user_id, email, team_id)
  values (p_user_id, p_email, team.id)
  on conflict (user_id) do update set team_id = excluded.team_id
    where p.team_id is null;
  if not found then return 'already_in_team'; end if;

  return 'joined';
end;
$$;
revoke all on function public.join_team(uuid, text, text) from public, anon, authenticated;
grant execute on function public.join_team(uuid, text, text) to service_role;

-- 2. Only the server (Stripe webhook, team routes) changes a team.
drop policy "Owners can update their teams" on public.teams;
revoke insert, update, delete, truncate on public.teams from anon, authenticated;

-- 3. Only the server records a contact unlock.
drop policy "Users can insert own enrichments" on public.user_contact_enrichments;
revoke insert, update, delete, truncate on public.user_contact_enrichments from anon, authenticated;

-- 4. Count with the caller's rights: row security shows a user only their own
-- unlocks, and the service role all of them.
alter function public.get_monthly_enrichment_count(uuid) security invoker;
alter function public.get_monthly_enrichment_count(uuid) set search_path = public;
revoke all on function public.get_monthly_enrichment_count(uuid) from public, anon;
grant execute on function public.get_monthly_enrichment_count(uuid) to authenticated, service_role;

commit;
