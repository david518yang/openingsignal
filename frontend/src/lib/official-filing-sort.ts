type DatedLead = { id: string | number; latest_official_filing_date?: string | null };

/** Recently Updated (and the retired Latest permit date alias) sort by official filing date. */
export function isOfficialFilingSort(sortBy: unknown): boolean {
  return sortBy === "recently_updated" || sortBy === "latest_permit_date";
}

export function officialFilingTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** True when the lead's latest official filing is dated within the last
 *  `days` calendar days (UTC, today included). Filing dates are date-only
 *  strings, so compare whole days. Undated and future-dated filings fail. */
export function isFiledWithinDays(
  value: string | null | undefined,
  days: number,
  now: number = Date.now()
): boolean {
  const filed = officialFilingTimestamp(value);

  if (filed === null) return false;
  const todayStart = Math.floor(now / DAY_MS) * DAY_MS;

  return filed >= todayStart - days * DAY_MS && filed <= now;
}

/** Enforce the same newest-first, undated-last order as the database on every render. */
export function compareOfficialFilings(a: DatedLead, b: DatedLead): number {
  const aDate = officialFilingTimestamp(a.latest_official_filing_date);
  const bDate = officialFilingTimestamp(b.latest_official_filing_date);

  if (aDate !== bDate) {
    if (aDate === null) return 1;

    if (bDate === null) return -1;

    return bDate - aDate;
  }

  return String(b.id).localeCompare(String(a.id));
}

export function officialFilingLabel(value: string | null | undefined): string {
  const timestamp = officialFilingTimestamp(value);

  if (timestamp === null) return "No dated official filing";

  return `Official filing · ${new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(timestamp)}`;
}
