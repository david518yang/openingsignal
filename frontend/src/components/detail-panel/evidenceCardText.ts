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

const MONTH_STARTS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** The last month of each part of a year. Winter runs on into the next year. */
const PART_ENDS = new Map([
  ["q1", 3], ["q2", 6], ["q3", 9], ["q4", 12],
  ["spring", 5], ["summer", 8], ["fall", 11], ["autumn", 11], ["winter", 14],
]);

const NAMED_TIME = new RegExp(
  [
    String.raw`\b(20[23]\d-\d\d(?:-\d\d)?)\b`,
    String.raw`\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?(?:\s+(\d{1,2})(?:st|nd|rd|th)?\b)?,?\s+(20[23]\d)\b`,
    String.raw`\b(q[1-4]|spring|summer|fall|autumn|winter)\b,?\s+(?:of\s+)?(20[23]\d)\b`,
    String.raw`\b(20[23]\d)\b`,
  ].join("|"),
  "gi"
);

function monthEnd(year: number, month: number, day = "31"): string {
  const carried = month > 12 ? 1 : 0;

  return `${year + carried}-${String(month - carried * 12).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** The latest day that the text can mean, or null when it names no year. A bare year lasts until December. */
function lastDayNamed(text: string): string | null {
  const days = Array.from(text.matchAll(NAMED_TIME), ([, iso, month, day, monthYear, part, partYear, year]) => {
    if (iso) return iso.length === 7 ? `${iso}-31` : iso;

    if (month) return monthEnd(Number(monthYear), MONTH_STARTS.indexOf(month.slice(0, 3).toLowerCase()) + 1, day);

    if (part) return monthEnd(Number(partYear), PART_ENDS.get(part.toLowerCase()) ?? 12);

    return `${year}-12-31`;
  });

  return days.sort().at(-1) ?? null;
}

/** "Opens Aug 2027", or "Earlier target: Aug 2026" once that time is over. */
export function openingTargetText(target: string, now = new Date()): string {
  const last = lastDayNamed(target);

  return last !== null && last < now.toISOString().slice(0, 10) ? `Earlier target: ${target}` : `Opens ${target}`;
}

/** The same rule for a chip whose stored label already says "Opens ...". */
export function openingChipText(label: string, now = new Date()): string {
  const target = /^opens\s+(.+)$/i.exec(label)?.[1];

  return target ? openingTargetText(target, now) : label;
}
