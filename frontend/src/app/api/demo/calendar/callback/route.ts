import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { sealRefreshToken } from "@/lib/demo-booking/calendar-token";
import { CALENDAR_SCOPES } from "@/lib/demo-booking/google-calendar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const grantSchema = z.object({ refresh_token: z.string(), scope: z.string() });

function text(message: string, status = 200) {
  return new NextResponse(message, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  if (!clientId || !clientSecret) return text("Calendar setup is not configured.", 503);

  if (!code || !state || state !== request.cookies.get("demo_calendar_state")?.value) {
    return text("This link expired. Open /api/demo/calendar/connect again.", 400);
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    cache: "no-store",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${request.nextUrl.origin}/api/demo/calendar/callback`,
    }),
  });

  const grant = grantSchema.safeParse(await response.json().catch(() => null));

  if (!response.ok || !grant.success) {
    return text("Google did not return access. Open /api/demo/calendar/connect again.", 502);
  }

  const granted = grant.data.scope.split(" ");

  if (!CALENDAR_SCOPES.every((scope) => granted.includes(scope))) {
    return text("Both calendar boxes must be checked. Open /api/demo/calendar/connect again.", 400);
  }

  return text(
    `Calendar connected. Send this line to David:\n\n${sealRefreshToken(grant.data.refresh_token, clientSecret)}\n`,
  );
}
