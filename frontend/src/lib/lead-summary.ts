/**
 * Customer-facing lead summary construction.
 *
 * Extracted from AiAnalysisSection so the precedence rules can be unit tested
 * without mounting React. The panel owns presentation; this module owns the
 * decision about *which* sentence a customer is allowed to read.
 */

import type { Restaurant } from "@/lib/api";
import { sanitizeCustomerAnalysisText, toCleanText } from "@/lib/customer-analysis-text";
import { evidenceRecordIdentifier } from "@/lib/evidence-identifiers";
import { isRetailLead } from "@/lib/lead-kind";
import { isPrivatePressPayload } from "@/lib/private-press";

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function toCleanString(value: unknown): string | null {
  return toCleanText(value);
}

export function normalizeToken(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/[\s-]+/g, "_")
    : "";
}

function hasTrueFlag(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => record[key] === true);
}

function hasExplicitFalseMatch(record: Record<string, unknown>, keys: string[]): boolean {
  return keys.some((key) => record[key] === false);
}

function hasMisleadingListingVerdict(record: Record<string, unknown>): boolean {
  const verdict = [
    record.verdict,
    record.match_verdict,
    record.listing_verdict,
    record.relationship,
    record.classification,
    record.match_status,
  ]
    .map(normalizeToken)
    .find(Boolean);

  if (!verdict) return false;

  return [
    "predecessor",
    "closed_predecessor",
    "different_tenant",
    "host_venue",
    "suite_mismatch",
    "no_match",
    "mismatch",
    "match_closed",
  ].some((term) => verdict.includes(term));
}

export function isOfficialGoogleMapsRecord(record: Record<string, unknown>): boolean {
  if (record.found === false || record.found === "false") return false;

  if (typeof record.invalidated_reason === "string" && record.invalidated_reason.trim()) return false;

  if (record.found !== true && !record.place_id && !record.cid) return false;

  const status = normalizeToken(record.business_status);

  if (status === "closed_permanently" || status === "closed_temporarily") {
    return false;
  }

  if (
    hasTrueFlag(record, [
      "city_mismatch",
      "address_mismatch",
      "name_mismatch",
      "is_predecessor",
      "predecessor",
      "closed_predecessor",
      "is_closed_predecessor",
      "different_tenant",
      "is_different_tenant",
      "host_venue",
    ])
  ) {
    return false;
  }

  if (
    hasExplicitFalseMatch(record, [
      "matches_lead",
      "lead_match",
      "is_match",
      "name_matches",
      "address_matches",
      "same_business",
      "official_match",
    ])
  ) {
    return false;
  }

  return !hasMisleadingListingVerdict(record);
}

export function isOfficialYelpRecord(record: Record<string, unknown>): boolean {
  if (normalizeToken(record.verdict) !== "match_open") return false;

  if (record.addresses_match === false || record.name_matches === false) return false;
  const closedStatus = normalizeToken(record.closed_status);

  return !closedStatus || closedStatus === "open";
}

export function getStoredName(restaurant: Restaurant): string {
  return (
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    "Unknown Restaurant"
  );
}

/**
 * A ca_sos row records a lookup, not a filing. Retail leads outside
 * California carry an empty one (no entity, no number), which must not
 * claim an SOS signal.
 */
function hasSosFiling(value: unknown): boolean {
  const record = asRecord(value);

  if (Object.keys(record).length === 0) return false;

  return Boolean(
    record.entity_name ||
      record.entity_number ||
      record.filing_date ||
      record.status ||
      asArray(record.entities).length > 0
  );
}

export function getEvidenceSignals(restaurant: Restaurant): string[] {
  const evidence = asRecord(restaurant.evidence);
  const signals: string[] = [];

  const add = (label: string, present: boolean) => {
    if (present && !signals.includes(label)) signals.push(label);
  };

  add(
    "Permit",
    Boolean(
      restaurant.signal_building_permit ||
        asArray(evidence.building_permits).length > 0 ||
        Boolean(evidence.atlanta_accela) ||
        Boolean(evidence.dekalb_hansen_building_fs) ||
        Boolean(evidence.dekalb_hansen_building_permits)
    )
  );
  add("SOS", Boolean(restaurant.signal_sos || hasSosFiling(evidence.ca_sos)));
  add(
    "Health inspection",
    Boolean(
      restaurant.signal_health_inspection ||
        evidence.health_inspection ||
        evidence.ga_healthspace_inspections ||
        evidence.sb_county_official ||
        evidence.sd_county_deh_aca
    )
  );
  add(
    "Plan check",
    Boolean(
      evidence.plan_check ||
        evidence.sd_deh_permit ||
        evidence.la_city_planning_case ||
        evidence.sd_city_dev_permit
    )
  );
  add(
    "ABC",
    Boolean(
      restaurant.signal_abc_license ||
        asArray(evidence.abc_licenses).length > 0 ||
        Boolean(evidence.tx_tabc_license) ||
        Boolean(evidence.tx_tabc_pending) ||
        asArray(restaurant.alcohol_license_details).length > 0
    )
  );
  add(
    "Business license",
    Boolean(
      restaurant.signal_business_license ||
        evidence.business_license ||
        evidence.tx_sales_tax
    )
  );
  add("Google listing", isOfficialGoogleMapsRecord(asRecord(evidence.google_maps)));
  add("Yelp open match", isOfficialYelpRecord(asRecord(evidence.yelp_listing)));
  add(
    "Web/media",
    Boolean(
      restaurant.signal_web_presence ||
        restaurant.signal_website ||
        evidence.web_research ||
        (evidence.media_feed && !isPrivatePressPayload(evidence.media_feed)) ||
        (evidence.substack && !isPrivatePressPayload(evidence.substack))
    )
  );

  return signals.slice(0, 4);
}

function recordArray(value: unknown, nestedKey?: string): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === "object" && !Array.isArray(item)
    );
  }

  const record = asRecord(value);

  if (!Object.keys(record).length) return [];
  const nested = nestedKey ? record[nestedKey] : null;

  if (Array.isArray(nested)) return recordArray(nested);

  return [record];
}

function getAbcLicenses(restaurant: Restaurant): Record<string, unknown>[] {
  const evidence = asRecord(restaurant.evidence);

  return recordArray(evidence.abc_licenses, "licenses")
    .concat(recordArray(restaurant.alcohol_license_details))
    // Same identifier family the cards use — `file_number` was already read
    // here, but NY SLA numbers its applications `application_id`, so those
    // rows were excluded from the ABC signal.
    .filter((license) => Boolean(evidenceRecordIdentifier(license)));
}

function getPendingAbcLicense(restaurant: Restaurant): Record<string, unknown> | null {
  return (
    getAbcLicenses(restaurant).find((license) => {
      const status = normalizeToken(license.status ?? license.license_status);

      const pending =
        status.includes("pending") ||
        normalizeToken(license.type_status) === "pend" ||
        normalizeToken(license.lic_or_app) === "app";

      return pending && !abcFilingIsStale(license);
    }) ?? null
  );
}

/** Filing dates older than this are not a near-term opening signal. */
const OPENING_SIGNAL_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

/**
 * Filing and status dates only. Report and export dates say when we last saw
 * the row, not when the operator filed.
 */
function abcFilingDates(license: Record<string, unknown>): Date[] {
  return [
    license.applied_date,
    license.application_date,
    license.filed_date,
    license.file_date,
    license.application_status_date,
    license.status_date,
  ].flatMap((value) => {
    const parsed = parseBriefDate(value);

    return parsed ? [parsed] : [];
  });
}

/**
 * Lucky Angel Hotpot: Type 41 #593345 has been PENDING since 26-APR-2018.
 * A pending row whose every filing date is over a year old is not news.
 */
function abcFilingIsStale(license: Record<string, unknown>): boolean {
  const dates = abcFilingDates(license);

  return dates.length > 0 &&
    dates.every((date) => Date.now() - date.getTime() > OPENING_SIGNAL_MAX_AGE_MS);
}

function parseBriefDate(value: unknown): Date | null {
  const raw = toCleanString(value);

  if (!raw) return null;
  const abc = raw.match(/^(\d{1,2})-([A-Za-z]{3,4})-(\d{4})$/);
  const parsed = new Date(abc ? `${abc[2]} ${Number(abc[1])}, ${abc[3]}` : raw);

  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

function formatBriefDate(value: unknown): string | null {
  const raw = toCleanString(value);

  if (!raw) return null;
  const parsed = parseBriefDate(raw);

  if (!parsed) return raw;

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function joinAnd(items: string[]): string {
  if (items.length === 0) return "";

  if (items.length === 1) return items[0];

  if (items.length === 2) return `${items[0]} and ${items[1]}`;

  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** Facts-only second sentence: "{sources} mention {subject}." */
function mentionSentence(sources: string[], subject: string, also = false): string {
  if (sources.length === 0) return "";
  const verb = sources.length === 1 ? "mentions" : "mention";
  const alsoWord = also ? " also" : "";

  return ` ${joinAnd(sources)}${alsoWord} ${verb} ${subject}.`;
}

/**
 * `establishment_type_label` is written by the analyzer and is only sometimes a
 * real concept label. When the analyzer could not classify the venue it writes
 * its own uncertainty into the field — "Unknown - no evidence", "Unclear — no
 * evidence of format" — and that string was being spliced straight into the
 * customer sentence ("a pre-open unknown - no evidence lead in San Jose").
 * Treat those as absent so the caller falls back to a neutral noun.
 */
export function cleanEstablishmentType(value: unknown): string | null {
  const label = toCleanString(value);

  if (!label) return null;

  if (/\b(unknown|unclear|unidentified|undetermined|n\/?a|tbd|none|not\s+\w+)\b/i.test(label)) {
    return null;
  }

  if (/no\s+evidence|no\s+data|cannot|unspecified|placeholder/i.test(label)) return null;

  return label;
}

/** Backend `retail_status.RETAIL_CATEGORIES`; `other` falls back to "retail store". */
const RETAIL_CATEGORY_LABELS: Record<string, string> = {
  apparel_accessories: "apparel & accessories store",
  health_beauty: "health & beauty store",
  home_furniture: "home & furniture store",
  electronics: "electronics store",
  hobby_gifts: "hobby & gift store",
  sporting_outdoor: "sporting goods store",
  pet: "pet store",
  grocery_market: "grocery market",
  liquor_store: "liquor store",
  fitness: "fitness studio",
  entertainment: "entertainment venue",
  general_merchandise: "general merchandise store",
  specialty_retail: "specialty retail store",
  education_childcare: "education & childcare center",
};

/**
 * Concept noun for the assembled sentence. A retail lead never falls back to
 * food: `restaurant_type` on retail rows holds food-pipeline values
 * ("food_retail_unknown", "restaurant"), so retail uses its own category.
 */
function summaryType(restaurant: Restaurant): string {
  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const label = cleanEstablishmentType(leadAnalysis.establishment_type_label);

  if (label) return label;

  if (isRetailLead(restaurant)) {
    return RETAIL_CATEGORY_LABELS[normalizeToken(leadAnalysis.retail_category)] ?? "retail store";
  }

  return (
    (restaurant.restaurant_type && restaurant.restaurant_type !== "unknown"
      ? cleanEstablishmentType(restaurant.restaurant_type)
      : null) || "food & beverage"
  );
}

/**
 * A county health plan check is one of the strongest pre-open signals we hold:
 * a kitchen cannot open without clearing it. But the record is filed against a
 * permit description, not a brand — values look like "E-TOUS LES JOURS TENANT
 * IMPROVEMENT", "RTI BAOBAE EXPRESS", or, when the scraper matched the wrong
 * record for the address, "TANKLESS WATER HEATER". So we only use it when the
 * record's business name still shares a real token with the lead name;
 * otherwise we would describe a water heater as a restaurant.
 */
function getMatchingHealthPlanCheck(
  restaurant: Restaurant,
  leadName: string
): { recordId: string | null; date: string | null } | null {
  const evidence = asRecord(restaurant.evidence);
  const entry = asRecord(evidence.health_plan_check);

  if (entry.found !== true) return null;

  const record = asRecord(entry.record);
  const recordName = toCleanString(record.business_name) ?? "";

  if (!recordName) return null;

  const tokens = (value: string): Set<string> => {
    const stop = new Set([
      "the", "and", "tenant", "improvement", "rti", "ti", "new", "restaurant",
      "cafe", "kitchen", "inc", "llc", "co", "san", "jose", "santa", "clara",
      "sunnyvale", "remodel", "buildout", "build",
    ]);

    return new Set(
      value
        .toLowerCase()
        .replace(/^e-/, " ")
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length > 2 && !stop.has(token))
    );
  };

  const recordTokens = tokens(recordName);
  const leadTokens = tokens(leadName);

  if (recordTokens.size === 0 || leadTokens.size === 0) return null;

  let overlap = false;
  leadTokens.forEach((token) => {
    if (recordTokens.has(token)) overlap = true;
  });

  if (!overlap) return null;

  return {
    recordId: toCleanString(record.record_id),
    date: formatBriefDate(record.due_date ?? record.received_date ?? entry.collected_at),
  };
}

export function buildEvidenceBackedSummary(
  restaurant: Restaurant,
  evidenceSignals: string[]
): string | null {
  const evidence = asRecord(restaurant.evidence);
  const abcLicense = getPendingAbcLicense(restaurant);
  const name = getStoredName(restaurant);
  const city = restaurant.city ? ` in ${restaurant.city}` : "";
  const type = summaryType(restaurant);
  const businessLicense = asRecord(evidence.business_license);

  if (abcLicense) {
    const licenseType = toCleanString(
      abcLicense.license_type_description ?? abcLicense.license_type
    );

    const statusDate = formatBriefDate(
      abcLicense.applied_date ??
        abcLicense.application_date ??
        abcLicense.filed_date ??
        abcLicense.file_date ??
        abcLicense.application_status_date ??
        abcLicense.status_date
    );

    const dateClause = statusDate ? ` dated ${statusDate}` : "";
    const typeClause = licenseType ? ` for a ${licenseType}` : "";

    const extraSignals = evidenceSignals
      .filter((signal) => signal !== "ABC")
      .slice(0, 2);

    return `${name}${city} has a pending liquor application${typeClause}${dateClause}.${mentionSentence(extraSignals, "it", true)}`;
  }

  const planCheck = getMatchingHealthPlanCheck(restaurant, name);

  if (planCheck) {
    const dateClause = planCheck.date ? ` dated ${planCheck.date}` : "";
    const idClause = planCheck.recordId ? ` (record ${planCheck.recordId})` : "";

    const extraSignals = evidenceSignals
      .filter((signal) => !/health/i.test(signal))
      .slice(0, 2);

    return `${name} is a ${type.toLowerCase()}${city} with a county health plan check${idClause}${dateClause}.${mentionSentence(extraSignals, "it", true)}`;
  }

  if (Object.keys(businessLicense).length > 0) {
    const bizDate = formatBriefDate(
      businessLicense.application_date ??
        businessLicense.issue_date ??
        businessLicense.location_start_date ??
        businessLicense.source_query_to_date ??
        businessLicense.query_to_date
    );

    const dateClause = bizDate ? ` as of ${bizDate}` : "";

    const extraSignals = evidenceSignals
      .filter((signal) => signal !== "Business license")
      .slice(0, 2);

    return `${name} is a ${type.toLowerCase()}${city} with a business license${dateClause}.${mentionSentence(extraSignals, "it", true)}`;
  }

  if (evidenceSignals.length > 0) {
    // Facts only: name, type, city, and the signals we hold. Do not score the
    // lead or name the product — every card that reaches this branch used to
    // get the same "signal mix / unqualified prospect" closer.
    const signals = evidenceSignals.slice(0, 3);
    const address = toCleanString(restaurant.address);

    return `${name} is a ${type.toLowerCase()}${city}.${mentionSentence(signals, address ?? "it")}`;
  }

  return null;
}

/**
 * Neutral, factual last resort. Built only from the lead's own status, type and
 * location — it makes no claim, positive or negative, about existence, so it is
 * always safe to render and is never empty.
 */
function buildNeutralSummary(
  restaurant: Restaurant,
  evidenceSignals: string[],
  statusLabel: string
): string {
  const type = summaryType(restaurant);
  const city = restaurant.city ? ` in ${restaurant.city}` : "";
  const evidence = mentionSentence(evidenceSignals.slice(0, 3), "it");
  const statusPhrase = statusLabel && statusLabel !== "Lead" ? `${statusLabel} ` : "";

  return `${statusPhrase}${type.toLowerCase()} lead${city}.${evidence}`
    .replace(/^\s+/, "")
    .replace(/^\w/, (match) => match.toUpperCase());
}

/**
 * A brief carries enough of the analyzer's own account to stand on its own.
 *
 * The old rule was a flat 220 characters, which discarded 877 of the 5,106
 * briefs on display-eligible prod leads (2026-08-05) — including every
 * deterministic single-filing brief the backend writes, the ones that name the
 * permit, the record id and the filing date. Those are the most specific
 * sentences we hold and they were being replaced by generic assembled copy.
 *
 * 140 characters or two sentences is where real customer prose starts. Below
 * it, the stored text is nearly always an internal one-line note rather than a
 * write-up, and the sanitizer catches most of those on its own.
 */
const SUBSTANTIVE_BRIEF_CHARS = 140;

function isSubstantiveBrief(brief: string): boolean {
  if (brief.length >= SUBSTANTIVE_BRIEF_CHARS) return true;

  return (brief.match(/[.!?](?:\s|$)/g) ?? []).length >= 2;
}

/**
 * Precedence for the customer-facing summary:
 *
 *   1. `lead_analysis_json.brief` when it survives the customer-text sanitizer
 *      and is substantive — returned verbatim.
 *   2. A short-but-clean brief, followed by the evidence-backed sentence when
 *      one exists. The analyzer's words are never thrown away just for being
 *      brief; they lead, and the derived copy corroborates.
 *   3. `buildEvidenceBackedSummary` — factual copy derived from real signals.
 *   4. `buildNeutralSummary` — always non-empty, always claim-free.
 *
 * `opening_estimate_json.reasoning` is deliberately NOT in this chain. It is
 * internal analyst scratch: it is where the "no positive evidence / assessed as
 * non-viable / phantom concept" phrasing lives, and it was the path by which
 * 13 display-eligible leads in one territory told customers the business did
 * not exist. It must never be rendered as a summary.
 */
export function buildSummary(
  restaurant: Restaurant,
  evidenceSignals: string[],
  statusLabel: string
): string {
  const leadAnalysis = asRecord(restaurant.lead_analysis_json);

  // Retail hand cards kept their brief in business_description; on food rows
  // that column is the SOS purpose statement, so it is retail-only.
  const brief =
    sanitizeCustomerAnalysisText(leadAnalysis.brief) ||
    (isRetailLead(restaurant)
      ? sanitizeCustomerAnalysisText(restaurant.business_description)
      : null);

  if (brief && isSubstantiveBrief(brief)) {
    return brief;
  }

  const evidenceBackedSummary = buildEvidenceBackedSummary(restaurant, evidenceSignals);

  if (brief) {
    return evidenceBackedSummary ? `${brief} ${evidenceBackedSummary}` : brief;
  }

  if (evidenceBackedSummary) return evidenceBackedSummary;

  return buildNeutralSummary(restaurant, evidenceSignals, statusLabel);
}
