/**
 * Territory-lead shape and eligibility for the newsletter picker.
 *
 * Eligibility is unchanged: drop dead/review/non_restaurant/not_actionable,
 * require display_eligible, and honor subscriber zips. Review stays visible
 * on the row — it does not enter smartPicks.
 *
 * scoreNewsletterPick floor stays 50. Instagram matching is not touched.
 */

import { firstDateValue } from "@/components/detail-panel/evidenceDates";

import {
  latestOfficialLicenseAt,
  latestOfficialLicenseFact,
  officialFactKindLabel,
  type OfficialFact,
} from "./lead-sort";

export const NEWSLETTER_PICK_FLOOR = 50;

export const INELIGIBLE_LEAD_STATUSES = new Set([
  "dead",
  "review",
  "non_restaurant",
  "not_actionable",
]);

const ESTABLISHED_CHAIN_KEYS = new Set([
  "subway",
  "starbucks",
  "starbuckscoffee",
  "chipotle",
  "mcdonalds",
  "burgerking",
  "tacobell",
  "dunkin",
  "kfc",
  "pizzahut",
  "dominos",
  "wingstop",
  "pandaexpress",
  "wendys",
  "popeyes",
  "chickfila",
  "raisingcanes",
  "innoutburger",
  "seveneleven",
  "7eleven",
  "dutchbros",
  "panerabread",
  "fiveguys",
  "shakeshack",
  "sweetgreen",
  "cava",
  "crumbl",
  "jerseymikes",
  "kura",
  "kurarevolvingsushi",
]);

const CHAIN_SCOPES = new Set([
  "national_chain",
  "regional_chain",
  "international_chain",
  "franchise",
  "chain",
  "hotel_managed",
]);

const NOT_OPEN_STATUSES = new Set([
  "pre_open",
  "pre-open",
  "opening_soon",
  "opening-soon",
  "coming_soon",
  "coming-soon",
  "imminent",
  "detected",
  "emerging",
]);

const PREFERRED_OFFICIAL_DATE_KEYS = [
  "issue_date",
  "issued_date",
  "date_issued",
  "issued",
  "license_start_date",
  "renewed_date",
  "renewed",
  "filed_date",
  "filing_date",
  "filed_date_iso",
  "status_date",
  "application_date",
  "submitted_date",
  "date_plan_approved",
  "approval_date",
];

export type TerritoryLeadCategory =
  | "since_last_newsletter"
  | "updated_since_last"
  | "pre_opening"
  | "newly_operational"
  | "available";

export interface TerritoryLead {
  id: string;
  restaurantName: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  operationalStatus: string;
  leadStatus: string | null;
  createdAt: string | null;
  latestActivityAt: string | null;
  officialFacts: OfficialFact[];
  officialLicenseAt: string | null;
  officialLicenseLabel: string | null;
  smartScore: number;
  smartPick: boolean;
  previouslySent: boolean;
  displayEligible: boolean;
  category: TerritoryLeadCategory;
  scaleClass: "independent" | "local_expansion" | "chain" | "unknown";
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** When the last send date is unknown, "recent" means the last 14 days. */
export const RECENT_ACTIVITY_FALLBACK_DAYS = 14;

export function cutoffMs(
  lastNewsletterAt: string | null | undefined,
  now = Date.now(),
  fallbackDays = RECENT_ACTIVITY_FALLBACK_DAYS
): number {
  if (lastNewsletterAt) {
    const last = new Date(lastNewsletterAt).getTime();
    if (Number.isFinite(last)) return last;
  }
  return now - fallbackDays * DAY_MS;
}

export function isAfterCutoff(
  value: string | null | undefined,
  cutoff: number
): boolean {
  if (!value) return false;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) && ms > cutoff;
}

export function formatLeadStatusLabel(
  status: string | null | undefined
): string {
  if (!status?.trim()) return "—";
  return status
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function normalizeLeadStatus(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const status = value.trim().toLowerCase().replace(/-/g, "_");
  return status || null;
}

export function isNewsletterEligible(input: {
  leadStatus?: string | null;
  displayEligible?: boolean | null;
}): boolean {
  const status = normalizeLeadStatus(input.leadStatus);
  if (status && INELIGIBLE_LEAD_STATUSES.has(status)) return false;
  if (input.displayEligible === false) return false;
  return true;
}

export function isNewsletterNotOpenStatus(status: string | null | undefined): boolean {
  if (!status) return false;
  return NOT_OPEN_STATUSES.has(status.trim().toLowerCase().replace(/-/g, "_"));
}

export function brandKey(name: string | undefined): string {
  if (!name) return "";
  return name
    .trim()
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s*(?:#|store\s*(?:no\.?\s*)?)\d+\s*$/i, "")
    .replace(/[^a-z0-9]+/g, "");
}

export function isEstablishedChainBrand(name: string | undefined): boolean {
  if (!name) return false;
  const key = brandKey(name);
  return ESTABLISHED_CHAIN_KEYS.has(key);
}

export function classifyScale({
  restaurantName,
  scaleScope,
}: {
  restaurantName?: string | null;
  scaleScope?: string | null;
}): TerritoryLead["scaleClass"] {
  if (isEstablishedChainBrand(restaurantName ?? undefined)) return "chain";
  const scope = (scaleScope || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (CHAIN_SCOPES.has(scope) || scope.includes("national_chain")) return "chain";
  if (scope.includes("expansion") || scope.includes("multi_location")) {
    return "local_expansion";
  }
  if (scope.includes("independent") || scope === "single_location") {
    return "independent";
  }
  return "unknown";
}

export function scoreNewsletterPick(input: {
  operationalStatus: string;
  previouslySent: boolean;
  scaleClass: TerritoryLead["scaleClass"];
  restaurantName?: string | null;
  hasOfficialFiling: boolean;
}): { total: number; smartPick: boolean } {
  let total = 0;
  if (isNewsletterNotOpenStatus(input.operationalStatus)) {
    const status = input.operationalStatus.toLowerCase().replace(/-/g, "_");
    total +=
      status === "opening_soon" || status === "coming_soon" || status === "imminent"
        ? 44
        : status === "pre_open"
          ? 42
          : 34;
  }
  if (input.scaleClass === "independent") total += 18;
  else if (input.scaleClass === "local_expansion") total += 16;
  else if (input.scaleClass === "chain" || isEstablishedChainBrand(input.restaurantName ?? undefined)) {
    total -= 24;
  } else {
    total += 6;
  }
  if (input.hasOfficialFiling) total += 12;
  if (input.previouslySent) total -= 80;

  const chainLike =
    input.scaleClass === "chain" ||
    isEstablishedChainBrand(input.restaurantName ?? undefined);
  const smartPick =
    !input.previouslySent &&
    isNewsletterNotOpenStatus(input.operationalStatus) &&
    !chainLike &&
    total >= NEWSLETTER_PICK_FLOOR;

  return { total: Math.max(0, total), smartPick };
}

export function computeLatestActivityAt(input: {
  createdAt?: string | null;
  updatedAt?: string | null;
  signalsUpdatedAt?: string | null;
  analysisGeneratedAt?: string | null;
  evidenceTimes?: Array<string | null | undefined>;
}): string | null {
  const candidates = [
    input.createdAt,
    input.updatedAt,
    input.signalsUpdatedAt,
    input.analysisGeneratedAt,
    ...(input.evidenceTimes ?? []),
  ];
  let latest: { value: string; ms: number } | null = null;
  for (const value of candidates) {
    if (!value) continue;
    const ms = new Date(value).getTime();
    if (!Number.isFinite(ms)) continue;
    if (!latest || ms > latest.ms) latest = { value, ms };
  }
  return latest?.value ?? null;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

function classifyOfficialKind(source: string): OfficialFact["kind"] | null {
  const s = source.toLowerCase();
  if (s.startsWith("abc") || s.includes("abc_licen") || s.includes("alcohol")) {
    return "abc";
  }
  if (s.includes("business_license") || s.includes("bizlic")) return "license";
  if (
    s.includes("building_permit") ||
    s.includes("plan_check") ||
    s.startsWith("ladbs")
  ) {
    return "permit";
  }
  if (s.includes("health_permit") || s.includes("health_inspection") || s.includes("deh")) {
    return "health";
  }
  if (s.includes("sos") || s.includes("business_filing")) return "sos";
  if (s.startsWith("fbn") || s.includes("fictitious")) return "fbn";
  return null;
}

function preferredOfficialDate(raw: Record<string, unknown>): string | undefined {
  const values = PREFERRED_OFFICIAL_DATE_KEYS.map((key) => raw[key]);
  const nested = Array.isArray(raw.licenses)
    ? raw.licenses.flatMap((entry) => {
        const record = asRecord(entry);
        return record
          ? PREFERRED_OFFICIAL_DATE_KEYS.map((key) => record[key])
          : [];
      })
    : [];
  const permits = Array.isArray(raw.permits)
    ? raw.permits.flatMap((entry) => {
        const record = asRecord(entry);
        return record
          ? PREFERRED_OFFICIAL_DATE_KEYS.map((key) => record[key])
          : [];
      })
    : [];
  return firstDateValue(...values, ...nested, ...permits) ?? undefined;
}

export function extractOfficialFacts(
  rows: Array<{
    source?: string | null;
    raw_data?: Record<string, unknown> | null;
  }>
): OfficialFact[] {
  const facts: OfficialFact[] = [];
  for (const row of rows) {
    const source = row.source || "";
    const raw = row.raw_data || {};
    if (raw.found === false) continue;
    const kind = classifyOfficialKind(source);
    if (!kind) continue;
    const date = preferredOfficialDate(raw);
    const identifier = firstString(
      raw.license_number,
      raw.file_number,
      raw.permit_number,
      raw.entity_number,
      asRecord(Array.isArray(raw.licenses) ? raw.licenses[0] : raw.licenses)
        ?.file_number
    );
    const labelParts = [
      kind === "abc" ? "ABC" : kind === "license" ? "License" : kind === "health" ? "Health" : "Permit",
      identifier,
      date,
    ].filter(Boolean);
    const fact: OfficialFact = {
      kind,
      source,
      label: labelParts.join(" · "),
      date,
      identifier,
    };
    if (facts.some((existing) => existing.kind === fact.kind && existing.label === fact.label)) {
      continue;
    }
    facts.push(fact);
  }
  return facts;
}

export function officialLicenseSummary(facts: OfficialFact[]): {
  officialLicenseAt: string | null;
  officialLicenseLabel: string | null;
} {
  const latest = latestOfficialLicenseFact(facts);
  return {
    officialLicenseAt: latest?.date ?? null,
    officialLicenseLabel: latest ? officialFactKindLabel(latest.kind) : null,
  };
}

export function zipMatchesTerritory(
  zipCode: string | null | undefined,
  subscriberZips: string[]
): boolean {
  if (subscriberZips.length === 0) return true;
  if (!zipCode) return false;
  const zip = zipCode.trim();
  const five = zip.slice(0, 5);
  return subscriberZips.some((entry) => {
    const want = entry.trim();
    return zip === want || five === want || zip.startsWith(`${want}-`);
  });
}

export function normalizeZipList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(/[,\s]+/)
      .map((entry) => entry.trim())
      .filter(Boolean);
  }
  return [];
}

export { latestOfficialLicenseAt };
