import type { SupabaseClient } from "@supabase/supabase-js";
import { CrmError } from "./core";

export type CrmProviderName = "salesforce" | "hubspot";

export type Connection = {
  id: string;
  team_id: string;
  provider?: CrmProviderName;
  salesforce_org_id: string | null;
  salesforce_user_id: string | null;
  hubspot_portal_id?: string | null;
  hubspot_user_id?: string | null;
  instance_url: string;
  access_token_encrypted: string | null;
  refresh_token_encrypted: string | null;
  scopes: string;
  connected_by_user_id: string;
  status: "connected" | "reconnect_required" | "disconnected";
  operation_id?: string | null;
};

export type CrmSettings = {
  team_id: string;
  active_provider: CrmProviderName | null;
  exists: boolean;
};

export type OAuthState = {
  state_hash: string;
  team_id: string;
  user_id: string;
  browser_hash: string;
  verifier_encrypted: string;
  expires_at: string;
};

export type ExportRow = {
  id: string;
  team_id: string;
  crm_connection_id: string;
  opening_signal_lead_id: string;
  exported_by_user_id: string;
  status: "pending" | "exported" | "failed" | "uncertain";
  provider?: CrmProviderName;
  external_object_type?: "Lead" | "Contact" | "Company";
  external_record_id?: string;
  external_instance_url?: string;
  error_code?: string;
};

export interface Store {
  connection(teamId: string): Promise<Connection | null>;
  lock(teamId: string, operationId: string): Promise<Connection | null>;
  release(connectionId: string, operationId: string): Promise<void>;
  updateConnection(
    connection: Connection,
    patch: Partial<Connection>,
  ): Promise<void>;
  insertConnection(connection: Connection): Promise<void>;
  putState(state: OAuthState): Promise<void>;
  consumeState(
    stateHash: string,
    browserHash: string,
  ): Promise<OAuthState | null>;
  owner(teamId: string, userId: string): Promise<boolean>;
  exported(
    teamId: string,
    connectionId: string,
    leadId: string,
  ): Promise<ExportRow | null>;
  reserve(row: ExportRow): Promise<boolean>;
  finish(row: ExportRow, patch: Partial<ExportRow>): Promise<void>;
}

// Explicit columns, one per field of the types above.
const CONNECTION_COLUMNS =
  "id, team_id, provider, salesforce_org_id, salesforce_user_id, hubspot_portal_id, hubspot_user_id, instance_url, access_token_encrypted, refresh_token_encrypted, scopes, connected_by_user_id, status, operation_id";

const OAUTH_STATE_COLUMNS =
  "state_hash, team_id, user_id, browser_hash, verifier_encrypted, expires_at";

const EXPORT_COLUMNS =
  "id, team_id, crm_connection_id, opening_signal_lead_id, exported_by_user_id, status, provider, external_object_type, external_record_id, external_instance_url, error_code";

const dbError = () =>
  new CrmError(
    "storage_unavailable",
    "Salesforce integration storage is unavailable. Please try again later.",
    503,
  );

export class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}
  async connection(teamId: string) {
    const { data, error } = await this.db
      .from("crm_connections")
      .select(CONNECTION_COLUMNS)
      .eq("team_id", teamId)
      .eq("provider", "salesforce")
      .maybeSingle();

    if (error) throw dbError();

    return data as Connection | null;
  }
  async lock(teamId: string, operationId: string) {
    const { data, error } = await this.db.rpc("crm_lock_connection", {
      p_team_id: teamId,
      p_operation_id: operationId,
    });

    if (error) throw dbError();

    return (data?.[0] || null) as Connection | null;
  }
  async release(id: string, operationId: string) {
    const { error } = await this.db
      .from("crm_connections")
      .update({ operation_id: null, operation_expires_at: null })
      .eq("id", id)
      .eq("operation_id", operationId);

    if (error) throw dbError();
  }
  async updateConnection(connection: Connection, patch: Partial<Connection>) {
    const { data, error } = await this.db
      .from("crm_connections")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", connection.id)
      .eq("team_id", connection.team_id)
      .eq("operation_id", connection.operation_id)
      .select("id");

    if (error || !data?.length) throw dbError();
  }
  async insertConnection(connection: Connection) {
    const { error } = await this.db.from("crm_connections").insert(connection);

    if (error?.code === "23505")
      throw new CrmError(
        "busy",
        "Another Salesforce connection is being saved. Please try reconnecting.",
        409,
      );

    if (error) throw dbError();
  }
  async putState(state: OAuthState) {
    // Bounded cleanup; failure to clean old state cannot weaken expiry validation.
    await this.db
      .from("crm_oauth_states")
      .delete()
      .lt("expires_at", new Date(Date.now() - 86400000).toISOString());
    const { error } = await this.db.from("crm_oauth_states").insert(state);

    if (error) throw dbError();
  }
  async consumeState(stateHash: string, browserHash: string) {
    const now = new Date().toISOString();

    const { data, error } = await this.db
      .from("crm_oauth_states")
      .update({ consumed_at: now })
      .eq("state_hash", stateHash)
      .eq("browser_hash", browserHash)
      .is("consumed_at", null)
      .gt("expires_at", now)
      .select(OAUTH_STATE_COLUMNS)
      .maybeSingle();

    if (error) throw dbError();

    return data as OAuthState | null;
  }
  async owner(teamId: string, userId: string) {
    const { data, error } = await this.db
      .from("teams")
      .select("id")
      .eq("id", teamId)
      .eq("owner_id", userId)
      .maybeSingle();

    if (error) throw dbError();

    return Boolean(data);
  }
  async exported(teamId: string, connectionId: string, leadId: string) {
    const { data, error } = await this.db
      .from("crm_exports")
      .select(EXPORT_COLUMNS)
      .eq("team_id", teamId)
      .eq("crm_connection_id", connectionId)
      .eq("opening_signal_lead_id", leadId)
      .maybeSingle();

    if (error) throw dbError();

    return data as ExportRow | null;
  }
  async reserve(row: ExportRow) {
    const old = await this.exported(
      row.team_id,
      row.crm_connection_id,
      row.opening_signal_lead_id,
    );

    if (old) {
      if (old.status !== "failed") return false;

      const { data, error } = await this.db
        .from("crm_exports")
        .update({
          status: "pending",
          error_code: null,
          exported_by_user_id: row.exported_by_user_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", old.id)
        .eq("status", "failed")
        .select("id");

      if (error) throw dbError();
      row.id = old.id;

      return Boolean(data?.length);
    }

    const { error } = await this.db.from("crm_exports").insert(row);

    if (error?.code === "23505") return false;

    if (error) throw dbError();

    return true;
  }
  async finish(row: ExportRow, patch: Partial<ExportRow>) {
    const { data, error } = await this.db
      .from("crm_exports")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("team_id", row.team_id)
      .eq("status", "pending")
      .select("id");

    if (error || !data?.length) throw dbError();
  }
  async providerConnection(teamId: string, provider: CrmProviderName) {
    const { data, error } = await this.db
      .from("crm_connections")
      .select(CONNECTION_COLUMNS)
      .eq("team_id", teamId)
      .eq("provider", provider)
      .maybeSingle();

    if (error) throw dbError();

    return data as Connection | null;
  }
  async allConnections(teamId: string) {
    const { data, error } = await this.db
      .from("crm_connections")
      .select(CONNECTION_COLUMNS)
      .eq("team_id", teamId);

    if (error) throw dbError();

    return (data || []) as Connection[];
  }
  async settings(teamId: string) {
    const { data, error } = await this.db
      .from("crm_settings")
      .select("team_id, active_provider")
      .eq("team_id", teamId)
      .maybeSingle();

    if (error || !data)
      return { team_id: teamId, active_provider: null, exists: false };

    return {
      team_id: data.team_id as string,
      active_provider: (data.active_provider ?? null) as CrmProviderName | null,
      exists: true,
    };
  }
  async setActive(teamId: string, provider: CrmProviderName | null, userId: string) {
    const { error } = await this.db.from("crm_settings").upsert(
      {
        team_id: teamId,
        active_provider: provider,
        updated_at: new Date().toISOString(),
        updated_by_user_id: userId,
      },
      { onConflict: "team_id" },
    );

    // Pre-migration DBs have no crm_settings; Enable/export still work via fallback.
    if (error && error.code !== "42P01" && error.code !== "PGRST205") throw dbError();
  }
  async activateIfIdle(
    teamId: string,
    provider: CrmProviderName,
    userId: string,
  ) {
    const current = await this.settings(teamId);

    if (!current.active_provider) await this.setActive(teamId, provider, userId);
  }
  async lockProvider(
    teamId: string,
    provider: CrmProviderName,
    operationId: string,
  ) {
    const { data, error } = await this.db.rpc("crm_lock_provider_connection", {
      p_team_id: teamId,
      p_provider: provider,
      p_operation_id: operationId,
    });

    if (error) throw dbError();

    return (data?.[0] || null) as Connection | null;
  }
}
