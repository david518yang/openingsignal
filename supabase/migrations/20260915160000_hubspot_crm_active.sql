begin;

-- Allow Salesforce and HubSpot connections on the same team (one row per provider).
alter table public.crm_connections
  drop constraint if exists crm_connections_provider_check;
alter table public.crm_connections
  add constraint crm_connections_provider_check
  check (provider in ('salesforce', 'hubspot'));

alter table public.crm_connections
  drop constraint if exists crm_connections_team_id_key;
alter table public.crm_connections
  add constraint crm_connections_team_provider_key unique (team_id, provider);

alter table public.crm_connections
  alter column salesforce_org_id drop not null;
alter table public.crm_connections
  alter column salesforce_user_id drop not null;
alter table public.crm_connections
  add column if not exists hubspot_portal_id text;
alter table public.crm_connections
  add column if not exists hubspot_user_id text;

alter table public.crm_exports
  drop constraint if exists crm_exports_provider_check;
alter table public.crm_exports
  add constraint crm_exports_provider_check
  check (provider in ('salesforce', 'hubspot'));
alter table public.crm_exports
  drop constraint if exists crm_exports_external_object_type_check;
alter table public.crm_exports
  add constraint crm_exports_external_object_type_check
  check (external_object_type in ('Lead', 'Contact', 'Company'));

create table if not exists public.crm_settings (
  team_id uuid primary key references public.teams(id) on delete cascade,
  active_provider text check (active_provider in ('salesforce', 'hubspot')),
  updated_at timestamptz not null default now(),
  updated_by_user_id text references public.profiles(user_id)
);

alter table public.crm_settings enable row level security;
revoke all on public.crm_settings from public, anon, authenticated;
grant select, insert, update, delete on public.crm_settings to service_role;

-- Existing connected Salesforce orgs stay the active CRM so current pilots keep exporting.
insert into public.crm_settings (team_id, active_provider)
select team_id, 'salesforce'
from public.crm_connections
where provider = 'salesforce' and status = 'connected'
on conflict (team_id) do nothing;

-- Lock the Salesforce row only; HubSpot uses crm_lock_provider_connection.
create or replace function public.crm_lock_connection(p_team_id uuid, p_operation_id uuid)
returns setof public.crm_connections language sql security invoker set search_path = '' as $$
 update public.crm_connections
 set operation_id = p_operation_id, operation_expires_at = now() + interval '120 seconds'
 where team_id = p_team_id
   and provider = 'salesforce'
   and (operation_expires_at is null or operation_expires_at < now())
 returning *;
$$;

create or replace function public.crm_lock_provider_connection(
  p_team_id uuid,
  p_provider text,
  p_operation_id uuid
)
returns setof public.crm_connections language sql security invoker set search_path = '' as $$
 update public.crm_connections
 set operation_id = p_operation_id, operation_expires_at = now() + interval '120 seconds'
 where team_id = p_team_id
   and provider = p_provider
   and (operation_expires_at is null or operation_expires_at < now())
 returning *;
$$;
revoke all on function public.crm_lock_provider_connection(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.crm_lock_provider_connection(uuid, text, uuid) to service_role;

commit;
