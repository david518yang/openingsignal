/**
 * Indiana ATC alcohol-license rows live in `abc_licenses` next to CA ABC.
 *
 * The stored `source_url` is often the local-board hearings index, which 404s
 * and has no case id. We still render the facts already on `raw_data`; we just
 * refuse to wrap the chip in a link to that hub. Never rewrite the URL in the
 * database — this module only decides what the UI may click.
 */

type Json = Record<string, unknown>;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function parseHttpUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function hostnameOf(url: string): string | null {
  const parsed = parseHttpUrl(url);

  if (!parsed) return null;

  return parsed.hostname.toLowerCase().replace(/^www\./, "");
}

/** True when a URL's host is in.gov (www optional). */
export function isInGovHost(url: string | null | undefined): boolean {
  const host = url ? hostnameOf(url) : null;

  return host === "in.gov";
}

/** `/RR2943552`, `?permit=RR2943552`, or another permit-like token. */
function hasCaseOrPermitToken(pathname: string, search: string): boolean {
  const haystack = `${pathname}${search}`;

  if (/\/RR[A-Z0-9]+/i.test(pathname)) return true;

  if (/\.pdf(\b|$)/i.test(pathname) || /\.pdf(\b|$)/i.test(search)) return true;

  // Two+ letters then 5+ digits: IN ATC permit codes (RR2943552), docket ids.
  if (/\b[A-Z]{2}\d{5,}\b/i.test(haystack)) return true;

  return false;
}

/**
 * Generic Indiana MyLicense search — `Search.aspx` is a form, not a permit.
 * Details.aspx?result=<guid> URLs expire; never reconstruct or reuse them.
 */
export function isIndianaMyLicenseSearchUrl(url: string | null | undefined): boolean {
  const text = asString(url);

  if (!text) return false;
  const parsed = parseHttpUrl(text);

  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  if (host !== "mylicense.in.gov") return false;

  return /search\.aspx$/i.test(parsed.pathname.replace(/\/+$/, ""));
}

/** Stored Search.aspx href for a muted "search on MyLicense" affordance. */
export function indianaMyLicenseSearchHref(
  url: string | null | undefined
): string | null {
  const text = asString(url);

  return text && isIndianaMyLicenseSearchUrl(text) ? text : null;
}

/** Stored Details.aspx?result= GUIDs expire. Do not present them as a record. */
export function isIndianaMyLicenseDetailsUrl(url: string | null | undefined): boolean {
  const text = asString(url);

  if (!text) return false;
  const parsed = parseHttpUrl(text);

  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  if (host !== "mylicense.in.gov") return false;
  const path = parsed.pathname.replace(/\/+$/, "");

  if (!/details\.aspx$/i.test(path)) return false;

  return parsed.searchParams.has("result");
}

function isUnusableIndianaLicenseUrl(url: string | null | undefined): boolean {
  return (
    isIndianaAtcHubUrl(url) ||
    isIndianaMyLicenseSearchUrl(url) ||
    isIndianaMyLicenseDetailsUrl(url) ||
    isFakeCaAbcLookupUrl(url)
  );
}

/**
 * Generic Indiana ATC index pages with no document — the 404 hub the captain
 * hit, plus neighbouring ATC landing pages. Live docket PDFs are not hubs.
 */
export function isIndianaAtcHubUrl(url: string | null | undefined): boolean {
  const text = asString(url);

  if (!text) return false;
  const parsed = parseHttpUrl(text);

  if (!parsed) return false;

  if (parsed.hostname.toLowerCase().replace(/^www\./, "") !== "in.gov") return false;

  const pathname = parsed.pathname || "/";
  const stripped = pathname.replace(/\/+$/, "") || "/";
  const lower = stripped.toLowerCase();

  if (/\.pdf$/i.test(lower)) return false;

  if (hasCaseOrPermitToken(pathname, parsed.search)) return false;

  if (lower.includes("local-board-hearings")) return true;

  if (lower === "/atc") return true;

  if (lower.endsWith("/local-board-information")) return true;

  return false;
}

/**
 * abc.ca.gov license-lookup URLs stuffed with a non-CA number (RR2943552).
 * CA ABC numbers are digits; an Indiana permit in that template 404s.
 */
export function isFakeCaAbcLookupUrl(url: string | null | undefined): boolean {
  const text = asString(url);

  if (!text) return false;
  const parsed = parseHttpUrl(text);

  if (!parsed) return false;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  if (host !== "abc.ca.gov") return false;

  if (!/license-lookup|single-license/i.test(parsed.pathname)) return false;

  const license =
    parsed.searchParams.get("LICENSE") ?? parsed.searchParams.get("license");

  if (!license) return false;

  if (/^RR/i.test(license)) return true;

  return /[A-Za-z]/.test(license);
}

/**
 * Return `url` unless it is empty, a generic Indiana ATC index, a MyLicense
 * Search.aspx / expiring Details.aspx GUID, or a CA ABC lookup built with a
 * non-CA number. When `source_url` was a hub, `source_dataset` (a PDF twin on
 * good rows) is the only allowed fallback — we do not invent PDFs or mint
 * Details.aspx?result= GUIDs.
 */
export function withHubOmit(
  url: string | null | undefined,
  record?: Json | null
): string | null {
  const trimmed = asString(url);

  if (!trimmed) return null;

  if (isFakeCaAbcLookupUrl(trimmed) || isIndianaMyLicenseDetailsUrl(trimmed)) {
    return null;
  }

  if (!isIndianaAtcHubUrl(trimmed) && !isIndianaMyLicenseSearchUrl(trimmed)) {
    return trimmed;
  }

  const dataset = asString(record?.source_dataset);

  if (dataset && !isUnusableIndianaLicenseUrl(dataset)) {
    return dataset;
  }

  return null;
}

function looksLikeAtcPath(url: string): boolean {
  const parsed = parseHttpUrl(url);

  if (!parsed) return false;

  if (parsed.hostname.toLowerCase().replace(/^www\./, "") !== "in.gov") {
    return false;
  }

  const path = parsed.pathname.toLowerCase();

  return path.includes("/atc") || path.includes("local-board");
}

/**
 * Only Indiana alcohol rows — CA ABC is the bulk of `abc_licenses` and must
 * keep its California label. A row is Indiana when the portal, host, state,
 * or jurisdiction says so, the URL is an in.gov ATC path, or both
 * permit_code and hearing_period are set.
 */
export function isIndianaAtcRecord(
  record: Json | null | undefined,
  url?: string | null
): boolean {
  if (!record) return false;

  const portal = (
    asString(record.source_portal) ??
    asString(record.source) ??
    ""
  ).toLowerCase();

  if (portal.includes("indiana_atc") || portal.includes("mylicense")) return true;

  const candidate =
    asString(url) ??
    asString(record.source_url) ??
    asString(record.url) ??
    asString(record.source_portal_url);

  if (candidate) {
    const host = hostnameOf(candidate);

    if (host === "mylicense.in.gov") return true;

    if (looksLikeAtcPath(candidate)) return true;
  }

  const state = (asString(record.state) ?? "").toUpperCase();

  if (state === "IN") return true;

  const jurisdiction = asString(record.jurisdiction) ?? "";

  if (/\bindiana\b/i.test(jurisdiction) || /,\s*IN\b/.test(jurisdiction)) {
    return true;
  }

  if (asString(record.permit_code) && asString(record.hearing_period)) return true;

  return looksLikeIndianaPermitCode(record);
}

function looksLikeIndianaPermitCode(record: Json): boolean {
  const code =
    asString(record.permit_code) ??
    asString(record.license_number) ??
    asString(record.license_no) ??
    asString(record.number);

  return Boolean(code && /^RR\d/i.test(code));
}

/** `New Application` / `New` → NEW; `Transfer Pending` / transfer → transfer. */
export function indianaAtcDispositionLabel(
  value: unknown
): "NEW" | "transfer" | null {
  const text = asString(value);

  if (!text) return null;
  const lower = text.toLowerCase();

  if (lower === "new" || lower.includes("new application") || /^new\b/.test(lower)) {
    return "NEW";
  }

  if (lower.includes("transfer")) return "transfer";

  return null;
}

/**
 * Street from `address`, else `opening_signal` when it contains
 * `at <street>, <city> <zip>`, else the lead's restaurant address.
 * Do not invent an address.
 */
export function indianaAtcAddress(
  record: Json | null | undefined,
  restaurantAddress?: string | null
): string | null {
  if (!record) return asString(restaurantAddress);
  const stored = asString(record.address);

  if (stored) return stored;
  const signal = asString(record.opening_signal);

  if (signal) {
    const match = signal.match(
      /\bat\s+(\d+\s+[^,]+),\s+[A-Za-z][A-Za-z .'-]*\s+\d{5}(?:-\d{4})?\b/
    );

    if (match) return match[1].trim();
  }

  return asString(restaurantAddress);
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** `2026-04-01` / `2026-04` → `April 2026`. No fake day-of-month. */
export function formatHearingPeriod(value: unknown): string | null {
  const raw = asString(value);

  if (!raw) return null;
  const match = raw.match(/^(\d{4})-(\d{2})(?:-\d{2})?/);

  if (!match) return null;
  const month = Number(match[2]);

  if (month < 1 || month > 12) return null;

  return `${MONTH_NAMES[month - 1]} ${match[1]}`;
}

export function indianaAtcTimelineDetail(record: Json | null | undefined): string | undefined {
  if (!record) return undefined;
  // `permit_type` is a real class on MyLicense ("Beer Wine & Liquor - Restaurant
  // (210-1)"). Hearing rows reuse the field for disposition words ("New") —
  // those stay off this line because the disposition chip already says NEW.
  // Do not drop type just because the number is Indiana RR######.
  const permitType = asString(record.permit_type);

  const type =
    permitType && !indianaAtcDispositionLabel(permitType) ? permitType : null;

  const parts = [
    asString(record.permit_code) ? `#${asString(record.permit_code)}` : null,
    type,
    indianaAtcDispositionLabel(record.disposition),
    asString(record.status),
    indianaAtcAddress(record),
  ].filter(Boolean);

  return parts.length ? parts.join(" · ") : undefined;
}
