/**
 * How an opening window reads on the site.
 *
 * A source that says only "2027" is stored as January to December 2027. That window
 * names a year, not a month: it prints as "2027", never as "Jan 2027", and it does not
 * count as a January opening when leads are sorted or filtered by time.
 */

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** The year, when the window runs from January to December of that one year. Takes "2027-01" and "2027-01-01". */
export function wholeYearOf(start: string | null | undefined, end: string | null | undefined): string | null {
  const year = /^(\d{4})-01(?!\d)/.exec(start ?? "")?.[1];

  return year && new RegExp(`^${year}-12(?!\\d)`).test(end ?? "") ? year : null;
}

function monthYear(day: string | null | undefined): string | null {
  const parsed = new Date(day || Number.NaN);

  return Number.isFinite(parsed.getTime()) ? MONTH_YEAR.format(parsed) : null;
}

/** "2027", "Mar 2027" or "Mar 2027 - May 2027"; null when no date can be read. */
export function openingWindowLabel(
  start: string | null | undefined,
  end: string | null | undefined,
  separator = " - "
): string | null {
  const from = monthYear(start);
  const to = monthYear(end);

  return wholeYearOf(start, end) ?? (from && to && from !== to ? `${from}${separator}${to}` : from ?? to);
}

/** The pin has room for one date: the year, or the first month of the window. */
export function openingWindowStartLabel(
  start: string | null | undefined,
  end: string | null | undefined
): string {
  return wholeYearOf(start, end) ?? monthYear(start || end) ?? "";
}
