import "server-only";
import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { canonicalLead, leadAccessForContext } from "@/lib/salesforce/lead";
import { CrmError, parseCrmExportBody } from "@/lib/salesforce/core";
import { SupabaseStore } from "@/lib/salesforce/store";
import { authenticatedTeam } from "@/lib/salesforce/access";
import { freshSalesforceFetch } from "@/lib/salesforce/fresh-fetch";
import { proxyCrmBackend } from "@/lib/crm/backend";
import { hubspotConfig, hubspotRecordUrl } from "./core";
import { HubSpotService } from "./service";
import {
  parseHubSpotSettingsBody,
  patchTouchesCredentials,
  redactHubSpotSecret,
} from "./settings";

const createCrmClient = () => createServiceRoleClient(freshSalesforceFetch);
const COOKIE = "os_hubspot_oauth";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

/**
 * FM-OS-199: the CRM backend must never echo `client_secret`. Re-serialize a
 * JSON settings response with every secret key removed so the browser can
 * only ever observe `client_secret_set`.
 */
async function redactSettingsResponse(
  upstream: NextResponse,
): Promise<NextResponse> {
  const contentType = upstream.headers.get("content-type") || "";
  if (!contentType.includes("json")) return upstream;
  let parsed: unknown;
  try {
    parsed = JSON.parse(await upstream.text());
  } catch {
    return json(
      { error: "HubSpot settings response was invalid.", code: "invalid_response" },
      502,
    );
  }
  return json(redactHubSpotSecret(parsed), upstream.status);
}

export async function handleHubSpot(
  action: "connect" | "callback" | "status" | "export" | "disconnect" | "settings",
  request: NextRequest,
) {
  const backendPath =
    action === "connect" || action === "callback"
      ? "/api/integrations/hubspot/connect"
      : action === "disconnect"
        ? "/api/integrations/hubspot/disconnect"
        : action === "settings"
          ? "/api/integrations/hubspot/settings"
          : null;
  if (backendPath) {
    const proxied = await proxyCrmBackend(request.clone(), backendPath);
    if (proxied)
      return action === "settings" ? redactSettingsResponse(proxied) : proxied;
  }
  try {
    if (action === "callback") {
      const settings = hubspotConfig(),
        store = new SupabaseStore(createCrmClient());
      const destination = new URL("/settings/integrations", settings.appOrigin);
      try {
        await new HubSpotService(store, settings).callback(
          request.nextUrl.searchParams.get("state"),
          request.cookies.get(COOKIE)?.value,
          request.nextUrl.searchParams.get("code"),
          request.nextUrl.searchParams.has("error"),
        );
        destination.searchParams.set("hubspot", "connected");
      } catch (error) {
        const code = error instanceof CrmError ? error.code : "connection_failed";
        console.info("hubspot_connection_failed", { code });
        destination.searchParams.set("hubspot", code);
      }
      const response = NextResponse.redirect(destination, 303);
      response.cookies.set(COOKIE, "", {
        httpOnly: true,
        secure: settings.redirectUri.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        domain: settings.cookieDomain,
        maxAge: 0,
      });
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    }
    const context = await authenticatedTeam(request, {
      user: createServerClient,
      service: createCrmClient,
    });
    if (!context) {
      if (action === "status")
        return json({
          featureEnabled: false,
          connected: false,
          canManage: false,
          teamAvailable: false,
          requiresReconnect: false,
          enabled: false,
          export: null,
        });
      throw new CrmError(
        "feature_unavailable",
        "HubSpot is available only to configured pilot admins.",
        403,
      );
    }
    const store = new SupabaseStore(createCrmClient());
    if (action === "status") {
      const connection = await store.providerConnection(context.teamId, "hubspot");
      const settings = await store.settings(context.teamId);
      const leadId = request.nextUrl.searchParams.get("leadId");
      let leadExport = null;
      if (leadId && connection) {
        const row = await store.exported(context.teamId, connection.id, leadId);
        if (row && row.status !== "failed") {
          leadExport = {
            status: row.status,
            provider: "hubspot",
            ...(row.status === "exported" && row.external_record_id
              ? {
                  recordId: row.external_record_id,
                  recordUrl: hubspotRecordUrl(
                    connection.hubspot_portal_id || "",
                    row.external_record_id,
                  ),
                }
              : {}),
          };
        }
      }
      return json({
        featureEnabled: true,
        connected: connection?.status === "connected",
        canManage: context.canManage,
        teamAvailable: true,
        requiresReconnect: connection?.status === "reconnect_required",
        enabled: settings.active_provider === "hubspot",
        connection: connection?.hubspot_portal_id
          ? { portalId: connection.hubspot_portal_id }
          : null,
        export: leadExport,
      });
    }
    const settings = hubspotConfig();
    const service = new HubSpotService(store, settings);
    if (action === "connect") {
      const result = await service.connect(context);
      const response = json({ authorizationUrl: result.authorizationUrl });
      response.cookies.set(COOKIE, result.browser, {
        httpOnly: true,
        secure: settings.redirectUri.startsWith("https:"),
        sameSite: "lax",
        path: "/",
        domain: settings.cookieDomain,
        maxAge: 600,
      });
      return response;
    }
    if (action === "disconnect") {
      await service.disconnect(context);
      return json({ disconnected: true });
    }
    if (action === "settings") {
      if (!context.canManage)
        throw new CrmError(
          "forbidden",
          "Only your team owner can change HubSpot settings.",
          403,
        );
      let settingsBody: unknown;
      try {
        settingsBody = await request.json();
      } catch {
        throw new CrmError("invalid_request", "Provide HubSpot settings.");
      }
      const parsed = parseHubSpotSettingsBody(settingsBody);
      if ("error" in parsed) throw new CrmError("invalid_request", parsed.error);
      // FM-OS-199: app credentials live only in the CRM backend (encrypted at
      // rest via CRM_TOKEN_ENCRYPTION_KEY). The local adapter has no safe
      // place for them, so it refuses rather than storing or echoing a secret.
      if (patchTouchesCredentials(parsed.patch))
        throw new CrmError(
          "crm_backend_required",
          "HubSpot app credentials are stored by the CRM backend. Configure CRM_BACKEND_URL to save them.",
          503,
        );
      // Stub: static_list_id accepted and ignored on export (BE #802).
      return json({
        settings: {
          client_id: null,
          client_secret_set: false,
          redirect_uri: null,
          static_list_id: parsed.patch.static_list_id ?? null,
          source: null,
        },
      });
    }
    let body;
    try {
      body = await request.json();
    } catch {
      throw new CrmError("invalid_request", "Provide a lead ID.");
    }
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
    const result = await service.export(context, loaded.lead!, {
      listId: parsed.listId,
    });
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
          : "HubSpot integration is temporarily unavailable.",
        code: known ? error.code : "integration_unavailable",
      },
      known ? error.status : 503,
    );
  }
}
