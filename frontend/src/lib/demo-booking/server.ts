import "server-only";

import { createServiceRoleClient } from "@/lib/supabase-server";
import { openRefreshToken } from "./calendar-token";
import { acceptInviteUrl, type Invite } from "./invite-link";
import { createGoogleCalendar, type DemoCalendar } from "./google-calendar";

export const DEMO_BOOKED_EVENT = "demo.booked";

const MAX_PER_EMAIL_PER_DAY = 2;
const MAX_PER_HOUR = 15;

/** Matt's calendar, or null until it is connected. The modal then offers Calendly. */
export function getDemoCalendar(): DemoCalendar | null {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const sealedToken = process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !sealedToken) return null;

  return createGoogleCalendar({
    clientId,
    clientSecret,
    refreshToken: openRefreshToken(sealedToken, clientSecret),
    calendarId: process.env.DEMO_CALENDAR_ID || "primary",
  });
}

/** The link that sets the guest to Yes. Used in their email and in the modal. */
export function demoAcceptUrl(origin: string, invite: Invite): string {
  const secret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;

  if (!secret) throw new Error("GOOGLE_CALENDAR_CLIENT_SECRET is not set");

  return acceptInviteUrl(origin, invite, secret);
}

async function readBookingCounts(email: string) {
  const supabase = createServiceRoleClient();

  const countSince = (hours: number) =>
    supabase
      .from("marketing_lead_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", DEMO_BOOKED_EVENT)
      .gte("created_at", new Date(Date.now() - hours * 3_600_000).toISOString());

  const [recent, sameEmail] = await Promise.all([countSince(1), countSince(24).eq("email", email)]);
  const error = recent.error ?? sameEmail.error;

  if (error) throw error;

  return { recent: recent.count ?? 0, sameEmail: sameEmail.count ?? 0 };
}

/** Stops a script from filling Matt's calendar or mailing strangers through it. */
export async function isBookingRateLimited(email: string): Promise<boolean> {
  try {
    const counts = await readBookingCounts(email);

    return counts.recent >= MAX_PER_HOUR || counts.sameEmail >= MAX_PER_EMAIL_PER_DAY;
  } catch (error) {
    // A lost booking costs more than a missed limit. Previews have no database at all.
    console.error("Demo rate limit check failed:", error);

    return false;
  }
}
