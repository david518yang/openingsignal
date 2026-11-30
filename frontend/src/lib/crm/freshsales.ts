import { NextResponse } from "next/server";
import { proxyCrmBackend } from "@/lib/crm/backend";

/**
 * Freshworks CRM (Freshsales) runs only in the FastAPI CRM service. There is
 * no local Next adapter: without CRM_BACKEND_URL these routes answer 503.
 */
export async function handleFreshsales(
  action: "connect" | "disconnect",
  request: Request,
): Promise<NextResponse> {
  const proxied = await proxyCrmBackend(
    request.clone(),
    `/api/integrations/freshsales/${action}`,
    { search: "" },
  );

  if (proxied) return proxied;

  return NextResponse.json(
    {
      error: "Freshworks is unavailable. Please try again later.",
      code: "freshsales_unavailable",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
