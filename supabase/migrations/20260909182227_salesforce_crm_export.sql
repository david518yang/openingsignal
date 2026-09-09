begin;

-- Salesforce tokens and OAuth state are server-only, including ciphertext.
create table public.crm_connections (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete cascade,
 provider text not null default 'salesforce' check (provider = 'salesforce'),
 salesforce_org_id text not null,
 salesforce_user_id text not null,
 instance_url text not null,
 access_token_encrypted text,
 refresh_token_encrypted text,
 scopes text not null default '',
 connected_by_user_id text not null references public.profiles(user_id),
 status text not null default 'connected' check (status in ('connected','reconnect_required','disconnected')),
 operation_id uuid,
 operation_expires_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(team_id),
 unique(id, team_id)
);
-- A team deliberately keeps one Salesforce org identity, even after disconnect.
-- Switching orgs is an explicit future migration, never a silent dedup reset.
create table public.crm_oauth_states (
 state_hash text primary key,
 team_id uuid not null references public.teams(id) on delete cascade,
 user_id text not null references public.profiles(user_id),
 browser_hash text not null,
 verifier_encrypted text not null,
 expires_at timestamptz not null,
 consumed_at timestamptz,
 created_at timestamptz not null default now()
);
create index crm_oauth_states_expiry on public.crm_oauth_states(expires_at);
create table public.crm_exports (
 id uuid primary key default gen_random_uuid(),
 team_id uuid not null references public.teams(id) on delete cascade,
 crm_connection_id uuid not null,
 opening_signal_lead_id uuid not null,
 provider text not null default 'salesforce' check (provider = 'salesforce'),
 external_object_type text not null default 'Lead' check (external_object_type = 'Lead'),
 external_record_id text,
 external_instance_url text,
 exported_by_user_id text not null references public.profiles(user_id),
 status text not null default 'pending' check (status in ('pending','exported','failed','uncertain')),
 error_code text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(crm_connection_id, team_id) references public.crm_connections(id, team_id),
 unique(team_id, crm_connection_id, opening_signal_lead_id)
);
-- Do not cascade-delete export receipts when a published lead is withdrawn:
-- retaining the immutable lead UUID prevents accidental re-export if republished.
alter table public.crm_connections enable row level security;
alter table public.crm_oauth_states enable row level security;
alter table public.crm_exports enable row level security;
revoke all on public.crm_connections, public.crm_oauth_states, public.crm_exports from public, anon, authenticated;
grant select, insert, update, delete on public.crm_connections, public.crm_oauth_states, public.crm_exports to service_role;

-- Serialize token refresh, Lead creation, reconnect and disconnect across workers.
-- A lost worker expires, but its pending export receipt is NEVER auto-retried.
create function public.crm_lock_connection(p_team_id uuid, p_operation_id uuid)
returns setof public.crm_connections language sql security invoker set search_path = '' as $$
 update public.crm_connections
 set operation_id = p_operation_id, operation_expires_at = now() + interval '120 seconds'
 where team_id = p_team_id and (operation_expires_at is null or operation_expires_at < now())
 returning *;
$$;
revoke all on function public.crm_lock_connection(uuid, uuid) from public, anon, authenticated;
grant execute on function public.crm_lock_connection(uuid, uuid) to service_role;

commit;
