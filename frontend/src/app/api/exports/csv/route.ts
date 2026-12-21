import { NextRequest, NextResponse } from "next/server";
import { proxyCrmBackend } from "@/lib/crm/backend";
import { csvExportSearch, parseCsvExportSearch } from "@/lib/csv-export";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";
import { canReadRetailLeads } from "@/lib/retail-access";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Lead CSV export. Paid plans only (same gate as the lead list). Forwards to
 * the backend `GET /api/exports/csv` when CRM_BACKEND_URL or
 * OPENINGSIGNAL_BACKEND_URL is set. Otherwise, or when the backend route is
 * missing or down, it answers 501 and the button builds the file in the
 * browser from the rows on screen.
 */
export async function GET(request: NextRequest) {
  const access = await requireRestaurantMapAccess(request);

  if (!access.ok) return access.response;

  const query = parseCsvExportSearch(new URL(request.url).searchParams);

  if (!query)
    return NextResponse.json({ error: "invalid_export_query" }, { status: 400, headers: NO_STORE });

  // Retail leads are admin-only in the list; the export follows the same rule.
  if (query.vertical !== "food" && !canReadRetailLeads(access))
    return NextResponse.json({ error: "vertical_not_allowed" }, { status: 403, headers: NO_STORE });

  const proxied = await proxyCrmBackend(request, "/api/exports/csv", {
    search: `?${csvExportSearch(query) ?? ""}`,
  });

  if (proxied) return proxied;

  return NextResponse.json(
    { error: "csv_export_backend_unavailable" },
    { status: 501, headers: NO_STORE },
  );
}
