"use client";

import { memo } from "react";
import { wholeYearOf } from "@/lib/opening-window-label";
import { timingPresentation } from "@/lib/timing-presentation";
import { evidenceUrlKey } from "./detail-panel/evidenceConsolidation";
import { customerSourceUrl } from "@/lib/customer-source-links";
import { cn } from "@/lib/utils";
import { permitTimelineDate, permitTimelineLabel, formatOfficialCalendarDate } from "@/lib/permit-timeline";
import { Restaurant } from "@/lib/api";
import {
  evidenceRecordIdentifier,
  isPendingApplicationRecord,
} from "@/lib/evidence-identifiers";
import { abcLicenseDates } from "@/components/detail-panel/evidenceDates";
import {
  formatHearingPeriod,
  indianaAtcDispositionLabel,
  indianaAtcTimelineDetail,
  isIndianaAtcRecord,
} from "@/components/detail-panel/indianaAtc";
import { businessLicenseTimelineEvent } from "@/lib/business-license-timeline";
import { sourceRecordUrl } from "@/components/detail-panel/sourceUrls";
import { hasVerifiedGoogleMapsPlace } from "@/lib/location-quality";
import { sanitizeRegistrationDate } from "@/lib/opening-estimate";
import { startDayLabel } from "@/lib/start-day-label";
import { isPrivatePressPayload } from "@/lib/private-press";
import {
  isWhatsOpeningPayload,
  isWhatsOpeningSourceValue,
  isWhatsOpeningUrl,
} from "@/lib/whatsopening-source";
import {
  articlePublicationName,
  articleSourcePresentation,
} from "@/lib/article-source";
import { presentPressArticles } from "@/lib/press-coverage";
import { socialPlatformForUrl, socialUrlKind } from "@/lib/social-links";
import {
  buildTimelineDetail,
  collectBucketedTimelineEvents,
  type BucketedTimelineEvent,
} from "@/components/detail-panel/evidenceTimeline";
import { getEvidenceTheme } from "@/components/detail-panel/evidenceThemes";
import { plainLabel } from "@/lib/plain-label";
import { brandForSource, isSquareBrand, type EvidenceBrand } from "@/lib/evidence-brands";
import {
  FileText,
  HardHat,
  Calendar,
  Store,
  Wine,
  HeartPulse,
  Gavel,
  MapPin,
  Newspaper,
  Building2,
  ScrollText,
  Landmark,
  ClipboardCheck,
  Briefcase,
  Instagram,
  MessageSquare,
} from "lucide-react";

interface TimelineEvent {
  id: string;
  label: string;
  date: string;
  /** Original parseable date, when we have one — used for sorting. */
  isoDate?: string;
  detail?: string;
  /** The record's own sentence — permit scope of work, filing purpose. */
  note?: string;
  /** Issuing portal / agency, when it adds something the title does not. */
  sourceLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Evidence source or bucket key, used to colour the icon tile. */
  themeType?: string;
  /** Site favicon for press / media / referred-url rows. */
  faviconSrc?: string;
  /** Evidence source key that names the issuing agency, for its mark. */
  brandSource?: string;
  /** The record behind the event, so the mark respects its jurisdiction. */
  brandRecord?: Record<string, unknown>;
  /** Agency or platform mark, resolved after the events are built. */
  brand?: EvidenceBrand;
  // completed/recent = done · upcoming = dated future occurrence · pending =
  // real in-progress evidence (e.g. ABC application pending).
  // Synthetic pipeline placeholders are NOT timeline events.
  status: "completed" | "upcoming" | "recent" | "pending";
  href?: string;
}

interface RestaurantTimelineProps {
  restaurant: Restaurant;
  className?: string;
}

type EvidenceRecord = Record<string, unknown>;

// Administrative windows / expiries — keep on evidence cards, never in the feed.
const METADATA_DATE_TYPES = new Set(["deadline", "validity", "appeal"]);

function formatTimelineDate(dateStr: string): string {
  try {
    const date = parseTimelineDate(dateStr);

    if (!date) return dateStr;

    return formatOfficialCalendarDate(dateStr);
  } catch {
    return dateStr;
  }
}

const MONTH_ABBR: Record<string, string> = {
  JAN: "01",
  FEB: "02",
  MAR: "03",
  APR: "04",
  MAY: "05",
  JUN: "06",
  JUL: "07",
  AUG: "08",
  SEP: "09",
  SEPT: "09",
  OCT: "10",
  NOV: "11",
  DEC: "12",
};

function normalizeDateInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();

  if (!raw) return null;
  const abc = raw.match(/^(\d{1,2})-([A-Za-z]{3,4})-(\d{4})$/);

  if (abc) {
    const month = MONTH_ABBR[abc[2].toUpperCase()];

    if (month) return `${abc[3]}-${month}-${abc[1].padStart(2, "0")}`;
  }

  return raw;
}

function parseTimelineDate(value: unknown): Date | null {
  const normalized = normalizeDateInput(value);

  if (!normalized) return null;
  const date = new Date(normalized);

  return Number.isFinite(date.getTime()) ? date : null;
}

function asRecord(value: unknown): EvidenceRecord | null {
  return value && typeof value === "object" ? (value as EvidenceRecord) : null;
}

function firstRecord(value: unknown): EvidenceRecord | null {
  if (Array.isArray(value)) {
    return asRecord(value[0]);
  }

  return asRecord(value);
}

function recordArray(value: unknown, nestedKey?: string): EvidenceRecord[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is EvidenceRecord =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item)
    );
  }

  const record = asRecord(value);

  if (!record) return [];

  if (nestedKey && Array.isArray(record[nestedKey])) {
    return recordArray(record[nestedKey]);
  }

  return [record];
}

function firstDateValue(...values: unknown[]): string | null {
  for (const value of values) {
    const normalized = normalizeDateInput(value);

    if (normalized && parseTimelineDate(normalized)) return normalized;
  }

  return null;
}

function normalizedToken(value: unknown): string {
  return typeof value === "string"
    ? value.trim().toLowerCase().replace(/[\s-]+/g, "_")
    : "";
}

function hasTrueFlag(record: EvidenceRecord, keys: string[]): boolean {
  return keys.some((key) => record[key] === true);
}

function hasExplicitFalseMatch(record: EvidenceRecord, keys: string[]): boolean {
  return keys.some((key) => record[key] === false);
}

function hasMisleadingRolloutVerdict(record: EvidenceRecord): boolean {
  const verdict = [
    record.verdict,
    record.match_verdict,
    record.listing_verdict,
    record.relationship,
    record.classification,
    record.match_status,
  ]
    .map(normalizedToken)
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

function isOfficialYelpRolloutEvidence(
  record: EvidenceRecord | null
): record is EvidenceRecord {
  if (!record?.oldest_review_date) return false;

  if (normalizedToken(record.verdict) !== "match_open") return false;

  if (record.addresses_match === false || record.name_matches === false) return false;
  const closedStatus = normalizedToken(record.closed_status);

  return !closedStatus || closedStatus === "open";
}

function isOfficialGoogleMapsRolloutEvidence(
  record: EvidenceRecord | null
): record is EvidenceRecord {
  if (!record?.found) return false;

  const status = normalizedToken(record.business_status);

  if (status === "closed_permanently" || status === "closed_temporarily") return false;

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

  return !hasMisleadingRolloutVerdict(record);
}

const BUCKET_TIMELINE_ICONS: Record<BucketedTimelineEvent["bucket"], TimelineEvent["icon"]> = {
  plan_check: ClipboardCheck,
  alcohol_license: Wine,
  health_permit: HeartPulse,
  building_permit: HardHat,
  planning: Gavel,
  business_license: Store,
  business_entity: FileText,
  economic_program: Building2,
  tenant_directory: MapPin,
  press_media: Newspaper,
  social: Instagram,
  web_presence: MapPin,
  government_record: Landmark,
  other: ScrollText,
};

function bucketedEventStatus(
  event: BucketedTimelineEvent,
  now: number
): TimelineEvent["status"] {
  const token = `${event.status ?? ""} ${event.label}`.toLowerCase();

  if (/\b(pend|submit|receiv|intake|review|applied|in progress)\b/.test(token)) {
    return "pending";
  }

  const ts = new Date(event.date).getTime();

  if (!Number.isFinite(ts)) return "completed";

  if (ts > now) return "upcoming";

  if (now - ts < 90 * 24 * 60 * 60 * 1000) return "recent";

  return "completed";
}

function toTimelineEvent(event: BucketedTimelineEvent, now: number): TimelineEvent {
  const detail = buildTimelineDetail({
    identifier: event.identifier,
    kind: event.kind,
    valuation: event.valuation,
    status: event.status,
  });

  const completion = event.completionDate
    ? `Permit completed ${formatOfficialCalendarDate(event.completionDate)}`
    : null;

  return {
    id: event.id,
    label: event.label,
    date: formatTimelineDate(event.date),
    isoDate: event.date,
    detail: [detail, completion].filter(Boolean).join(" · ") || undefined,
    note: event.note ?? undefined,
    sourceLabel: event.portal ?? undefined,
    icon: BUCKET_TIMELINE_ICONS[event.bucket] ?? ScrollText,
    themeType: event.source,
    brandRecord: event.record,
    status: bucketedEventStatus(event, now),
    href: event.href,
  };
}

function themeTypeForIcon(icon: TimelineEvent["icon"]): string {
  if (icon === Wine) return "abc_license";

  if (icon === HardHat) return "building_permit";

  if (icon === HeartPulse) return "health_inspection";

  if (icon === Gavel) return "la_city_planning_case";

  if (icon === ClipboardCheck) return "plan_check";

  if (icon === FileText) return "ca_sos";

  if (icon === ScrollText) return "fbn_filing";

  if (icon === Landmark) return "government_record";

  if (icon === Store) return "business_license";

  if (icon === Calendar) return "opening_analysis";

  if (icon === Newspaper) return "press_coverage";

  if (icon === Instagram) return "instagram";

  if (icon === MapPin) return "google_maps";

  if (icon === Building2) return "burbank_econdev";

  if (icon === Briefcase) return "job_postings";

  if (icon === MessageSquare) return "media_feed";

  return "other";
}

/**
 * Normalized links of every timeline event. The evidence feed hides a card
 * that links to the same page, so one record is not shown twice.
 */
export function timelineEventUrls(restaurant: Restaurant): Set<string> {
  const urls = new Set<string>();

  for (const event of getTimelineEvents(restaurant)) {
    const key = evidenceUrlKey(event.href);

    if (key) urls.add(key);
  }

  return urls;
}

/**
 * True when the timeline shows every item of the reviewed government record.
 * Its links are often API endpoints that Sources & details cannot link, so
 * the link match above misses them; this lets the feed drop the repeat.
 */
export function timelineCoversGovernmentRecord(restaurant: Restaurant): boolean {
  const items = (restaurant.evidence as any)?.government_record?.items;

  if (!Array.isArray(items) || items.length === 0) return false;

  const shown = getTimelineEvents(restaurant).filter((event) =>
    event.id.startsWith("government_record-")
  ).length;

  return shown >= items.length;
}

function getTimelineEvents(restaurant: Restaurant): TimelineEvent[] {
  const now = Date.now();
  const events: TimelineEvent[] = [];
  const evidence = asRecord(restaurant.evidence);
  const evidenceSos = (restaurant.evidence as any)?.ca_sos;
  const sosFilingDate = evidenceSos?.initial_filing_date;
  const sosStatus = evidenceSos?.status;

  // SOS Filing - only if date exists
  if (sosFilingDate) {
    const filingTs = new Date(sosFilingDate).getTime();
    events.push({
      id: "filing",
      label: "Business Filed",
      date: formatTimelineDate(sosFilingDate),
      detail: sosStatus ? `Status: ${sosStatus}` : undefined,
      icon: FileText,
      brandSource: "ca_sos",
      status: filingTs <= now ? "completed" : "upcoming",
    });
  }

  // Municipal decision letters / planning entitlements — occurrence events only
  // (hearing held, decision issued). Appeal windows and entitlement validity
  // stay on the evidence card as metadata, not timeline dots.
  const govLetter =
    (restaurant.evidence as any)?.gov_decision_letter ||
    (restaurant.evidence as any)?.glendale_decision_letter ||
    (restaurant.evidence as any)?.gov_record;

  const planningEv = (restaurant.evidence as any)?.planning_entitlement;

  const govCases: string[] = (() => {
    const raw = govLetter?.cases ?? planningEv?.cases ?? [];

    if (!Array.isArray(raw)) return [];

    return raw
      .map((c: unknown) =>
        typeof c === "string"
          ? c
          : typeof (c as any)?.case_number === "string"
            ? (c as any).case_number
            : typeof (c as any)?.project_number === "string"
              ? (c as any).project_number
              : null
      )
      .filter((c: string | null): c is string => Boolean(c));
  })();

  const caseDetail = govCases.length ? govCases.slice(0, 2).join(" · ") : undefined;

  const hearingDate =
    govLetter?.hearing_date || planningEv?.hearing_date || null;

  if (hearingDate) {
    const ts = new Date(hearingDate).getTime();

    if (!Number.isNaN(ts)) {
      events.push({
        id: "gov-hearing",
        label: "Planning Hearing",
        date: formatTimelineDate(hearingDate),
        detail: caseDetail,
        icon: Gavel,
        status: ts <= now ? "completed" : "upcoming",
        href:
          typeof govLetter?.source_url === "string"
            ? govLetter.source_url
            : typeof govLetter?.url === "string"
              ? govLetter.url
              : undefined,
      });
    }
  }

  const govSourceEventDate = (() => {
    const type = normalizedToken(
      govLetter?.source_event_date_type ?? planningEv?.source_event_date_type
    );

    if (METADATA_DATE_TYPES.has(type)) return null;

    return govLetter?.source_event_date || planningEv?.source_event_date || null;
  })();

  const decisionDate =
    govLetter?.decision_date ||
    govLetter?.approval_date ||
    planningEv?.decision_date ||
    planningEv?.approval_date ||
    govSourceEventDate ||
    null;

  if (decisionDate) {
    const ts = new Date(decisionDate).getTime();

    if (!Number.isNaN(ts)) {
      events.push({
        id: "gov-decision",
        label: "Planning Decision",
        date: formatTimelineDate(decisionDate),
        detail: caseDetail,
        icon: Gavel,
        status: ts <= now ? "completed" : "upcoming",
        href:
          typeof govLetter?.source_url === "string"
            ? govLetter.source_url
            : typeof govLetter?.url === "string"
              ? govLetter.url
              : undefined,
      });
    }
  }

  // FBN (Fictitious Business Name / DBA) filing — county-level, co-equal to
  // the state-level CA SOS filing. la_county_fbn shape exposes filed_date.
  const fbn = (restaurant.evidence as any)?.fbn_filing;

  const fbnFiledDate =
    fbn?.source_event_date ??
    fbn?.la_county_fbn?.source_event_date ??
    fbn?.la_county_fbn?.filed_date ??
    fbn?.filed_date ??
    fbn?.signal_date;

  if (fbnFiledDate) {
    const ts = new Date(fbnFiledDate).getTime();

    const coloradoTradeName = fbn?.source_portal === "co_sos_trade_name" ||
      fbn?.catalog_key === "co_sos_trade_names";

    const fbnNumber = fbn?.la_county_fbn?.filing_number ??
      fbn?.mastertradenameid ?? fbn?.license_number;

    events.push({
      id: "fbn_filing",
      label: coloradoTradeName ? "Trade Name Effective" : "DBA / FBN Filed",
      date: formatTimelineDate(fbnFiledDate),
      detail: fbnNumber ? `#${fbnNumber}` : undefined,
      icon: ScrollText,
      brandSource: fbn?.la_county_fbn ? "la_county_fbn" : undefined,
      brandRecord: fbn ?? undefined,
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // CEQA filings (Conditional Use Permit / Notice of Exemption). Submitted
  // date marks the start of the entitlement clock.
  const ceqaCup = (restaurant.evidence as any)?.ceqa_cup;

  const ceqaSubmitted =
    ceqaCup?.source_event_date ?? ceqaCup?.submitted_date ?? ceqaCup?.signal_date;

  if (ceqaSubmitted) {
    const ts = new Date(ceqaSubmitted).getTime();

    const caseLabel: string | undefined =
      Array.isArray(ceqaCup?.case_numbers) && ceqaCup.case_numbers.length > 0
        ? String(ceqaCup.case_numbers[0])
        : ceqaCup?.document_type;

    events.push({
      id: "ceqa",
      label: "CEQA Filing",
      date: formatTimelineDate(ceqaSubmitted),
      detail: caseLabel,
      icon: Gavel,
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // CUB/Zoning Filing
  const cubEntitlement = (restaurant.evidence as any)?.cub_entitlement;

  if (cubEntitlement?.filing_date) {
    const filingTs = new Date(cubEntitlement.filing_date).getTime();
    events.push({
      id: "zoning",
      label: cubEntitlement.case_type
        ? `Zoning: ${cubEntitlement.case_type}`
        : "Zoning Filing",
      date: formatTimelineDate(cubEntitlement.filing_date),
      detail: cubEntitlement.case_determination
        ? `${cubEntitlement.case_determination}`
        : "Pending",
      icon: Gavel,
      status: filingTs <= now ? "completed" : "upcoming",
    });
  }

  // LA City Planning hearing notices (ENS PDFs) — scheduled public hearings.
  const laPlanningHearing = (restaurant.evidence as any)?.la_city_planning_hearing;

  if (laPlanningHearing) {
    const hearingDocuments = [
      laPlanningHearing.primary_document,
      ...(Array.isArray(laPlanningHearing.related_documents)
        ? laPlanningHearing.related_documents
        : []),
      ...(Array.isArray(laPlanningHearing.documents) ? laPlanningHearing.documents : []),
    ].filter(Boolean);

    const seenHearingCases = new Set<string>();

    for (const document of hearingDocuments) {
      const hearingDate = document?.hearing_date || document?.signal_date;
      const caseNum = String(document?.case_number || "").toUpperCase();

      if (!hearingDate || !caseNum || seenHearingCases.has(caseNum)) continue;
      seenHearingCases.add(caseNum);
      const ts = new Date(hearingDate).getTime();
      const detailParts: string[] = [caseNum];

      if (document?.hearing_time) detailParts.push(String(document.hearing_time));

      if (document?.requested_action) detailParts.push(String(document.requested_action));
      events.push({
        id: `la_planning_hearing_${caseNum}`,
        label: document?.document_role === "related_context"
          ? "Related Planning Hearing"
          : "Planning Hearing Scheduled",
        date: formatTimelineDate(hearingDate),
        detail: detailParts.join(" · ").slice(0, 180),
        icon: Gavel,
        brandSource: "la_city_planning_hearing",
        status: ts <= now ? "completed" : "upcoming",
        href: document?.hearing_doc_url || laPlanningHearing.hearing_doc_url,
      });
    }
  }

  // LA City Planning bi-weekly case (CUB / RBPA / ZAA / DIR / ENV).
  // 6-12mo pre-open signal — the earliest entitlement event in LA City.
  const laPlanning = (restaurant.evidence as any)?.la_city_planning_case;

  if (laPlanning?.case_number) {
    const filingDate =
      laPlanning.source_event_date ||
      laPlanning.application_date ||
      laPlanning.signal_date ||
      laPlanning.biweekly_report_date;

    if (filingDate) {
      const ts = new Date(filingDate).getTime();
      const caseNum: string = String(laPlanning.case_number || "").toUpperCase();

      const subtype: string =
        laPlanning.case_subtype || laPlanning.case_type || "";

      let caseLabel = "LA Planning Case";

      if (caseNum.includes("RBPA")) caseLabel = "Restaurant Beverage Program";
      else if (caseNum.includes("CUB")) caseLabel = "Conditional Use Beverage";
      else if (caseNum.includes("CUC") || caseNum.includes("CUX"))
        caseLabel = "Conditional Use";
      else if (caseNum.startsWith("ZA")) caseLabel = "Zoning Administrator";
      else if (caseNum.startsWith("ENV")) caseLabel = "CEQA Exemption";
      else if (caseNum.startsWith("DIR")) caseLabel = "Director Determination";
      else if (subtype) caseLabel = String(subtype);
      const detailParts: string[] = [caseNum];

      if (laPlanning.has_alcohol === true) detailParts.push("alcohol");

      if (laPlanning.concept_hint) detailParts.push(String(laPlanning.concept_hint));
      events.push({
        id: "la_planning_case",
        label: caseLabel,
        date: formatTimelineDate(filingDate),
        detail: detailParts.join(" · "),
        icon: Gavel,
        brandSource: "la_city_planning_case",
        status: ts <= now ? "completed" : "upcoming",
      });
    }
  }

  // SD County DEH (Socrata feed OR live ACA portal). Plan check / permit
  // issuance — 1-3mo pre-open through to opening day.
  const sdDehLive = (restaurant.evidence as any)?.sd_deh_permit ||
    (restaurant.evidence as any)?.sd_county_deh_aca;

  if (sdDehLive?.record_id || sdDehLive?.record_number) {
    const dehDate =
      sdDehLive.source_event_date ||
      sdDehLive.signal_date ||
      sdDehLive.application_date ||
      sdDehLive.last_updated ||
      sdDehLive.issue_date;

    if (dehDate) {
      const ts = new Date(dehDate).getTime();
      const recordId = sdDehLive.record_id || sdDehLive.record_number;
      const status = sdDehLive.permit_status || sdDehLive.status || "Submitted";

      const isLive = String(status).toLowerCase().includes("issued") ||
        String(status).toLowerCase().includes("active");

      events.push({
        id: "sd_deh_permit",
        label: "SD County DEH Permit",
        date: formatTimelineDate(dehDate),
        detail: `${recordId} · ${status}`,
        icon: ClipboardCheck,
        brandSource: "sd_deh_permit",
        status: ts <= now ? (isLive ? "completed" : "recent") : "upcoming",
      });
    }
  }

  // SB County DPH official portal — operating-facility evidence with
  // earliest-visible inspection date as the opening proxy.
  const sbOfficial = (restaurant.evidence as any)?.sb_county_official;

  if (sbOfficial?.facility_id) {
    const inspDate =
      sbOfficial.earliest_inspection_date ||
      sbOfficial.signal_date ||
      sbOfficial.latest_inspection_date;

    if (inspDate) {
      const ts = new Date(inspDate).getTime();
      events.push({
        id: "sb_county_official",
        label: "SB County Health Permit",
        date: formatTimelineDate(inspDate),
        detail: sbOfficial.pe_description
          ? String(sbOfficial.pe_description).slice(0, 40)
          : `Facility ${sbOfficial.facility_id}`,
        icon: HeartPulse,
        brandSource: "san_bernardino_dph",
        status: ts <= now ? "completed" : "upcoming",
      });
    }
  }

  // SD City development permits (DSD building permits — restaurant TI /
  // change-of-use). 2-6mo pre-open.
  const sdCityPermit = (restaurant.evidence as any)?.sd_city_dev_permit;

  if (sdCityPermit?.approval_id || sdCityPermit?.permit_number) {
    const permitDate =
      sdCityPermit.source_event_date ||
      sdCityPermit.issue_date ||
      sdCityPermit.application_date ||
      sdCityPermit.signal_date;

    if (permitDate) {
      const ts = new Date(permitDate).getTime();
      const status = sdCityPermit.permit_status || sdCityPermit.approval_status || "Issued";
      events.push({
        id: "sd_city_dev_permit",
        label: "SD City Building Permit",
        date: formatTimelineDate(permitDate),
        detail: `${sdCityPermit.approval_id || sdCityPermit.permit_number} · ${status}`,
        icon: HardHat,
        brandSource: "sd_city_dev_permit",
        status: ts <= now ? "completed" : "upcoming",
      });
    }
  }

  // Chula Vista + Anaheim Accela — generic Accela case events.
  for (const src of [
    "chula_vista_building",
    "chula_vista_planning",
    "anaheim_planning",
  ]) {
    const ev = (restaurant.evidence as any)?.[src];

    if (!ev?.record_number) continue;
    const evDate = ev.source_event_date || ev.signal_date || ev.application_date || ev.date;

    if (!evDate) continue;
    const ts = new Date(evDate).getTime();

    const labelMap: Record<string, string> = {
      chula_vista_building: "Chula Vista Building Permit",
      chula_vista_planning: "Chula Vista Planning Case",
      anaheim_planning: "Anaheim Planning Case",
    };

    events.push({
      id: src,
      label: labelMap[src],
      date: formatTimelineDate(evDate),
      detail: `${ev.record_number}${ev.status ? ` · ${ev.status}` : ""}`,
      icon: src.includes("building") ? HardHat : Gavel,
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // Building Permits — one timeline event PER PERMIT (was: one summary entry).
  // Permits arrive as an already-flattened array via the API merger
  // (`flattenObjectArrayField(payloads, "permits")`). Each permit's date,
  // number, type, status, contractor, and portal URL come through and become
  // their own dated event. Sorted newest first by issue_date.
  const permits = (restaurant.evidence as any)?.building_permits;

  const permitArray: Array<Record<string, any>> = Array.isArray(permits)
    ? permits
    : (permits && typeof permits === "object" && Array.isArray((permits as any).permits))
      ? (permits as any).permits
      : (permits && typeof permits === "object")
        ? [permits as Record<string, any>]
        : [];

  if (permitArray.length > 0) {
    const sorted = [...permitArray].sort((a, b) => {
      const da = new Date(String(permitTimelineDate(a) || 0)).getTime();
      const db = new Date(String(permitTimelineDate(b) || 0)).getTime();

      return db - da;
    });

    sorted.forEach((p, i) => {
      const permitDate = String(permitTimelineDate(p) || "");

      if (!permitDate || Number.isNaN(new Date(permitDate).getTime())) return;
      const permitTs = new Date(permitDate).getTime();
      const isRecent = (now - permitTs) < (90 * 24 * 60 * 60 * 1000);

      // Accela portals (Kern, and every other `aca-prod.accela.com` tenant)
      // name the same fields `record_type` / `record_number` / `detail_url`,
      // and carry the only human sentence in `project_description`. Reading
      // just the `permit_*` spellings left those rows as a bare "Permit ·
      // In Review" dot with no number, no agency and no link.
      const permitType = String(
        p.permit_type || p.permittypemapped || p.record_type || p.type || "Permit"
      );

      const permitNumber = String(
        p.permit_number || p.permit_no || p.permitnum || p.record_number || ""
      );

      const status = String(p.status || p.statuscurrent || p.permit_status || "");

      const contractor = String(
        p.contractor || p.companyname || p.licensed_professional || p.applicant_name || ""
      );

      const useDesc = String(p.use_desc || p.proposed_use || p.use_code_description || "");
      const description = String(p.project_description || p.description || p.work_description || "");
      const agency = String(p.agency || "");

      const detailParts = [
        permitNumber && `#${permitNumber}`,
        status,
        useDesc.startsWith("Restaurant") ? "Restaurant (A-2)" : useDesc || null,
        contractor || null,
        agency || null,
      ].filter(Boolean);

      events.push({
        id: `permit_${permitNumber || i}`,
        label: permitTimelineLabel(p, permitType.length > 32 ? permitType.slice(0, 30) + "…" : permitType),
        isoDate: permitDate,
        date: formatTimelineDate(permitDate),
        detail: detailParts.join(" · ") || undefined,
        // The scope of work is the part a rep reads out loud on a call.
        note: description || undefined,
        icon: HardHat,
        brandRecord: p,
        status: permitTs <= now ? (isRecent ? "recent" : "completed") : "upcoming",
        href:
          typeof p.portal_url === "string"
            ? p.portal_url
            : typeof p.url === "string"
              ? p.url
              : typeof p.detail_url === "string"
                ? p.detail_url
                : typeof p.source_url === "string"
                  ? p.source_url
                  : undefined,
      });
    });
  } else if (restaurant.latest_permit_date) {
    // Fallback for rows that only have the flat latest_permit_date column
    const permitDate = restaurant.latest_permit_date;
    const permitTs = new Date(permitDate).getTime();

    if (Number.isFinite(permitTs)) {
      const isRecent = (now - permitTs) < (90 * 24 * 60 * 60 * 1000);
      events.push({
        id: "permit",
        label: restaurant.latest_permit_type ? `Permit: ${restaurant.latest_permit_type}` : "Building Permit",
        date: formatTimelineDate(permitDate),
        icon: HardHat,
        status: permitTs <= now ? (isRecent ? "recent" : "completed") : "upcoming",
      });
    }
  }

  // ABC License / pending application. ABC evidence may arrive as either a
  // flattened array from the route handler or the raw { licenses: [...] } blob.
  const abc = (restaurant.evidence as any)?.abc_licenses ?? restaurant.alcohol_license_details;

  // Keep the dot for a record the agency returned, whatever it numbered it.
  // A pending application carries `file_number` (CA ABC) or `application_id`
  // (NY SLA) and no licence number at all — requiring one dropped the dot for
  // the earliest signal on the lead. Shares its identifier rule with the
  // Evidence card so the two surfaces cannot disagree about what exists.
  const abcTimelineLicenses = recordArray(abc, "licenses").filter((license) => {
    const status = normalizedToken(license.status ?? license.license_status);

    return (
      Boolean(evidenceRecordIdentifier(license)) &&
      status !== "not_found" &&
      license.found !== false
    );
  });

  if (abcTimelineLicenses.length > 0) {
    const license = abcTimelineLicenses[0];
    const indiana = isIndianaAtcRecord(license);
    const licenseStatus = String(license.status ?? license.license_status ?? "");
    const licenseStatusToken = normalizedToken(licenseStatus);
    const isPending = isPendingApplicationRecord(license);
    const isActive = licenseStatusToken.includes("active");
    const dates = abcLicenseDates(license, isPending);
    const licenseDate = dates.bestDate;

    // MyLicense stores the class on `permit_type`. Do not blank it for
    // Indiana RR###### — only hearing-row disposition words stay off.
    const permitType =
      typeof license.permit_type === "string" ? license.permit_type : null;

    const officialType =
      permitType && !indianaAtcDispositionLabel(permitType) ? permitType : null;

    const licenseTypeRaw =
      officialType ??
      license.license_type_label ??
      license.license_type ??
      license.description;

    // "47 - On-Sale General restaurant (Type 47)" names the type twice.
    const licenseType =
      typeof licenseTypeRaw === "string"
        ? licenseTypeRaw
            .replace(/^(\d+)\s*-\s*/, "Type $1 ")
            .replace(/^(Type (\d+)\b.*?)\s*\(Type \2\)\s*$/i, "$1")
            // A bare class code ("21") reads as a stray number.
            .replace(/^(\d+)$/, "Type $1")
        : null;

    // The headline already says "Application Filed"; "PENDING" repeats it.
    const licenseStatusText =
      isPending && /^pending$/i.test(licenseStatus.trim())
        ? null
        : licenseStatus && licenseStatus === licenseStatus.toUpperCase() && !licenseStatus.includes("_")
          ? licenseStatus.charAt(0) + licenseStatus.slice(1).toLowerCase()
          : licenseStatus && plainLabel(licenseStatus);

    const recordNumber = evidenceRecordIdentifier(license);
    const href = sourceRecordUrl("abc_licenses", license) ?? undefined;
    const indianaDetail = indiana ? indianaAtcTimelineDetail(license) : undefined;

    const detailParts = indianaDetail
      ? [indianaDetail]
      : [
          recordNumber ? `#${recordNumber}` : null,
          licenseType,
          licenseStatusText ? `Status: ${licenseStatusText}` : null,
        ].filter(Boolean);

    const dateDisplay =
      dates.dateGrain === "month"
        ? formatHearingPeriod(dates.hearingPeriod ?? licenseDate) ??
          (licenseDate ? formatTimelineDate(licenseDate) : "")
        : licenseDate
          ? formatTimelineDate(licenseDate)
          : "";

    if (licenseDate) {
      events.push({
        id: "alcohol",
        label: indiana
          ? "Alcohol License"
          : isPending
            ? dates.applicationDate
              ? "Alcohol Application Filed"
              : "Alcohol Application Pending"
            : "Alcohol License",
        date: dateDisplay,
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: Wine,
        brandSource: "abc_licenses",
        brandRecord: license,
        status: isActive ? "completed" : isPending ? "pending" : "upcoming",
        href,
      });
    } else if (isActive) {
      // We know the license is active but issue date is missing — still surface it.
      events.push({
        id: "alcohol",
        label: indiana ? "Alcohol License" : "Alcohol License",
        date: "Active",
        detail: indianaDetail ?? (recordNumber ? `#${recordNumber}` : undefined),
        icon: Wine,
        brandSource: "abc_licenses",
        brandRecord: license,
        status: "completed",
        href,
      });
    } else if (isPending) {
      // A pending application with no date at all is still the strongest thing
      // we know about the lead. Undated is not the same as untrue.
      events.push({
        id: "alcohol",
        label: indiana ? "Alcohol License" : "Alcohol Application Pending",
        date: "Filed",
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: Wine,
        brandSource: "abc_licenses",
        brandRecord: license,
        status: "pending",
        href,
      });
    }
  }

  const businessLicenseEvent = businessLicenseTimelineEvent(
    (restaurant.evidence as any)?.business_license,
    now,
  );

  if (businessLicenseEvent) {
    events.push({
      ...businessLicenseEvent,
      brandSource: "business_license",
      brandRecord: (restaurant.evidence as any)?.business_license,
      date: businessLicenseEvent.date === "Active" || businessLicenseEvent.date === "Filed"
        ? businessLicenseEvent.date
        : formatTimelineDate(businessLicenseEvent.date),
      icon: Building2,
    });
  }

  // Health-dept Plan Check — sits between zoning and the first health
  // inspection. Submission date is the "filed" event; approved_date is the
  // unblock event. Surface whichever is available, preferring approved.
  const planCheck = (restaurant.evidence as any)?.plan_check;

  const planCheckDate: string | undefined =
    planCheck?.approved_date ??
    planCheck?.submission_date ??
    planCheck?.first_activity_date;

  if (planCheckDate) {
    const ts = new Date(planCheckDate).getTime();

    const stage =
      typeof planCheck?.current_stage === "string"
        ? planCheck.current_stage.replace(/_/g, " ")
        : null;

    const program =
      typeof planCheck?.program_element === "string"
        ? planCheck.program_element
        : null;

    events.push({
      id: "plan_check",
      label: planCheck?.approved_date ? "Plan Check Approved" : "Plan Check Filed",
      brandRecord: planCheck,
      date: formatTimelineDate(planCheckDate),
      detail: [program, stage].filter(Boolean).join(" · ") || undefined,
      icon: ClipboardCheck,
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // SD County Dept of Environmental Health permit — county-specific
  // pre-opening permit. Never substitute ingestion time for the permit date.
  const sdDeh = (restaurant.evidence as any)?.sd_deh_permit;

  const sdDehDate: string | undefined =
    sdDeh?.source_event_date ?? sdDeh?.signal_date ?? sdDeh?.issue_date;

  if (sdDehDate && sdDeh) {
    const ts = new Date(sdDehDate).getTime();
    const detailParts: string[] = [];

    if (sdDeh.permit_type) detailParts.push(String(sdDeh.permit_type));

    if (sdDeh.permit_status) detailParts.push(String(sdDeh.permit_status));
    events.push({
      id: "sd_deh",
      label: "SD Health Permit",
      date: formatTimelineDate(sdDehDate),
      detail: detailParts.length ? detailParts.join(" · ") : undefined,
      icon: HeartPulse,
      brandSource: "sd_deh_permit",
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // Job postings — hiring is the strongest "opening within weeks" signal.
  // An undated scrape is still useful evidence, but is not a timeline event.
  const jobs = (restaurant.evidence as any)?.job_postings;
  const jobArray: any[] = Array.isArray(jobs?.jobs) ? jobs.jobs : [];

  if (jobArray.length > 0 || (jobs && jobs.entity_status === "opening_soon")) {
    const firstJob = jobArray[0];

    const jobDate: string | undefined =
      firstJob?.source_event_date ??
      firstJob?.posted_at ??
      firstJob?.published_at ??
      jobs?.source_event_date;

    if (jobDate) {
      const ts = new Date(jobDate).getTime();

      const platformName =
        typeof jobs?.platform === "string"
          ? jobs.platform.replace(/_/g, " ")
          : null;

      const detail = jobArray.length > 0
        ? `${jobArray.length} role${jobArray.length === 1 ? "" : "s"}${platformName ? ` on ${platformName}` : ""}`
        : (platformName ? `Listed on ${platformName}` : undefined);

      events.push({
        id: "jobs",
        label: "Now Hiring",
        date: formatTimelineDate(jobDate),
        detail,
        icon: Briefcase,
        status: ts <= now ? "completed" : "upcoming",
        href: typeof jobs?.url === "string" ? jobs.url : undefined,
      });
    }
  }

  // Texas TDLR TABS — every Texas build-out over $50k registers an
  // accessibility review before work starts, so a registered project is an
  // early, dated construction signal (often months before a city permit).
  const tabs = (restaurant.evidence as any)?.tx_tdlr_tabs;
  const tabsProjects: any[] = Array.isArray(tabs?.permits) ? tabs.permits : [];
  tabsProjects
    .filter((project) => typeof project?.date === "string" && project.date)
    .slice(0, 2)
    .forEach((project, idx) => {
      const ts = new Date(project.date).getTime();
      const projectNumber = project.permit_number ?? project.record_id;
      events.push({
        id: `tdlr_tabs-${idx}`,
        label: "Build-out Registered",
        date: formatTimelineDate(project.date),
        isoDate: project.date,
        detail: [projectNumber ? `#${projectNumber}` : null, project.status]
          .filter(Boolean)
          .join(" · ") || undefined,
        note: typeof project.description === "string" ? project.description : undefined,
        sourceLabel: "TDLR accessibility review",
        icon: HardHat,
        brandSource: "tx_tdlr_tabs",
        status: Number.isFinite(ts) && ts > now ? "upcoming" : "completed",
        href: typeof project.source_url === "string" ? project.source_url : undefined,
      });
    });

  // Reviewed government records (lead_ops overlays): a dated licence or
  // permit line from a public roll or PDF that no structured source carries,
  // e.g. an LA City business-tax registration or a county "plans filed" list.
  // Undated items stay in Sources & details; ingestion time is not an event.
  const governmentRecord = (restaurant.evidence as any)?.government_record;

  const governmentItems: any[] = Array.isArray(governmentRecord?.items)
    ? governmentRecord.items
    : [];

  const shownHrefs = new Set(events.flatMap((event) => event.href || []));
  governmentItems
    .filter(
      (item) =>
        typeof item?.published === "string" &&
        /^\d{4}-\d{2}-\d{2}/.test(item.published) &&
        !shownHrefs.has(item.url)
    )
    .slice(0, 2)
    .forEach((item, idx) => {
      const ts = new Date(item.published).getTime();
      const kind = String(item.kind ?? "").toLowerCase();
      events.push({
        id: `government_record-${idx}`,
        label:
          kind === "license"
            ? "License Record"
            : kind === "permit"
              ? "Permit Record"
              : "Public Record",
        date: formatTimelineDate(item.published),
        isoDate: item.published,
        detail: typeof item.title === "string" ? item.title : undefined,
        note: typeof item.quote === "string" ? item.quote : undefined,
        icon: ScrollText,
        brandSource: "government_record",
        status: Number.isFinite(ts) && ts > now ? "upcoming" : "completed",
        href: typeof item.url === "string" ? item.url : undefined,
      });
    });

  // Instagram grand-opening post — an explicit public "we're open"
  // announcement, often before the Google listing flips to OPERATIONAL.
  const igAnalysis = (restaurant.evidence as any)?.instagram_analysis;
  const igRecord = Array.isArray(igAnalysis) ? igAnalysis[0] : igAnalysis;
  const igGrandOpening = igRecord?.summary?.grand_opening_post;

  if (igGrandOpening?.posted_at) {
    const ts = new Date(igGrandOpening.posted_at).getTime();
    events.push({
      id: "ig_grand_opening",
      label: "Instagram Announcement",
      date: formatTimelineDate(igGrandOpening.posted_at),
      detail:
        typeof igGrandOpening.evidence === "string"
          ? igGrandOpening.evidence
          : "Grand-opening post",
      icon: Instagram,
      status: ts <= now ? "completed" : "upcoming",
      href:
        typeof igGrandOpening.post_url === "string"
          ? igGrandOpening.post_url
          : undefined,
    });
  }

  // Yelp first review is a rollout milestone only for the lead's own open
  // listing. Predecessor/host/mismatch listings can be useful evidence, but
  // their old review history is not part of the new restaurant's timeline.
  const yelpRecord = firstRecord(evidence?.yelp_listing);

  if (isOfficialYelpRolloutEvidence(yelpRecord)) {
    const oldestReviewDate = String(yelpRecord.oldest_review_date);
    const ts = new Date(oldestReviewDate).getTime();
    events.push({
      id: "yelp_first_review",
      label: "First Yelp Review",
      date: formatTimelineDate(oldestReviewDate),
      detail:
        typeof yelpRecord.review_count === "number"
          ? `${yelpRecord.review_count} reviews total`
          : undefined,
      icon: MessageSquare,
      status: ts <= now ? "completed" : "upcoming",
      href: typeof yelpRecord.url === "string" ? yelpRecord.url : undefined,
    });
  }

  // Media feed — RSS-sourced news mentions (oc_register, eater, etc.).
  // Stored as a singleton or array; surface up to 3 most recent as
  // chronological press events in addition to press_coverage articles.
  const mediaFeed = (restaurant.evidence as any)?.media_feed;
  const substackFeed = (restaurant.evidence as any)?.substack;

  const mediaItems: any[] = [
    ...(Array.isArray(mediaFeed) ? mediaFeed : mediaFeed ? [mediaFeed] : []),
    ...(Array.isArray(substackFeed) ? substackFeed : substackFeed ? [substackFeed] : []),
  ];

  mediaItems
    .filter((m) => !isPrivatePressPayload(m))
    .filter((m) => !isWhatsOpeningPayload(m))
    .filter((m) => m?.source_event_date || m?.article_published_at)
    .sort((a, b) =>
      new Date(b.source_event_date || b.article_published_at).getTime() -
      new Date(a.source_event_date || a.article_published_at).getTime()
    )
    .slice(0, 3)
    .forEach((m, idx) => {
      const publishedDate = m.source_event_date || m.article_published_at;
      const ts = new Date(publishedDate).getTime();

      // Name the outlet — or the article host for referred-url / web_article
      // ingest — instead of a generic "News Mention" / "WEB Article".
      const articleUrl =
        (typeof m.article_url === "string" && m.article_url) ||
        (typeof m.url === "string" && m.url) ||
        (typeof m.source_url === "string" && m.source_url) ||
        undefined;

      const source = articleSourcePresentation({
        url: articleUrl,
        feedSource: typeof m.feed_source === "string" ? m.feed_source : undefined,
        publication: typeof m.publication === "string" ? m.publication : undefined,
        publisher: typeof m.publisher === "string" ? m.publisher : undefined,
        outlet: typeof m.outlet === "string" ? m.outlet : undefined,
        fallback: "Press",
      });

      events.push({
        id: `media-${idx}`,
        label: source.label || "Press",
        date: formatTimelineDate(publishedDate),
        detail: m.article_title ?? undefined,
        icon: Newspaper,
        faviconSrc: source.faviconSrc ?? undefined,
        status: ts <= now ? "completed" : "upcoming",
        href: source.href ?? undefined,
      });
    });

  // Overlay press items — press_article, whatnow_press, instagram_press_post,
  // ceqanet_pdf — single-record evidence keys that come from the lead
  // resolver / manual rescues. Each carries its own signal_date.
  const overlayPressKeys: Array<{ key: string; label: string; icon: typeof Newspaper }> = [
    { key: "press_article", label: "Press Article", icon: Newspaper },
    { key: "whatnow_press", label: "WhatNow Article", icon: Newspaper },
    { key: "instagram_press_post", label: "Instagram Mention", icon: Instagram },
    { key: "ceqanet_pdf", label: "CEQA Document", icon: FileText },
  ];

  for (const { key, label, icon } of overlayPressKeys) {
    if (isWhatsOpeningSourceValue(key)) continue;
    const raw = (restaurant.evidence as any)?.[key];
    const items: any[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
    items
      .filter((it) => it?.signal_date)
      .filter((it) => !isWhatsOpeningPayload(it))
      .slice(0, 2)
      .forEach((it, idx) => {
        const ts = new Date(it.signal_date).getTime();

        const itemTitle: string | undefined =
          (typeof it.title === "string" && it.title) ||
          (typeof it.publisher === "string" && it.publisher) ||
          undefined;

        const itemUrl = typeof it.url === "string" ? it.url : undefined;

        const source = articleSourcePresentation({
          url: itemUrl,
          publication: typeof it.publication === "string" ? it.publication : undefined,
          publisher: typeof it.publisher === "string" ? it.publisher : undefined,
          feedSource: typeof it.feed_source === "string" ? it.feed_source : undefined,
          fallback: label,
        });

        events.push({
          id: `${key}-${idx}`,
          label: source.host ? source.label : label,
          date: formatTimelineDate(it.signal_date),
          detail: itemTitle,
          icon,
          faviconSrc: source.faviconSrc ?? undefined,
          status: ts <= now ? "completed" : "upcoming",
          href: source.href ?? itemUrl,
        });
      });
  }

  // Press coverage — one timeline event per presented article (gov open-data
  // and restaurant-name-only titles are already filtered).
  const pressCoverage = (restaurant.evidence as any)?.press_coverage;
  presentPressArticles(pressCoverage, restaurant.restaurant_name)
    .filter((article) => article.publishedAt)
    .slice(0, 4)
    .forEach((article, idx) => {
      const publishedDate = article.publishedAt as string;
      const ts = new Date(publishedDate).getTime();

      const publication =
        articlePublicationName(article.raw.publication, article.raw.publisher) ??
        article.publication;

      const articleUrl = article.url ?? undefined;
      const socialPlatform = socialPlatformForUrl(articleUrl);

      const socialKind = socialPlatform
        ? socialUrlKind(socialPlatform, articleUrl)
        : undefined;

      const platformName =
        socialPlatform === "instagram"
          ? "Instagram"
          : socialPlatform === "facebook"
            ? "Facebook"
            : "Social";

      const source = articleSourcePresentation({
        url: articleUrl,
        publication,
        publisher: typeof article.raw.publisher === "string" ? article.raw.publisher : undefined,
        feedSource: typeof article.raw.feed_source === "string" ? article.raw.feed_source : undefined,
        outlet: typeof article.raw.outlet === "string" ? article.raw.outlet : undefined,
        fallback: "Press",
      });

      events.push({
        id: `press-${idx}`,
        label: socialPlatform
          ? socialKind === "post" || socialKind === "story"
            ? `${platformName} Post`
            : platformName
          : source.label || "Press",
        date: formatTimelineDate(publishedDate),
        detail: article.title,
        icon: socialPlatform === "instagram" ? Instagram : Newspaper,
        faviconSrc: socialPlatform ? undefined : article.faviconSrc ?? source.faviconSrc ?? undefined,
        status: ts <= now ? "completed" : "upcoming",
        href: source.href ?? articleUrl,
      });
    });

  // Health Inspection - show first inspection chronologically. SD-county
  // shaped rows keep their inspections in `inspections_in_window` /
  // `latest_inspection` with a camelCase `inspectionDate`.
  const healthEv = (restaurant.evidence as any)?.health_inspection;

  const healthInspectionDate = (i: any) =>
    i?.inspection_date || i?.inspectionDate || i?.source_event_date || i?.date;

  const health = [
    ...(Array.isArray(healthEv?.inspections) ? healthEv.inspections : []),
    ...(Array.isArray(healthEv?.inspections_in_window)
      ? healthEv.inspections_in_window
      : []),
    ...(healthEv?.latest_inspection &&
    typeof healthEv.latest_inspection === "object"
      ? [healthEv.latest_inspection]
      : []),
  ].filter((i: any) => healthInspectionDate(i));

  if (health.length === 0 && healthEv?.source_event_date) {
    health.push(healthEv);
  }

  if (health.length > 0) {
    const sortedHealth = [...health].sort((a: any, b: any) => {
      const dateA = new Date(healthInspectionDate(a) || 0).getTime();
      const dateB = new Date(healthInspectionDate(b) || 0).getTime();

      return dateA - dateB;
    });

    const firstInspection = sortedHealth[0];
    const inspectionDate = healthInspectionDate(firstInspection);
    const grade = firstInspection.grade || firstInspection.result;

    const rawDesc: string =
      (typeof firstInspection.description === "string" && firstInspection.description.trim()) ||
      (typeof firstInspection.inspection_type === "string" && firstInspection.inspection_type.trim()) ||
      "";

    const descU = rawDesc.toUpperCase();

    const label = /PLAN REVIEW|PLAN CHECK|FP0?9|FP10/.test(descU)
      ? "Health Plan Review"
      : /\bCOMMISSARY\b/.test(descU)
        ? "Commissary Permit"
        : /\bMOBILE\b|FOOD TRUCK/.test(descU)
          ? "Mobile Food Permit"
          : /RE0?\d|RE1\d|ROUTINE/.test(descU)
            ? "Health Permit"
            : "Health Inspection";

    const status: string | undefined =
      typeof firstInspection.status === "string" ? firstInspection.status : undefined;

    const tagMatch = rawDesc.match(/\[([^\]]+)\]/);
    const projectTag = tagMatch ? tagMatch[1] : null;
    const detailParts: string[] = [];

    if (projectTag) detailParts.push(projectTag);

    if (status) detailParts.push(status);

    if (grade) detailParts.push(`Grade: ${grade}`);

    if (inspectionDate) {
      events.push({
        id: "health",
        label,
        date: formatTimelineDate(inspectionDate),
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: HeartPulse,
        status: "completed",
      });
    }
  }

  // Google Maps Listing — milestone, but DON'T claim "Now Open" unless we
  // have verified ground-truth evidence of operation. A GM listing alone is
  // weak — restaurants get listed during pre-open phase (claimed listing,
  // "Coming Soon" entries) and the listing's `business_status: OPERATIONAL`
  // is set by Google heuristically, not by the operator. Require at least
  // one corroborating signal:
  //
  //   1. Routine health inspection at this address (lagging proof of operation)
  //   2. >= 5 Google Maps reviews (real customers have visited)
  //   3. Yelp listing matched-open with >= 5 reviews
  //   4. Active ABC license (not pending) — alcohol service requires a real
  //      open premises
  //   5. Press coverage of an actual grand opening (past date)
  //
  // If none of those are present, render the listing as "Listed on Google
  // Maps" without an "Open" claim. The lead's `operational_status` already
  // reflects the truth (pre_open / opening_soon / imminent) — the timeline
  // shouldn't contradict it.
  //
  // Postmortem: 2026-04-30. Pista House Joint (Eastvale) + Dough Bros Pizza
  // & Pints (Norco) both showed "Now Open / Currently operational" in
  // timeline despite being clearly pre-open (IG bio "Coming Soon", Facebook
  // "Grand Opening Coming Soon"). Their GM listings had 0 reviews and no
  // first_review_date — sparse claimed listings, not proof of operation.
  const gmaps = firstRecord(evidence?.google_maps);

  const gmapsStatus = typeof gmaps?.business_status === "string"
    ? gmaps.business_status.toUpperCase()
    : undefined;

  const hasListing = hasVerifiedGoogleMapsPlace(gmaps);

  // Pre-open status is itself a strong signal that the lead is NOT yet open
  // — when the analysis pipeline has set this status, the timeline must not
  // contradict it.
  const PRE_OPEN_STATUSES = new Set([
    "pre_open", "opening_soon", "imminent", "detected", "emerging", "unknown",
  ]);

  const leadStatus = (restaurant.operational_status as string | null) ?? "";
  const leadIsPreOpen = PRE_OPEN_STATUSES.has(leadStatus);

  // Aggregate ground-truth open signals from the evidence sources.
  const rawReviewCount = gmaps?.user_rating_count ?? gmaps?.review_count;

  const parsedReviewCount =
    typeof rawReviewCount === "number"
      ? rawReviewCount
      : typeof rawReviewCount === "string"
        ? Number(rawReviewCount)
        : 0;

  const reviewCount = Number.isFinite(parsedReviewCount) ? parsedReviewCount : 0;

  const firstReview =
    typeof gmaps?.first_review_date === "string"
      ? gmaps.first_review_date
      : typeof gmaps?.earliest_review_date === "string"
        ? gmaps.earliest_review_date
        : null;

  const newestReview =
    typeof gmaps?.newest_review_date === "string"
      ? gmaps.newest_review_date
      : typeof gmaps?.most_recent_review_date === "string"
        ? gmaps.most_recent_review_date
        : null;

  const REVIEW_OPEN_THRESHOLD = 5;

  const healthInspections = (restaurant.evidence as any)?.health_inspection?.inspections;

  const hasInspectionAtAddress: boolean =
    Array.isArray(healthInspections) &&
    healthInspections.some((i: any) => {
      // Must be a real inspection (not a plan check / mobile / commissary)
      const desc = String(i?.description ?? i?.inspection_type ?? "").toUpperCase();
      const isPlanReviewOnly = /PLAN REVIEW|PLAN CHECK|FP0?9|FP10/.test(desc);
      const isPermitOnly = /PERMIT|APPLICATION/.test(desc) && !/ROUTINE|RE0?\d|RE1\d/.test(desc);

      return !isPlanReviewOnly && !isPermitOnly && (i?.facility_address_matches_lead !== false);
    });

  const yelpRec = firstRecord(evidence?.yelp_listing);
  const rawYelpReviewCount = yelpRec?.review_count;

  const parsedYelpReviewCount =
    typeof rawYelpReviewCount === "number"
      ? rawYelpReviewCount
      : typeof rawYelpReviewCount === "string"
        ? Number(rawYelpReviewCount)
        : 0;

  const yelpReviewCount = Number.isFinite(parsedYelpReviewCount)
    ? parsedYelpReviewCount
    : 0;

  const hasYelpOpen =
    isOfficialYelpRolloutEvidence(yelpRec) &&
    yelpReviewCount >= REVIEW_OPEN_THRESHOLD;

  const abcLicensesRaw = (restaurant.evidence as any)?.abc_licenses;

  const abcLicenses: any[] = Array.isArray(abcLicensesRaw)
    ? abcLicensesRaw
    : Array.isArray(abcLicensesRaw?.licenses)
      ? abcLicensesRaw.licenses
      : [];

  const hasActiveAbc = abcLicenses.some((l: any) => {
    const s = String(l?.status ?? l?.license_status ?? "").toUpperCase();

    return s === "ACTIVE";
  });

  const hasPastGrandOpeningPress: boolean = presentPressArticles(
    (restaurant.evidence as any)?.press_coverage,
    restaurant.restaurant_name
  ).some((article) => {
    const text = `${article.title} ${article.summary ?? ""}`.toLowerCase();

    const mentionsOpening = /\b(now open|grand opening|just opened|recently opened|opens? today)\b/.test(
      text
    );

    const dateOk = article.publishedAt
      ? new Date(article.publishedAt).getTime() <= now
      : false;

    return mentionsOpening && dateOk;
  });

  const hasVerifiedOpenSignal =
    hasInspectionAtAddress ||
    reviewCount >= REVIEW_OPEN_THRESHOLD ||
    hasYelpOpen ||
    hasActiveAbc ||
    hasPastGrandOpeningPress ||
    !!firstReview;

  if (
    isOfficialGoogleMapsRolloutEvidence(gmaps)
    && hasListing
  ) {
    const rating =
      typeof gmaps.rating === "number" || typeof gmaps.rating === "string"
        ? gmaps.rating
        : null;

    const detailBits: string[] = [];

    if (rating) {
      detailBits.push(`★ ${rating}${reviewCount ? ` (${reviewCount} ${Number(reviewCount) === 1 ? "review" : "reviews"})` : ''}`);
    } else if (reviewCount) {
      detailBits.push(`${reviewCount} ${Number(reviewCount) === 1 ? "review" : "reviews"}`);
    }

    // "unknown" is the absence of a Maps business status, not a status.
    if (gmapsStatus && gmapsStatus !== "OPERATIONAL" && gmapsStatus.toUpperCase() !== "UNKNOWN") {
      detailBits.push(gmapsStatus.toLowerCase().replace(/_/g, " "));
    }

    // Decide whether this listing represents a verified open business.
    // Lead's pre-open status overrides everything: never claim "Now Open"
    // for a lead the analysis pipeline has flagged as pre-opening.
    const claimOpen =
      !leadIsPreOpen &&
      (gmapsStatus === "OPERATIONAL" || !gmapsStatus) &&
      hasVerifiedOpenSignal;

    let label: string;
    let dateDisplay: string;

    if (claimOpen) {
      label = "Now Open";
      dateDisplay = firstReview ? formatTimelineDate(firstReview) : "Currently operational";
    } else if (gmapsStatus === "COMING_SOON") {
      label = "Coming Soon (Google Maps)";
      dateDisplay = "Listed";
    } else {
      // Listing exists but no proof of operation — render as a milestone
      // without claiming the place is open.
      label = "Listed on Google Maps";
      dateDisplay = newestReview ? `Latest review ${formatTimelineDate(newestReview)}` : "Listed";
    }

    events.push({
      id: "operational",
      label,
      date: dateDisplay,
      detail: detailBits.length ? detailBits.join(" · ") : undefined,
      icon: Store,
      status: claimOpen ? "completed" : "pending",
    });
  }

  // Long-tail official filings the hand-written extractors above do not own.
  // Same bucket + alias path the evidence cards use, so a Nashville trade
  // permit or a TABC Accela row is a rail event the day it lands.
  const filings = collectBucketedTimelineEvents(evidence).map((event) => toTimelineEvent(event, now));

  // Keep inferred timing separate from independently sourced announcements.
  const timing = timingPresentation(restaurant);

  if (timing.openDay) {
    events.push({
      id: "opening",
      label: timing.openDay.label,
      date: timing.openDay.date,
      detail: timing.openDay.detail,
      href: timing.openDay.sourceUrl || undefined,
      icon: Calendar,
      status: "completed",
    });
  } else if (timing.start || timing.end) {
    const openingDate = timing.start || timing.end;
    const wholeYear = wholeYearOf(timing.start, timing.end);
    let dateDisplay = wholeYear ?? formatTimelineDate(openingDate!);

    if (!wholeYear && timing.start && timing.end && timing.start !== timing.end) {
      dateDisplay = `${formatTimelineDate(timing.start)} - ${formatTimelineDate(timing.end)}`;
    }

    events.push({
      id: "opening",
      label: timing.label,
      date: dateDisplay,
      detail: timing.detail,
      href: timing.sourceUrl || undefined,
      icon: Calendar,
      status: "pending",
    });
  } else {
    // Render only registration-shaped dates (date-only / midnight). Legacy
    // analysis runs wrote pipeline run timestamps into location_start_date;
    // sanitizeRegistrationDate filters those out.
    const registrationDate = sanitizeRegistrationDate(
      restaurant.location_start_date,
      (restaurant as { opening_detected_at?: string }).opening_detected_at
    );

    const startDay = registrationDate ? formatTimelineDate(registrationDate) : null;

    // The inspection is already on the rail under its own name and day.
    const isListedInspection = [...events, ...filings].some(
      (event) => event.date === startDay && /\binspection\b/i.test(event.label)
    );

    if (registrationDate && startDay && !isListedInspection) {
      const openingTs = new Date(registrationDate).getTime();
      const { label, detail } = startDayLabel(evidence, restaurant.opening_estimate_json, registrationDate);

      events.push({
        id: "opening",
        label,
        date: startDay,
        detail,
        icon: Calendar,
        status: openingTs <= now ? "completed" : "upcoming",
      });
    }
  }

  events.push(...filings);

  // Sort occurrence events chronologically. Soft-pin undated / "listed"
  // operational rows to the end so they don't scramble dated history.
  const visible = events.filter((event) => {
    if (isWhatsOpeningSourceValue(event.label)) return false;

    if (isWhatsOpeningSourceValue(event.sourceLabel)) return false;

    if (isWhatsOpeningSourceValue(event.themeType)) return false;

    if (isWhatsOpeningUrl(event.href)) return false;

    return true;
  });

  visible.sort((a, b) => {
    if (a.id === "operational") return 1;

    if (b.id === "operational") return -1;

    try {
      const dateA = a.date.includes("operational") || a.date === "Listed"
        ? Infinity
        : new Date(a.isoDate ?? a.date).getTime();

      const dateB = b.date.includes("operational") || b.date === "Listed"
        ? Infinity
        : new Date(b.isoDate ?? b.date).getTime();

      if (!Number.isFinite(dateA) && !Number.isFinite(dateB)) return 0;

      if (!Number.isFinite(dateA)) return 1;

      if (!Number.isFinite(dateB)) return -1;

      return dateB - dateA;
    } catch {
      return 0;
    }
  });

  // Joined evidence can repeat the same event. Keep distinct dates, statuses,
  // and record details even when they share a portal URL.
  const seen = new Set<string>();

  return visible.flatMap((unbranded) => {
    const event = withBrand(unbranded, restaurant.state);
    const articleUrl = evidenceUrlKey(event.href);

    // A publication event can arrive through press and RSS with different
    // outlet labels. Keep different dates/titles/notes (including revisions)
    // and all non-article events even when they share a destination.
    const article = event.icon === Newspaper && articleUrl &&
      /^(media-|press-|press_article-|whatnow_press-)/.test(event.id);

    const key = JSON.stringify([article ? "article" : event.label, event.date, event.detail, event.note, event.status, articleUrl]);

    if (seen.has(key)) return [];
    seen.add(key);

    return [event];
  });
}

/**
 * The issuing agency's mark (CA ABC, CA SOS, LA City, …) says where an event
 * came from faster than a generic glyph. Press rows keep their favicon.
 */
function withBrand(event: TimelineEvent, leadState: string | null | undefined): TimelineEvent {
  if (event.faviconSrc) return event;

  const brand = brandForSource(
    event.brandSource ?? event.themeType ?? null,
    event.href,
    event.brandRecord ?? null,
    leadState
  );

  return isSquareBrand(brand) ? { ...event, brand: brand! } : event;
}

export const RestaurantTimeline = memo(function RestaurantTimeline({ restaurant, className }: RestaurantTimelineProps) {
  const events = getTimelineEvents(restaurant);

  if (events.length === 0) {
    return null;
  }

  return (
    <div className={cn(className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
          Timeline
        </h3>
        <span className="text-[10px] tabular-nums text-slate-400">
          {events.length}
        </span>
      </div>

      <div className="relative">
        {events.length > 1 && (
          <div
            className="absolute left-4 top-5 bottom-5 w-px bg-slate-200"
            aria-hidden
          />
        )}

        <div className="space-y-4">
          {events.map((event) => {
            // Fall back to a generic glyph so an event built without an icon
            // renders instead of crashing the panel.
            const Icon = event.icon ?? ScrollText;

            const theme = getEvidenceTheme(
              event.themeType ?? themeTypeForIcon(Icon)
            );

            const dateColor =
              event.status === "pending" || event.status === "upcoming"
                ? "text-amber-700"
                : event.status === "recent"
                  ? "text-blue-700"
                  : "text-slate-500";

            const inner = (
              <>
                {event.brand ? (
                  // The mark sits on the panel colour, with no tinted tile.
                  // The fill only hides the rail line behind the mark.
                  <div className="relative z-10 flex h-8 w-8 flex-none items-center justify-center bg-white transition-colors group-hover:bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={event.brand.iconSrc}
                      alt={event.brand.label}
                      title={event.brand.label}
                      className="h-7 w-7 object-contain"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                ) : (
                <div
                  className="relative z-10 flex h-8 w-8 flex-none items-center justify-center rounded-lg ring-1 ring-inset ring-black/5"
                  style={{
                    backgroundColor: theme.iconBg,
                    color: theme.iconColor,
                  }}
                >
                  {event.faviconSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={event.faviconSrc}
                      alt=""
                      className="h-4 w-4 object-contain"
                      loading="lazy"
                      decoding="async"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                        event.currentTarget.nextElementSibling?.classList.remove("hidden");
                      }}
                    />
                  ) : null}
                  <Icon className={event.faviconSrc ? "hidden h-4 w-4" : "h-4 w-4"} />
                </div>
                )}

                <div className="min-w-0 flex-1 pt-0.5">
                  <div className="flex items-start justify-between gap-3">
                    <p
                      className={cn(
                        "min-w-0 text-sm leading-snug text-slate-900",
                        event.status === "recent" || event.status === "completed"
                          ? "font-semibold"
                          : "font-medium"
                      )}
                    >
                      {event.label}
                    </p>
                    {event.date && (
                      <time
                        className={cn(
                          "flex-none whitespace-nowrap text-sm tabular-nums",
                          dateColor
                        )}
                        dateTime={event.isoDate}
                      >
                        {event.date}
                      </time>
                    )}
                  </div>
                  {event.detail && (
                    <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-500">
                      {event.detail}
                    </p>
                  )}
                  {event.note && (
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                      {event.note}
                    </p>
                  )}
                  {event.sourceLabel && (
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-400">
                      {event.sourceLabel}
                    </p>
                  )}
                </div>
              </>
            );

            const safeHref = customerSourceUrl(event.href);

            return safeHref ? (
              <a
                key={event.id}
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex items-start gap-3 -mx-1 rounded-md px-1 py-0.5 transition-colors hover:bg-slate-50"
              >
                {inner}
              </a>
            ) : (
              <div key={event.id} className="relative flex items-start gap-3">
                {inner}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

// Compact horizontal timeline for cards
interface RestaurantTimelineCompactProps {
  restaurant: Restaurant;
  className?: string;
}

export function RestaurantTimelineCompact({
  restaurant,
  className,
}: RestaurantTimelineCompactProps) {
  const events = getTimelineEvents(restaurant);

  if (events.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {events.slice(0, 4).map((event, index) => {
        const Icon = event.icon ?? ScrollText;
        const isLast = index === Math.min(events.length, 4) - 1;

        return (
          <div key={event.id} className="flex items-center">
            <div
              className={cn(
                "flex items-center justify-center w-5 h-5 rounded-full",
                event.status === "completed" && "bg-emerald-100",
                event.status === "recent" && "bg-blue-100",
                (event.status === "upcoming" || event.status === "pending") && "bg-amber-100"
              )}
              title={`${event.label}: ${event.date}${event.detail ? ` - ${event.detail}` : ""}`}
            >
              <Icon
                className={cn(
                  "w-3 h-3",
                  event.status === "completed" && "text-emerald-600",
                  event.status === "recent" && "text-blue-600",
                  (event.status === "upcoming" || event.status === "pending") && "text-amber-600"
                )}
              />
            </div>
            {!isLast && (
              <div
                className={cn(
                  "w-3 h-0.5",
                  event.status === "completed" ? "bg-emerald-300" :
                  event.status === "recent" ? "bg-blue-300" :
                  (event.status === "upcoming" || event.status === "pending") ? "bg-amber-300" :
                  "bg-gray-200"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
