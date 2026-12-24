/**
 * Bucketed timeline events for the long tail of `restaurant_evidence_prod`.
 *
 * `RestaurantTimeline` historically read ~22 hand-written evidence keys.
 * Production carries a thousand distinct public source strings. Dated official
 * filings from that long tail already render as cards (via source buckets)
 * but never became timeline events, so a Nashville trade permit or a TABC
 * Accela application showed up in Evidence and nowhere on the rail.
 *
 * This module is the missing lane: the same bucket + alias normalization the
 * cards use, emitted as dated events. Hand-written extractors keep ownership
 * of the keys they already read, so the two cannot double-count a filing.
 */

import { compactMoney, filingHeadline } from "@/lib/evidence-phrasing";
import { isFieldDump, plainLabel } from "@/lib/plain-label";
import { isWhatsOpeningPayload } from "@/lib/whatsopening-source";
import { resolvedPublicRecordUrl } from "@/components/detail-panel/sourceUrls";
import { austinPermitEventPresentation } from "@/components/detail-panel/austinPermitPresentation";
import { healthRowFacts, healthVisitType } from "@/components/detail-panel/healthRowFacts";
import {
  aliasesForBucket,
  baseSource,
  bucketForRecord,
  coerceEvidenceDate,
  collectBucketRecords,
  isInspectionVisit,
  isNonDisplaySource,
  isPlainRecord,
  lookupAliasRaw,
  lowercaseFieldIndex,
  portalLabel,
  BUCKET_LABEL,
  type EvidenceBucket,
} from "@/components/detail-panel/evidenceSourceBuckets";

/** Dated official filings belong on the timeline. Content sources (press,
 *  social, listings, web) stay as evidence cards — they already have
 *  dedicated extractors when they are milestones, and dumping every Yelp
 *  scrape onto the rail would bury the permit that matters. */
export const TIMELINE_BUCKETS: ReadonlySet<EvidenceBucket> = new Set<EvidenceBucket>([
  "plan_check",
  "alcohol_license",
  "health_permit",
  "building_permit",
  "planning",
  "business_license",
  "business_entity",
  "economic_program",
]);

/** Keys the hand-written timeline extractors already own. The bucketed lane
 *  stands down for these so a permit is not drawn twice. */
export const HANDWRITTEN_TIMELINE_KEYS: ReadonlySet<string> = new Set([
  "ca_sos",
  "gov_decision_letter",
  "glendale_decision_letter",
  "gov_record",
  "planning_entitlement",
  "fbn_filing",
  "ceqa_cup",
  "cub_entitlement",
  "la_city_planning_hearing",
  "la_city_planning_case",
  "sd_deh_permit",
  "sd_county_deh_aca",
  "sb_county_official",
  "sd_city_dev_permit",
  "chula_vista_building",
  "chula_vista_planning",
  "anaheim_planning",
  "building_permits",
  "tx_tdlr_tabs",
  "abc_licenses",
  "business_license",
  "plan_check",
  "job_postings",
  "instagram_analysis",
  "yelp_listing",
  "media_feed",
  "press_article",
  "whatnow_press",
  "instagram_press_post",
  "ceqanet_pdf",
  "press_coverage",
  "health_inspection",
  "google_maps",
  "kern_county_eh",
  "glendale_energov",
]);

const EDITORIAL_KEYS: ReadonlySet<string> = new Set([
  "opening_analysis",
  "manual_audit",
  "instagram_analysis",
  "instagram_community_feed",
  "web_presence",
]);

const URL_KEYS = [
  "source_record_url",
  "url",
  "source_url",
  "detail_url",
  "permit_url",
  "profile_url",
  "link",
  "portal_url",
  "hearing_doc_url",
] as const;

export interface BucketedTimelineEvent {
  id: string;
  bucket: EvidenceBucket;
  source: string;
  label: string;
  /** Parseable date used for sorting. Displayed as a full calendar date. */
  date: string;
  identifier?: string | null;
  status?: string | null;
  /** Permit / licence / case type as the portal named it. */
  kind?: string | null;
  /** Explicit later completion date for an Austin permit issued earlier. */
  completionDate?: string | null;
  /** Job cost, when the filing carries one. */
  valuation?: string | null;
  /** Issuing portal / agency, for the source line. */
  portal?: string | null;
  note?: string | null;
  href?: string;
  /** The source record, so the timeline can name its agency. */
  record?: Record<string, unknown>;
}

export function isOfficialTimelineBucket(bucket: EvidenceBucket): boolean {
  return TIMELINE_BUCKETS.has(bucket);
}

function displayValue(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  if (typeof value !== "string") return null;
  const trimmed = value.trim();

  return trimmed ? trimmed : null;
}

function lookupDisplay(
  index: Map<string, unknown>,
  keys: string[]
): string | null {
  const raw = lookupAliasRaw(index, keys);

  return displayValue(raw) ?? (raw != null ? displayValue(String(raw)) : null);
}

function recordUrl(
  source: string,
  record: Record<string, unknown>
): string | null {
  return resolvedPublicRecordUrl(
    source,
    record,
    URL_KEYS.map((key) => record[key])
  );
}

function eventFingerprint(event: BucketedTimelineEvent): string {
  return [event.label, event.identifier ?? "", event.date, event.href ?? ""].join("|");
}

/** Codes and tokens that are not worth a line on the rail. */
function humanizeKind(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();

  if (!trimmed || /^unknown$/i.test(trimmed)) return null;

  // Machine tokens: CACT, BBPERMIT, CAF31A203, plan_check.
  if (!/[a-z]/.test(trimmed) && !/\s/.test(trimmed) && trimmed.length <= 16) {
    return null;
  }

  if (/_/.test(trimmed) && trimmed === trimmed.toLowerCase()) {
    return trimmed
      .split(/[_-]+/)
      .filter(Boolean)
      .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
      .join(" ");
  }

  return trimmed;
}

function formatIdentifier(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();

  if (!trimmed) return null;

  return trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
}

/**
 * The facts a rep reads under a timeline title: record number, what kind of
 * filing it is, job size, residual status. Portal lives on its own line.
 */
export function buildTimelineDetail(parts: {
  identifier?: string | null;
  kind?: string | null;
  valuation?: string | null;
  status?: string | null;
}): string | undefined {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const part of [
    formatIdentifier(parts.identifier ?? null),
    humanizeKind(parts.kind ?? null),
    parts.valuation ?? null,
    parts.status?.trim() || null,
  ]) {
    if (!part) continue;
    const key = part.toLowerCase();

    if (seen.has(key)) continue;
    seen.add(key);
    out.push(part);
  }

  return out.length ? out.join(" · ") : undefined;
}

/**
 * Dated official filings from every evidence key the hand-written timeline
 * extractors do not already own.
 */
export function collectBucketedTimelineEvents(
  evidence: Record<string, unknown> | null | undefined
): BucketedTimelineEvent[] {
  if (!isPlainRecord(evidence)) return [];
  const events: BucketedTimelineEvent[] = [];
  const seen = new Set<string>();

  for (const [key, payload] of Object.entries(evidence)) {
    if (key.startsWith("_")) continue;
    const base = baseSource(key);

    if (HANDWRITTEN_TIMELINE_KEYS.has(base)) continue;

    if (EDITORIAL_KEYS.has(base)) continue;

    if (isNonDisplaySource(key)) continue;

    if (isWhatsOpeningPayload(payload)) continue;

    collectBucketRecords(payload).forEach((record, index) => {
      if (record.found === false || record.found === "false") return;
      const url = recordUrl(key, record);
      const bucket = bucketForRecord(key, url);

      if (!isOfficialTimelineBucket(bucket)) return;

      const aliases = aliasesForBucket(bucket);
      const fields = lowercaseFieldIndex(record);
      const date = coerceEvidenceDate(lookupAliasRaw(fields, aliases.date));

      if (!date) return;
      const parsed = new Date(date);

      if (!Number.isFinite(parsed.getTime())) return;

      const rawStatus = lookupDisplay(fields, aliases.status);
      const status = rawStatus && plainLabel(rawStatus);
      const permitPresentation = austinPermitEventPresentation(key, record, status);
      const identifier = lookupDisplay(fields, aliases.identifier);
      const isHealth = bucket === "health_permit";
      const ownNote = lookupDisplay(fields, aliases.description);
      const description = isHealth ? [healthRowFacts(record), ownNote].filter(Boolean).join(" · ") : ownNote;
      const kind = humanizeKind(lookupDisplay(fields, aliases.kind));
      const valuation = compactMoney(lookupAliasRaw(fields, aliases.valuation));
      // The date can be a filing date even when the record is now issued.
      const dateType = String(record.source_event_date_type ?? record.event_type ?? '').toLowerCase();

      const datedStatus = permitPresentation?.headlineStatus ?? (
        /^(filing|application|submitted)$/.test(dateType) ? 'filed'
          : dateType === 'registration' ? 'registered' : status
      );

      const visitType = isHealth ? healthVisitType(record) : null;
      const title = isInspectionVisit(bucket, visitType ?? kind) ? "Health inspection" : BUCKET_LABEL[bucket];

      const headline = filingHeadline(title, datedStatus);
      const portal = portalLabel(key, record, url);

      const event: BucketedTimelineEvent = {
        id: `bucket-${base}-${index}-${identifier ?? date}`,
        bucket,
        source: base,
        label: headline.text,
        date,
        identifier,
        status: datedStatus !== status ? status : headline.residualStatus,
        kind,
        completionDate: permitPresentation?.completionDate,
        valuation,
        portal: portal && portal !== headline.text ? portal : null,
        // A flattened source row ("RECORD_ID=…; RECORD_NAME=…") is not a note.
        note: description && description.length > 8 && !isFieldDump(description) ? description : null,
        href: url ?? undefined,
        record,
      };

      const fingerprint = eventFingerprint(event);

      if (seen.has(fingerprint)) return;
      seen.add(fingerprint);
      events.push(event);
    });
  }

  return events;
}
