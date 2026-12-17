import { z } from "zod";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  safeSalesforceRecordUrl,
  salesforceRequest,
  SalesforceRequestError,
  type SalesforceStatus,
} from "@/lib/salesforce-api";
import type { JsonObject } from "@/lib/json-value";

export type CrmProvider = "salesforce" | "hubspot" | "freshsales" | "twenty";

export type CrmActive = CrmProvider | "none";

export type CrmExport = {
  status: "exported" | "pending" | "uncertain";
  provider?: CrmProvider;
  recordId?: string;
  recordUrl?: string;
  alreadyExported?: boolean;
  exportId?: string;
  companyId?: string;
  /** Resolved CRM opportunity stage (e.g. Twenty workspace stage). */
  stage?: string;
  /** HubSpot people not created because HubSpot could not confirm they were new. */
  skippedContacts?: string[];
};

export type CrmProviderStatus = {
  connected: boolean;
  enabled: boolean;
  canManage: boolean;
  requiresReconnect: boolean;
  connection?: { orgId?: string; portalId?: string; instanceUrl?: string } | null;
};

export type CrmStatus = {
  featureEnabled: boolean;
  pilotAdmin?: boolean;
  teamAvailable: boolean;
  canManage: boolean;
  activeCrm: CrmProvider | null;
  providers: Record<CrmProvider, CrmProviderStatus>;
  export?: CrmExport | null;
};

/**
 * Hetzner openingsignal_backend PR #802 slim status.
 * `active` is `"salesforce" | "hubspot" | "none"`. Extra fields are optional
 * FE-adapter extensions and are ignored when absent.
 */
export type CanonicalCrmStatus = {
  salesforce: {
    connected: boolean;
    enabled: boolean;
    canManage?: boolean;
    requiresReconnect?: boolean;
    connection?: CrmProviderStatus["connection"];
  };
  hubspot: {
    connected: boolean;
    enabled: boolean;
    canManage?: boolean;
    requiresReconnect?: boolean;
    connection?: CrmProviderStatus["connection"];
  };
  freshsales?: {
    connected: boolean;
    enabled: boolean;
    canManage?: boolean;
    requiresReconnect?: boolean;
    connection?: CrmProviderStatus["connection"];
  };
  twenty?: {
    connected: boolean;
    enabled: boolean;
    canManage?: boolean;
    requiresReconnect?: boolean;
    connection?: CrmProviderStatus["connection"];
  };
  active: CrmActive | null;
  featureEnabled?: boolean;
  pilotAdmin?: boolean;
  teamAvailable?: boolean;
  canManage?: boolean;
  export?: CrmExport | null;
};

export class CrmRequestError extends Error {
  constructor(
    message: string,
    public code: string,
  ) {
    super(message);
  }
}

export const CRM_LABEL: Record<CrmProvider, string> = {
  salesforce: "Salesforce",
  hubspot: "HubSpot",
  freshsales: "Freshworks",
  twenty: "Twenty",
};

/**
 * Browser CRM contract — FastAPI CRM (do not invent FE-only paths).
 *
 * Canonical:
 *   GET   /api/integrations/crm            team-level status (no ?leadId=)
 *   POST  /api/integrations/crm/active     { active: "salesforce" | "hubspot" | "none" }
 *   GET/POST /api/integrations/hubspot/connect   PKCE start; callback when `code`/`error`
 *   POST  /api/integrations/hubspot/disconnect
 *   GET   /api/integrations/salesforce/connect   PKCE start
 *   GET   /api/integrations/salesforce/callback  OAuth callback
 *   GET   /api/integrations/salesforce/status    pilot-safe status/receipt
 *   POST  /api/integrations/salesforce/disconnect
 *   POST  /api/integrations/crm/export     { leadId } (BE also accepts restaurant_id)
 *
 * The same-origin Next routes are thin proxies when CRM_BACKEND_URL is set.
 * Both active providers export through /crm/export; FastAPI selects the CRM.
 *
 * @see docs/fm-os-196-salesforce-crm-cutover.md
 */
export async function crmRequest<T>(
  path: string,
  body?: JsonObject,
  method?: "GET" | "POST" | "PATCH",
): Promise<T> {
  const client = getSupabaseClient();

  const session = client
    ? (await client.auth.getSession()).data.session
    : null;

  if (!session)
    throw new CrmRequestError("Sign in to use CRM export.", "unauthorized");
  const verb = method ?? (body ? "POST" : "GET");

  const response = await fetch(`/api/integrations/${path}`, {
    method: verb,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await response.json().catch(() => null);

  if (!response.ok)
    throw new CrmRequestError(
      data?.error || "CRM is unavailable. Please try again.",
      data?.code ||
        data?.error_code ||
        (response.status === 404 ? "not_found" : "unavailable"),
    );

  return data as T;
}

function emptyProvider(): CrmProviderStatus {
  return {
    connected: false,
    enabled: false,
    canManage: false,
    requiresReconnect: false,
    connection: null,
  };
}

export function isCrmProvider(value: unknown): value is CrmProvider {
  return (
    value === "salesforce" ||
    value === "hubspot" ||
    value === "freshsales" ||
    value === "twenty"
  );
}

export function parseActiveCrm(value: unknown): CrmProvider | null {
  if (value === "none" || value == null || value === "") return null;

  return isCrmProvider(value) ? value : null;
}

export function activeCrmBody(
  provider: CrmProvider | "none" | null,
): { active: CrmActive } {
  return { active: provider ?? "none" };
}

/** Where lead export is sent for the current active CRM. */
export function crmExportTarget(
  active: CrmProvider | null,
): "crm/export" | null {
  return active ? "crm/export" : null;
}

/** Prefer `{ leadId }` to match Salesforce FE. BE also accepts `restaurant_id`. */
export type CrmLeadKind = "food" | "retail";

type CrmExportBody = { leadId: string; leadKind?: CrmLeadKind; stage?: string };

/**
 * Some ids exist as both a food and a retail lead. Sending the kind makes the
 * backend export the lead the user is looking at. Optional `stage` overrides
 * the target CRM opportunity stage (e.g. Twenty workspace stage names).
 */
export function crmExportBody(
  leadId: string,
  leadKind?: CrmLeadKind | null,
  stage?: string | null,
): CrmExportBody {
  const body: CrmExportBody = { leadId };

  if (leadKind) body.leadKind = leadKind;

  const trimmedStage = typeof stage === "string" ? stage.trim() : "";

  if (trimmedStage) body.stage = trimmedStage;

  return body;
}

/**
 * BE success: `{ ok, provider, status, export_id, company_id, contact_id }`.
 * Also accepts the local adapter `{ status, recordId, recordUrl }` shape.
 */
export function normalizeCrmExport(
  raw: unknown,
  portalId?: string,
  fallbackProvider: CrmProvider = "hubspot",
): CrmExport {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const provider = isCrmProvider(data.provider)
    ? data.provider
    : fallbackProvider;

  const contactId =
    typeof data.contact_id === "string" && data.contact_id
      ? data.contact_id
      : undefined;

  const companyId =
    typeof data.company_id === "string" && data.company_id
      ? data.company_id
      : undefined;

  const recordId =
    contactId ||
    (typeof data.record_id === "string" && data.record_id
      ? data.record_id
      : typeof data.recordId === "string" && data.recordId
        ? data.recordId
        : companyId);

  const exportId =
    typeof data.export_id === "string" && data.export_id
      ? data.export_id
      : undefined;

  const ok = data.ok !== false;

  const status =
    data.status === "pending" ||
    data.status === "uncertain" ||
    data.status === "exported"
      ? data.status
      : ok
        ? "exported"
        : "uncertain";

  const providedUrl =
    typeof data.record_url === "string"
      ? data.record_url
      : typeof data.recordUrl === "string"
        ? data.recordUrl
        : undefined;

  const hubspotUrl =
    provider === "hubspot" && portalId
      ? contactId
        ? `https://app.hubspot.com/contacts/${portalId}/contact/${contactId}`
        : companyId
          ? `https://app.hubspot.com/contacts/${portalId}/record/0-2/${companyId}`
          : undefined
      : undefined;

  const instanceUrl =
    typeof data.instance_url === "string" ? data.instance_url : undefined;

  const skippedContacts = Array.isArray(data.skipped_contacts)
    ? data.skipped_contacts.flatMap((item: unknown) => {
        const name =
          item && typeof item === "object"
            ? (item as Record<string, unknown>).name
            : undefined;

        return typeof name === "string" && name ? [name] : [];
      })
    : [];

  const salesforceUrl =
    provider === "salesforce" && instanceUrl && recordId
      ? safeSalesforceRecordUrl(`${instanceUrl.replace(/\/$/, "")}/${recordId}`)
      : undefined;

  const stage =
    typeof data.stage === "string" && data.stage.trim()
      ? data.stage.trim()
      : undefined;

  return {
    status,
    provider,
    recordId,
    recordUrl: providedUrl || hubspotUrl || salesforceUrl,
    alreadyExported: Boolean(data.alreadyExported ?? data.already_exported),
    exportId,
    companyId,
    ...(stage ? { stage } : {}),
    ...(skippedContacts.length ? { skippedContacts } : {}),
  };
}

export function overlaySalesforceStatus(
  crm: CrmStatus,
  sf: SalesforceStatus,
): CrmStatus {
  return {
    ...crm,
    featureEnabled: sf.featureEnabled,
    pilotAdmin: sf.pilotAdmin ?? crm.pilotAdmin,
    teamAvailable: sf.teamAvailable || crm.teamAvailable,
    canManage: sf.canManage || crm.canManage,
    providers: {
      ...crm.providers,
      salesforce: providerFromSalesforce(sf, crm.activeCrm === "salesforce"),
    },
    export: crm.export ?? (sf.export as CrmExport | null) ?? null,
  };
}

function providerRow(
  raw: unknown,
  fallbackEnabled: boolean,
): CrmProviderStatus {
  if (!raw || typeof raw !== "object") {
    return { ...emptyProvider(), enabled: fallbackEnabled };
  }

  const row = raw as Record<string, unknown>;
  const connected = Boolean(row.connected);

  const requiresReconnect = Boolean(
    row.requiresReconnect ?? row.requires_reconnect,
  );

  const enabled =
    typeof row.enabled === "boolean"
      ? row.enabled
      : fallbackEnabled && connected && !requiresReconnect;

  const rawConnection =
    row.connection && typeof row.connection === "object"
      ? (row.connection as Record<string, unknown>)
      : {};

  const orgId = [
    rawConnection.orgId,
    rawConnection.org_id,
    rawConnection.salesforceOrgId,
    rawConnection.salesforce_org_id,
    row.salesforce_org_id,
    row.org_id,
  ].find((value): value is string => typeof value === "string" && Boolean(value));

  const portalId = [
    rawConnection.portalId,
    rawConnection.portal_id,
    row.portal_id,
  ].find((value): value is string => typeof value === "string" && Boolean(value));

  const instanceUrl = [
    rawConnection.instanceUrl,
    rawConnection.instance_url,
  ].find((value): value is string => typeof value === "string" && Boolean(value));

  const connection =
    orgId || portalId || instanceUrl
      ? {
          ...(orgId ? { orgId } : {}),
          ...(portalId ? { portalId } : {}),
          ...(instanceUrl ? { instanceUrl } : {}),
        }
      : null;

  return {
    connected,
    enabled,
    canManage: Boolean(row.canManage ?? row.can_manage),
    requiresReconnect,
    connection,
  };
}

/**
 * Map BE #802 `{ salesforce, hubspot, active }` (and optional extras) or a
 * previously composed `CrmStatus` onto the Settings/Export UI shape.
 */
export function normalizeCrmStatus(raw: unknown): CrmStatus {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const nested =
    data.providers && typeof data.providers === "object"
      ? (data.providers as Record<string, unknown>)
      : null;

  const active = parseActiveCrm(data.active ?? data.activeCrm ?? data.active_crm);

  const salesforce = providerRow(
    data.salesforce ?? nested?.salesforce,
    active === "salesforce",
  );

  const hubspot = providerRow(
    data.hubspot ?? nested?.hubspot,
    active === "hubspot",
  );

  const freshsales = providerRow(
    data.freshsales ?? nested?.freshsales,
    active === "freshsales",
  );

  const twenty = providerRow(data.twenty ?? nested?.twenty, active === "twenty");

  return {
    featureEnabled:
      data.featureEnabled === undefined && data.feature_enabled === undefined
        ? true
        : Boolean(data.featureEnabled ?? data.feature_enabled),
    pilotAdmin:
      data.pilotAdmin === undefined && data.pilot_admin === undefined
        ? undefined
        : Boolean(data.pilotAdmin ?? data.pilot_admin),
    teamAvailable:
      data.teamAvailable === undefined && data.team_available === undefined
        ? true
        : Boolean(data.teamAvailable ?? data.team_available),
    canManage:
      data.canManage === undefined && data.can_manage === undefined
        ? Boolean(
            salesforce.canManage ||
              hubspot.canManage ||
              freshsales.canManage ||
              twenty.canManage,
          )
        : Boolean(data.canManage ?? data.can_manage),
    activeCrm: active,
    providers: { salesforce, hubspot, freshsales, twenty },
    export: (data.export as CrmExport | null) ?? null,
  };
}

export function providerFromSalesforce(
  status: SalesforceStatus,
  enabled: boolean,
): CrmProviderStatus {
  return {
    connected: status.connected,
    enabled: enabled && status.connected && !status.requiresReconnect,
    canManage: status.canManage,
    requiresReconnect: status.requiresReconnect,
    connection: status.connection?.salesforceOrgId
      ? { orgId: status.connection.salesforceOrgId }
      : null,
  };
}

/** Map the FastAPI snake_case or legacy Next status onto the UI contract. */
export function normalizeSalesforceStatus(raw: unknown): SalesforceStatus {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const rawConnection =
    data.connection && typeof data.connection === "object"
      ? (data.connection as Record<string, unknown>)
      : {};

  const salesforceOrgId = [
    rawConnection.salesforceOrgId,
    rawConnection.salesforce_org_id,
    rawConnection.orgId,
    rawConnection.org_id,
    data.salesforce_org_id,
  ].find((value): value is string => typeof value === "string" && Boolean(value));

  return {
    featureEnabled: Boolean(data.featureEnabled ?? data.feature_enabled),
    pilotAdmin:
      data.pilotAdmin === undefined && data.pilot_admin === undefined
        ? undefined
        : Boolean(data.pilotAdmin ?? data.pilot_admin),
    connected: Boolean(data.connected),
    canManage: Boolean(data.canManage ?? data.can_manage),
    teamAvailable: Boolean(data.teamAvailable ?? data.team_available),
    requiresReconnect: Boolean(
      data.requiresReconnect ?? data.requires_reconnect,
    ),
    connection: salesforceOrgId ? { salesforceOrgId } : null,
    export:
      data.export && typeof data.export === "object"
        ? normalizeCrmExport(data.export, undefined, "salesforce")
        : null,
  };
}

export function composeCrmStatus(
  salesforce: SalesforceStatus | null,
  hubspot: CrmProviderStatus | null,
  activeCrm: CrmProvider | null,
  leadExport?: CrmExport | null,
): CrmStatus {
  const sf = salesforce
    ? providerFromSalesforce(salesforce, activeCrm === "salesforce")
    : emptyProvider();

  const hsRaw = hubspot ?? emptyProvider();

  const hs = {
    ...hsRaw,
    enabled:
      activeCrm === "hubspot" && hsRaw.connected && !hsRaw.requiresReconnect,
  };

  const featureEnabled = Boolean(salesforce?.featureEnabled);

  const selected = (row: CrmProviderStatus) =>
    row.connected || row.requiresReconnect;

  const resolvedActive =
    activeCrm &&
    ((activeCrm === "salesforce" && selected(sf)) ||
      (activeCrm === "hubspot" && selected(hs)))
      ? activeCrm
      : null;

  return {
    featureEnabled,
    pilotAdmin: salesforce?.pilotAdmin,
    teamAvailable: Boolean(salesforce?.teamAvailable),
    canManage: Boolean(salesforce?.canManage),
    activeCrm: resolvedActive,
    providers: {
      salesforce: sf,
      hubspot: hs,
      freshsales: emptyProvider(),
      twenty: emptyProvider(),
    },
    export: leadExport ?? (salesforce?.export as CrmExport | null) ?? null,
  };
}

const CRM_TEAM_CACHE_TTL_MS = 30_000;
const CRM_LEAD_CACHE_TTL_MS = 30_000;
let cachedTeamCrm: { raw: unknown; at: number } | null = null;
let inflightTeamCrm: Promise<unknown> | null = null;
const cachedLeadStatus = new Map<string, { status: CrmStatus; at: number }>();

export function invalidateCrmStatusCache(leadId?: string): void {
  if (leadId) {
    cachedLeadStatus.delete(leadId);

    return;
  }

  cachedTeamCrm = null;
  cachedLeadStatus.clear();
}

async function fetchTeamCrmRaw(force = false): Promise<unknown> {
  if (!force && cachedTeamCrm && Date.now() - cachedTeamCrm.at < CRM_TEAM_CACHE_TTL_MS) {
    return cachedTeamCrm.raw;
  }

  if (!force && inflightTeamCrm) return inflightTeamCrm;

  const req = crmRequest<unknown>("crm")
    .then((raw) => {
      cachedTeamCrm = { raw, at: Date.now() };

      return raw;
    })
    .finally(() => {
      inflightTeamCrm = null;
    });

  inflightTeamCrm = req;

  return req;
}

export async function fetchCrmStatus(
  leadId?: string,
  options?: { force?: boolean },
): Promise<CrmStatus> {
  const force = Boolean(options?.force);

  if (leadId && !force) {
    const cached = cachedLeadStatus.get(leadId);

    if (cached && Date.now() - cached.at < CRM_LEAD_CACHE_TTL_MS) {
      return cached.status;
    }
  }

  const salesforcePath = leadId
    ? `status?leadId=${encodeURIComponent(leadId)}`
    : "status";

  try {
    const raw = await fetchTeamCrmRaw(force);
    const unified = normalizeCrmStatus(raw);

    const record =
      raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

    // Per-lead export receipts use the provider-specific Salesforce status.
    // Unified CRM status is team-level only (no ?leadId=). After FM-OS-196
    // that Salesforce route proxies to FastAPI when CRM_BACKEND_URL is set.
    const hasExplicitFeatureGate =
      typeof record.featureEnabled === "boolean" ||
      typeof record.feature_enabled === "boolean";

    const needsSalesforce =
      !hasExplicitFeatureGate ||
      Boolean(leadId && unified.activeCrm === "salesforce");

    if (!needsSalesforce) {
      if (leadId) cachedLeadStatus.set(leadId, { status: unified, at: Date.now() });

      return unified;
    }

    try {
      const overlaid = overlaySalesforceStatus(
        unified,
        normalizeSalesforceStatus(
          await salesforceRequest<unknown>(salesforcePath),
        ),
      );

      if (leadId) cachedLeadStatus.set(leadId, { status: overlaid, at: Date.now() });

      return overlaid;
    } catch {
      // A slim CRM status must never widen the pilot when the explicit
      // Salesforce gate cannot be verified.
      const fallback = hasExplicitFeatureGate
        ? unified
        : { ...unified, featureEnabled: false };

      return fallback;
    }
  } catch (error) {
    if (
      !(error instanceof CrmRequestError) ||
      !["unavailable", "not_found"].includes(error.code)
    ) {
      throw error;
    }
  }

  // Provider-status fallback when GET /api/integrations/crm is not deployed.
  const salesforce = normalizeSalesforceStatus(
    await salesforceRequest<unknown>(salesforcePath),
  );

  const composed = composeCrmStatus(
    salesforce,
    emptyProvider(),
    salesforce.connected ? "salesforce" : null,
  );

  if (leadId) cachedLeadStatus.set(leadId, { status: composed, at: Date.now() });

  return composed;
}

export async function connectCrm(
  provider: CrmProvider,
): Promise<{ authorizationUrl: string }> {
  return normalizeCrmAuthorization(
    await crmRequest<unknown>(`${provider}/connect`),
  );
}

/** Accept FastAPI snake_case and the legacy Next camelCase response. */
export function normalizeCrmAuthorization(
  raw: unknown,
): { authorizationUrl: string } {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const authorizationUrl =
    typeof data.authorization_url === "string"
      ? data.authorization_url
      : typeof data.authorizationUrl === "string"
        ? data.authorizationUrl
        : "";

  if (!authorizationUrl)
    throw new CrmRequestError(
      "CRM returned an invalid authorization response.",
      "invalid_response",
    );

  return { authorizationUrl };
}

export async function disconnectCrm(provider: CrmProvider): Promise<void> {
  await crmRequest(`${provider}/disconnect`, {});
  invalidateCrmStatusCache();
}

/**
 * Freshworks CRM has no OAuth app flow: a team owner pastes the org URL and a
 * user API key. The backend verifies the key, stores it encrypted, and makes
 * Freshworks the active CRM. The key is never returned.
 */
export async function connectFreshsales(
  bundleUrl: string,
  apiKey: string,
): Promise<CrmStatus> {
  const result = normalizeCrmStatus(
    await crmRequest<unknown>("freshsales/connect", {
      bundleUrl: bundleUrl.trim(),
      apiKey: apiKey.trim(),
    }),
  );

  invalidateCrmStatusCache();

  return result;
}

/**
 * Twenty fallback: a team owner pastes the workspace URL (cloud or
 * self-hosted https) and an API key. The backend verifies the key, stores it
 * encrypted, and makes Twenty the active CRM. The key is never returned.
 */
export async function connectTwenty(
  baseUrl: string,
  apiKey: string,
): Promise<CrmStatus> {
  const result = normalizeCrmStatus(
    await crmRequest<unknown>("twenty/connect", {
      baseUrl: baseUrl.trim(),
      apiKey: apiKey.trim(),
    }),
  );

  invalidateCrmStatusCache();

  return result;
}

/** Where the Twenty sign-in popup lands; it reports back and closes. */
export const TWENTY_OAUTH_DONE_PATH = "/integrations/twenty/done";

/**
 * Starts "Sign in with Twenty". A blank workspace URL means Twenty Cloud and
 * the workspace the user is signed in to there.
 */
export async function startTwentyOAuth(
  workspaceUrl: string,
): Promise<{ authorizationUrl: string }> {
  return normalizeCrmAuthorization(
    await crmRequest<unknown>("twenty/oauth/start", {
      workspaceUrl: workspaceUrl.trim(),
      returnTo: TWENTY_OAUTH_DONE_PATH,
    }),
  );
}

export const CRM_OAUTH_MESSAGE = "openingsignal:crm-oauth";

const crmOAuthMessageSchema = z.object({
  type: z.literal(CRM_OAUTH_MESSAGE),
  provider: z.literal("twenty"),
  result: z.string().max(80),
});

export type CrmOAuthMessage = z.infer<typeof crmOAuthMessageSchema>;

/** The sign-in popup's report, or null for any other message. */
export function parseCrmOAuthMessage(event: MessageEvent): CrmOAuthMessage | null {
  const parsed = crmOAuthMessageSchema.safeParse(event.data);

  return parsed.success ? parsed.data : null;
}

const TWENTY_OAUTH_ERRORS: Record<string, string> = {
  authorization_denied: "Twenty sign-in was cancelled.",
  invalid_oauth_state: "The Twenty sign-in expired. Please try again.",
  oauth_state_expired: "The Twenty sign-in expired. Please try again.",
  different_twenty_workspace:
    "Disconnect Twenty before connecting a different workspace.",
  twenty_unavailable: "Twenty is unavailable. Please try again later.",
  twenty_rate_limited: "Twenty is busy. Please try again in a minute.",
};

export function twentyOAuthErrorMessage(code: string): string {
  return (
    TWENTY_OAUTH_ERRORS[code] ??
    "Twenty sign-in did not complete. Please try again."
  );
}

export async function setActiveCrm(
  provider: CrmProvider | "none" | null,
): Promise<CrmStatus> {
  const result = normalizeCrmStatus(
    await crmRequest<unknown>("crm/active", activeCrmBody(provider)),
  );

  invalidateCrmStatusCache();

  return result;
}

export async function exportCrmLead(
  leadId: string,
  options?: {
    activeCrm?: CrmProvider | null;
    portalId?: string;
    leadKind?: CrmLeadKind | null;
    stage?: string | null;
  },
): Promise<CrmExport> {
  const active =
    options && "activeCrm" in options
      ? options.activeCrm ?? null
      : (await fetchCrmStatus()).activeCrm;

  const target = crmExportTarget(active);

  if (!target)
    throw new CrmRequestError(
      "Enable a CRM in Settings before exporting leads.",
      "no_active_crm",
    );

  const exported = normalizeCrmExport(
    await crmRequest<unknown>(
      target,
      crmExportBody(leadId, options?.leadKind, options?.stage),
    ),
    options?.portalId,
    active ?? "hubspot",
  );

  invalidateCrmStatusCache(leadId);

  return exported;
}

export function safeCrmRecordUrl(
  provider: CrmProvider | undefined,
  value?: string,
  instanceUrl?: string,
): string | undefined {
  if (provider === "hubspot") return safeHubSpotRecordUrl(value);

  if (provider === "freshsales") return safeFreshsalesRecordUrl(value);

  if (provider === "twenty") return safeTwentyRecordUrl(value, instanceUrl);

  return safeSalesforceRecordUrl(value);
}

/** A deal page on the org's own Freshworks host, nothing else. */
export function safeFreshsalesRecordUrl(value?: string): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash
    )
      return undefined;

    const host = /^[a-z0-9][a-z0-9-]*\.(myfreshworks\.com|freshsales\.io)$/.exec(
      url.hostname,
    );

    const path =
      host?.[1] === "myfreshworks.com"
        ? /^\/crm\/sales\/deals\/\d+$/
        : /^\/deals\/\d+$/;

    return host && path.test(url.pathname) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

const TWENTY_OPPORTUNITY_PATH =
  /^\/object\/opportunity\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * An opportunity page in the team's Twenty workspace, nothing else. Twenty
 * Cloud hosts are `*.twenty.com`. A self-hosted workspace is accepted only
 * when it has the same origin as the connected workspace URL.
 */
export function safeTwentyRecordUrl(
  value?: string,
  instanceUrl?: string,
): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !TWENTY_OPPORTUNITY_PATH.test(url.pathname)
    )
      return undefined;

    const cloud =
      !url.port && /^[a-z0-9][a-z0-9-]*\.twenty\.com$/.test(url.hostname);

    if (cloud) return url.href;

    const workspace = instanceUrl ? new URL(instanceUrl) : null;

    return workspace?.protocol === "https:" && workspace.origin === url.origin
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function safeHubSpotRecordUrl(value?: string): string | undefined {
  if (!value) return undefined;

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.search ||
      url.hash
    )
      return undefined;

    if (url.hostname !== "app.hubspot.com") return undefined;

    if (
      !/^\/contacts\/\d+\/record\/0-[12]\/\d+$/.test(url.pathname) &&
      !/^\/contacts\/\d+\/contact\/\d+$/.test(url.pathname)
    )
      return undefined;

    return url.href;
  } catch {
    return undefined;
  }
}

export function toCrmRequestError(error: unknown): CrmRequestError {
  if (error instanceof CrmRequestError) return error;

  if (error instanceof SalesforceRequestError)
    return new CrmRequestError(error.message, error.code);

  return new CrmRequestError(
    error instanceof Error ? error.message : "CRM is unavailable.",
    "unavailable",
  );
}
