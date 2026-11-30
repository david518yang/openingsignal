import { ensureHubSpotContactFields } from "./properties";
import { randomBytes, randomUUID } from "node:crypto";
import { hash, pkce, pilotAllows } from "@/lib/salesforce/core";
import type { TeamContext } from "@/lib/salesforce/service";
import type { ExportRow, SupabaseStore } from "@/lib/salesforce/store";
import {
  contactCompanyPayload,
  CrmError,
  decryptHubSpot,
  encryptHubSpot,
  HUBSPOT_SCOPES,
  hubspotRecordUrl,
  type HubSpotConfig,
} from "./core";
import { HubSpotClient, type HubSpotTokens } from "./client";

const event = (name: string, fields: Record<string, unknown>) =>
  console.info(name, fields);

// HubSpot search allows about 5 requests per second per portal. A read-only
// search is safe to repeat, so 429, 5xx and network errors are retried.
const SEARCH_ATTEMPTS = 3;
const MAX_RETRY_AFTER_MS = 10000;

const searchUnavailable = () =>
  new CrmError(
    "hubspot_search_unavailable",
    "HubSpot search did not respond, so no records were created that could be duplicates. Try again in a minute.",
    503,
  );

/** A contact that was not created because HubSpot could not confirm it was new. */
export type SkippedHubSpotContact = { name: string; reason: "search_unavailable" };

const contactName = (properties: Record<string, string>) =>
  [properties.firstname, properties.lastname].filter(Boolean).join(" ") || properties.email || "Contact";

const noConnection = () =>
  new CrmError(
    "no_connection",
    "Connect HubSpot before exporting leads.",
    409,
  );

export class HubSpotService {
  constructor(
    private store: SupabaseStore,
    private settings: HubSpotConfig,
    private client = new HubSpotClient(settings),
    private sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
  ) {}
  async connect(context: TeamContext) {
    if (!context.canManage)
      throw new CrmError(
        "forbidden",
        "Only your team owner can connect HubSpot.",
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
      verifier_encrypted: encryptHubSpot(
        proof.verifier,
        this.settings.encryptionKey,
        context.teamId,
      ),
      expires_at: new Date(Date.now() + 600000).toISOString(),
    });
    const url = new URL(this.settings.authorizeUrl);
    url.search = new URLSearchParams({
      client_id: this.settings.clientId,
      redirect_uri: this.settings.redirectUri,
      scope: HUBSPOT_SCOPES,
      state,
      code_challenge: proof.challenge,
      code_challenge_method: "S256",
    }).toString();
    event("hubspot_connection_started", { teamId: context.teamId });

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
        "HubSpot connection expired. Please connect again.",
      );
    const saved = await this.store.consumeState(hash(state), hash(browser));

    if (!saved)
      throw new CrmError(
        "invalid_state",
        "HubSpot connection expired. Please connect again.",
      );

    if (!pilotAllows(this.settings.pilot, saved.user_id, saved.team_id))
      throw new CrmError(
        "feature_unavailable",
        "HubSpot is available only to configured pilot admins.",
        403,
      );

    if (!(await this.store.owner(saved.team_id, saved.user_id)))
      throw new CrmError(
        "forbidden",
        "Only your team owner can connect HubSpot.",
        403,
      );

    if (denied || !code || code.length > 4096)
      throw new CrmError(
        "authorization_denied",
        "HubSpot authorization was not completed.",
      );

    const tokens = await this.client.exchange(
      code,
      decryptHubSpot(
        saved.verifier_encrypted,
        this.settings.encryptionKey,
        saved.team_id,
      ),
    );

    if (!tokens.refresh_token)
      throw new CrmError(
        "missing_refresh_token",
        "Enable HubSpot refresh token access, then reconnect.",
      );
    const identity = await this.client.identity(tokens.access_token);
    const existing = await this.store.providerConnection(saved.team_id, "hubspot");

    const patch = {
      provider: "hubspot" as const,
      hubspot_portal_id: identity.portalId,
      hubspot_user_id: identity.userId,
      salesforce_org_id: null,
      salesforce_user_id: null,
      instance_url: this.settings.apiBase,
      access_token_encrypted: encryptHubSpot(
        tokens.access_token,
        this.settings.encryptionKey,
        saved.team_id,
      ),
      refresh_token_encrypted: encryptHubSpot(
        tokens.refresh_token,
        this.settings.encryptionKey,
        saved.team_id,
      ),
      scopes: HUBSPOT_SCOPES,
      connected_by_user_id: saved.user_id,
      status: "connected" as const,
    };

    if (existing) {
      const operationId = randomUUID();

      const locked = await this.store.lockProvider(
        saved.team_id,
        "hubspot",
        operationId,
      );

      if (!locked)
        throw new CrmError(
          "busy",
          "HubSpot is busy exporting. Please reconnect after it finishes.",
          409,
        );

      try {
        if (locked.hubspot_portal_id && locked.hubspot_portal_id !== identity.portalId)
          throw new CrmError(
            "different_hubspot_portal",
            "Reconnect the same HubSpot portal to preserve export history. Contact support to change portals.",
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
        ...patch,
      });
    }

    event("hubspot_connection_succeeded", {
      teamId: saved.team_id,
      hubspotPortalId: identity.portalId,
    });
    await this.store.activateIfIdle(saved.team_id, "hubspot", saved.user_id);
  }
  async disconnect(context: TeamContext) {
    if (!context.canManage)
      throw new CrmError(
        "forbidden",
        "Only your team owner can disconnect HubSpot.",
        403,
      );

    if (!(await this.store.providerConnection(context.teamId, "hubspot"))) return;
    const operationId = randomUUID();

    const connection = await this.store.lockProvider(
      context.teamId,
      "hubspot",
      operationId,
    );

    if (!connection)
      throw new CrmError(
        "busy",
        "HubSpot is busy exporting. Try disconnecting after it finishes.",
        409,
      );

    try {
      await this.store.updateConnection(connection, {
        status: "disconnected",
        access_token_encrypted: null,
        refresh_token_encrypted: null,
      });
      const settings = await this.store.settings(context.teamId);

      if (settings.active_provider === "hubspot")
        await this.store.setActive(context.teamId, null, context.userId);
    } finally {
      await this.store.release(connection.id, operationId);
    }
  }
  async export(
    context: TeamContext,
    lead: Record<string, unknown>,
  ) {
    const leadId = String(lead.id);
    const initial = await this.store.providerConnection(context.teamId, "hubspot");

    if (!initial) throw noConnection();
    const prior = await this.store.exported(context.teamId, initial.id, leadId);

    if (prior && prior.status !== "failed") {
      event("hubspot_export_already_exists", {
        teamId: context.teamId,
        leadId,
      });

      return {
        status: prior.status,
        provider: "hubspot" as const,
        alreadyExported: prior.status === "exported",
        ...(prior.status === "exported"
          ? {
              recordId: prior.external_record_id,
              recordUrl: hubspotRecordUrl(
                initial.hubspot_portal_id || "",
                prior.external_record_id || "",
              ),
            }
          : {}),
      };
    }

    if (initial.status === "disconnected") throw noConnection();

    if (initial.status === "reconnect_required")
      throw new CrmError(
        "reconnect_required",
        "HubSpot authorization expired. Reconnect HubSpot.",
        409,
      );
    const payload = contactCompanyPayload(lead);
    const operationId = randomUUID();

    const connection = await this.store.lockProvider(
      context.teamId,
      "hubspot",
      operationId,
    );

    if (!connection)
      throw new CrmError(
        "busy",
        "HubSpot is processing another request. Please try again shortly.",
        409,
      );

    try {
      if (
        connection.status !== "connected" ||
        !connection.access_token_encrypted ||
        !connection.refresh_token_encrypted
      )
        throw noConnection();

      const session = {
        accessToken: decryptHubSpot(
          connection.access_token_encrypted,
          this.settings.encryptionKey,
          context.teamId,
        ),
        refreshToken: decryptHubSpot(
          connection.refresh_token_encrypted,
          this.settings.encryptionKey,
          context.teamId,
        ),
      };

      const persist = async (tokens: HubSpotTokens) => {
        await this.store.updateConnection(connection, {
          access_token_encrypted: encryptHubSpot(
            tokens.access_token,
            this.settings.encryptionKey,
            context.teamId,
          ),
          ...(tokens.refresh_token
            ? {
                refresh_token_encrypted: encryptHubSpot(
                  tokens.refresh_token,
                  this.settings.encryptionKey,
                  context.teamId,
                ),
              }
            : {}),
        });
      };

      await ensureHubSpotContactFields(
        (path, init) => this.client.api(session, path, init, persist),
        payload.contacts,
      );

      const row: ExportRow = {
        id: randomUUID(),
        team_id: context.teamId,
        crm_connection_id: connection.id,
        opening_signal_lead_id: leadId,
        exported_by_user_id: context.userId,
        status: "pending",
        provider: "hubspot",
        external_object_type: "Contact",
      };

      if (!(await this.store.reserve(row)))
        return {
          ok: false as const,
          provider: "hubspot" as const,
          status: "pending" as const,
          export_id: row.id,
          alreadyExported: false,
        };
      event("hubspot_export_started", {
        teamId: context.teamId,
        leadId,
        hubspotPortalId: connection.hubspot_portal_id,
      });

      try {
        const companyId = await this.upsertCompany(session, payload.company, persist);
        const contactIds: string[] = [];
        const skippedContacts: SkippedHubSpotContact[] = [];

        for (const contact of payload.contacts) {
          const id = await this.upsertContact(session, contact, companyId, persist);

          if (id) contactIds.push(id);
          else skippedContacts.push({ name: contactName(contact), reason: "search_unavailable" });
        }

        // No person was created, so a retry cannot duplicate one; the company is matched by name.
        if (!contactIds.length) throw searchUnavailable();

        if (skippedContacts.length)
          event("hubspot_contacts_skipped", {
            teamId: context.teamId,
            leadId,
            count: skippedContacts.length,
          });
        // The first contact is the lead's primary person, or the business contact.
        const contactId = contactIds[0];
        await this.store.finish(row, {
          status: "exported",
          external_record_id: contactId,
          external_instance_url: `https://app.hubspot.com/contacts/${connection.hubspot_portal_id}`,
          ...(skippedContacts.length ? { error_code: "hubspot_contacts_skipped" } : {}),
        });
        event("hubspot_export_succeeded", {
          teamId: context.teamId,
          leadId,
          recordId: contactId,
        });

        return {
          ok: true as const,
          provider: "hubspot" as const,
          status: "exported" as const,
          export_id: row.id,
          company_id: companyId,
          contact_id: contactId,
          contact_ids: contactIds,
          skipped_contacts: skippedContacts,
          alreadyExported: false,
          recordId: contactId,
          recordUrl: hubspotRecordUrl(connection.hubspot_portal_id || "", contactId),
        };
      } catch (error) {
        const known = error instanceof CrmError;

        const safeRetry =
          known &&
          ["hubspot_validation", "reconnect_required", "hubspot_search_unavailable"].includes(error.code);

        await this.store.finish(row, {
          status: safeRetry ? "failed" : "uncertain",
          error_code: known ? error.code : "export_uncertain",
        });

        if (known && error.code === "reconnect_required")
          await this.store.updateConnection(connection, {
            status: "reconnect_required",
          });
        event("hubspot_export_failed", {
          teamId: context.teamId,
          leadId,
          code: known ? error.code : "export_uncertain",
        });

        if (!safeRetry)
          return { status: "uncertain" as const, provider: "hubspot" as const, alreadyExported: false };
        throw error;
      }
    } finally {
      await this.store.release(connection.id, operationId);
    }
  }
  private async upsertCompany(
    session: { accessToken: string; refreshToken: string },
    properties: Record<string, string>,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ) {
    const found = await this.search(
      session,
      "companies",
      [{ propertyName: "name", operator: "EQ", value: properties.name }],
      persist,
    );

    if (found) {
      await this.patch(session, "companies", found, properties, persist);

      return found;
    }

    return this.create(session, "companies", properties, persist);
  }
  private async upsertContact(
    session: { accessToken: string; refreshToken: string },
    properties: Record<string, string>,
    companyId: string,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ): Promise<string | null> {
    // Re-pushing a lead must not duplicate people: match by email, else by
    // the same name already associated with this company.
    const name = (property: "firstname" | "lastname") =>
      properties[property]
        ? { propertyName: property, operator: "EQ", value: properties[property] }
        : { propertyName: property, operator: "NOT_HAS_PROPERTY" };

    let found: string | null;

    try {
      found =
        (properties.email
          ? await this.search(
              session,
              "contacts",
              [{ propertyName: "email", operator: "EQ", value: properties.email }],
              persist,
            )
          : null) ||
        (await this.search(
          session,
          "contacts",
          [
            name("firstname"),
            name("lastname"),
            { propertyName: "associations.company", operator: "EQ", value: companyId },
          ],
          persist,
        ));
    } catch (error) {
      // Without a confirmed search, creating could duplicate this person. Skip and report.
      if (error instanceof CrmError && error.code === "hubspot_search_unavailable") return null;
      throw error;
    }

    const contactId = found
      ? (await this.patch(session, "contacts", found, properties, persist), found)
      : await this.create(session, "contacts", properties, persist);

    await this.associate(session, contactId, companyId, persist);

    return contactId;
  }
  private async search(
    session: { accessToken: string; refreshToken: string },
    object: "companies" | "contacts",
    filters: Array<{ propertyName: string; operator: string; value?: string }>,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ): Promise<string | null> {
    // A failed search never means "not found": callers must not create on it.
    for (let attempt = 1; ; attempt++) {
      let response: Response | null = null;

      try {
        response = await this.client.api(
          session,
          `/crm/v3/objects/${object}/search`,
          {
            method: "POST",
            body: JSON.stringify({
              filterGroups: [{ filters }],
              limit: 1,
            }),
          },
          persist,
        );
      } catch (error) {
        // Expired authorization is not a search failure; a network error is retried.
        if (error instanceof CrmError && error.code === "reconnect_required") throw error;
      }

      if (response?.ok) {
        const body = (await response.json().catch(() => null)) as {
          results?: Array<{ id?: string }>;
        } | null;

        if (Array.isArray(body?.results)) return body.results[0]?.id || null;
      }

      const retryable = !response || response.ok || response.status === 429 || response.status >= 500;

      if (!retryable || attempt >= SEARCH_ATTEMPTS) {
        event("hubspot_search_failed", { object, status: response?.status ?? null, attempts: attempt });
        throw searchUnavailable();
      }

      const retryAfter = Number(response?.headers.get("retry-after"));
      await this.sleep(
        Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS)
          : 1000 * 2 ** (attempt - 1),
      );
    }
  }
  private async create(
    session: { accessToken: string; refreshToken: string },
    object: "companies" | "contacts",
    properties: Record<string, string>,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ) {
    const response = await this.client.api(
      session,
      `/crm/v3/objects/${object}`,
      { method: "POST", body: JSON.stringify({ properties }) },
      persist,
    );

    return this.readId(response, object, true);
  }
  private async patch(
    session: { accessToken: string; refreshToken: string },
    object: "companies" | "contacts",
    id: string,
    properties: Record<string, string>,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ) {
    const response = await this.client.api(
      session,
      `/crm/v3/objects/${object}/${id}`,
      { method: "PATCH", body: JSON.stringify({ properties }) },
      persist,
    );

    await this.readId(response, object, false);
  }
  private async associate(
    session: { accessToken: string; refreshToken: string },
    contactId: string,
    companyId: string,
    persist: (tokens: HubSpotTokens) => Promise<void>,
  ) {
    const response = await this.client.api(
      session,
      `/crm/v4/objects/contacts/${contactId}/associations/default/companies/${companyId}`,
      { method: "PUT" },
      persist,
    );

    if (!response.ok && response.status !== 409)
      throw new CrmError(
        "hubspot_validation",
        "HubSpot could not associate the contact with the company.",
        422,
      );
  }
  private async readId(
    response: Response,
    object: string,
    required: boolean,
  ) {
    let body: { id?: string } | null = null;

    try {
      body = await response.json();
    } catch {
      throw new CrmError(
        "export_uncertain",
        "HubSpot returned an unreadable result. Check HubSpot before retrying.",
        409,
      );
    }

    if (response.ok && body?.id) return body.id;

    if (!required && response.ok) return "";

    if (response.status >= 400 && response.status < 500 && response.status !== 401)
      throw new CrmError(
        "hubspot_validation",
        `HubSpot rejected this ${object.slice(0, -1)}. Check the connected portal's required fields.`,
        422,
      );
    throw new CrmError(
      "export_uncertain",
      "HubSpot could not confirm this export. Check HubSpot before retrying.",
      409,
    );
  }
}
