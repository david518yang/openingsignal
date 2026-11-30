/**
 * Small text rules for evidence cards: which values are noise to a rep.
 * Kept apart from EvidenceFeed.tsx so they can be tested without React.
 */

/**
 * A database key, not a record number a rep could quote to an agency.
 * Portals print permit and license numbers in one case with separators
 * ("B26-0142", "SR26000948"); a long mixed-case token ("48coRlvhksDp5oU5pDNbPc")
 * or a UUID is a row id from the scrape, and reads as noise on the card.
 */
export function isOpaqueRecordId(value: string | null | undefined): boolean {
  const id = (value ?? "").trim();

  if (!id) return false;

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return true;

  if (/^[0-9a-f]{24,}$/i.test(id) && /[a-f]/i.test(id)) return true;

  return (
    id.length >= 16 &&
    /^[A-Za-z0-9_-]+$/.test(id) &&
    /[a-z]/.test(id) &&
    /[A-Z]/.test(id) &&
    /\d/.test(id)
  );
}

const STREET_SUFFIXES: Record<string, string> = {
  road: "rd", street: "st", avenue: "ave", boulevard: "blvd", drive: "dr",
  lane: "ln", court: "ct", place: "pl", parkway: "pkwy", highway: "hwy",
  north: "n", south: "s", east: "e", west: "w",
};

/** "13784 Jamboree Road, Irvine, CA" and "13784 Jamboree RD" are one place. */
export function streetKey(value: string | null | undefined): string {
  const street = (value ?? "").split(",")[0].toLowerCase();

  return street
    .replace(/(?:\b(?:suite|ste|unit|apt)\b\.?|#)\s*\S+/g, " ")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((token) => STREET_SUFFIXES[token] ?? token)
    .join(" ");
}

/** True when both values name the same street address. */
export function isLeadStreetAddress(
  value: string | null | undefined,
  leadAddress: string | null | undefined
): boolean {
  const key = streetKey(value);

  return Boolean(key && /^\d/.test(key) && key === streetKey(leadAddress));
}

/**
 * Research summaries that only report an empty search ("No clear opening
 * information found") or describe the crawl itself. Like a `found: false`
 * probe, they are not evidence about the lead.
 */
export function isEmptyResearchSummary(value: string | null | undefined): boolean {
  const text = (value ?? "").replace(/\s+/g, " ").trim();

  if (!text) return true;

  return (
    /^no (?:clear |relevant |specific )?(?:opening |public )?(?:information|info|details|results?) (?:was |were )?found\b[^.]*\.?$/i.test(text) ||
    /^relevant source pages retrieved for this location\.?$/i.test(text)
  );
}

/** "Opens 2026-06" → "Opens Jun 2026". The feed stores ISO months. */
export function monthTokenDisplay(label: string): string {
  return label.replace(/\b(\d{4})-(0[1-9]|1[0-2])\b(?!-)/g, (_match, year: string, month: string) =>
    `${new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleDateString("en-US", {
      month: "short",
      timeZone: "UTC",
    })} ${year}`
  );
}
