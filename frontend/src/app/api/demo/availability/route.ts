import { NextResponse } from "next/server";
import { openSlots, scheduledSlots, slotEnd } from "@/lib/demo-booking/schedule";
import { getDemoCalendar } from "@/lib/demo-booking/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const calendar = getDemoCalendar();

    if (!calendar) return NextResponse.json({ code: "unavailable" }, { status: 503 });

    const now = new Date();
    const candidates = scheduledSlots(now);
    const last = candidates[candidates.length - 1];

    const busy = last
      ? await calendar.busy({ start: now, end: slotEnd(last) })
      : [];

    return NextResponse.json(
      { slots: openSlots(now, busy).map((slot) => slot.toISOString()) },
      // Every public page preloads this, so Vercel answers most reads instead of Google.
      // Booking checks the calendar again, so a minute-old list cannot double book.
      { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
    );
  } catch (error) {
    console.error("Demo availability failed:", error);

    return NextResponse.json({ code: "unavailable" }, { status: 503 });
  }
}
