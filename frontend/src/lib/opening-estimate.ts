type JsonRecord = Record<string, unknown>;

export interface LegacyOpeningEstimate {
  estimated_opening_start: string | null;
  estimated_opening_end: string | null;
  opening_estimate_method: string | null;
}

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toIsoDateBounds(monthValue: string): { start: string; end: string } | null {
  const match = monthValue.match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return null;
  }

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${match[1]}-${match[2]}-01`,
    end: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, "0")}`,
  };
}

function toQuarterBounds(year: number, quarter: number): { start: string; end: string } | null {
  if (!Number.isFinite(year) || !Number.isFinite(quarter) || quarter < 1 || quarter > 4) {
    return null;
  }
  const month = (quarter - 1) * 3 + 1;
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const endMonth = month + 2;
  const lastDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  const end = `${year}-${String(endMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end };
}

function parseJsonSafe(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function normalizeToken(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
}

function hasMeaningfulValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  return true;
}

function coerceBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value !== "string") return null;

  const v = value.trim().toLowerCase();
  if (!v) return null;
  if (["true", "1", "yes", "y"].includes(v)) return true;
  if (["false", "0", "no", "n"].includes(v)) return false;
  return null;
}

function getPathValue(record: JsonRecord, path: string[]): unknown {
  let current: unknown = record;
  for (const segment of path) {
    if (!isRecord(current)) return null;
    current = current[segment];
  }
  return current;
}

const START_PATHS = [
  ["estimate_range_start"],
  ["estimated_opening_start"],
  ["date_range_start"],
  ["opening_window_start"],
  ["opening_start"],
  ["start_date"],
  ["start"],
  ["range_start"],
  ["estimate_range", "start"],
  ["date_range", "start"],
  ["opening_window", "start"],
  ["window", "start"],
  ["range", "start"],
];

const END_PATHS = [
  ["estimate_range_end"],
  ["estimated_opening_end"],
  ["date_range_end"],
  ["opening_window_end"],
  ["opening_end"],
  ["end_date"],
  ["end"],
  ["range_end"],
  ["estimate_range", "end"],
  ["date_range", "end"],
  ["opening_window", "end"],
  ["window", "end"],
  ["range", "end"],
];

const EXACT_DATE_PATHS = [
  ["exact_date"],
  ["opening_date"],
  ["estimated_opening_date"],
  ["estimate_date"],
  ["date"],
];

const PRIMARY_BASIS_PATHS = [["primary_basis"], ["basis"], ["source"], ["signal"]];
const CONFIDENCE_PATHS = [["confidence"], ["confidence_level"]];
const ALREADY_OPEN_PATHS = [
  ["already_open"],
  ["is_open"],
  ["now_open"],
  ["currently_open"],
  ["is_operational"],
];

function firstValueByPath(candidates: JsonRecord[], paths: string[][]): unknown {
  for (const candidate of candidates) {
    for (const path of paths) {
      const value = getPathValue(candidate, path);
      if (hasMeaningfulValue(value)) {
        return value;
      }
    }
  }
  return null;
}

function collectEstimateCandidates(payload: unknown): JsonRecord[] {
  const root = parseJsonSafe(payload);
  if (!isRecord(root)) return [];

  const out: JsonRecord[] = [root];
  const nestedKeys = [
    "opening_estimate",
    "openingEstimate",
    "estimate",
    "opening_date",
    "date_range",
    "window",
    "range",
  ];

  for (const key of nestedKeys) {
    const nested = parseJsonSafe(root[key]);
    if (isRecord(nested)) out.push(nested);
  }

  return out;
}

export function normalizeEstimateDate(
  rawValue: unknown,
  edge: "start" | "end"
): string | null {
  if (rawValue === null || rawValue === undefined) return null;

  if (typeof rawValue === "number") {
    if (Number.isInteger(rawValue) && rawValue >= 1000 && rawValue <= 9999) {
      return edge === "start"
        ? `${rawValue}-01-01`
        : `${rawValue}-12-31`;
    }
    const ms = rawValue > 1e11 ? rawValue : rawValue * 1000;
    const date = new Date(ms);
    if (!Number.isFinite(date.getTime())) return null;
    return date.toISOString().slice(0, 10);
  }

  if (isRecord(rawValue)) {
    const embedded =
      rawValue.date ??
      rawValue.value ??
      rawValue.iso_date ??
      rawValue.iso ??
      rawValue.datetime ??
      rawValue[edge];
    const embeddedParsed = normalizeEstimateDate(embedded, edge);
    if (embeddedParsed) return embeddedParsed;

    const year = toNumber(rawValue.year);
    const month = toNumber(rawValue.month);
    const day = toNumber(rawValue.day);
    const quarter = toNumber(rawValue.quarter);

    if (year && month && month >= 1 && month <= 12) {
      if (day && day >= 1 && day <= 31) {
        return `${Math.trunc(year)}-${String(Math.trunc(month)).padStart(2, "0")}-${String(
          Math.trunc(day)
        ).padStart(2, "0")}`;
      }
      const bounds = toIsoDateBounds(
        `${Math.trunc(year)}-${String(Math.trunc(month)).padStart(2, "0")}`
      );
      if (bounds) return edge === "start" ? bounds.start : bounds.end;
    }

    if (year && quarter) {
      const bounds = toQuarterBounds(Math.trunc(year), Math.trunc(quarter));
      if (bounds) return edge === "start" ? bounds.start : bounds.end;
    }

    return null;
  }

  if (typeof rawValue !== "string") return null;
  const value = rawValue.trim();
  if (!value) return null;

  const upper = value.toUpperCase().replace(/[\s-]+/g, "_");
  if (
    upper === "TBD" ||
    upper === "UNKNOWN" ||
    upper === "N_A" ||
    upper === "NA" ||
    upper === "PERMANENTLY_CLOSED"
  ) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{4}\/\d{2}\/\d{2}$/.test(value)) return value.replace(/\//g, "-");

  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return value.slice(0, 10);

  const monthBounds = toIsoDateBounds(value.replace(/\//g, "-"));
  if (monthBounds) return edge === "start" ? monthBounds.start : monthBounds.end;

  let match = value.match(/^Q([1-4])[\s-]*(\d{4})$/i);
  if (!match) {
    match = value.match(/^(\d{4})[\s-]*Q([1-4])$/i);
    if (match) {
      match = [match[0], match[2], match[1]];
    }
  }
  if (match) {
    const quarter = Number(match[1]);
    const year = Number(match[2]);
    const bounds = toQuarterBounds(year, quarter);
    if (bounds) return edge === "start" ? bounds.start : bounds.end;
  }

  const monthNameMatch = value.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthNameMatch) {
    const parsed = new Date(`${monthNameMatch[1]} 1, ${monthNameMatch[2]}`);
    if (Number.isFinite(parsed.getTime())) {
      const year = parsed.getUTCFullYear();
      const month = parsed.getUTCMonth() + 1;
      const bounds = toIsoDateBounds(
        `${year}-${String(month).padStart(2, "0")}`
      );
      if (bounds) return edge === "start" ? bounds.start : bounds.end;
    }
  }

  if (/^\d{4}$/.test(value)) {
    return edge === "start" ? `${value}-01-01` : `${value}-12-31`;
  }

  const timestamp = Date.parse(value);
  if (Number.isFinite(timestamp)) {
    return new Date(timestamp).toISOString().slice(0, 10);
  }

  return null;
}

const METHOD_MAP: Record<string, string> = {
  "license-based": "license_based",
  "active-abc-license": "license_based",
  "abc-license-issued": "license_based",
  "abc-license": "license_based",
  "permit-based": "permit_based",
  "routine-inspection": "inspection_based",
  "inspection-based": "inspection_based",
  "review-based": "review_based",
  "web-research": "review_based",
  "web-announcement": "review_based",
  "web-opening-signal": "review_based",
  "grand-opening-announcement": "review_based",
  "filing-based": "filing_based",
  "direct-source": "direct_source",
  "operational-status": "direct_source",
  "google-maps-operational": "direct_source",
  "operational-signals": "direct_source",
  "operational-signal": "direct_source",
  "already-open": "direct_source",
  "already-operational": "direct_source",
  "established-business": "direct_source",
  "permanently-closed": "permanently_closed",
  "mixed-signals": "mixed_signals",
};

const OPEN_OPERATIONAL_STATUSES = new Set([
  "operational",
  "open",
  "already-open",
  "already-opened",
  "already-operational",
]);

const CLOSED_OPERATIONAL_STATUSES = new Set([
  "closed",
  "closed-permanently",
  "permanently-closed",
]);

function inferMethodFromBasis(primaryBasis: string): string | null {
  if (!primaryBasis) return null;
  if (METHOD_MAP[primaryBasis]) return METHOD_MAP[primaryBasis];
  if (primaryBasis.includes("operational")) return "direct_source";
  if (primaryBasis.includes("license")) return "license_based";
  if (primaryBasis.includes("permit")) return "permit_based";
  if (primaryBasis.includes("filing")) return "filing_based";
  if (primaryBasis.includes("review")) return "review_based";
  return null;
}

function deriveRangeFromPayload(payloads: unknown[]): {
  startRaw: unknown;
  endRaw: unknown;
  exactRaw: unknown;
  confidenceRaw: unknown;
  primaryBasisRaw: unknown;
  alreadyOpenRaw: unknown;
} {
  const allCandidates: JsonRecord[] = [];
  for (const payload of payloads) {
    allCandidates.push(...collectEstimateCandidates(payload));
  }

  return {
    startRaw: firstValueByPath(allCandidates, START_PATHS),
    endRaw: firstValueByPath(allCandidates, END_PATHS),
    exactRaw: firstValueByPath(allCandidates, EXACT_DATE_PATHS),
    confidenceRaw: firstValueByPath(allCandidates, CONFIDENCE_PATHS),
    primaryBasisRaw: firstValueByPath(allCandidates, PRIMARY_BASIS_PATHS),
    alreadyOpenRaw: firstValueByPath(allCandidates, ALREADY_OPEN_PATHS),
  };
}

export function deriveLegacyOpeningEstimate(
  row: unknown,
  openingEstimateJson: unknown
): LegacyOpeningEstimate {
  const rowRecord = isRecord(row) ? row : {};

  const existingStart = normalizeEstimateDate(rowRecord.estimated_opening_start, "start");
  const existingEnd = normalizeEstimateDate(rowRecord.estimated_opening_end, "end");
  const existingMethod =
    typeof rowRecord.opening_estimate_method === "string" &&
    rowRecord.opening_estimate_method.trim()
      ? rowRecord.opening_estimate_method.trim()
      : null;

  if (existingStart || existingEnd || existingMethod) {
    return {
      estimated_opening_start: existingStart,
      estimated_opening_end: existingEnd,
      opening_estimate_method: existingMethod,
    };
  }

  const payloads = [
    openingEstimateJson,
    rowRecord.opening_date_estimate,
    rowRecord.opening_date,
    rowRecord.opening_estimate,
  ];
  const extracted = deriveRangeFromPayload(payloads);

  const normalizedStart = normalizeEstimateDate(extracted.startRaw, "start");
  const normalizedEnd = normalizeEstimateDate(extracted.endRaw, "end");
  const normalizedExact = normalizeEstimateDate(extracted.exactRaw, "start");

  const start = normalizedStart ?? normalizedExact;
  const end = normalizedEnd ?? normalizedExact;

  const confidence = normalizeToken(extracted.confidenceRaw);
  const primaryBasis = normalizeToken(extracted.primaryBasisRaw);
  const operationalStatus = normalizeToken(rowRecord.operational_status);
  const alreadyOpenFlag = coerceBoolean(extracted.alreadyOpenRaw);

  const isPermanentlyClosed =
    primaryBasis === "permanently-closed" ||
    CLOSED_OPERATIONAL_STATUSES.has(operationalStatus);
  const isAlreadyOpen =
    alreadyOpenFlag === true ||
    OPEN_OPERATIONAL_STATUSES.has(operationalStatus) ||
    primaryBasis.includes("operational");

  const inferredMethod = inferMethodFromBasis(primaryBasis);
  const openingEstimateMethod =
    existingMethod ??
    inferredMethod ??
    (isPermanentlyClosed
      ? "permanently_closed"
      : isAlreadyOpen
      ? "direct_source"
      : confidence === "insufficient-data"
      ? "weak_signals"
      : start || end
      ? "mixed_signals"
      : null);

  if (isPermanentlyClosed) {
    return {
      estimated_opening_start: null,
      estimated_opening_end: null,
      opening_estimate_method: "permanently_closed",
    };
  }

  if (isAlreadyOpen && !start && !end) {
    return {
      estimated_opening_start: null,
      estimated_opening_end: null,
      opening_estimate_method: openingEstimateMethod,
    };
  }

  return {
    estimated_opening_start: start,
    estimated_opening_end: end,
    opening_estimate_method: openingEstimateMethod,
  };
}

export function getRestaurantOpeningDateCandidate(restaurant: unknown): string | null {
  const r = isRecord(restaurant) ? restaurant : {};

  const directCandidates = [
    r.estimated_opening_start,
    r.estimated_opening_end,
    r.location_start_date,
    r.start_date,
  ];

  for (const candidate of directCandidates) {
    const normalized = normalizeEstimateDate(candidate, "start");
    if (normalized) return normalized;
  }

  const derived = deriveLegacyOpeningEstimate(r, r.opening_estimate_json);
  return derived.estimated_opening_start ?? derived.estimated_opening_end ?? null;
}

export function isRestaurantNowOpen(restaurant: unknown): boolean {
  const r = isRecord(restaurant) ? restaurant : {};

  const googleMaps =
    isRecord(r.evidence) && isRecord(r.evidence.google_maps)
      ? r.evidence.google_maps
      : null;
  const gmapsStatus = String(googleMaps?.business_status ?? "")
    .trim()
    .toUpperCase();

  if (gmapsStatus === "CLOSED_PERMANENTLY") return false;
  if (gmapsStatus === "OPERATIONAL") return true;

  const operationalStatus = normalizeToken(r.operational_status);
  if (CLOSED_OPERATIONAL_STATUSES.has(operationalStatus)) return false;
  if (OPEN_OPERATIONAL_STATUSES.has(operationalStatus)) return true;

  const derived = deriveLegacyOpeningEstimate(r, r.opening_estimate_json);
  if (derived.opening_estimate_method === "permanently_closed") return false;

  const openingEstimateCandidates = deriveRangeFromPayload([r.opening_estimate_json]);
  const alreadyOpenFlag = coerceBoolean(openingEstimateCandidates.alreadyOpenRaw);
  if (alreadyOpenFlag === true) return true;

  const primaryBasis = normalizeToken(openingEstimateCandidates.primaryBasisRaw);
  if (primaryBasis.includes("permanently-closed")) return false;
  if (primaryBasis.includes("operational")) return true;

  return false;
}
