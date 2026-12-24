import { NextResponse } from "next/server";
import { openSlots, scheduledSlots, slotEnd } from "@/lib/demo-booking/schedule";
import { getDemoCalendar } from "@/lib/demo-booking/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const configured = getDemoCalendar();

    if (!configured) return NextResponse.json({ code: "unavailable" }, { status: 503 });

    const now = new Date();
    const candidates = scheduledSlots(now);
    const last = candidates[candidates.length - 1];

    const busy = last
      ? await configured.calendar.busy({ start: now, end: slotEnd(last) })
      : [];

    return NextResponse.json(
      { slots: openSlots(now, busy).map((slot) => slot.toISOString()) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Demo availability failed:", error);

    return NextResponse.json({ code: "unavailable" }, { status: 503 });
  }
}
