import { offsetMinutes } from "./time-zones";

/** Matt's demo hours. Change them here. */
export const HOST_SCHEDULE = {
  timeZone: "America/Los_Angeles",
  startHour: 9,
  endHour: 17,
  slotMinutes: 30,
  minNoticeHours: 2,
  weeks: 4,
  /** Closed every year, as month-day: New Year's Day and Christmas Day. */
  holidays: ["01-01", "12-25"],
} as const;

const MINUTE = 60_000;
const DAY = 86_400_000;

export type TimeRange = { start: Date; end: Date };

/** The calendar date ("2026-12-24") of an instant in a time zone. */
export function dayKey(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

/** A date key as noon UTC, for arithmetic and formatting with timeZone "UTC". */
export function dayFromKey(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}

/** Monday to Friday date keys, starting this week (next week on a weekend). */
export function bookingWeekdays(now: Date, timeZone: string): string[] {
  const today = dayFromKey(dayKey(now, timeZone));
  const weekday = today.getUTCDay();
  const toMonday = weekday === 6 ? 2 : 1 - weekday;
  const monday = today.getTime() + toMonday * DAY;

  return Array.from({ length: HOST_SCHEDULE.weeks * 5 }, (_, index) => {
    const offset = Math.floor(index / 5) * 7 + (index % 5);

    return new Date(monday + offset * DAY).toISOString().slice(0, 10);
  });
}

/** A wall-clock time in the host's zone as an instant. */
function hostInstant(key: string, minutes: number): Date {
  const wall = Date.parse(`${key}T00:00:00Z`) + minutes * MINUTE;
  const guess = new Date(wall - offsetMinutes(new Date(wall), HOST_SCHEDULE.timeZone) * MINUTE);

  return new Date(wall - offsetMinutes(guess, HOST_SCHEDULE.timeZone) * MINUTE);
}

export function slotEnd(start: Date): Date {
  return new Date(start.getTime() + HOST_SCHEDULE.slotMinutes * MINUTE);
}

/** Every slot in Matt's day (9:00, 9:30, ...), open or not. */
export function daySlots(day: string): Date[] {
  const { startHour, endHour, slotMinutes } = HOST_SCHEDULE;

  return Array.from({ length: ((endHour - startHour) * 60) / slotMinutes }, (_, index) =>
    hostInstant(day, startHour * 60 + index * slotMinutes),
  );
}

/** The slots a guest may ask for, before Matt's calendar is checked. */
export function scheduledSlots(now: Date): Date[] {
  const earliest = now.getTime() + HOST_SCHEDULE.minNoticeHours * 60 * MINUTE;

  return bookingWeekdays(now, HOST_SCHEDULE.timeZone)
    .filter((day) => !HOST_SCHEDULE.holidays.some((holiday) => day.endsWith(holiday)))
    .flatMap(daySlots)
    .filter((slot) => slot.getTime() >= earliest);
}

export function openSlots(now: Date, busy: TimeRange[]): Date[] {
  return scheduledSlots(now).filter((start) => {
    const end = slotEnd(start);

    return !busy.some((range) => range.start < end && range.end > start);
  });
}

export function formatDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(instant);
}

/** "Tue, Dec 29", for the narrow list of times. */
export function formatShortDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(instant);
}

export function formatTime(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  })
    .format(instant)
    .replace("\u202f", " ");
}

/** "1:30 – 2:00 PM", or "11:30 AM – 12:00 PM" across noon. */
export function formatTimeRange(start: Date, end: Date, timeZone: string): string {
  const from = formatTime(start, timeZone);
  const to = formatTime(end, timeZone);
  const sameHalf = from.slice(-2) === to.slice(-2);

  return `${sameHalf ? from.slice(0, -3) : from} – ${to}`;
}
