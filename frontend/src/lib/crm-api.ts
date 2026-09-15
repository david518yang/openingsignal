import { getSupabaseClient } from "@/lib/supabase-client";
import {
  safeSalesforceRecordUrl,
  salesforceRequest,
  SalesforceRequestError,
  type SalesforceExport,
  type SalesforceStatus,
} from "@/lib/salesforce-api";

export type CrmProvider = "salesforce" | "hubspot";

export type CrmExport = {
  status: "exported" | "pending" | "uncertain";
  provider?: CrmProvider;
  recordId?: string;
  recordUrl?: string;
  alreadyExported?: boolean;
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
 * Browser CRM contract (FM-OS-194). Parallel to Salesforce FE routes.
 *
 * Per provider (salesforce | hubspot) — same verbs/payloads as Salesforce:
 *   GET  /api/integrations/{provider}/connect              → { authorizationUrl }
 *   POST /api/integrations/{provider}/connect              → same (HubSpot BE may POST)
 *   GET  /api/integrations/{provider}/callback             OAuth return (PKCE S256)
 *   GET  /api/integrations/{provider}/status?leadId=       → connected + optional export
 *   POST /api/integrations/{provider}/disconnect           {}
 *   POST /api/integrations/{provider}/export               { leadId, listId? }
 *
 * Unified CRM (preferred by this FE):
 *   GET  /api/integrations/crm/status?leadId=
 *   POST /api/integrations/crm/active                      { provider: "salesforce" | "hubspot" | "none" }
 *   POST /api/integrations/crm/export                      { leadId, listId? }
 *
 * Connect is GET with no body (Salesforce-identical). HubSpot authorize/token
 * use Authorization Code + S256 PKCE + client secret, same as Salesforce.
 * listId is an optional HubSpot static-list stub; omit unless a later setting
 * supplies one. Default export is Contact + Company upsert only.
 *
 * Salesforce-only /api/integrations/salesforce/* remains the fallback when
 * unified CRM routes are not deployed yet.
 *
 * @see docs/fm-os-194-be-coord.md
 */
export async function crmRequest<T>(
  path: string,
  body?: object,
): Promise<T> {
  const client = getSupabaseClient();
  const session = client
    ? (await client.auth.getSession()).data.session
    : null;
  if (!session)
    throw new CrmRequestError("Sign in to use CRM export.", "unauthorized");
  const response = await fetch(`/api/integrations/${path}`, {
    method: body ? "POST" : "GET",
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
    ? providerFromSalesforce(
        salesforce,
        activeCrm === "salesforce",
      )
    : emptyProvider();
  const hsRaw = hubspot ?? emptyProvider();
  const hs = {
    ...hsRaw,
    enabled:
      activeCrm === "hubspot" &&
      hsRaw.connected &&
      !hsRaw.requiresReconnect,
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
  const query = leadId ? `status?leadId=${encodeURIComponent(leadId)}` : "status";
  try {
    return await crmRequest<CrmStatus>(`crm/${query}`);
  } catch (error) {
    if (
      !(error instanceof CrmRequestError) ||
      !["unavailable", "not_found"].includes(error.code)
    ) {
      throw error;
    }
  }
  // TODO(FM-OS-194-BE): remove Salesforce-only fallback once /api/integrations/crm/status is live.
  const salesforce = await salesforceRequest<SalesforceStatus>(
    leadId ? `status?leadId=${encodeURIComponent(leadId)}` : "status",
  );
  return composeCrmStatus(salesforce, emptyProvider(), salesforce.connected ? "salesforce" : null);
}

export async function connectCrm(
  provider: CrmProvider,
): Promise<{ authorizationUrl: string }> {
  return crmRequest<{ authorizationUrl: string }>(`${provider}/connect`);
}

export async function disconnectCrm(provider: CrmProvider): Promise<void> {
  await crmRequest(`${provider}/disconnect`, {});
}

export async function setActiveCrm(
  provider: CrmProvider | "none" | null,
): Promise<CrmStatus> {
  return crmRequest<CrmStatus>("crm/active", {
    provider: provider ?? "none",
  });
}

export async function exportCrmLead(
  leadId: string,
  options?: { listId?: string },
): Promise<CrmExport> {
  const body = options?.listId
    ? { leadId, listId: options.listId }
    : { leadId };
  try {
    return await crmRequest<CrmExport>("crm/export", body);
  } catch (error) {
    if (
      !(error instanceof CrmRequestError) ||
      !["unavailable", "not_found"].includes(error.code)
    ) {
      throw error;
    }
  }
  // TODO(FM-OS-194-BE): remove Salesforce-only fallback once /api/integrations/crm/export is live.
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
