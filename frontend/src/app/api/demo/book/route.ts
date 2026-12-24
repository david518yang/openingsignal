import { NextResponse } from "next/server";
import { bookDemo } from "@/lib/demo-booking/book-demo";
import {
  bookingRequestSchema,
  type BookedDemo,
  type BookingErrorBody,
} from "@/lib/demo-booking/contract";
import { recordDemoBooking, sendDemoEmails } from "@/lib/demo-booking/notify";
import { getDemoCalendar, isBookingRateLimited } from "@/lib/demo-booking/server";

export const runtime = "nodejs";
export const maxDuration = 45;

function fail(status: number, body: BookingErrorBody) {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
  const parsed = bookingRequestSchema.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    const messages = parsed.error.flatten().fieldErrors;

    return fail(400, {
      code: "invalid",
      fields: {
        name: messages.name?.[0],
        email: messages.email?.[0],
        territory: messages.territory?.[0],
      },
    });
  }

  const booking = parsed.data;

  if (booking.website) return fail(400, { code: "invalid" });

  try {
    const configured = getDemoCalendar();

    if (!configured) return fail(503, { code: "unavailable" });

    if (!configured.sample && (await isBookingRateLimited(booking.email))) {
      return fail(429, { code: "rate_limited" });
    }

    const outcome = await bookDemo(configured.calendar, booking);

    if (outcome.status === "slot_taken") return fail(409, { code: "slot_taken" });

    const { start, end, event } = outcome;
    let emailSent = false;

    if (!configured.sample) {
      // The event exists now. A failed email or CRM sync must not undo it.
      const [emails, record] = await Promise.allSettled([
        sendDemoEmails(booking, start, end, event),
        recordDemoBooking(booking, start),
      ]);

      emailSent = emails.status === "fulfilled" && emails.value;

      if (emails.status === "rejected") console.error("Demo emails failed:", emails.reason);

      if (record.status === "rejected") console.error("Demo record failed:", record.reason);
    }

    const booked: BookedDemo = {
      start: start.toISOString(),
      end: end.toISOString(),
      timeZone: booking.timeZone,
      email: booking.email,
      meetUrl: event.meetUrl,
      emailSent,
      sample: configured.sample,
    };

    return NextResponse.json(booked);
  } catch (error) {
    console.error("Demo booking failed:", error);

    return fail(503, { code: "unavailable" });
  }
}
