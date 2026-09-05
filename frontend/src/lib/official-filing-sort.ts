type DatedLead = { id: string | number; latest_official_filing_date?: string | null };

export function officialFilingTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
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
