/** Time zones a visitor can pick, most used first. Pacific is the default. */
export const DEMO_TIME_ZONES = [
  { id: "America/Los_Angeles", label: "Pacific Time" },
  { id: "America/New_York", label: "Eastern Time" },
  { id: "America/Chicago", label: "Central Time" },
  { id: "America/Denver", label: "Mountain Time" },
  { id: "America/Phoenix", label: "Arizona Time" },
  { id: "America/Anchorage", label: "Alaska Time" },
  { id: "Pacific/Honolulu", label: "Hawaii Time" },
] as const;

export type DemoTimeZone = (typeof DEMO_TIME_ZONES)[number]["id"];

export const DEFAULT_DEMO_TIME_ZONE: DemoTimeZone = "America/Los_Angeles";
export const TIME_ZONE_COOKIE = "os_time_zone";

const ONE_YEAR_SECONDS = 31_536_000;

export function parseDemoTimeZone(value: string | null | undefined): DemoTimeZone | null {
  return DEMO_TIME_ZONES.find((zone) => zone.id === value)?.id ?? null;
}

/** Minutes that `timeZone` is ahead of UTC at `instant`. */
export function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(instant);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  const wall = Date.UTC(read("year"), read("month") - 1, read("day"), read("hour"), read("minute"));

  return Math.round((wall - instant.getTime()) / 60_000);
}

/**
 * The listed zone with the same clock as `browserZone` in winter and summer,
 * so America/Detroit becomes Eastern. Null outside the listed zones.
 */
export function matchDemoTimeZone(browserZone: string, now = new Date()): DemoTimeZone | null {
  const exact = parseDemoTimeZone(browserZone);

  if (exact) return exact;

  const samples = [0, 6].map((month) => new Date(Date.UTC(now.getUTCFullYear(), month, 15, 12)));

  try {
    return (
      DEMO_TIME_ZONES.find((zone) =>
        samples.every((at) => offsetMinutes(at, zone.id) === offsetMinutes(at, browserZone)),
      )?.id ?? null
    );
  } catch {
    return null;
  }
}

/** The saved choice, then the visitor's own clock, then Pacific. */
export function resolveDemoTimeZone(cookieHeader: string, browserZone: string): DemoTimeZone {
  const saved = cookieHeader
    .split("; ")
    .find((entry) => entry.startsWith(`${TIME_ZONE_COOKIE}=`))
    ?.slice(TIME_ZONE_COOKIE.length + 1);

  return (
    parseDemoTimeZone(saved ? decodeURIComponent(saved) : null) ??
    matchDemoTimeZone(browserZone) ??
    DEFAULT_DEMO_TIME_ZONE
  );
}

export function timeZoneCookie(zone: DemoTimeZone): string {
  return `${TIME_ZONE_COOKIE}=${encodeURIComponent(zone)}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

/** "PST" in winter and "PDT" in summer. */
export function zoneAbbreviation(timeZone: string, at: Date): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")?.value ?? timeZone
  );
}
