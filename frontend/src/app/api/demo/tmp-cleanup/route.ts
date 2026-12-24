import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { openRefreshToken } from "@/lib/demo-booking/calendar-token";
import { openInvite } from "@/lib/demo-booking/invite-link";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tokenSchema = z.object({ access_token: z.string() });

const listSchema = z.object({
  nextPageToken: z.string().optional(),
  items: z.array(
    z.object({
      id: z.string(),
      summary: z.string().optional(),
      created: z.string().optional(),
      description: z.string().optional(),
      start: z.object({ dateTime: z.string().optional() }).optional(),
      attendees: z.array(z.object({ email: z.string().optional(), responseStatus: z.string().optional() })).optional(),
    }),
  ),
});

/** Temporary: removes test demos, then this file is reverted. `key` is sealed with the client secret. */
export async function GET(request: NextRequest) {
  const secret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const sealed = process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;

  if (!secret || !sealed) return NextResponse.json({ error: "no env" }, { status: 503 });

  const key = openInvite(request.nextUrl.searchParams.get("key") ?? "", secret);

  if (key?.email !== "cleanup") return NextResponse.json({ error: "not found" }, { status: 404 });

  const grant = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    cache: "no-store",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: process.env.GOOGLE_CALENDAR_CLIENT_ID ?? "",
      client_secret: secret,
      refresh_token: openRefreshToken(sealed, secret),
    }),
  });

  const { access_token: token } = tokenSchema.parse(await grant.json());
  const calendar = encodeURIComponent(process.env.DEMO_CALENDAR_ID || "primary");
  const events = `https://www.googleapis.com/calendar/v3/calendars/${calendar}/events`;
  const headers = { Authorization: `Bearer ${token}` };

  if (key.eventId === "list") {
    const query = new URLSearchParams({
      q: "OpeningSignal demo",
      timeMin: "2026-12-24T00:00:00Z",
      singleEvents: "true",
      maxResults: "100",
    });

    const response = await fetch(`${events}?${query}`, { headers, cache: "no-store" });

    return NextResponse.json(listSchema.parse(await response.json()));
  }

  const response = await fetch(`${events}/${key.eventId}?sendUpdates=all`, {
    method: "DELETE",
    headers,
    cache: "no-store",
  });

  return NextResponse.json({ status: response.status });
}
