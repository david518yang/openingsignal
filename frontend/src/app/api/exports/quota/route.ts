import { NextRequest, NextResponse } from "next/server";
import { proxyCrmBackend } from "@/lib/crm/backend";
import { requireRestaurantMapAccess } from "@/lib/server-plan-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * This month's CSV export quota for the signed-in user, from the backend
 * `GET /api/exports/quota`: `{ limit, used, remaining, resets_at }`.
 * 501 when no backend is configured; the button then stays hidden.
 */
export async function GET(request: NextRequest) {
  const access = await requireRestaurantMapAccess(request);

  if (!access.ok) return access.response;

  const proxied = await proxyCrmBackend(request, "/api/exports/quota", { search: "" });

  if (proxied) return proxied;

  return NextResponse.json(
    { error: "csv_export_backend_unavailable" },
    { status: 501, headers: { "cache-control": "no-store" } },
  );
}
