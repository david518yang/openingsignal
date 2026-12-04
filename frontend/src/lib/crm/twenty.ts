import { NextResponse } from "next/server";
import { proxyCrmBackend } from "@/lib/crm/backend";

/**
 * Twenty CRM runs only in the FastAPI CRM service. There is no local Next
 * adapter: without CRM_BACKEND_URL these routes answer 503.
 */
export async function handleTwenty(
  action: "connect" | "disconnect" | "oauth/start",
  request: Request,
): Promise<NextResponse> {
  const proxied = await proxyCrmBackend(
    request.clone(),
    `/api/integrations/twenty/${action}`,
    { search: "" },
  );

  if (proxied) return proxied;

  return NextResponse.json(
    {
      error: "Twenty is unavailable. Please try again later.",
      code: "twenty_unavailable",
    },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Twenty redirects the sign-in popup here with `code`, `state` and `iss`.
 * The backend finishes the sign-in and redirects to
 * `/integrations/twenty/done?twenty=connected|<error_code>`.
 */
export async function handleTwentyCallback(request: Request): Promise<NextResponse> {
  const proxied = await proxyCrmBackend(
    request.clone(),
    "/api/integrations/twenty/callback",
  );

  if (proxied) return proxied;

  const done = new URL("/integrations/twenty/done", request.url);
  done.searchParams.set("twenty", "twenty_unavailable");

  return NextResponse.redirect(done, {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
