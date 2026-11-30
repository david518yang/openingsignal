/**
 * Source rows store machine values ("new_york_state", "CLOSED_TEMPORARILY",
 * "permit_to_operate") that cards printed as-is. Show them as plain words.
 */
const KNOWN_LABELS: Record<string, string> = {
  new_york_state: "New York State",
  new_york_city: "New York City",
  virginia_abc: "Virginia ABC",
  closed_temporarily: "Temporarily closed",
  closed_permanently: "Permanently closed",
  permit_to_operate: "Permit to operate",
  application_observed_not_opening_proof: "Application on file",
};

const SLUG = /^[A-Za-z0-9]+(?:_[A-Za-z0-9]+)+$/;

/** A stored slug or enum as plain words. Text that is not a slug comes back unchanged. */
export function plainLabel(value: string): string {
  const trimmed = value.trim();
  const known = KNOWN_LABELS[trimmed.toLowerCase()];

  if (known) return known;

  if (!SLUG.test(trimmed)) return value;
  const words = trimmed.replace(/_/g, " ").toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * True for a raw source row flattened into text, such as
 * "RECORD_ID=…; RECORD_NAME=…; OPENED_DATE=…" or "Record #=… | Record Type=…".
 * Those are not a description a rep can read out.
 */
export function isFieldDump(value: string): boolean {
  const segments = value.split(/[;|]/).map((segment) => segment.trim()).filter(Boolean);
  const pairs = segments.filter((segment) => /^[^=]{1,40}=/.test(segment)).length;

  return pairs >= 3 && pairs >= segments.length * 0.8;
}
