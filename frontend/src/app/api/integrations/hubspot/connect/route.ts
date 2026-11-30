import { NextRequest } from "next/server";
import { handleHubSpot } from "@/lib/hubspot/server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function isOauthCallback(request: NextRequest) {
  const query = request.nextUrl.searchParams;

  return query.has("code") || query.has("error");
}

/** BE #802: GET/POST /hubspot/connect is PKCE start + OAuth callback. */
export function GET(request: NextRequest) {
  return handleHubSpot(isOauthCallback(request) ? "callback" : "connect", request);
}

export function POST(request: NextRequest) {
  return handleHubSpot(isOauthCallback(request) ? "callback" : "connect", request);
}
