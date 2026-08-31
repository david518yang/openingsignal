/**
 * One sort model for the newsletter lead picker.
 *
 * Score stays the default. Official license/permit date is an optional
 * sort key, never the default — NULL-date pre-opens would otherwise sink
 * the same way location_start_date buried them on the customer map.
 */

export const LEAD_SORT_STORAGE_KEY = "os.newsletter.leadSort";

export type LeadSortKey =
  | "score"
  | "createdAt"
  | "latestActivityAt"
  | "officialDate";

export const DEFAULT_LEAD_SORT: LeadSortKey = "score";

export const LEAD_SORT_OPTIONS: ReadonlyArray<{
  value: LeadSortKey;
  label: string;
}> = [
  { value: "score", label: "Best match (score)" },
  { value: "createdAt", label: "Added to database" },
  { value: "latestActivityAt", label: "Latest activity" },
  { value: "officialDate", label: "Latest license / permit" },
];

export type LeadPickerView = "picks" | "activity" | "new_since_last" | "all" | "history";

/** License / permit kinds Matt actually sorts by. SOS / FBN / press are chips, not the key. */
export const PREFERRED_OFFICIAL_KINDS = [
  "abc",
  "license",
  "permit",
  "health",
] as const;

export type OfficialFactKind =
  | (typeof PREFERRED_OFFICIAL_KINDS)[number]
  | "sos"
  | "fbn"
  | "press"
  | string;

export interface OfficialFact {
  kind: OfficialFactKind;
  source?: string;
  label: string;
  date?: string;
  identifier?: string;
  url?: string;
}

export interface SortableLead {
  smartScore?: number | null;
  createdAt?: string | null;
  latestActivityAt?: string | null;
  officialFacts?: OfficialFact[] | null;
}

export function isLeadSortKey(value: unknown): value is LeadSortKey {
  return (
    value === "score" ||
    value === "createdAt" ||
    value === "latestActivityAt" ||
    value === "officialDate"
  );
}

export function parseLeadSortKey(value: unknown): LeadSortKey {
  return isLeadSortKey(value) ? value : DEFAULT_LEAD_SORT;
}

export function readStoredLeadSort(
  storage: Pick<Storage, "getItem"> | null | undefined = globalThis.localStorage
): LeadSortKey {
  if (!storage) return DEFAULT_LEAD_SORT;
  try {
    return parseLeadSortKey(storage.getItem(LEAD_SORT_STORAGE_KEY));
  } catch {
    return DEFAULT_LEAD_SORT;
  }
}

export function persistLeadSort(
  key: LeadSortKey,
  storage: Pick<Storage, "setItem"> | null | undefined = globalThis.localStorage
): void {
  if (!storage) return;
  try {
    storage.setItem(LEAD_SORT_STORAGE_KEY, key);
  } catch {
    // Private mode / quota — session still has the in-memory choice.
  }
}

/** Activity tab is a filter plus the pipeline-clock sort — one model, not two. */
export function sortKeyForView(
  view: LeadPickerView,
  current: LeadSortKey
): LeadSortKey {
  if (view === "activity") return "latestActivityAt";
  return current;
}

export function timestampMs(value: string | null | undefined): number | null {
  if (!value || !value.trim()) return null;
  const parsed = new Date(value);
  const ms = parsed.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/** Descending timestamps, nulls last. */
export function compareTimestampDesc(
  a: number | null,
  b: number | null
): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return b - a;
}

function isPreferredOfficialKind(kind: string | undefined): boolean {
  return PREFERRED_OFFICIAL_KINDS.includes(
    (kind || "").toLowerCase() as (typeof PREFERRED_OFFICIAL_KINDS)[number]
  );
}

/**
 * Latest official license / permit date.
 * Prefers ABC / business license / permit / health issued-filed-renewed
 * dates over SOS / FBN / press chips.
 */
export function latestOfficialLicenseFact(
  facts: OfficialFact[] | null | undefined
): OfficialFact | null {
  if (!facts?.length) return null;

  const dated = facts
    .map((fact) => ({ fact, ms: timestampMs(fact.date) }))
    .filter((entry): entry is { fact: OfficialFact; ms: number } => entry.ms != null);

  if (dated.length === 0) return null;

  const preferred = dated.filter((entry) =>
    isPreferredOfficialKind(entry.fact.kind)
  );
  const pool = preferred.length > 0 ? preferred : dated;
  pool.sort((a, b) => b.ms - a.ms);
  return pool[0]?.fact ?? null;
}

export function latestOfficialLicenseAt(
  facts: OfficialFact[] | null | undefined
): string | null {
  return latestOfficialLicenseFact(facts)?.date ?? null;
}

export function compareLeadsBySort(
  a: SortableLead,
  b: SortableLead,
  key: LeadSortKey
): number {
  if (key === "score") {
    return (b.smartScore ?? 0) - (a.smartScore ?? 0);
  }
  if (key === "createdAt") {
    return compareTimestampDesc(timestampMs(a.createdAt), timestampMs(b.createdAt));
  }
  if (key === "latestActivityAt") {
    return compareTimestampDesc(
      timestampMs(a.latestActivityAt),
      timestampMs(b.latestActivityAt)
    );
  }
  return compareTimestampDesc(
    timestampMs(latestOfficialLicenseAt(a.officialFacts)),
    timestampMs(latestOfficialLicenseAt(b.officialFacts))
  );
}

export function sortLeads<T extends SortableLead>(
  leads: T[],
  key: LeadSortKey
): T[] {
  return leads.slice().sort((a, b) => compareLeadsBySort(a, b, key));
}

export function formatPickerDate(value: string | null | undefined): string | null {
  const ms = timestampMs(value);
  if (ms == null) return null;
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function officialFactKindLabel(kind: string | undefined): string {
  switch ((kind || "").toLowerCase()) {
    case "abc":
      return "ABC";
    case "license":
      return "License";
    case "permit":
      return "Permit";
    case "health":
      return "Health";
    case "sos":
      return "SOS";
    case "fbn":
      return "FBN";
    default:
      return "Official";
  }
}
