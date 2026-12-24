import type { BookingRequest } from "./contract";
import type { DemoCalendar, DemoEvent } from "./google-calendar";
import { openSlots, slotEnd } from "./schedule";

export type BookingOutcome =
  | { status: "booked"; start: Date; end: Date; event: DemoEvent }
  | { status: "slot_taken" };

/** Re-checks Matt's calendar, then creates the event. */
export async function bookDemo(
  calendar: DemoCalendar,
  request: BookingRequest,
  now = new Date(),
): Promise<BookingOutcome> {
  const start = new Date(request.start);
  const end = slotEnd(start);
  const busy = await calendar.busy({ start, end });
  const isOpen = openSlots(now, busy).some((slot) => slot.getTime() === start.getTime());

  if (!isOpen) return { status: "slot_taken" };

  const event = await calendar.book(start, request);

  return event ? { status: "booked", start, end, event } : { status: "slot_taken" };
}
