import "server-only";
import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { canonicalLead, leadAccessForContext } from "@/lib/salesforce/lead";
import { CrmError, parseCrmExportBody } from "@/lib/salesforce/core";
import { authenticatedTeam } from "@/lib/salesforce/access";
import { exportMetadata } from "@/lib/salesforce/service";
import { SupabaseStore, type Connection } from "@/lib/salesforce/store";
import { freshSalesforceFetch } from "@/lib/salesforce/fresh-fetch";
import { hubspotConfig, hubspotRecordUrl } from "@/lib/hubspot/core";
import { HubSpotService } from "@/lib/hubspot/service";
import { resolveActiveCrm } from "@/lib/crm/active";
import { proxyCrmBackend } from "@/lib/crm/backend";
import type { CanonicalCrmStatus, CrmProviderStatus, CrmStatus } from "@/lib/crm-api";

const createCrmClient = () => createServiceRoleClient(freshSalesforceFetch);

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function providerStatus(
  connection: Connection | undefined,
  enabled: boolean,
  canManage: boolean,
): CrmProviderStatus {
  const connected = connection?.status === "connected";
  return {
    connected,
    enabled: enabled && connected && connection?.status !== "reconnect_required",
    canManage,
    requiresReconnect: connection?.status === "reconnect_required",
    connection: connection
      ? {
          ...(connection.salesforce_org_id
            ? { orgId: connection.salesforce_org_id }
            : {}),
          ...(connection.hubspot_portal_id
            ? { portalId: connection.hubspot_portal_id }
            : {}),
        }
      : null,
  };
}

export async function crmStatusFor(
  request: NextRequest,
  leadId?: string | null,
): Promise<CrmStatus> {
  const context = await authenticatedTeam(request, {
    user: createServerClient,
    service: createCrmClient,
  });
  if (!context) {
    const empty: CrmProviderStatus = {
      connected: false,
      enabled: false,
      canManage: false,
      requiresReconnect: false,
      connection: null,
    };
    return {
      featureEnabled: false,
      pilotAdmin: false,
      teamAvailable: false,
      canManage: false,
      activeCrm: null,
      providers: { salesforce: empty, hubspot: empty },
      export: null,
    };
  }
  const store = new SupabaseStore(createCrmClient());
  const [connections, settings] = await Promise.all([
    store.allConnections(context.teamId),
    store.settings(context.teamId),
  ]);
  const byProvider = new Map(
    connections.map((row) => [row.provider || "salesforce", row]),
  );
  const salesforce = byProvider.get("salesforce");
  const hubspot = byProvider.get("hubspot");
  const activeCrm = resolveActiveCrm(settings, { salesforce, hubspot });
  let leadExport = null;
  if (leadId && activeCrm) {
    const connection = byProvider.get(activeCrm);
    if (connection) {
      const loaded = await canonicalLead(
        request,
        leadId,
        leadAccessForContext(context, createServerClient, requireRestaurantMapAccess),
      );
      if (!loaded.response) {
        const row = await store.exported(context.teamId, connection.id, leadId);
        const meta = exportMetadata(row);
        if (meta) {
          leadExport = {
            ...meta,
            provider: activeCrm,
            ...(activeCrm === "hubspot" &&
            meta.status === "exported" &&
            row?.external_record_id
              ? {
                  recordUrl: hubspotRecordUrl(
                    connection.hubspot_portal_id || "",
                    row.external_record_id,
                  ),
                }
              : {}),
          };
        }
      }
    }
  }
  return {
    featureEnabled: true,
    pilotAdmin: context.pilotAdmin === true,
    teamAvailable: true,
    canManage: context.canManage,
    activeCrm,
    providers: {
      salesforce: providerStatus(
        salesforce,
        activeCrm === "salesforce",
        context.canManage,
      ),
      hubspot: providerStatus(hubspot, activeCrm === "hubspot", context.canManage),
    },
    export: leadExport,
  };
}

/** BE #802 GET /api/integrations/crm payload (`active` + per-CRM connected/enabled). */
export function toCanonicalCrmStatus(status: CrmStatus): CanonicalCrmStatus {
  return {
    salesforce: {
      connected: status.providers.salesforce.connected,
      enabled: status.providers.salesforce.enabled,
      canManage: status.providers.salesforce.canManage,
      requiresReconnect: status.providers.salesforce.requiresReconnect,
      connection: status.providers.salesforce.connection,
    },
    hubspot: {
      connected: status.providers.hubspot.connected,
      enabled: status.providers.hubspot.enabled,
      canManage: status.providers.hubspot.canManage,
      requiresReconnect: status.providers.hubspot.requiresReconnect,
      connection: status.providers.hubspot.connection,
    },
    active: status.activeCrm ?? "none",
    featureEnabled: status.featureEnabled,
    pilotAdmin: status.pilotAdmin,
    teamAvailable: status.teamAvailable,
    canManage: status.canManage,
    export: status.export ?? null,
  };
}

export async function handleCrm(
  action: "status" | "active" | "export",
  request: NextRequest,
) {
  const backendPath =
    action === "status"
      ? "/api/integrations/crm"
      : action === "active"
        ? "/api/integrations/crm/active"
        : "/api/integrations/crm/export";
  const proxied = await proxyCrmBackend(request.clone(), backendPath);
  if (proxied) return proxied;
  try {
    if (action === "status") {
      return json(
        toCanonicalCrmStatus(
          await crmStatusFor(request, request.nextUrl.searchParams.get("leadId")),
        ),
      );
    }
    const context = await authenticatedTeam(request, {
      user: createServerClient,
      service: createCrmClient,
    });
    if (!context)
      throw new CrmError(
        "feature_unavailable",
        "CRM export is available only to configured pilot admins.",
        403,
      );
    if (!context.canManage)
      throw new CrmError(
        "forbidden",
        "Only your team owner can change the active CRM.",
        403,
      );
    const store = new SupabaseStore(createCrmClient());
    if (action === "active") {
      let body: { active?: unknown; provider?: unknown };
      try {
        body = await request.json();
      } catch {
        throw new CrmError("invalid_request", "Provide an active CRM.");
      }
      // Canonical key is `active` (BE #802). `provider` is not part of the contract.
      const raw = body.active;
      const provider = raw === "none" || raw === null ? null : raw;
      if (
        provider !== null &&
        provider !== "salesforce" &&
        provider !== "hubspot"
      )
        throw new CrmError("invalid_request", "Provide an active CRM.");
      if (provider) {
        const connection = await store.providerConnection(
          context.teamId,
          provider,
        );
        if (connection?.status !== "connected")
          throw new CrmError(
            "no_connection",
            `Connect ${provider === "hubspot" ? "HubSpot" : "Salesforce"} before enabling it.`,
            409,
          );
      }
      await store.setActive(context.teamId, provider, context.userId);
      return json(toCanonicalCrmStatus(await crmStatusFor(request)));
    }
    let body;
    try {
      body = await request.json();
    } catch {
      throw new CrmError("invalid_request", "Provide a lead ID.");
    }
    const [exportConnections, exportSettings] = await Promise.all([
      store.allConnections(context.teamId),
      store.settings(context.teamId),
    ]);
    const exportByProvider = new Map(
      exportConnections.map((row) => [row.provider || "salesforce", row]),
    );
    const active = resolveActiveCrm(exportSettings, {
      salesforce: exportByProvider.get("salesforce"),
      hubspot: exportByProvider.get("hubspot"),
    });
    if (!active)
      throw new CrmError(
        "no_active_crm",
        "Enable a CRM in Settings before exporting leads.",
        409,
      );
    const connection = exportByProvider.get(active);
    if (connection?.status === "reconnect_required")
      throw new CrmError(
        "reconnect_required",
        `${active === "hubspot" ? "HubSpot" : "Salesforce"} authorization expired. Reconnect to export leads.`,
        409,
      );
    if (connection?.status !== "connected")
      throw new CrmError(
        "no_connection",
        `Connect ${active === "hubspot" ? "HubSpot" : "Salesforce"} before exporting leads.`,
        409,
      );
    const requireLeadAccess = leadAccessForContext(
      context,
      createServerClient,
      requireRestaurantMapAccess,
    );
    const parsed = parseCrmExportBody(body);
    const loaded = await canonicalLead(
      request,
      parsed.leadId,
      requireLeadAccess,
    );
    if (loaded.response) return loaded.response;
    if (active === "salesforce") {
      throw new CrmError(
        "salesforce_handled_by_frontend",
        "Salesforce export stays on the Vercel frontend.",
        409,
      );
    }
    const result = await new HubSpotService(store, hubspotConfig()).export(
      context,
      loaded.lead!,
      { listId: parsed.listId },
    );
    return json(
      result,
      result.status === "pending" || result.status === "uncertain" ? 202 : 200,
    );
  } catch (error) {
    const known = error instanceof CrmError;
    return json(
      {
        error: known
          ? error.message
          : "CRM integration is temporarily unavailable.",
        code: known ? error.code : "integration_unavailable",
      },
      known ? error.status : 503,
    );
  }
}
