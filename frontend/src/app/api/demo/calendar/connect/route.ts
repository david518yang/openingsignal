import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { CALENDAR_SCOPES } from "@/lib/demo-booking/google-calendar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * One-time setup: Matt opens this and allows calendar access. The Google app
 * is Internal, so only an openingsignal.com account can finish it.
 */
export function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;

  if (!clientId || !process.env.GOOGLE_CALENDAR_CLIENT_SECRET) {
    return new NextResponse("Set GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET first.", {
      status: 503,
    });
  }

  const state = randomBytes(24).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${request.nextUrl.origin}/api/demo/calendar/callback`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", CALENDAR_SCOPES.join(" "));
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", state);

  const response = NextResponse.redirect(url);
  response.cookies.set("demo_calendar_state", state, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    maxAge: 600,
    path: "/api/demo/calendar",
  });

  return response;
}
