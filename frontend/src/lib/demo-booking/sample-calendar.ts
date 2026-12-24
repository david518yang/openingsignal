import type { DemoCalendar } from "./google-calendar";
import { HOST_SCHEDULE, scheduledSlots, slotEnd } from "./schedule";

/**
 * Stands in for Google outside production while no calendar is connected, so
 * a Vercel preview can show the whole flow. It books nothing.
 */
export const sampleCalendar: DemoCalendar = {
  async busy() {
    return scheduledSlots(new Date()).flatMap((start) => {
      const slot = Math.floor(start.getTime() / (HOST_SCHEDULE.slotMinutes * 60_000));

      return (slot * 7) % 11 < 5 ? [{ start, end: slotEnd(start) }] : [];
    });
  },
  async book() {
    await new Promise<void>((resolve) => setTimeout(resolve, 1_600));

    return { meetUrl: "https://meet.google.com/abc-defg-hij", calendarUrl: null };
  },
};
