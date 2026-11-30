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

const PRE_OPERATIONAL_STATUS_TOKENS = new Set([
  "detected",
  "emerging",
  "pre-open",
  "opening-soon",
  "imminent",
]);

export function isPreOperationalStatus(value: unknown): boolean {
  return PRE_OPERATIONAL_STATUS_TOKENS.has(normalizeToken(value));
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

const NESTED_ESTIMATE_KEYS = [
  "opening_estimate",
  "openingEstimate",
  "estimate",
  "opening_date",
  "date_range",
  "window",
  "range",
];

/**
 * Every top-level `opening_estimate_json` key the helpers in this file read,
 * derived from the path tables. The list and pin routes project a subset of
 * these (LIST_OPENING_ESTIMATE_KEYS in restaurant-db.ts); a test keeps that
 * subset inside this set.
 */
export const OPENING_ESTIMATE_READ_KEYS: readonly string[] = Array.from(
  new Set([
    "lead_status",
    ...[
      START_PATHS,
      END_PATHS,
      EXACT_DATE_PATHS,
      PRIMARY_BASIS_PATHS,
      CONFIDENCE_PATHS,
      ALREADY_OPEN_PATHS,
    ].flatMap((paths) => paths.map((path) => path[0])),
    ...NESTED_ESTIMATE_KEYS,
  ])
);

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

  for (const key of NESTED_ESTIMATE_KEYS) {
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
  "newly-operational",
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

/**
 * `location_start_date` should hold a real-world registration/opening date.
 * Legacy analysis runs stamped it with the pipeline run time instead —
 * microsecond timestamps, 1970 epoch zeros, or a copy of
 * `opening_detected_at`. Those are fabrications: rendering one shows the
 * customer the date we scraped, presented as a date the business declared.
 * Registration paperwork only ever yields date-only or midnight values.
 */
export function sanitizeRegistrationDate(
  value: unknown,
  openingDetectedAt?: unknown
): string | null {
  if (typeof value !== "string" || !value) return null;

  if (value.startsWith("1970-")) return null;

  if (typeof openingDetectedAt === "string" && value === openingDetectedAt) {
    return null;
  }

  const time = value.match(/T(\d{2}:\d{2}:\d{2})/);

  if (time && time[1] !== "00:00:00") return null;

  return value;
}

export function getRestaurantOpeningDateCandidate(restaurant: unknown): string | null {
  const r = isRecord(restaurant) ? restaurant : {};

  const directCandidates = [
    r.estimated_opening_start,
    r.estimated_opening_end,
    sanitizeRegistrationDate(r.location_start_date, r.opening_detected_at),
    sanitizeRegistrationDate(r.start_date, r.opening_detected_at),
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

  const operationalStatus = resolveCustomerMapStatusToken(restaurant);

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

function parseNormalizedDate(value: string | null): Date | null {
  if (!value) return null;

  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);

    if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
      return null;
    }

    return new Date(year, month - 1, day);
  }

  const parsed = new Date(value);

  if (!Number.isFinite(parsed.getTime())) return null;

  return parsed;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatOpeningWindowForTooltip(start: string | null, end: string | null): string | null {
  const startDate = parseNormalizedDate(start);
  const endDate = parseNormalizedDate(end);

  if (!startDate && !endDate) return null;

  const format: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };
  const startLabel = startDate ? startDate.toLocaleDateString("en-US", format) : null;
  const endLabel = endDate ? endDate.toLocaleDateString("en-US", format) : null;

  if (startLabel && endLabel) {
    if (startLabel === endLabel) return startLabel;

    return `${startLabel} – ${endLabel}`;
  }

  return startLabel ?? endLabel;
}

export interface RestaurantOpeningWindow {
  start: string | null;
  end: string | null;
}

export function getRestaurantOpeningWindow(restaurant: unknown): RestaurantOpeningWindow {
  const r = isRecord(restaurant) ? restaurant : {};
  const derived = deriveLegacyOpeningEstimate(r, r.opening_estimate_json);

  const directStart = normalizeEstimateDate(r.estimated_opening_start, "start");
  const directEnd = normalizeEstimateDate(r.estimated_opening_end, "end");

  const registrationDate =
    sanitizeRegistrationDate(r.location_start_date, r.opening_detected_at) ??
    sanitizeRegistrationDate(r.start_date, r.opening_detected_at);

  const fallbackStart = normalizeEstimateDate(registrationDate, "start");
  const fallbackEnd = normalizeEstimateDate(registrationDate, "end");

  const start = directStart ?? derived.estimated_opening_start ?? fallbackStart ?? null;
  const end = directEnd ?? derived.estimated_opening_end ?? fallbackEnd ?? null;

  return {
    start: start ?? end,
    end: end ?? start,
  };
}

export function isRestaurantPermanentlyClosed(restaurant: unknown): boolean {
  const r = isRecord(restaurant) ? restaurant : {};

  const googleMaps =
    isRecord(r.evidence) && isRecord(r.evidence.google_maps)
      ? r.evidence.google_maps
      : null;

  const gmapsStatus = String(googleMaps?.business_status ?? "")
    .trim()
    .toUpperCase();

  if (gmapsStatus === "CLOSED_PERMANENTLY") return true;

  const operationalStatus = normalizeToken(r.operational_status);

  if (CLOSED_OPERATIONAL_STATUSES.has(operationalStatus)) return true;

  const derived = deriveLegacyOpeningEstimate(r, r.opening_estimate_json);

  if (derived.opening_estimate_method === "permanently_closed") return true;

  const openingEstimateCandidates = deriveRangeFromPayload([r.opening_estimate_json]);
  const primaryBasis = normalizeToken(openingEstimateCandidates.primaryBasisRaw);

  return primaryBasis.includes("permanently-closed");
}

export function isRestaurantOpeningWindowPast(
  restaurant: unknown,
  now: Date = new Date()
): boolean {
  const window = getRestaurantOpeningWindow(restaurant);
  const rangeEnd = parseNormalizedDate(window.end);

  if (!rangeEnd) return false;

  return startOfDay(rangeEnd) < startOfDay(now);
}

export function isRestaurantOpeningWithinDays(
  restaurant: unknown,
  days: number,
  now: Date = new Date()
): boolean {
  if (days < 0) return false;

  if (isRestaurantNowOpen(restaurant)) return false;

  if (isRestaurantPermanentlyClosed(restaurant)) return false;

  const window = getRestaurantOpeningWindow(restaurant);
  const windowStart = parseNormalizedDate(window.start);
  const windowEnd = parseNormalizedDate(window.end);

  if (!windowStart && !windowEnd) return false;

  const rangeStart = startOfDay(windowStart ?? windowEnd!);
  const rangeEnd = startOfDay(windowEnd ?? windowStart!);
  const nowDay = startOfDay(now);

  const futureDay = new Date(
    nowDay.getTime() + days * 24 * 60 * 60 * 1000
  );

  if (rangeEnd < nowDay) return false;

  return rangeStart <= futureDay && rangeEnd >= nowDay;
}

export function hasRestaurantConfirmedOpeningSignal(restaurant: unknown): boolean {
  const r = isRecord(restaurant) ? restaurant : {};

  const grandOpeningFlag = coerceBoolean(r.signal_grand_opening);

  if (grandOpeningFlag === true) return true;

  if (normalizeEstimateDate(r.opening_detected_at, "start")) return true;

  if (Array.isArray(r.tags)) {
    const hasOpeningTag = r.tags.some((rawTag) => {
      if (typeof rawTag !== "string") return false;
      const tag = rawTag.trim().toLowerCase();

      return (
        tag.includes("grand opening") ||
        tag.includes("soft opening") ||
        tag.includes("now open")
      );
    });

    if (hasOpeningTag) return true;
  }

  const extracted = deriveRangeFromPayload([r.opening_estimate_json]);
  const primaryBasis = normalizeToken(extracted.primaryBasisRaw);

  if (
    primaryBasis.includes("grand-opening") ||
    primaryBasis.includes("already-open") ||
    primaryBasis.includes("operational")
  ) {
    return true;
  }

  const method = normalizeToken(
    deriveLegacyOpeningEstimate(r, r.opening_estimate_json).opening_estimate_method
  );

  return method === "direct-source";
}

export function isRestaurantLowDataCoverage(restaurant: unknown): boolean {
  const r = isRecord(restaurant) ? restaurant : {};

  const extracted = deriveRangeFromPayload([r.opening_estimate_json]);
  const confidence = normalizeToken(extracted.confidenceRaw ?? r.confidence);

  if (confidence === "insufficient-data" || confidence === "low") return true;

  const method = normalizeToken(
    deriveLegacyOpeningEstimate(r, r.opening_estimate_json).opening_estimate_method
  );

  if (method === "weak-signals") return true;

  const sourceCount = toNumber(r.source_count);

  if (sourceCount !== null && sourceCount <= 1) return true;

  const confidenceScore = toNumber(r.confidence_score);

  if (confidenceScore !== null && confidenceScore < 45) return true;

  return false;
}

export type RestaurantOpeningPillStatus =
  | "operational"
  | "confirmed_open"
  | "pre_open"
  | "opening_soon"
  | "emerging"
  | "unsure"
  | "closed"
  | "established"
  | "hold"
  | "dead"
  | "not_restaurant"
  | "other";

export interface RestaurantOpeningPill {
  status: RestaurantOpeningPillStatus;
  label: string;
  tooltip: string | null;
}

function estimateLeadStatus(restaurant: unknown): string {
  const r = isRecord(restaurant) ? restaurant : {};
  const estimate = parseJsonSafe(r.opening_estimate_json);
  const record = isRecord(estimate) ? estimate : {};

  return normalizeToken(record.lead_status);
}

const LEGACY_ESTIMATE_LEAD_STATUS = new Set(["active", "pre-open-signal"]);
const TRIAGE_ESTIMATE_LEAD_STATUS = new Set(["hold", "dead", "not-restaurant"]);

/**
 * Token every customer-map surface must paint (card, Not Open / Newly Open
 * chips, detail header, map pins).
 *
 * Two DB vocabularies share a lead and must not be mixed:
 *
 *   restaurants.operational_status
 *     Door lifecycle. CHECK-constrained: unknown / detected / emerging /
 *     pre_open / imminent / opening_soon / newly_operational / established /
 *     dead. Writers: analysis, promote, adjudicate_operational_status.
 *
 *   opening_estimate_json.lead_status  (also generated column lead_status)
 *     Pipeline triage: active / review / hold / dead / closed. Backend
 *     `canonical_lead_status` *rewrites* leaked lifecycle tokens
 *     (newly_operational, pre_open, …) back to `active` because that field
 *     answers "should a rep work this lead", not "is the restaurant open".
 *     Intake quality gates also write `active` for customer-ready rows.
 *
 * Lifecycle tokens still present on the JSON key win (some older analysis
 * writes). Pipeline tokens `active` / `pre_open_signal` paint
 * operational_status. Triage hold / dead / not_restaurant stay triage.
 * Never read lead_status raw for a customer badge or filter.
 */
export function resolveCustomerMapStatusToken(restaurant: unknown): string {
  const r = isRecord(restaurant) ? restaurant : {};
  const leadStatus = estimateLeadStatus(restaurant);

  if (TRIAGE_ESTIMATE_LEAD_STATUS.has(leadStatus)) {
    return leadStatus;
  }

  // Legacy triage records say only "operational" even when the canonical
  // lifecycle records recency. Keep that distinction on every map surface.
  const lifecycle = normalizeToken(r.operational_status);

  if (
    OPEN_OPERATIONAL_STATUSES.has(leadStatus) &&
    (lifecycle === "newly-operational" || lifecycle === "established")
  ) {
    return lifecycle;
  }

  if (LEGACY_ESTIMATE_LEAD_STATUS.has(leadStatus)) {
    return lifecycle;
  }

  // too_early is a backend hold ("not enough evidence yet"), not a door state.
  // 2026-10-04 audit: 62 visible leads with this verdict rendered as "Status
  // Pending" and fell out of both the New and Not Open filters. When the door
  // lifecycle column is set, paint from it; the hold stays internal.
  if (leadStatus === "too-early" && lifecycle && lifecycle !== "unknown") {
    return lifecycle;
  }

  // A pre_open door with an "operational" verdict is a split write, not an
  // opening. Paint the door lifecycle rather than an "Operational" pill the
  // door state does not support (33 visible leads on 2026-10-04).
  if (OPEN_OPERATIONAL_STATUSES.has(leadStatus) && lifecycle && lifecycle !== lifecycle.replace(/^(pre-open|imminent|opening-soon|detected|emerging)$/, "")) {
    return lifecycle;
  }

  return leadStatus;
}

export function getRestaurantOperationalStatusPill(restaurant: unknown): RestaurantOpeningPill {
  if (isRestaurantPermanentlyClosed(restaurant)) {
    return {
      status: "closed",
      label: "Closed",
      tooltip: "Source signals indicate this business is permanently closed.",
    };
  }

  const operationalStatus = resolveCustomerMapStatusToken(restaurant);

  if (operationalStatus === "hold") {
    return {
      status: "hold",
      label: "Hold",
      tooltip: "This lead is on hold.",
    };
  }

  if (operationalStatus === "dead") {
    return {
      status: "dead",
      label: "Dead",
      tooltip: "This lead is no longer being pursued.",
    };
  }

  if (operationalStatus === "not-restaurant") {
    return {
      status: "not_restaurant",
      label: "Not a Restaurant",
      tooltip: "This lead is not a restaurant.",
    };
  }

  if (operationalStatus === "established") {
    return {
      status: "established",
      label: "Established",
      tooltip: "This restaurant is an established operation.",
    };
  }

  if (operationalStatus === "pre-open") {
    return {
      status: "pre_open",
      label: "Pre Open",
      tooltip: "Restaurant is in pre-open status.",
    };
  }

  if (operationalStatus === "opening-soon" || operationalStatus === "imminent") {
    return {
      status: "opening_soon",
      label: operationalStatus === "imminent" ? "Imminent" : "Opening Soon",
      tooltip: "Restaurant is expected to open soon.",
    };
  }

  if (OPEN_OPERATIONAL_STATUSES.has(operationalStatus)) {
    return {
      status: "operational",
      label: operationalStatus === "newly-operational" ? "Newly Operational" : "Operational",
      tooltip: "Restaurant is operational.",
    };
  }

  if (operationalStatus === "emerging" || operationalStatus === "detected") {
    return {
      status: "emerging",
      label: operationalStatus === "detected" ? "Detected" : "Emerging",
      tooltip:
        operationalStatus === "detected"
          ? "A new restaurant location has been detected."
          : "Early-stage signals suggest a restaurant may be opening here.",
    };
  }

  if (operationalStatus === "unknown" || operationalStatus === "unsure") {
    return {
      status: "unsure",
      label: operationalStatus === "unsure" ? "Unsure" : "Unknown",
      tooltip: "Operational status is unknown.",
    };
  }

  return {
    status: "other",
    label: "Status Pending",
    tooltip: "Operational status is not set.",
  };
}

const NOT_OPEN_QUICK_FILTER_STATUSES = new Set<RestaurantOpeningPillStatus>([
  "pre_open",
  "unsure",
  "opening_soon",
  "emerging",
]);

/**
 * Customer-map "Not Open" chip. Uses the same pill as the list card so a
 * Newly Operational / Operational badge cannot pass this filter.
 */
export function matchesNotOpenQuickFilter(restaurant: unknown): boolean {
  return NOT_OPEN_QUICK_FILTER_STATUSES.has(
    getRestaurantOperationalStatusPill(restaurant).status
  );
}

export function getRestaurantOpeningPill(restaurant: unknown): RestaurantOpeningPill {
  if (isRestaurantPermanentlyClosed(restaurant)) {
    return {
      status: "closed",
      label: "Closed",
      tooltip: "Source signals indicate this business is permanently closed.",
    };
  }

  const operationalStatus = resolveCustomerMapStatusToken(restaurant);

  if (operationalStatus === "pre-open") {
    const openingWindow = getRestaurantOpeningWindow(restaurant);

    const windowLabel = formatOpeningWindowForTooltip(
      openingWindow.start,
      openingWindow.end
    );

    return {
      status: "pre_open",
      label: "Pre Open",
      tooltip: windowLabel
        ? `Estimated opening window: ${windowLabel}.`
        : "Restaurant is in pre-open status.",
    };
  }

  if (operationalStatus === "unknown") {
    return {
      status: "unsure",
      label: "Unknown",
      tooltip: "Operational status is unknown.",
    };
  }

  if (operationalStatus === "newly-operational") {
    return {
      status: "operational",
      label: "Newly Operational",
      tooltip: "This restaurant has recently become operational.",
    };
  }

  if (OPEN_OPERATIONAL_STATUSES.has(operationalStatus)) {
    return {
      status: "operational",
      label: "Operational",
      tooltip: "Restaurant is operational.",
    };
  }

  if (operationalStatus === "established") {
    return {
      status: "established",
      label: "Established",
      tooltip: "This restaurant is an established operation.",
    };
  }

  if (operationalStatus === "opening-soon" || operationalStatus === "imminent") {
    const openingWindow = getRestaurantOpeningWindow(restaurant);

    const windowLabel = formatOpeningWindowForTooltip(
      openingWindow.start,
      openingWindow.end
    );

    return {
      status: "opening_soon",
      label: operationalStatus === "imminent" ? "Imminent" : "Opening Soon",
      tooltip: windowLabel
        ? `Expected to open: ${windowLabel}.`
        : "This restaurant is expected to open soon.",
    };
  }

  if (operationalStatus === "emerging" || operationalStatus === "detected") {
    return {
      status: "emerging",
      label: operationalStatus === "detected" ? "Detected" : "Emerging",
      tooltip:
        operationalStatus === "detected"
          ? "A new restaurant location has been detected."
          : "Early-stage signals suggest a restaurant may be opening here.",
    };
  }

  if (isRestaurantNowOpen(restaurant)) {
    return {
      status: "operational",
      label: "Operational",
      tooltip: "Confirmed operational from direct source signals.",
    };
  }

  if (hasRestaurantConfirmedOpeningSignal(restaurant)) {
    return {
      status: "confirmed_open",
      label: "Confirmed Open",
      tooltip: "Opening signal detected, but operations status is not yet fully confirmed.",
    };
  }

  const openingWindow = getRestaurantOpeningWindow(restaurant);

  const windowLabel = formatOpeningWindowForTooltip(
    openingWindow.start,
    openingWindow.end
  );

  // A lead with an estimated opening window is still a pre-open prospect, even
  // if that window's date has already slipped past. Filing-backed pre-opens
  // routinely miss their estimated date without it meaning anything went wrong,
  // so treating a slipped estimate as failed timing was misleading for several
  // genuinely pre-open spots. Keep them labeled "Pre Open" regardless of
  // whether the window is in the past.
  if (openingWindow.start || openingWindow.end) {
    return {
      status: "pre_open",
      label: "Pre Open",
      tooltip: windowLabel
        ? `Estimated opening window: ${windowLabel}.`
        : "Estimated opening window is pending confirmation.",
    };
  }

  if (isRestaurantLowDataCoverage(restaurant)) {
    return {
      status: "unsure",
      label: "Unsure",
      tooltip: "Low data coverage. Opening status is uncertain.",
    };
  }

  return {
    status: "other",
    label: "Other",
    tooltip: "No clear opening status signal is currently available.",
  };
}

export const OPENING_PILL_STYLES: Record<RestaurantOpeningPillStatus, string> = {
  operational: "bg-emerald-100 text-emerald-700 border border-emerald-200",
  confirmed_open: "bg-teal-100 text-teal-700 border border-teal-200",
  pre_open: "bg-blue-50 text-blue-700 border border-blue-200",
  opening_soon: "bg-violet-50 text-violet-700 border border-violet-200",
  emerging: "bg-cyan-50 text-cyan-700 border border-cyan-200",
  unsure: "bg-amber-50 text-amber-700 border border-amber-200",
  closed: "bg-rose-50 text-rose-700 border border-rose-200",
  established: "bg-indigo-50 text-indigo-700 border border-indigo-200",
  hold: "bg-amber-50 text-amber-800 border border-amber-200",
  dead: "bg-rose-50 text-rose-700 border border-rose-200",
  not_restaurant: "bg-slate-100 text-slate-600 border border-slate-200",
  other: "bg-slate-100 text-slate-700 border border-slate-200",
};
