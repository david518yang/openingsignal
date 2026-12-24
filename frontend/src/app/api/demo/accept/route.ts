import { NextResponse, type NextRequest } from "next/server";
import { guestEventUrl } from "@/lib/demo-booking/google-calendar";
import { openInvite } from "@/lib/demo-booking/invite-link";
import { getDemoCalendar } from "@/lib/demo-booking/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** "Accept invitation" in the guest's email: replies Yes, then opens the event. */
export async function GET(request: NextRequest) {
  const secret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const sealed = request.nextUrl.searchParams.get("invite");
  const invite = secret && sealed ? openInvite(sealed, secret) : null;

  if (!invite) return new NextResponse("This link is not valid.", { status: 404 });

  try {
    await getDemoCalendar()?.accept(invite.eventId, invite.email);
  } catch (error) {
    // The guest can still answer in Google Calendar, so open it anyway.
    console.error("Demo invite accept failed:", error);
  }

  return NextResponse.redirect(guestEventUrl(invite.eventId, invite.email), {
    headers: { "Cache-Control": "no-store" },
  });
}
