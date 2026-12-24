import "server-only";

import { createServiceRoleClient } from "@/lib/supabase-server";
import { openRefreshToken } from "./calendar-token";
import { createGoogleCalendar, type DemoCalendar } from "./google-calendar";
import { sampleCalendar } from "./sample-calendar";

export const DEMO_BOOKED_EVENT = "demo.booked";

const MAX_PER_EMAIL_PER_DAY = 2;
const MAX_PER_HOUR = 15;

export type ConfiguredCalendar = { calendar: DemoCalendar; sample: boolean };

/** Matt's calendar; a sample one on previews; null in production until it is connected. */
export function getDemoCalendar(): ConfiguredCalendar | null {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const sealedToken = process.env.GOOGLE_CALENDAR_REFRESH_TOKEN;

  if (clientId && clientSecret && sealedToken) {
    const calendar = createGoogleCalendar({
      clientId,
      clientSecret,
      refreshToken: openRefreshToken(sealedToken, clientSecret),
      calendarId: process.env.DEMO_CALENDAR_ID || "primary",
    });

    return { calendar, sample: false };
  }

  return process.env.VERCEL_ENV === "production" ? null : { calendar: sampleCalendar, sample: true };
}

/** Stops a script from filling Matt's calendar or mailing strangers through it. */
export async function isBookingRateLimited(email: string): Promise<boolean> {
  const supabase = createServiceRoleClient();

  const countSince = (hours: number) =>
    supabase
      .from("marketing_lead_events")
      .select("id", { count: "exact", head: true })
      .eq("event_type", DEMO_BOOKED_EVENT)
      .gte("created_at", new Date(Date.now() - hours * 3_600_000).toISOString());

  const [recent, sameEmail] = await Promise.all([countSince(1), countSince(24).eq("email", email)]);

  if (recent.error || sameEmail.error) {
    // A lost booking costs more than a missed limit.
    console.error("Demo rate limit check failed:", recent.error ?? sameEmail.error);

    return false;
  }

  return (recent.count ?? 0) >= MAX_PER_HOUR || (sameEmail.count ?? 0) >= MAX_PER_EMAIL_PER_DAY;
}
