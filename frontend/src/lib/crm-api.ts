import { getSupabaseClient } from "@/lib/supabase-client";
import {
  safeSalesforceRecordUrl,
  salesforceRequest,
  SalesforceRequestError,
  type SalesforceExport,
  type SalesforceStatus,
} from "@/lib/salesforce-api";

export type CrmProvider = "salesforce" | "hubspot";
export type CrmActive = CrmProvider | "none";

export type CrmExport = {
  status: "exported" | "pending" | "uncertain";
  provider?: CrmProvider;
  recordId?: string;
  recordUrl?: string;
  alreadyExported?: boolean;
  exportId?: string;
  companyId?: string;
};

export type CrmProviderStatus = {
  connected: boolean;
  enabled: boolean;
  canManage: boolean;
  requiresReconnect: boolean;
  connection?: { orgId?: string; portalId?: string } | null;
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
  active: CrmActive;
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
};

/**
 * Browser CRM contract — Hetzner BE #802 (do not invent FE-only paths).
 *
 * Canonical:
 *   GET   /api/integrations/crm
 *   POST  /api/integrations/crm/active     { active: "salesforce" | "hubspot" | "none" }
 *   GET/POST /api/integrations/hubspot/connect   PKCE start; callback when `code`/`error`
 *   POST  /api/integrations/hubspot/disconnect
 *   PATCH /api/integrations/hubspot/settings     { static_list_id } stub (ignored on export)
 *   POST  /api/integrations/crm/export     HubSpot-active only (Company + Contact upsert)
 *
 * Salesforce OAuth/export stay on existing Vercel FE paths:
 *   GET  /api/integrations/salesforce/connect
 *   POST /api/integrations/salesforce/export   { leadId }
 *
 * BE refuses SF-active export on POST /crm/export with
 * `salesforce_handled_by_frontend`.
 *
 * @see docs/fm-os-194-be-coord.md
 */
export async function crmRequest<T>(
  path: string,
  body?: object,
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
      data?.code || (response.status === 404 ? "not_found" : "unavailable"),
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
  return value === "salesforce" || value === "hubspot";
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
): "crm/export" | "salesforce/export" | null {
  if (active === "hubspot") return "crm/export";
  if (active === "salesforce") return "salesforce/export";
  return null;
}

/** BE #802 accepts restaurant_id / lead_id / leadId for HubSpot export. */
export function crmExportBody(leadId: string, listId?: string) {
  return {
    leadId,
    lead_id: leadId,
    restaurant_id: leadId,
    ...(listId ? { listId, static_list_id: listId } : {}),
  };
}

/**
 * BE success: `{ ok, provider, status, export_id, company_id, contact_id }`.
 * Also accepts the local adapter `{ status, recordId, recordUrl }` shape.
 */
export function normalizeCrmExport(
  raw: unknown,
  portalId?: string,
): CrmExport {
  const data =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const contactId =
    typeof data.contact_id === "string" && data.contact_id
      ? data.contact_id
      : typeof data.recordId === "string" && data.recordId
        ? data.recordId
        : undefined;
  const companyId =
    typeof data.company_id === "string" && data.company_id
      ? data.company_id
      : undefined;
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
    typeof data.recordUrl === "string" ? data.recordUrl : undefined;
  const built =
    portalId && contactId
      ? `https://app.hubspot.com/contacts/${portalId}/contact/${contactId}`
      : undefined;
  return {
    status,
    provider: data.provider === "salesforce" ? "salesforce" : "hubspot",
    recordId: contactId,
    recordUrl: providedUrl || built,
    alreadyExported: Boolean(data.alreadyExported),
    exportId,
    companyId,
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
  const requiresReconnect = Boolean(row.requiresReconnect);
  const enabled =
    typeof row.enabled === "boolean"
      ? row.enabled
      : fallbackEnabled && connected && !requiresReconnect;
  const connection =
    row.connection && typeof row.connection === "object"
      ? (row.connection as CrmProviderStatus["connection"])
      : null;
  return {
    connected,
    enabled,
    canManage: Boolean(row.canManage),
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
  const active = parseActiveCrm(data.active ?? data.activeCrm);
  const salesforce = providerRow(
    data.salesforce ?? nested?.salesforce,
    active === "salesforce",
  );
  const hubspot = providerRow(
    data.hubspot ?? nested?.hubspot,
    active === "hubspot",
  );
  return {
    featureEnabled:
      data.featureEnabled === undefined ? true : Boolean(data.featureEnabled),
    pilotAdmin:
      data.pilotAdmin === undefined ? undefined : Boolean(data.pilotAdmin),
    teamAvailable:
      data.teamAvailable === undefined ? true : Boolean(data.teamAvailable),
    canManage:
      data.canManage === undefined
        ? Boolean(salesforce.canManage || hubspot.canManage)
        : Boolean(data.canManage),
    activeCrm: active,
    providers: { salesforce, hubspot },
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
    providers: { salesforce: sf, hubspot: hs },
    export: leadExport ?? (salesforce?.export as CrmExport | null) ?? null,
  };
}

export async function fetchCrmStatus(leadId?: string): Promise<CrmStatus> {
  const path = leadId
    ? `crm?leadId=${encodeURIComponent(leadId)}`
    : "crm";
  const salesforcePath = leadId
    ? `status?leadId=${encodeURIComponent(leadId)}`
    : "status";
  try {
    const raw = await crmRequest<unknown>(path);
    const unified = normalizeCrmStatus(raw);
    const record =
      raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    // Slim BE #802 omits the FE pilot gate. Overlay Vercel Salesforce status
    // so Settings Enable stays hidden for non-pilots and SF connected is true.
    if (typeof record.featureEnabled === "boolean") return unified;
    try {
      return overlaySalesforceStatus(
        unified,
        await salesforceRequest<SalesforceStatus>(salesforcePath),
      );
    } catch {
      return unified;
    }
  } catch (error) {
    if (
      !(error instanceof CrmRequestError) ||
      !["unavailable", "not_found"].includes(error.code)
    ) {
      throw error;
    }
  }
  // Salesforce-only fallback when GET /api/integrations/crm is not deployed.
  const salesforce = await salesforceRequest<SalesforceStatus>(salesforcePath);
  return composeCrmStatus(
    salesforce,
    emptyProvider(),
    salesforce.connected ? "salesforce" : null,
  );
}

export async function connectCrm(
  provider: CrmProvider,
): Promise<{ authorizationUrl: string }> {
  if (provider === "hubspot") {
    return crmRequest<{ authorizationUrl: string }>("hubspot/connect");
  }
  return crmRequest<{ authorizationUrl: string }>("salesforce/connect");
}

export async function disconnectCrm(provider: CrmProvider): Promise<void> {
  if (provider === "hubspot") {
    await crmRequest("hubspot/disconnect", {});
    return;
  }
  await crmRequest("salesforce/disconnect", {});
}

export async function updateHubSpotSettings(
  staticListId: string | null,
): Promise<{ ok: boolean; static_list_id: string | null }> {
  return crmRequest("hubspot/settings", { static_list_id: staticListId }, "PATCH");
}

export async function setActiveCrm(
  provider: CrmProvider | "none" | null,
): Promise<CrmStatus> {
  return normalizeCrmStatus(
    await crmRequest<unknown>("crm/active", activeCrmBody(provider)),
  );
}

export async function exportCrmLead(
  leadId: string,
  options?: {
    listId?: string;
    activeCrm?: CrmProvider | null;
    portalId?: string;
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
  if (target === "crm/export") {
    return normalizeCrmExport(
      await crmRequest<unknown>(
        "crm/export",
        crmExportBody(leadId, options?.listId),
      ),
      options?.portalId,
    );
  }
  const result = await salesforceRequest<SalesforceExport>("export", { leadId });
  return { ...result, provider: "salesforce" };
}

export function safeCrmRecordUrl(
  provider: CrmProvider | undefined,
  value?: string,
): string | undefined {
  if (provider === "hubspot") return safeHubSpotRecordUrl(value);
  return safeSalesforceRecordUrl(value);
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
      !/^\/contacts\/\d+\/record\/0-1\/\d+$/.test(url.pathname) &&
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
