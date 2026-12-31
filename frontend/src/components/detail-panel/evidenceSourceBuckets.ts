/**
 * Evidence source bucketing.
 *
 * The backend writes one `restaurant_evidence.source` string per scraper, and
 * scrapers are per-jurisdiction: `dalycity_hdl`, `fullerton_primeweb`,
 * `san_diego_county_dehq_food_plan_check`, `nashville_building_permits_issued`.
 * As of 2026-07-29 prod carries 1,094 distinct public source strings on
 * customer-visible leads while `buildEvidenceFeed` had a hand-written card for
 * ~31 of them, so 15.5% of mirrored evidence rows rendered nothing at all.
 *
 * This module collapses that long tail into a small set of BUCKETS — what kind
 * of record it is, i.e. which department issued it — plus a DEPARTMENT LABEL
 * derived from the same string. A bucket picks the icon, tone, and the field
 * aliases used to read a headline/identifier/status/date out of payloads whose
 * shapes differ per portal.
 *
 * Adding a scraper should not require touching this file: an unrecognised
 * source falls into `other` and still renders. Ordering matters — the first
 * matching rule wins, so specific families precede generic ones.
 */

import {
  articleHostFromUrl,
  articleSourceLabel,
  isGenericArticleSourceLabel,
} from "@/lib/article-source";
import { isWhatsOpeningSourceValue } from "@/lib/whatsopening-source";

export type EvidenceBucket =
  | "plan_check"
  | "alcohol_license"
  | "health_permit"
  | "building_permit"
  | "planning"
  | "business_license"
  | "business_entity"
  | "economic_program"
  | "tenant_directory"
  | "press_media"
  | "social"
  | "web_presence"
  | "government_record"
  | "other";

/**
 * Sources deliberately kept off the customer surface. These are real rows the
 * mirror publishes, but they are telemetry or provenance about our own
 * pipeline rather than a fact about the business, so a card would be noise.
 * Everything NOT listed here renders — the default is fail-open.
 */
export const NON_DISPLAY_SOURCES: ReadonlySet<string> = new Set([
  // Land-use classification we attach during geocoding. 50% of rows are
  // `classification: "unknown"` or an outright `error`, and none of it is a
  // filing the customer can act on.
  "zoning",
  // Review-count telemetry that feeds the established-vs-new heuristic.
  "google_maps_reviews_tenure",
  // How discovery found the venue, not evidence about the venue.
  "osm_newly_added",
  "scout_v1",
  // A Serper probe for whoever occupied the address BEFORE this lead. The row
  // describes a different business, so rendering it as evidence about the lead
  // asserts something false. 486 rows carry it in staging.
  "serper_address_predecessor",
  // LLM output quarantined as unverified (prompt echoes). Not a fact.
  "llm_enrichment_unverified",
]);

/** Researcher/operator overlay sources (`*_nathalia_*`, `keep_*`, `gt_vis_*`).
 *
 *  The Santa Clara County rule matches the dated operator runs only
 *  (`scc_territory_triage_20260724`, `scc_kill_retraction_20260728` — all 8
 *  observed `scc_*` sources end in `_YYYYMMDD`). A bare `^scc_` also hid every
 *  real Santa Clara County portal we might ever mirror, e.g.
 *  `scc_food_plan_check`. */
const OPERATOR_OVERLAY_RE =
  /_nathalia_|^keep_|^gt_vis_|^tier\d+_agent_|^scc_[a-z0-9_]+_\d{8}(_|$)|^la_\d+zip_|^conejo_|_reapply_|^kiri_/i;

export function isNonDisplaySource(source: string): boolean {
  const base = baseSource(source);

  if (NON_DISPLAY_SOURCES.has(base) || OPERATOR_OVERLAY_RE.test(base)) {
    return true;
  }

  // What’s Opening is a real third-party row; hide it only on this
  // detail-panel path (EvidenceFeed + timeline). List cards do not use this.
  return isWhatsOpeningSourceValue(source);
}

/** Strip a `:variant` suffix — `media_feed:whatnow_nashville` → `media_feed`. */
export function baseSource(source: string): string {
  return (source || "").trim().toLowerCase().split(":")[0];
}

const BUCKET_RULES: ReadonlyArray<readonly [EvidenceBucket, RegExp]> = [
  ["plan_check", /plan.?check|plan.?review|food.?plan|preliminary.?review/],
  // State/municipal liquor boards name themselves: PA PLCB, WA WSLCB, OR OLCC, UT DABS,
  // AZ DLLC, MA ABCC, FL ABT, MI MLCC, IN ATC, Madison ALRC, Reno privileged licenses, etc.
  [
    "alcohol_license",
    /(^|_)abc(_|$)|abc_licen|liquor|tabc|rlps|beer.?(permit|board)|alcohol|plcb|wslcb|olcc|(^|_)dabs(_|$)|(^|_)dllc(_|$)|(^|_)abcc(_|$)|(^|_)abt(_|$)|(^|_)mlcc(_|$)|(^|_)atc(_|$)|(^|_)alrc(_|$)|privileged.?licen|license.?review.?board|legistar.?licen/,
  ],
  [
    "health_permit",
    /health.?inspection|health.?permit|healthspace|(^|_)deh(q)?(_|$)|environmental.?health|(^|_)ehd?(_|$)|county.?health|food.?facility|food.?permits?|food.?(establishment|service|licen|inspection)|restaurant.?permits?|_food$|opening.?confirm|opening.?inspection/,
  ],
  // Ahead of the permit rule: `planning_sign_permits` is a storefront-signage
  // case the planning desk publishes, not a building permit, and the generic
  // `_permit_` token below would otherwise claim it.
  ["planning", /sign.?permit|(^|_)planning(_|$)|site.?plan/],
  [
    "building_permit",
    /building.?permit|trade.?permit|dev.?permit|permits?.?(issued|applications)|energov|dsd_permit|(^|_)permits?(_|$)|hansen|accela|(^|_)aca(_|$)|tdlr_tabs|occupancy/,
  ],
  [
    "planning",
    /planning|entitlement|ceqa|discretionary|(^|_)cup(_|$)|(^|_)cub(_|$)|land.?use|sign.?permit|hearing|decision_letter|zoning/,
  ],
  [
    "business_license",
    /business.?licen|bizlic|(^|_)hdl(_|$)|primeweb|business.?portal|new.?business|sales.?tax|comptroller|taxpayer|common.?victualler|licensing.?(commission|agendas)|business.?(tax|certificate)|franchise.?tax|certificate.?of.?use|(^|_)ccc(_|$)|appearance.?licen|clv.?licen/,
  ],
  [
    "business_entity",
    /(^|_)sos(_|$)|secretary|(^|_)fbn(_|$)|fictitious|business.?(filings|registration|entity)|sunbiz|bizprofile|bulk.?sale/,
  ],
  ["economic_program", /grant|econdev|award|storefront/],
  ["tenant_directory", /directory|commercial_real_estate|retail_tenant|leasing|(^|_)locations(_|$)|loopnet/],
  ["press_media", /media_feed|press|substack|news|blog|whatnow|guru|scene|lifestyles|journal|patch|web_article|referred_url/],
  ["social", /instagram|tiktok|facebook|social|apify|brightdata|bio_link/],
  [
    "web_presence",
    /web_research|web_presence|web_search|web_enrich|website|serper|tavily|firecrawl|delivery_menu|ordering|google_maps|yelp|maps|store_locator|job_postings|listing|street.?view|(^|_)osm(_|$)|brand.?expansion/,
  ],
  // A reviewed record from a government roll, PDF or records request whose
  // department the lane name does not say (lead_ops `government_record`).
  ["government_record", /public_records|cpra|nextrequest|government_record|(^|_)gov_record(_|$)|county_official|city_official/],
];

export function bucketForSource(source: string): EvidenceBucket {
  const base = baseSource(source);

  for (const [bucket, pattern] of BUCKET_RULES) {
    if (pattern.test(base)) return bucket;
  }

  return "other";
}

/* ─────────────────────────────────────────────────────────────────────
 *  Platforms recognised by hostname
 *
 *  The bucket above is read off the scraper's NAME, which says which lane
 *  fetched the row — not what the row turned out to be. When a lane's payload
 *  links somewhere else, the card describes the lane and links to the other
 *  thing.
 *
 *  David 2026-08-11: Dojo Sushi (Encino) showed a card titled "Leasing
 *  Directory / Encino Courtyard / Commercial Real Estate Leasing Directory"
 *  whose link was `yelp.com/biz/encino-courtyard-encino`. The lane really is
 *  `commercial_real_estate`; the page it found is a Yelp listing. A reader
 *  clicking a leasing directory and landing on Yelp has been told something
 *  untrue about where the fact came from.
 *
 *  So a link to a platform we can NAME wins over the lane name: the host is
 *  first-hand evidence of what the reader is about to open. Unknown hosts fall
 *  through and the lane keeps deciding, which leaves every government portal,
 *  news outlet and first-party website exactly as it was.
 *  ───────────────────────────────────────────────────────────────────── */

export type EvidencePlatform = { readonly label: string; readonly bucket: EvidenceBucket };

const PLATFORM_BY_HOST: ReadonlyArray<readonly [RegExp, EvidencePlatform]> = [
  [/(^|\.)yelp\.com$/, { label: "Yelp", bucket: "web_presence" }],
  [/(^|\.)instagram\.com$/, { label: "Instagram", bucket: "social" }],
  [/(^|\.)tiktok\.com$/, { label: "TikTok", bucket: "social" }],
  [/(^|\.)(facebook\.com|fb\.watch|fb\.me)$/, { label: "Facebook", bucket: "social" }],
  [/(^|\.)linkedin\.com$/, { label: "LinkedIn", bucket: "social" }],
  [/(^|\.)nextdoor\.com$/, { label: "Nextdoor", bucket: "social" }],
  // Maps and listing aggregators. Google's own is `google_maps` in most lanes,
  // but a payload can carry any of these.
  [/(^|\.)google\.(com|co\.[a-z]{2}|[a-z]{2})$/, { label: "Google Maps", bucket: "web_presence" }],
  [/(^|\.)(goo\.gl|g\.page)$/, { label: "Google Maps", bucket: "web_presence" }],
  [/(^|\.)maps\.apple\.com$/, { label: "Apple Maps", bucket: "web_presence" }],
  [/(^|\.)mapquest\.com$/, { label: "MapQuest", bucket: "web_presence" }],
  [/(^|\.)waze\.com$/, { label: "Waze", bucket: "web_presence" }],
  [/(^|\.)foursquare\.com$/, { label: "Foursquare", bucket: "web_presence" }],
  [/(^|\.)tripadvisor\.[a-z.]+$/, { label: "Tripadvisor", bucket: "web_presence" }],
  // Ordering and delivery.
  [/(^|\.)doordash\.com$/, { label: "DoorDash", bucket: "web_presence" }],
  [/(^|\.)ubereats\.com$/, { label: "Uber Eats", bucket: "web_presence" }],
  [/(^|\.)grubhub\.com$/, { label: "Grubhub", bucket: "web_presence" }],
  [/(^|\.)postmates\.com$/, { label: "Postmates", bucket: "web_presence" }],
  [/(^|\.)seamless\.com$/, { label: "Seamless", bucket: "web_presence" }],
  [/(^|\.)toasttab\.com$/, { label: "Toast Ordering", bucket: "web_presence" }],
  [/(^|\.)opentable\.com$/, { label: "OpenTable", bucket: "web_presence" }],
  [/(^|\.)resy\.com$/, { label: "Resy", bucket: "web_presence" }],
  // Business registries that republish filings — named, so a reader is not told
  // a directory scrape is the Secretary of State.
  [/(^|\.)bizapedia\.com$/, { label: "Bizapedia", bucket: "web_presence" }],
  [/(^|\.)opencorporates\.com$/, { label: "OpenCorporates", bucket: "web_presence" }],
  [/(^|\.)bbb\.org$/, { label: "Better Business Bureau", bucket: "web_presence" }],
  // Genuine commercial-real-estate marketplaces KEEP the leasing bucket — the
  // point is accuracy, not demoting every aggregator.
  [/(^|\.)loopnet\.com$/, { label: "LoopNet", bucket: "tenant_directory" }],
  [/(^|\.)crexi\.com$/, { label: "Crexi", bucket: "tenant_directory" }],
  [/(^|\.)cityfeet\.com$/, { label: "CityFeet", bucket: "tenant_directory" }],
  [/(^|\.)costar\.com$/, { label: "CoStar", bucket: "tenant_directory" }],
];

/** Hostname of a URL, lowercased, `www.`/`m.` stripped. Empty when unparseable. */
export function hostOfUrl(url: unknown): string {
  const raw = String(url ?? "").trim();

  if (!raw) return "";
  const match = /^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i.exec(raw);
  const authority = match ? match[1] : raw.split(/[/?#]/)[0];
  let host = authority.split("@").pop()!.split(":")[0].toLowerCase();

  while (host.startsWith("www.") || host.startsWith("m.")) {
    host = host.slice(host.indexOf(".") + 1);
  }

  return host;
}

/** The platform a URL points at, when we can name it. */
export function platformForUrl(url: unknown): EvidencePlatform | null {
  const host = hostOfUrl(url);

  if (!host) return null;

  for (const [pattern, platform] of PLATFORM_BY_HOST) {
    if (pattern.test(host)) return platform;
  }

  return null;
}

/**
 * What a record IS, preferring its own link over the lane that fetched it.
 * Falls back to `bucketForSource` for every host we cannot name.
 */
export function bucketForRecord(source: string, url?: unknown): EvidenceBucket {
  return platformForUrl(url)?.bucket ?? bucketForSource(source);
}

/**
 * How much a source can be leaned on, mirroring the four tiers in
 * `agent/evidence_trust.py` collapsed to the three the ledger rail can
 * actually draw: a government filing, a corroborating third party, and
 * anything we derived ourselves.
 *
 * `other` is a mixed bag, so it resolves to `derived` — understating trust is
 * the safe direction when a rep is deciding whether to call.
 */
export type EvidenceTrustTier = "official" | "corroborated" | "derived";

const BUCKET_TRUST: Record<EvidenceBucket, EvidenceTrustTier> = {
  plan_check: "official",
  alcohol_license: "official",
  health_permit: "official",
  building_permit: "official",
  planning: "official",
  business_license: "official",
  business_entity: "official",
  economic_program: "official",
  tenant_directory: "corroborated",
  press_media: "corroborated",
  social: "derived",
  web_presence: "derived",
  government_record: "official",
  other: "derived",
};

/**
 * `url` is the link the reader will actually click. Pass it whenever it is to
 * hand: trust follows the bucket, so without it a lane name alone can award the
 * government-filing tier to a page that is nothing of the kind. Measured on
 * customer-visible prod leads 2026-08-11: `sd_deh_permit` rows linking to Uber
 * Eats, Grubhub and DoorDash (12), `building_permits` and `health_inspection`
 * rows linking to Yelp (8) — every one of them badged "official".
 */
export function evidenceTrustTier(source: string, url?: unknown): EvidenceTrustTier {
  return BUCKET_TRUST[bucketForRecord(source, url)];
}

/* ─────────────────────────────────────────────────────────────────────
 *  Field aliases
 *
 *  Portal payloads disagree on field names for the same fact: Nashville's
 *  ArcGIS layers use `Date_Issued`/`Permit__`, Accela exports use
 *  `application_date`/`record_number`, Santa Clara nests everything under
 *  `business` and `latest_inspection`. Lookups are case-insensitive, and
 *  `collectBucketRecords` unwraps the object envelopes in
 *  `BUCKET_OBJECT_ENVELOPE_KEYS` before the index is built, so one alias list
 *  covers all three.
 *
 *  (This comment used to claim lookups "also probe `record.*`". They never
 *  did — `lowercaseFieldIndex` walks one level of `Object.entries`. The
 *  unwrapping now happens upstream in `collectBucketRecords`, which is what
 *  makes the claim true.)
 *  ───────────────────────────────────────────────────────────────────── */

export interface BucketFieldAliases {
  headline: string[];
  identifier: string[];
  status: string[];
  date: string[];
  description: string[];
  actor: string[];
  actorLabel: string;
  /** The venue's own number as the AGENCY recorded it. */
  phone: string[];
  /** Permit / licence / case type as the portal named it. */
  kind: string[];
  /** Job cost / construction valuation. */
  valuation: string[];
}

const COMMON_DATE_ALIASES = [
  "source_event_date",
  "approval_date",
  "date_plan_approved",
  "issue_date",
  "issued_date",
  "issuedDateTime",
  "date_issued",
  "issued",
  "signal_date",
  "application_date",
  "applicationDateTime",
  "application_created_date",
  "applied_date",
  "apply_date",
  "submitted_date",
  "received_date",
  "date_received",
  "start_date",
  "file_date",
  "filing_date",
  "date_entered",
  "event_date",
  "new_dba_date",
  "organization_date",
  "addedDateTime",
  "finalizedDateTime",
  "cooIssuedDateTime",
  // Accela record lifecycle and hearing outcomes — the only dates several
  // planning payloads carry (`planning` publishes open_date/close_date on 96
  // and 85 rows respectively).
  "decision_date",
  "hearing_date",
  "hearing_period",
  "close_date",
  "open_date",
  "first_published_at",
  "article_published_at",
  "published_at",
  "opening_date",
  "first_sale_date",
  "right_to_transact_date",
  "last_inspection_date",
  "inspection_date",
  "first_inspection_date",
  "latest_inspection_date",
  "date",
  "expiration",
  "renewed",
];

/** The backend's authored one-line summary of a row. Leads every description
 *  list, so a card explains itself in our words before falling back to the
 *  portal's own prose. */
const OPENING_SIGNAL = "opening_signal";

const COMMON_NAME_ALIASES = [
  "business_name",
  "facility_dba",
  "facility_name",
  "dba",
  "dba_name",
  "doing_business_as_name",
  "dba/business name",
  "taxpayer_name",
  "location_name",
  "outlet_name",
  "trade_name",
  "legal_entity",
  "company_name",
  "legal_name",
  "project_name",
  "permit name",
  "applicationName",
  "application_name",
  "name",
  "title",
  "article_title",
  "restaurant_name",
];

const BASE_ALIASES: BucketFieldAliases = {
  headline: COMMON_NAME_ALIASES,
  identifier: [
    // Live TX/GA official rows stamp this before agency-specific spellings.
    "permit_or_license_number",
    "permit_number",
    "record_id",
    "record_number",
    "permit__",
    "permit_code",
    "case_number",
    "file_number",
    "license_number",
    "account_number",
    "approval_id",
    "sr_number",
    "objectid",
    // A pending application is numbered as an application, because the licence
    // it is applying for does not exist yet. Without these a bucketed card for
    // any agency that numbers this way drew no record number at all — NY SLA
    // writes `application_id` on 879 prod rows. Kept after granted numbers.
    "application_id",
    "application_number",
    "app_number",
    "filing_number",
    "license_id",
    "organization_number",
    "rlps_id",
    "rlps id",
    "permit_num",
    "permitnum",
    "permit_id",
    "taxpayer_number",
    "outlet_number",
  ],
  // `result` singular is Santa Clara County's inspection outcome column; only
  // the plural was listed, so every SCC inspection rendered without its result.
  status: ["normalized_status", "status", "official_status", "permit_status", "license_status", "approval_status", "case_status", "record_status", "statusDescription", "latest_status", "standing", "opening_status", "results", "result", "inspection_result", "action_status"],
  date: COMMON_DATE_ALIASES,
  // `opening_signal` is the backend's authored one-line summary of why the row
  // matters ("NYS SLA application received 2026-04-20; status: IntakeComplete").
  // It is on 3,992 payloads and rendered nowhere before this, so it leads.
  // `quote` is the reviewed sentence on manual overlays (government_record, web_research:manual_overlay).
  description: [OPENING_SIGNAL, "description", "summary", "short_notes", "snippet", "purpose", "work_description", "narrative", "item", "comments", "quote"],
  actor: ["owner_name", "applicant_name", "applname", "requester", "contact", "business_owner", "contractor", "applicant", "owner", "agent", "planner", "decision_maker", "case_manager"],
  actorLabel: "Filed by",
  // 239 health_inspection rows carry a phone and none of it reached a card:
  // there was no phone alias anywhere in the bucketed path, and on most of
  // those payloads the number sits inside the `business` envelope.
  //
  // `permit_owner` is San Diego County's Socrata column and is NOT a mistake
  // here — that dataset puts the OWNER NAME in `permit_owner_full` and the
  // PHONE in `permit_owner`. Verified against
  // data.sandiegocounty.gov/resource/c5ez-ufrd.json on 2026-08-17.
  phone: [
    "phone_number", "phone", "business_phone", "owner_phone", "contact_phone",
    "telephone", "phone_no", "primary_phone", "permit_owner",
  ],
  // Human labels first, then codes. Nashville publishes Permit_Type_Description
  // beside a machine Per_Ty; TABC Accela uses "rlps record type"; TN ABC uses
  // camelCase licenseType. Stripped-key lookup matches all three spellings.
  kind: [
    "permit_subtype_description",
    "permit_type_description",
    "permit_type_desc",
    "rlps_record_type",
    "rlps record type",
    "license_type_label",
    "license_type",
    "license_sub_type",
    "business_type",
    "case_type",
    "record_type",
    "record type",
    "record_subtype",
    "permit_sub_type",
    "permit_type",
    "permit name",
    "OccupancyTypeDescription",
    "trade",
    "workclass",
    "company_type",
  ],
  valuation: [
    "const_cost",
    "contract_value",
    "valuation",
    "project_valuation",
    "estimated_value",
    "job_value",
    "award_amount",
  ],
};

const BUCKET_ALIASES: Partial<Record<EvidenceBucket, Partial<BucketFieldAliases>>> = {
  plan_check: {
    // Show the agency's filing status, not our normalized lead lifecycle.
    status: [...BASE_ALIASES.status.filter((field) => field !== "normalized_status"), "normalized_status"],
    // A plan check's meaningful date is approval; submission is the fallback.
    date: ["date_plan_approved", "approval_date", "source_event_date", "received_date", "date_received", "submitted_date", "application_date", "issue_date"],
    actor: ["requester", "owner_name", "applicant_name"],
    actorLabel: "Submitted by",
  },
  alcohol_license: {
    actorLabel: "Licensee",
    date: [
      "issued",
      "issue_date",
      "issued_date",
      "applied_date",
      "application_date",
      "source_event_date",
      "date",
      "hearing_period",
    ],
  },
  health_permit: {
    date: [
      "issued_date",
      "last_inspection_date",
      "inspection_date",
      "latest_inspection_date",
      "first_inspection_date",
      "source_event_date",
      "issue_date",
      "date_issued",
      // The only day of a New York place that waits for its first inspection.
      "filing_date",
    ],
    // The facts of the visit come from healthRowFacts.
    description: BASE_ALIASES.description.filter((field) => field !== OPENING_SIGNAL),
    actorLabel: "Operator",
  },
  building_permit: {
    description: [OPENING_SIGNAL, "purpose", "work_description", "description", "permit_type_description", "summary"],
    actorLabel: "Applicant",
  },
  planning: {
    // A planning record's meaningful date is the outcome — the decision, then
    // the hearing, then the close of the case. Intake dates are the fallback.
    date: ["decision_date", "hearing_date", "close_date", "open_date", ...COMMON_DATE_ALIASES],
    actorLabel: "Applicant",
  },
  business_license: {
    // Permit / licence dates only. `outlet_first_sales_date` is a card fact,
    // not a filing date and not an opening.
    date: [
      "outlet_permit_issue_date",
      "issue_date",
      "issued_date",
      "date_issued",
      "license_start_date",
      "right_to_transact_date",
      "start_date",
      "applied_date",
      "application_date",
      "application_created_date",
      "source_event_date",
    ],
    actorLabel: "Owner",
  },
  business_entity: {
    headline: ["entity_name", "business_entity_name", "current_entity_name", ...COMMON_NAME_ALIASES],
    identifier: ["entityid", "mastertradenameid", "permit_or_license_number", ...BASE_ALIASES.identifier],
    status: ["entitystatus", "tradename_status", "filing_status", ...BASE_ALIASES.status],
    date: ["entityformdate", "initial_filing_date", "initial_dos_filing_date", "effectivedate", ...COMMON_DATE_ALIASES],
    kind: ["entitytype", ...BASE_ALIASES.kind],
  },
  economic_program: {
    date: ["first_published_at", "award_year", "source_event_date"],
    actorLabel: "Awarded to",
  },
  tenant_directory: {
    // `commercial_real_estate` listings often carry no business name at all —
    // 293 of 423 prod rows. The property they describe IS the headline, so a
    // LoopNet row reads "5077 N Lincoln Ave, Chicago, IL" instead of nothing.
    // A mall directory row names the store (the lead itself) and the centre;
    // the centre is the new fact, so it leads.
    headline: ["center_name", "business_name", "title", "name", "property", "address"],
    description: [OPENING_SIGNAL, "snippet", "summary", "description", "page_title"],
    // The listing's landlord or broker is not a customer fact; `toPublicLead` drops both.
    actor: ["operator"],
    // Broad-enrichment listings date themselves by when we pulled them.
    date: [...COMMON_DATE_ALIASES, "extracted_at"],
    actorLabel: "Operator",
  },
  press_media: {
    headline: ["article_title", "title", "headline"],
    date: ["article_published_at", "published_at", "source_event_date", "fetched_at"],
    description: [OPENING_SIGNAL, "summary", "takeaway", "note", "snippet", "description", "narrative"],
    actorLabel: "Published by",
  },
  social: {
    headline: ["restaurant_name", "handle", "username", "name"],
    date: ["collected_at", "checked_at", "post_date", "taken_at"],
    description: [OPENING_SIGNAL, "caption", "summary", "biography", "description", "snippet"],
    actorLabel: "Account",
  },
  web_presence: {
    headline: ["title", "name", "restaurant_name"],
    description: [OPENING_SIGNAL, "snippet", "summary", "description", "quote"],
    actorLabel: "Source",
  },
};

export function aliasesForBucket(bucket: EvidenceBucket): BucketFieldAliases {
  return { ...BASE_ALIASES, ...BUCKET_ALIASES[bucket] };
}

/* ─────────────────────────────────────────────────────────────────────
 *  Reading a payload
 *
 *  Which keys a portal wraps its rows in, and how to find an alias on a
 *  record, is the same kind of knowledge as the alias lists themselves — so it
 *  lives here, where it can be tested against real payloads without importing
 *  the React card that renders them.
 *  ───────────────────────────────────────────────────────────────────── */

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Separator-insensitive alias key — `Date_Issued`, `date_issued` and
 *  `dateIssued` all collapse to `dateissued`. */
export function strippedFieldKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** ArcGIS / Accela publish `issuedDateTime`; aliases are `issued_date`.
 *  A trailing `datetime` or `time` is the same stem as `_date`. */
function dateEquivalentKey(stripped: string): string | null {
  if (stripped.endsWith("datetime") && stripped.length > "datetime".length) {
    return `${stripped.slice(0, -"datetime".length)}date`;
  }

  if (stripped.endsWith("time") && stripped.length > "time".length) {
    return `${stripped.slice(0, -"time".length)}date`;
  }

  return null;
}

/**
 * Case- and separator-insensitive field index.
 *
 * Portals disagree on casing (`Date_Issued` vs `date_issued`) and on
 * separators. Tennessee's ABC portal publishes camelCase (`businessName`,
 * `licenseNumber`, `issueDate`, `licenseStatus`), which lowercasing alone never
 * matches against a snake_case alias — so every alias missed and 62 of 88
 * Nashville licences rendered nothing at all.
 *
 * Both forms are indexed. The lowercased key is written first and wins, so a
 * record carrying both `issue_date` and `issueDate` still prefers the exact
 * alias; the stripped key only fills a gap.
 */
export function lowercaseFieldIndex(
  record: Record<string, unknown>
): Map<string, unknown> {
  const index = new Map<string, unknown>();

  for (const [key, value] of Object.entries(record)) {
    index.set(key.toLowerCase(), value);
  }

  for (const [key, value] of Object.entries(record)) {
    const stripped = strippedFieldKey(key);

    if (stripped && !index.has(stripped)) index.set(stripped, value);
    const dateKey = dateEquivalentKey(stripped);

    if (dateKey && !index.has(dateKey)) index.set(dateKey, value);
  }

  return index;
}

/** Every value an alias could resolve to, exact match first. */
export function aliasCandidates(
  index: Map<string, unknown>,
  key: string
): unknown[] {
  const lower = key.toLowerCase();
  const stripped = strippedFieldKey(key);

  return stripped && stripped !== lower
    ? [index.get(lower), index.get(stripped)]
    : [index.get(lower)];
}

/** Registers write 1900-01-01 or 1970-01-01 for "no day": New York dates a
 *  place it has not inspected yet 1900-01-01. */
const isNoDay = (value: unknown): boolean =>
  typeof value === "string" && /^\s*19[07]0-01-01/.test(value);

/** First alias present on the record, as a raw value — date coercion needs to
 *  see numbers, so stringification happens at the call site. A "no day" value
 *  counts as empty, so a real day under a later alias still shows. */
export function lookupAliasRaw(
  index: Map<string, unknown>,
  keys: string[]
): unknown {
  for (const key of keys) {
    for (const value of aliasCandidates(index, key)) {
      if (value !== null && value !== undefined && value !== "" && !isNoDay(value)) return value;
    }
  }

  return null;
}

/**
 * Sub-record arrays a payload may wrap its real rows in.
 *
 * `near_matches`, `listings` and `urls` are deliberately absent: near-matches
 * are candidates a resolver already REJECTED as the wrong business, so
 * promoting them to rows would render another company's filing on this lead.
 */
export const BUCKET_ROW_KEYS = [
  "license_rows", "permits", "records", "rows", "items", "results", "pages",
  // `licenses` is how the ABC payload names its rows — 1,435 prod rows carry
  // it, and only `license_rows` was listed, so every one of them rendered as
  // the envelope rather than the licence.
  "licenses",
  // A health portal's inspection list. The most recent visit is the fact a
  // reader wants, and it lives here on the SF myhealthdepartment payloads.
  "permit_history", "inspections",
  // EnerGov / Tyler Self-Service planning cases wrap the filing in `plans`.
  // Sampled 2026-08-19: `planning` payloads from tustin_energov carry
  // case_number / apply_date / description only inside that array.
  "plans",
];

/**
 * Single-record OBJECT envelopes, as opposed to the arrays above.
 *
 * `record` was handled alone. It is not the only one: measured across 33,025
 * customer-visible prod rows on 2026-08-17,
 *
 *     record              1,538 rows      handled before this
 *     account             1,201           instagram profile block
 *     latest_inspection     214           health inspection — the visit itself
 *     business               47           health inspection — the venue
 *     listing / profile /
 *       places / details       ~5
 *
 * Santa Clara County is the shape that shows why it matters. Its payload puts
 * NOTHING a card reads at the top level — the venue name, address and phone sit
 * in `business`, and the date, type and result sit in `latest_inspection`. The
 * card drew one line of `opening_signal` and a link, which is what David saw:
 * present in the timeline, no detail.
 *
 * Ordered least- to most-specific so the record of the EVENT wins over the
 * record of the VENUE when both carry a key (`business_id`, `source_event_date`).
 */
export const BUCKET_OBJECT_ENVELOPE_KEYS = [
  "business", "facility", "account", "profile", "listing", "details",
  "record", "filing", "application", "permit", "inspection",
  "latest_inspection", "latest",
];

/** Merge every recognised object envelope into the parent, child winning. */
function mergeObjectEnvelopes(
  payload: Record<string, unknown>
): Record<string, unknown> {
  let merged = payload;

  for (const key of BUCKET_OBJECT_ENVELOPE_KEYS) {
    const nested = merged[key];

    if (!isPlainRecord(nested)) continue;
    // The envelope key itself is dropped: it has been unwrapped, and leaving it
    // lets an alias resolve to the container object and render "[object Object]".
    const { [key]: _unwrapped, ...rest } = merged;
    merged = { ...rest, ...nested };
  }

  return merged;
}

export function collectBucketRecords(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.filter(isPlainRecord).slice(0, 3);
  }

  if (!isPlainRecord(payload)) return [];
  const merged = mergeObjectEnvelopes(payload);

  for (const key of BUCKET_ROW_KEYS) {
    const rows = merged[key];

    if (Array.isArray(rows) && rows.some(isPlainRecord)) {
      const { [key]: _rows, ...parent } = merged;
      // San Francisco lists the newest visit first. The parent holds that
      // visit's day, and the older ones can be an earlier tenant's.
      const limit = key === "permit_history" ? 1 : 3;

      return rows
        .filter(isPlainRecord)
        .slice(0, limit)
        .map((row) => ({ ...parent, ...row }));
    }
  }

  return [merged];
}

/* ─────────────────────────────────────────────────────────────────────
 *  Department labels
 *  ───────────────────────────────────────────────────────────────────── */

const BUCKET_DEPARTMENT_SUFFIX: Record<EvidenceBucket, string> = {
  plan_check: "Food Plan Check",
  alcohol_license: "Alcohol License",
  health_permit: "Health Department",
  building_permit: "Building Permit",
  planning: "Planning",
  business_license: "Business License",
  business_entity: "Business Registry",
  economic_program: "Economic Development",
  tenant_directory: "Leasing Directory",
  press_media: "Press",
  social: "Social",
  web_presence: "Web",
  government_record: "Government Record",
  other: "Public Record",
};

export const BUCKET_LABEL: Record<EvidenceBucket, string> = {
  plan_check: "Food Plan Check",
  alcohol_license: "Alcohol License",
  health_permit: "Health Permit",
  building_permit: "Building Permit",
  planning: "Planning & Entitlement",
  business_license: "Business License",
  business_entity: "Business Registration",
  economic_program: "Economic Development",
  tenant_directory: "Leasing Directory",
  press_media: "Press & Media",
  social: "Social",
  web_presence: "Web Presence",
  government_record: "Government Record",
  other: "Public Record",
};

/**
 * Card-title chip for a source. Hansen/Accela are Building Permit (never
 * Public Record). TX TABC is a liquor license. TX sales tax is sales tax.
 */
export function departmentLabelForSource(source: string): string {
  const base = baseSource(source);

  if (base === "business_filings") return "Secretary of State filing";

  if (base === "tx_sales_tax") return "Sales Tax";

  if (base === "tx_tdlr_tabs") return "Accessibility Review";

  if (base === "tx_tabc_license" || base === "tx_tabc_pending") {
    return "Liquor License";
  }

  return BUCKET_LABEL[bucketForSource(source)];
}

/** A visit by an inspector is no permit, though the same department files both. */
export function isInspectionVisit(bucket: EvidenceBucket, kind: string | null | undefined): boolean {
  return bucket === "health_permit" && /(^|[^a-z])inspection([^a-z]|$)/i.test(kind ?? "");
}

function departmentSuffixForSource(source: string, bucket: EvidenceBucket): string {
  const base = baseSource(source);

  if (base === "tx_sales_tax") return "Sales Tax";

  if (base === "tx_tdlr_tabs") return "Accessibility Review";

  if (base === "tx_tabc_license" || base === "tx_tabc_pending") {
    return "Liquor License";
  }

  return BUCKET_DEPARTMENT_SUFFIX[bucket];
}

/** Tokens that name the department, not the jurisdiction — dropped from the
 *  place name so `san_diego_county_dehq_food_plan_check` reads "San Diego
 *  County" and the bucket supplies "Food Plan Check". */
const DEPARTMENT_TOKENS = new Set([
  "food", "plan", "check", "review", "permit", "permits", "license", "licenses",
  "licensing", "business", "building", "trade", "beer", "abc", "tabc", "rlps",
  "deh", "dehq", "eh", "ehd", "ehs", "dph", "health", "environmental",
  "planning", "discretionary", "entitlement", "zoning", "issued",
  "applications", "application", "bizlic", "hdl", "primeweb", "energov",
  "accela", "aca", "portal", "directory", "news", "official", "grant", "award",
  "sales", "tax", "comptroller", "taxpayer", "healthspace",
  "locations", "minutes", "board", "record", "records", "public", "city",
  "dev", "sos", "fbn", "v1", "v2", "pending", "inspection", "inspections",
  "liquor", "certificate", "certificates", "hearing", "notices", "government",
  "gov", "entity", "establishment", "establishments", "ph",
]);

/** How WE obtained the record. Never part of the agency's name, and a rep
 *  reading "Cpra LA County DPH" learns nothing from the first word. */
const ACQUISITION_TOKENS = new Set([
  "cpra", "serper", "firecrawl", "tavily", "apify", "brightdata", "zenrows",
  "scrape", "scraped", "export", "pdf", "api", "socrata", "arcgis", "fs", "v1", "v2",
  "summary", "name", "places",
]);

const ACRONYMS: Record<string, string> = {
  la: "LA", sd: "SD", sf: "SF", oc: "OC", nyc: "NYC", dc: "DC", tn: "TN",
  ca: "CA", ny: "NY", tx: "TX", ga: "GA", fl: "FL", wa: "WA", hdl: "HdL",
  dph: "DPH", deh: "DEH", dehq: "DEHQ", ehd: "EHD", ehs: "EHS", eh: "EH",
  abc: "ABC", tabc: "TABC", ceqa: "CEQA", cup: "CUP", cub: "CUB",
  osm: "OSM", ig: "IG", cre: "CRE", dbs: "DBS", ladbs: "LADBS",
  az: "AZ", ut: "UT", pa: "PA", nm: "NM", sb: "SB", slc: "SLC", pli: "PLI",
  dllc: "DLLC", plcb: "PLCB", wslcb: "WSLCB", olcc: "OLCC", dabs: "DABS",
  ma: "MA", mn: "MN", nc: "NC", ms: "MS", il: "IL",
  abcc: "ABCC", ccc: "CCC", abt: "ABT", mlcc: "MLCC", alrc: "ALRC", atc: "ATC",
  mda: "MDA", cdp: "CDP", bseed: "BSEED", stl: "STL", clv: "CLV", dos: "DOS",
  exl: "EXL", msdh: "MSDH",
};

function titleCaseToken(token: string): string {
  if (ACRONYMS[token]) return ACRONYMS[token];

  return token.charAt(0).toUpperCase() + token.slice(1);
}

/**
 * Where the record lives — used as the link text, never as the card title.
 *
 * Cards are titled by department alone (`BUCKET_LABEL`), because "Building
 * Permit" is what the reader is scanning for; the city belongs on the link
 * that takes them to the issuing portal.
 *
 * `san_diego_county_dehq_food_plan_check` → "San Diego County Food Plan Check"
 * `dalycity_hdl`                          → "Dalycity Business License"
 * `nashville_building_permits_issued`     → "Nashville Building Permit"
 * `media_feed:whatnow_nashville`          → "Whatnow Nashville"
 *
 * `record` overrides the derived jurisdiction when the payload names one
 * explicitly (`jurisdiction`, `agency`, `source_portal`, `feed_source`).
 */
export function portalLabel(
  source: string,
  record?: Record<string, unknown> | null,
  url?: unknown
): string {
  // The canonical filing lane is shared by states; its own portal supplies
  // the jurisdiction. Never route these records through California's card.
  if (baseSource(source) === "business_filings" && record?.source_portal === "co_sos") {
    return "Colorado Secretary of State";
  }

  // A named platform IS the answer to "where does this record live". Deriving a
  // place name from the lane instead produced "Commercial Real Estate Leasing
  // Directory" over a link to yelp.com (David 2026-08-11, Dojo Sushi).
  const platform = platformForUrl(url);

  if (platform) return platform.label;

  const bucket = bucketForSource(source);
  const raw = (source || "").trim().toLowerCase();
  const [base, variant] = [raw.split(":")[0], raw.split(":").slice(1).join(":")];

  // Press / media / referred-url: name the outlet (`publication` or its
  // `publisher` alias) or the article host — not the ingest lane, and not
  // "Press" / "Press Coverage" when a real name or hostname exists.
  if (bucket === "press_media") {
    const articleUrl =
      url ??
      record?.article_url ??
      record?.source_url ??
      record?.url;

    const named = articleSourceLabel({
      url: articleUrl,
      publication: record?.publication,
      publisher: record?.publisher,
      outlet: record?.outlet,
      feedSource:
        record?.feed_source ??
        (variant && !isInternalVariant(variant) ? variant : undefined),
      source: record?.source,
    });

    if (named) return named;
  }

  const explicit = explicitAgency(record);

  if (explicit) return withDepartment(explicit, bucket, source);

  // `media_feed:whatnow_nashville` — the variant IS the outlet name. But a
  // one-off repair run stamps its own name in the same slot
  // (`scc_operator_20260726`, `v9_overlay`, `user_overlay_2026_04_27`), and
  // that names OUR batch, not a publisher. Rendering it put "Press
  // Coverage:scc Operator 20260726" on a paying customer's card. An internal
  // variant falls through to the base source instead.
  if (variant && !isInternalVariant(variant)) return humanize(variant);

  // Referred-url / generic web-article rows: name the page, not the ingest lane.
  const host = articleHostFromUrl(url);

  if (
    host &&
    (bucket === "press_media" ||
      isGenericArticleSourceLabel(base) ||
      isGenericArticleSourceLabel(source))
  ) {
    return host;
  }

  const place = base
    .split(/[_\s.-]+/)
    .filter(
      (token) =>
        token && !DEPARTMENT_TOKENS.has(token) && !ACQUISITION_TOKENS.has(token)
    )
    .map(titleCaseToken)
    .join(" ")
    .trim();

  return withDepartment(place, bucket, source);
}

/** A run tag, not a publisher.
 *
 *  Overlay and repair-batch suffixes are how we version our own writes:
 *  `v9_overlay`, `david_v1_overlay`, `scc_operator_20260726`,
 *  `user_overlay_2026_04_27`, `restored_context_2026_05_27`. Each carries a
 *  version marker or a stamped date, which an outlet name never does. */
function isInternalVariant(variant: string): boolean {
  return (
    /overlay/.test(variant) ||
    /\d{8}/.test(variant) ||
    /\d{4}[_-]\d{2}[_-]\d{2}/.test(variant) ||
    /(^|_)(v\d+|restored|manual|correction|warning|fix|sweep|triage|enrich)(_|$)/.test(
      variant
    )
  );
}

/** "Sacramento" + plan_check -> "Sacramento Food Plan Check". A place that
 *  already names the department is returned unchanged, so we never render
 *  "Burbank Planning Planning". */
function withDepartment(
  place: string,
  bucket: EvidenceBucket,
  source?: string
): string {
  const suffix = source
    ? departmentSuffixForSource(source, bucket)
    : BUCKET_DEPARTMENT_SUFFIX[bucket];

  if (!place) return suffix;
  const lower = place.toLowerCase();
  // "Irvine Company Retail Directory" already names its kind; appending
  // "Leasing Directory" printed "Directory Leasing Directory".
  const lastWord = (value: string) => value.toLowerCase().split(/\s+/).pop();

  if (lastWord(place) === lastWord(suffix)) return place;

  if (
    lower.includes(suffix.toLowerCase()) ||
    suffix
      .toLowerCase()
      .split(" ")
      .every((word) => lower.includes(word))
  ) {
    return place;
  }

  return `${place} ${suffix}`;
}

function explicitAgency(record?: Record<string, unknown> | null): string | null {
  if (!record) return null;

  for (const key of ["agency", "jurisdiction", "feed_source", "publication", "outlet", "source_portal"]) {
    const value = record[key];

    if (typeof value === "string" && value.trim() && value.trim().toLowerCase() !== "none") {
      if (isGenericArticleSourceLabel(value)) continue;
      const named = humanize(value.trim(), ACQUISITION_TOKENS);

      if (named) return named;
    }
  }

  return null;
}

/**
 * Coerce a portal date value to something `new Date()` can parse.
 *
 * ArcGIS layers (Nashville's permit feeds) publish dates as epoch
 * milliseconds. Passing those through verbatim renders "Invalid Date" on the
 * card. Anything already string-shaped is returned untouched — we do not
 * reformat portal text.
 *
 * Milliseconds only, bounded to 1990-2100. Epoch *seconds* overlap the range
 * of real permit numbers (`2026050750` reads as a 2034 timestamp), and
 * printing a fabricated date to a customer is worse than printing none, so an
 * unrecognised number yields null.
 */
export function coerceEvidenceDate(value: unknown): string | null {
  if (typeof value === "string") {
    const text = value.trim();

    if (!text || isNoDay(text)) return null;

    if (!/^\d+$/.test(text)) return text;

    return coerceEvidenceDate(Number(text));
  }

  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const MS_1990 = 631152000000;
  const MS_2100 = 4102444800000;

  if (value >= MS_1990 && value <= MS_2100) return new Date(value).toISOString();

  return null;
}

function humanize(value: string, drop?: ReadonlySet<string>): string {
  return value
    .replace(/\.(com|org|net|gov)$/i, "")
    .split(/[_\s-]+/)
    .filter(Boolean)
    .filter((token) => !drop?.has(token.toLowerCase()))
    .map((token) => titleCaseToken(token.toLowerCase()))
    .join(" ");
}
