import "server-only";
import { NextRequest, NextResponse } from "next/server";
import {
  createServerClient,
  createServiceRoleClient,
} from "@/lib/supabase-server";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { exportOutsidePlan } from "@/lib/plan-lead-scope";
import {
  canonicalLead,
  verifyCanonicalLeadExists,
} from "./lead";
import { config, CrmError, exportLeadId } from "./core";
import { SalesforceService, connectionMetadata } from "./service";
import { SupabaseStore } from "./store";
import { authenticatedTeam } from "./access";
import { freshSalesforceFetch } from "./fresh-fetch";
import {
  proxyCrmBackend,
  salesforceBackendPath,
  type SalesforceBackendAction,
} from "@/lib/crm/backend";

const createCrmClient = () => createServiceRoleClient(freshSalesforceFetch);
const COOKIE = "os_salesforce_oauth";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

export async function handleSalesforce(
  action: SalesforceBackendAction,
  request: NextRequest,
) {
  // An export sends lead data out, so it needs the same plan as the map, also
  // when the backend CRM service answers.
  if (action === "export") {
    const access = await requireRestaurantMapAccess(request);

    if (!access.ok) return access.response;

    const refused = await exportOutsidePlan(request, access);

    if (refused) return refused;
  }

  // CRM_BACKEND_URL is the Salesforce cutover flag. Keep the local handler as
  // a review/dev fallback until FastAPI parity is deployed.
  const proxied = await proxyCrmBackend(
    request.clone(),
    salesforceBackendPath(action),
  );

  if (proxied) return proxied;

  try {
    if (action === "callback") {
      const settings = config(),
        store = new SupabaseStore(createCrmClient());

      const destination = new URL("/settings/integrations", settings.appOrigin);

      try {
        await new SalesforceService(store, settings).callback(
          request.nextUrl.searchParams.get("state"),
          request.cookies.get(COOKIE)?.value,
          request.nextUrl.searchParams.get("code"),
          request.nextUrl.searchParams.has("error"),
        );
        destination.searchParams.set("salesforce", "connected");
      } catch (error) {
        const code =
          error instanceof CrmError ? error.code : "connection_failed";

        console.info("salesforce_connection_failed", { code });
        destination.searchParams.set("salesforce", code);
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
          pilotAdmin: false,
          connected: false,
          canManage: false,
          teamAvailable: false,
          requiresReconnect: false,
          export: null,
        });
      throw new CrmError(
        "feature_unavailable",
        "Salesforce is available only to configured pilot admins.",
        403,
      );
    }


    const store = new SupabaseStore(createCrmClient());

    if (action === "status") {
      const leadId = request.nextUrl.searchParams.get("leadId");

      const [leadCheck, connection] = await Promise.all([
        leadId
          ? verifyCanonicalLeadExists(request, leadId, requireRestaurantMapAccess)
          : Promise.resolve(null),
        store.connection(context.teamId),
      ]);

      if (leadCheck && !leadCheck.ok) return leadCheck.response;

      const row =
        connection && leadId
          ? await store.exported(context.teamId, connection.id, leadId)
          : null;

      return json(connectionMetadata(context, connection, row));
    }

    const settings = config(),
      service = new SalesforceService(store, settings);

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

    let body;

    try {
      body = await request.json();
    } catch {
      throw new CrmError("invalid_request", "Provide a lead ID.");
    }

    const loaded = await canonicalLead(
      request,
      exportLeadId(body),
      requireRestaurantMapAccess,
    );

    if (loaded.response) return loaded.response;
    const result = await service.export(context, loaded.lead!);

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
          : "Salesforce integration is temporarily unavailable.",
        code: known ? error.code : "integration_unavailable",
      },
      known ? error.status : 503,
    );
  }
}
