import { plainSourceFromText } from "@/lib/contact-presentation";
import { withoutCompanyStreets } from "@/lib/company-record-street";
import { withoutHomeStreet } from "@/lib/home-lead-street";
import { publicHandleSource } from "@/lib/instagram-verification";
import { customerEvidenceNote } from "@/lib/internal-evidence-note";
import { isOperatorProfileBasis } from "@/lib/lead-category-filters";
import { deriveLegacyOpeningEstimate, OPENING_ESTIMATE_READ_KEYS } from "@/lib/opening-estimate";
import { PRESENCE_ONLY_FIELDS, PUBLIC_EVIDENCE_FIELDS } from "@/lib/public-lead-evidence-fields";
import { LIST_LEAD_ANALYSIS_KEYS } from "@/lib/restaurant-db";
import { filterPublicTags } from "@/lib/restaurant-tags";
import { provesStatedOpenDay } from "@/lib/stated-open-day";
import { statedWindow, type StatedWindow } from "@/lib/stated-window";

/**
 * The one gate between a lead row and the browser.
 *
 * The backend writes working notes, reviewer names, model runs and costs into
 * the same JSON columns as the facts we show. So a lead leaves the server only
 * through this allow-list: a field that is not named here, or in
 * `public-lead-evidence-fields.ts`, stays on the server, also when the backend
 * starts to write it tomorrow. Add a name here when a card starts to read it.
 */

export type Json = string | number | boolean | null | undefined | Json[] | { [key: string]: Json };

export type JsonObject = { [key: string]: Json };

/** `true` = a plain value or a list of plain values; an object there is dropped.
 *  A function = what the browser gets for that text. */
type Allowed = true | ((text: string) => string | undefined) | { [key: string]: Allowed };

const isLinkText = (text: string): boolean => /^https?:\/\//i.test(text);

const linkOnly = (text: string): string | undefined => (isLinkText(text) ? text : undefined);

/** A source label that names our own tool or work batch, such as `<tool>:<batch>`. */
const WORK_LABEL = /^(?:\w+:)?(?:lead_ops|manual_audit|agent_a\d+|claude|codex|gemini|muse|pulse)(?:[_:-]\S*)?$/;

/** `permit-based` and `direct_source` are methods; `<tool>:<batch>` is our own work. */
const methodName = (text: string): string =>
  /^[a-z]+(?:[ _-][a-z]+)*$/i.test(text) && !WORK_LABEL.test(text) ? text : "other";

const plain = (keys: readonly string[]): { [key: string]: Allowed } =>
  Object.fromEntries(keys.map((key) => [key, true]));

const DATE_RANGE_FIELDS: Allowed = plain(OPENING_ESTIMATE_READ_KEYS);

const OPENING_ESTIMATE_FIELDS: Allowed = {
  ...plain(OPENING_ESTIMATE_READ_KEYS),
  basis: methodName,
  primary_basis: methodName,
  opening_date_kind: methodName,
  opening_date_source: linkOnly,
  opening_date_source_url: true,
  opening_window_source_url: linkOnly,
  source_url: true,
  // The date helpers also read a nested estimate or window under these names.
  opening_estimate: DATE_RANGE_FIELDS,
  openingEstimate: DATE_RANGE_FIELDS,
  estimate: DATE_RANGE_FIELDS,
  estimate_range: DATE_RANGE_FIELDS,
  opening_date: DATE_RANGE_FIELDS,
  opening_window: DATE_RANGE_FIELDS,
  date_range: DATE_RANGE_FIELDS,
  window: DATE_RANGE_FIELDS,
  range: DATE_RANGE_FIELDS,
};

const LEAD_ANALYSIS_FIELDS: Allowed = {
  ...plain(LIST_LEAD_ANALYSIS_KEYS),
  brief: true,
  concept: plain(["basis", "cuisine"]),
  development_stage: true,
  entitlement_cases: plain(["case_type", "interpretation", "status"]),
  investment_level: true,
  notable_flags: true,
  operator_experience: true,
  operator_profile: {
    ...plain(["evidence", "operator_scale", "ownership_model"]),
    basis: (text) => (isOperatorProfileBasis(text) ? text : undefined),
  },
  prior_location_use: true,
  scale_scope_label: true,
};

const ADDRESS_DETAILS_FIELDS: Allowed = {
  land_use: {
    signals: {
      assessor: plain(["use_description"]),
      general_plan: plain(["ucd_description"]),
      parcel_zoning: plain(["zone_code", "zone_description"]),
      structure: plain(["occ_cls", "prim_occ"]),
    },
    verdict: plain(["residential_conflict", "site_kind"]),
  },
  zoning: plain(["classification", "error", "is_residential"]),
};

const JSON_COLUMN_FIELDS: { [column: string]: Allowed } = {
  address_details: ADDRESS_DETAILS_FIELDS,
  display_badges: plain(["icon", "key", "kind", "label", "tone"]),
  lead_analysis_json: LEAD_ANALYSIS_FIELDS,
  instagram_handle_source: publicHandleSource,
  opening_estimate_json: OPENING_ESTIMATE_FIELDS,
};

/** Saved source records: many shapes, so their fields are allowed by name. */
const RECORD_COLUMNS = new Set([
  "alcohol_license_details",
  "emails",
  "held_people",
  "people",
  "phone_numbers",
  "photos",
]);

/** Plain columns the map, list, panel, filters and CSV read. */
const PLAIN_COLUMNS = new Set([
  "address",
  "analysis_generated_at",
  "business_description",
  "business_entity_name",
  "category_keys",
  "city",
  "concept_type",
  "confidence_score",
  "created_at",
  "dba_name",
  "display_priority",
  "estimated_opening_end",
  "estimated_opening_start",
  "evidence_hydrated",
  "has_alcohol_license",
  "id",
  "instagram_handle",
  "instagram_url",
  "is_saved",
  "lat",
  "latest_official_filing_date",
  "latest_permit_date",
  "latest_permit_type",
  "lead_kind",
  "llc_name",
  "location_start_date",
  "lon",
  "opening_detected_at",
  "opening_estimate_method",
  "operational_status",
  "owner_from_filing",
  "pipeline_stage",
  "pipeline_stage_updated_at",
  "restaurant_name",
  "restaurant_type",
  "retail_category",
  "retail_format",
  "saved_at",
  "signal_abc_license",
  "signal_building_permit",
  "signal_business_license",
  "signal_facebook",
  "signal_grand_opening",
  "signal_health_inspection",
  "signal_instagram",
  "signal_sos",
  "signal_web_presence",
  "signal_website",
  "signal_yelp",
  "signals_updated_at",
  "source_table",
  "start_date",
  "state",
  "updated_at",
  "zip_code",
]);

const isObject = (value: Json): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function pickAllowed(value: Json, allowed: Allowed): Json {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const kept = pickAllowed(item, allowed);

      return kept === undefined ? [] : [kept];
    });
  }

  if (typeof allowed === "function") return typeof value === "string" ? allowed(value) : undefined;

  if (!isObject(value)) return value;

  if (allowed === true) return undefined;
  const out: JsonObject = {};

  for (const [key, child] of Object.entries(allowed)) {
    if (!Object.hasOwn(value, key)) continue;
    const kept = pickAllowed(value[key], child);

    if (kept !== undefined) out[key] = kept;
  }

  return out;
}

/** Sources spell one field many ways: `Issue Date`, `ISSUE_DATE`, `issueDate`. */
const fieldKey = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, "");

const evidenceFields = new Set(PUBLIC_EVIDENCE_FIELDS.map(fieldKey));

const presenceOnlyFields = new Set(PRESENCE_ONLY_FIELDS.map(fieldKey));

export function isPublicEvidenceField(name: string): boolean {
  return evidenceFields.has(fieldKey(name)) || presenceOnlyFields.has(fieldKey(name));
}

/** `social_media` is keyed by site name, so a new site has a new key. */
const LINK_MAP_FIELD = fieldKey("social_media");

const isLink = (value: Json): boolean =>
  isObject(value) ? isLink(value.url) : typeof value === "string" && isLinkText(value);

/** `provider` is a website's ordering or booking vendor here; elsewhere it is ours. */
const VENDOR_LIST_FIELD = "technologies";

function isPublicField(key: string, parent: string, value: Json): boolean {
  if (evidenceFields.has(key)) return true;

  if (parent === LINK_MAP_FIELD) return isLink(value);

  return parent === VENDOR_LIST_FIELD && key === "provider";
}

const NOTE_FIELDS = new Set(["note", "notes"]);

const SOURCE_LABEL_FIELDS = new Set(
  ["contact_sources", "label", "source", "source_label", "source_name", "source_type", "sources"].map(fieldKey)
);

/** What the browser gets for a text in a saved record. */
function publicText(text: string, field: string): string | null {
  if (NOTE_FIELDS.has(field)) return customerEvidenceNote(text);

  if (!SOURCE_LABEL_FIELDS.has(field) || !WORK_LABEL.test(text)) return text;

  // `<tool>:<batch>_permits` still says that the source is a public record.
  return plainSourceFromText(text) ?? "OpeningSignal research";
}

function pickRecordFields(value: Json, parent = ""): Json {
  if (Array.isArray(value)) return value.map((item) => pickRecordFields(item, parent));

  if (typeof value === "string") return publicText(value, parent);

  if (!isObject(value)) return value;
  const out: JsonObject = {};

  for (const [name, child] of Object.entries(value)) {
    const key = fieldKey(name);

    if (presenceOnlyFields.has(key)) out[name] = Boolean(child);
    else if (isPublicField(key, parent, child)) out[name] = pickRecordFields(child, key);
  }

  return out;
}

/** Top level of `evidence` is the source name, which the backend adds freely. */
function pickEvidence(value: Json): Json {
  if (!isObject(value)) return null;

  return Object.fromEntries(
    Object.entries(value).map(([source, payload]) => [source, pickRecordFields(payload)])
  );
}

function pickColumn(column: string, value: Json): Json {
  if (column === "evidence") return pickEvidence(value);

  if (column === "tags") return filterPublicTags(value);

  if (RECORD_COLUMNS.has(column)) return pickRecordFields(value);

  if (Object.hasOwn(JSON_COLUMN_FIELDS, column)) return pickAllowed(value, JSON_COLUMN_FIELDS[column]);

  return PLAIN_COLUMNS.has(column) ? pickAllowed(value, true) : undefined;
}

/** A quote can hold a private name or address, so the browser gets only whose date it is. */
function statedWindowOf(lead: JsonObject): StatedWindow | null {
  const estimate = lead.opening_estimate_json;

  if (!isObject(estimate)) return null;
  const { opening_window_quote: quote, opening_window_basis: basis, opening_window_source_url: url } = estimate;
  const pageDay = typeof estimate.opening_window_source_date === "string" ? estimate.opening_window_source_date : null;

  if (typeof quote !== "string" || typeof basis !== "string" || typeof url !== "string") return null;
  const { estimated_opening_start: start, estimated_opening_end: end } = deriveLegacyOpeningEstimate(lead, estimate);

  return statedWindow({ quote, basis, start, end, pageDay }, url);
}

/** The lead as the browser may see it. Call it on every lead a route returns. */
export function toPublicLead<T extends { id?: string | number }>(lead: T): T {
  const out: JsonObject = {};

  for (const [column, value] of Object.entries(lead)) {
    const kept = pickColumn(column, value);

    if (kept !== undefined) out[column] = kept;
  }

  // The browser gets a yes for a proven opening day, never the stored proof.
  // SAFETY: a lead is a row of JSON columns.
  const estimate = (lead as JsonObject).opening_estimate_json;

  if (isObject(out.opening_estimate_json) && isObject(estimate) && provesStatedOpenDay(estimate)) {
    out.opening_estimate_json.opening_date_stated = true;
  }

  // SAFETY: a lead is a row of JSON columns.
  const stated = statedWindowOf(lead as JsonObject);

  if (stated && isObject(out.opening_estimate_json)) out.opening_estimate_json.opening_window_stated = stated;

  // SAFETY: `out` holds the same columns with the same types; the ones left
  // out are optional for every reader in the browser.
  return withoutHomeStreet(withoutCompanyStreets(out)) as T;
}
