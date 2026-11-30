import { randomBytes, randomUUID } from "node:crypto";
import {
  CrmError,
  decrypt,
  encrypt,
  hash,
  instanceUrl,
  leadPayload,
  pkce,
  pilotAllows,
  recordUrl,
  type SalesforceConfig,
} from "./core";
import { SalesforceClient } from "./client";
import type { Connection, ExportRow, Store, SupabaseStore } from "./store";

export type TeamContext = {
  teamId: string;
  userId: string;
  canManage: boolean;
  pilotAdmin?: boolean;
};

export function exportMetadata(row: ExportRow | null) {
  if (!row || row.status === "failed") return null;

  return {
    status: row.status,
    ...(row.status === "exported"
      ? {
          recordId: row.external_record_id,
          recordUrl: recordUrl(
            row.external_instance_url,
            row.external_record_id,
          ),
        }
      : {}),
  };
}

export function connectionMetadata(
  context: TeamContext,
  connection: Connection | null,
  row: ExportRow | null,
) {
  return {
    featureEnabled: true,
    pilotAdmin: context.pilotAdmin === true,
    connected: connection?.status === "connected",
    canManage: context.canManage,
    teamAvailable: true,
    requiresReconnect: connection?.status === "reconnect_required",
    ...(connection
      ? { connection: { salesforceOrgId: connection.salesforce_org_id } }
      : {}),
    export: exportMetadata(row),
  };
}

const event = (name: string, fields: Record<string, unknown>) =>
  console.info(name, fields);

const noConnection = () =>
  new CrmError(
    "no_connection",
    "Connect Salesforce before exporting leads.",
    409,
  );

export class SalesforceService {
  constructor(
    private store: Store,
    private settings: SalesforceConfig,
    private client = new SalesforceClient(settings),
  ) {}
  async connect(context: TeamContext) {
    if (!context.canManage)
      throw new CrmError(
        "forbidden",
        "Only your team owner can connect Salesforce.",
        403,
      );

    const state = randomBytes(32).toString("base64url"),
      browser = randomBytes(32).toString("base64url"),
      proof = pkce();

    await this.store.putState({
      state_hash: hash(state),
      team_id: context.teamId,
      user_id: context.userId,
      browser_hash: hash(browser),
      verifier_encrypted: encrypt(
        proof.verifier,
        this.settings.encryptionKey,
        context.teamId,
      ),
      expires_at: new Date(Date.now() + 600000).toISOString(),
    });

    const url = new URL(
      `${this.settings.loginBaseUrl}/services/oauth2/authorize`,
    );

    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.settings.clientId,
      redirect_uri: this.settings.redirectUri,
      state,
      code_challenge: proof.challenge,
      code_challenge_method: "S256",
      scope: "api refresh_token",
    }).toString();
    event("salesforce_connection_started", { teamId: context.teamId });

    return { authorizationUrl: url.href, browser };
  }
  async callback(
    state: string | null,
    browser: string | undefined,
    code: string | null,
    denied: boolean,
  ) {
    if (!state || !browser || state.length > 128 || browser.length > 128)
      throw new CrmError(
        "invalid_state",
        "Salesforce connection expired. Please connect again.",
      );
    const saved = await this.store.consumeState(hash(state), hash(browser));

    if (!saved)
      throw new CrmError(
        "invalid_state",
        "Salesforce connection expired. Please connect again.",
      );

    if (!pilotAllows(this.settings.pilot, saved.user_id, saved.team_id)) {
      throw new CrmError(
        "feature_unavailable",
        "Salesforce is available only to configured pilot admins.",
        403,
      );
    }

    if (!(await this.store.owner(saved.team_id, saved.user_id)))
      throw new CrmError(
        "forbidden",
        "Only your team owner can connect Salesforce.",
        403,
      );

    if (denied || !code || code.length > 4096)
      throw new CrmError(
        "authorization_denied",
        "Salesforce authorization was not completed.",
      );

    const tokens = await this.client.exchange(
      code,
      decrypt(
        saved.verifier_encrypted,
        this.settings.encryptionKey,
        saved.team_id,
      ),
    );

    if (!tokens.refresh_token)
      throw new CrmError(
        "missing_refresh_token",
        "Enable Salesforce refresh token access, then reconnect.",
      );
    const identity = await this.client.identity(tokens);
    const existing = await this.store.connection(saved.team_id);

    const patch = {
      salesforce_org_id: identity.orgId,
      salesforce_user_id: identity.userId,
      instance_url: instanceUrl(tokens.instance_url),
      access_token_encrypted: encrypt(
        tokens.access_token,
        this.settings.encryptionKey,
        saved.team_id,
      ),
      refresh_token_encrypted: encrypt(
        tokens.refresh_token,
        this.settings.encryptionKey,
        saved.team_id,
      ),
      scopes: tokens.scope || "api refresh_token",
      connected_by_user_id: saved.user_id,
      status: "connected" as const,
    };

    if (existing) {
      const operationId = randomUUID();
      const locked = await this.store.lock(saved.team_id, operationId);

      if (!locked)
        throw new CrmError(
          "busy",
          "Salesforce is busy exporting. Please reconnect after it finishes.",
          409,
        );

      try {
        if (locked.salesforce_org_id !== identity.orgId)
          throw new CrmError(
            "different_salesforce_org",
            "Reconnect the same Salesforce organization to preserve export history. Contact support to change organizations.",
            409,
          );
        await this.store.updateConnection(locked, patch);
      } finally {
        await this.store.release(locked.id, operationId);
      }
    } else {
      await this.store.insertConnection({
        id: randomUUID(),
        team_id: saved.team_id,
        provider: "salesforce",
        ...patch,
      });
    }

    event("salesforce_connection_succeeded", {
      teamId: saved.team_id,
      salesforceOrgId: identity.orgId,
    });

    if ("activateIfIdle" in this.store) {
      await (this.store as SupabaseStore).activateIfIdle(
        saved.team_id,
        "salesforce",
        saved.user_id,
      );
    }
  }
  async disconnect(context: TeamContext) {
    if (!context.canManage)
      throw new CrmError(
        "forbidden",
        "Only your team owner can disconnect Salesforce.",
        403,
      );

    if (!(await this.store.connection(context.teamId))) return;
    const operationId = randomUUID();
    const connection = await this.store.lock(context.teamId, operationId);

    if (!connection)
      throw new CrmError(
        "busy",
        "Salesforce is busy exporting. Try disconnecting after it finishes.",
        409,
      );

    try {
      await this.store.updateConnection(connection, {
        status: "disconnected",
        access_token_encrypted: null,
        refresh_token_encrypted: null,
      });

      if ("setActive" in this.store && "settings" in this.store) {
        const crmStore = this.store as SupabaseStore;
        const settings = await crmStore.settings(context.teamId);

        if (settings.active_provider === "salesforce")
          await crmStore.setActive(context.teamId, null, context.userId);
      }
    } finally {
      await this.store.release(connection.id, operationId);
    }
  }
  async export(
    context: TeamContext,
    lead: Record<string, unknown>,
  ) {
    const leadId = String(lead.id);
    const initial = await this.store.connection(context.teamId);

    if (!initial) throw noConnection();
    const prior = await this.store.exported(context.teamId, initial.id, leadId);

    if (prior && prior.status !== "failed") {
      event("salesforce_export_already_exists", {
        teamId: context.teamId,
        leadId,
      });

      return {
        ...exportMetadata(prior),
        alreadyExported: prior.status === "exported",
      };
    }

    if (initial.status === "disconnected") throw noConnection();

    if (initial.status === "reconnect_required")
      throw new CrmError(
        "reconnect_required",
        "Salesforce authorization expired. Reconnect Salesforce.",
        409,
      );
    const payload = leadPayload(lead);
    const operationId = randomUUID();
    const connection = await this.store.lock(context.teamId, operationId);

    if (!connection)
      throw new CrmError(
        "busy",
        "Salesforce is processing another request. Please try again shortly.",
        409,
      );

    try {
      if (
        connection.status !== "connected" ||
        !connection.access_token_encrypted ||
        !connection.refresh_token_encrypted
      )
        throw noConnection();

      // Decrypt before reserving: local configuration errors cannot have created a remote Lead.
      const session = {
        accessToken: decrypt(
          connection.access_token_encrypted,
          this.settings.encryptionKey,
          context.teamId,
        ),
        refreshToken: decrypt(
          connection.refresh_token_encrypted,
          this.settings.encryptionKey,
          context.teamId,
        ),
        instance: connection.instance_url,
      };

      const row: ExportRow = {
        id: randomUUID(),
        team_id: context.teamId,
        crm_connection_id: connection.id,
        opening_signal_lead_id: leadId,
        exported_by_user_id: context.userId,
        status: "pending",
      };

      if (!(await this.store.reserve(row)))
        return {
          ...exportMetadata(
            await this.store.exported(context.teamId, connection.id, leadId),
          ),
          alreadyExported: false,
        };
      event("salesforce_export_started", {
        teamId: context.teamId,
        leadId,
        salesforceOrgId: connection.salesforce_org_id,
      });
      let result;

      try {
        result = await this.client.createLead(
          session,
          payload,
          async (tokens) => {
            await this.store.updateConnection(connection, {
              access_token_encrypted: encrypt(
                tokens.access_token,
                this.settings.encryptionKey,
                context.teamId,
              ),
              ...(tokens.refresh_token
                ? {
                    refresh_token_encrypted: encrypt(
                      tokens.refresh_token,
                      this.settings.encryptionKey,
                      context.teamId,
                    ),
                  }
                : {}),
              instance_url: tokens.instance_url,
            });
          },
        );
      } catch (error) {
        const known = error instanceof CrmError;

        // Only definite API rejection or failed refresh is safe to retry. Every unknown outcome stays closed.
        const safeRetry =
          known &&
          ["salesforce_validation", "reconnect_required"].includes(error.code);

        await this.store.finish(row, {
          status: safeRetry ? "failed" : "uncertain",
          error_code: known ? error.code : "export_uncertain",
        });

        if (known && error.code === "reconnect_required")
          await this.store.updateConnection(connection, {
            status: "reconnect_required",
          });
        event("salesforce_export_failed", {
          teamId: context.teamId,
          leadId,
          code: known ? error.code : "export_uncertain",
        });

        if (!safeRetry) return { status: "uncertain", alreadyExported: false };
        throw error;
      }

      // If receipt persistence fails after Salesforce succeeds, leave pending: never repeat the POST.
      await this.store.finish(row, {
        status: "exported",
        external_record_id: result.id,
        external_instance_url: result.instance,
      });
      event("salesforce_export_succeeded", {
        teamId: context.teamId,
        leadId,
        salesforceOrgId: connection.salesforce_org_id,
        recordId: result.id,
      });

      return {
        status: "exported",
        alreadyExported: false,
        recordId: result.id,
        recordUrl: recordUrl(result.instance, result.id),
      };
    } finally {
      await this.store.release(connection.id, operationId);
    }
  }
}
