"use client";

import { cn } from "@/lib/utils";
import { Restaurant } from "@/lib/api";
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
  ClipboardCheck,
  Briefcase,
  Instagram,
  MessageSquare,
  ChevronDown,
  ExternalLink,
} from "lucide-react";

interface TimelineEvent {
  id: string;
  category?: string;
  label: string;
  date: string;
  detail?: string;
  icon: React.ComponentType<{ className?: string }>;
  status: "completed" | "upcoming" | "recent" | "pending";
  href?: string;
  relevance?: EvidenceRelevance;
  detailItems?: TimelineDetailItem[];
}

interface RestaurantTimelineProps {
  restaurant: Restaurant;
  className?: string;
}

type EvidenceRecord = Record<string, unknown>;

type EvidenceRelevance = {
  label: string;
  description: string;
  tone: "strong" | "context" | "weak";
  strength: 1 | 2 | 3;
};

type TimelineDetailItem = {
  id: string;
  title: string;
  date?: string;
  meta: string[];
  description?: string;
  href?: string;
  relevance?: EvidenceRelevance;
};

// Canonical milestone sequence for next-step logic
const MILESTONE_SEQUENCE: Array<{
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "filing", label: "Business Filed", icon: FileText },
  { id: "zoning", label: "Zoning Filing", icon: Gavel },
  { id: "permit", label: "Building Permit", icon: HardHat },
  { id: "alcohol", label: "ABC License", icon: Wine },
  { id: "health", label: "Health Inspection", icon: HeartPulse },
  { id: "operational", label: "Google Maps Listing", icon: MapPin },
  { id: "opening", label: "Grand Opening", icon: Store },
];

function formatTimelineDate(dateStr: string): string {
  try {
    const date = parseTimelineDate(dateStr);
    if (!date) return dateStr;
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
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

function textValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function displayValue(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return textValue(value);
}

function compactText(value: unknown, maxLength = 180): string {
  const text = displayValue(value)
    .replace(/\s+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trim()}…`;
}

function formatCurrency(value: unknown): string | null {
  const raw = displayValue(value).replace(/[$,]/g, "");
  if (!raw) return null;
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return `$${Math.round(amount).toLocaleString()}`;
}

function localDateKey(value: unknown): string | null {
  const date = parseTimelineDate(value);
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function permitDateValue(permit: EvidenceRecord): string | null {
  return firstDateValue(
    permit.issue_date,
    permit.permit_issue_date,
    permit.issued,
    permit.issued_date,
    permit.permit_date,
    permit.date,
    permit.submitted_date,
    permit.application_date,
    permit.applied_date
  );
}

function permitTypeValue(permit: EvidenceRecord): string {
  return (
    displayValue(permit.permit_type) ||
    displayValue(permit.permittypemapped) ||
    displayValue(permit.permit_group) ||
    displayValue(permit.permit_category) ||
    "Permit"
  );
}

function permitWorkDescription(permit: EvidenceRecord): string {
  return compactText(
    permit.work_description ||
      permit.work_desc ||
      permit.project_description ||
      permit.description ||
      permit.permit_description ||
      permit.scope_of_work ||
      permit.request_summary ||
      permit.job_description,
    360
  );
}

function permitGroupKey(permit: EvidenceRecord): string {
  const type = permitTypeValue(permit).toLowerCase();
  if (/\bsign|awning|channel letter/.test(type)) return "sign";
  return type.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "building";
}

function permitGroupLabel(permits: EvidenceRecord[]): string {
  const hasOnlySigns = permits.every((permit) =>
    /\bsign|awning|channel letter/i.test(
      `${permitTypeValue(permit)} ${permitWorkDescription(permit)}`
    )
  );
  if (hasOnlySigns) return permits.length === 1 ? "Sign Permit" : `Sign Permits (${permits.length})`;
  if (permits.length > 1) return `Building Permits (${permits.length})`;
  const type = permitTypeValue(permits[0]);
  return type.length > 32 ? `${type.slice(0, 30)}…` : type;
}

function quotedSignText(description: string): string[] {
  const phrases = Array.from(description.matchAll(/"([^"]{2,80})"/g))
    .map((match) => match[1].trim())
    .filter((phrase) =>
      /[A-Za-z]{2,}/.test(phrase) &&
      !/\d/.test(phrase) &&
      !/^[\d\s.'"-]*x[\d\s.'"-]*$/i.test(phrase)
    );
  return Array.from(new Set(phrases)).slice(0, 2);
}

function assessPermitRelevance(permit: EvidenceRecord): EvidenceRelevance {
  const type = permitTypeValue(permit);
  const useDesc = displayValue(permit.use_desc || permit.proposed_use);
  const description = permitWorkDescription(permit);
  const combined = `${type} ${useDesc} ${description}`.toLowerCase();
  const signText = quotedSignText(description);
  const hasRestaurantScope =
    /\b(restaurant|restuarant|cafe|coffee|bakery|bar|sandwich|food court|eating\s*(?:&|and)\s*drinking|commercial kitchen|kitchen|hood|grease|walk[-\s]?in cooler|food service|deli|pizza|sushi|taco|grill|brewery)\b/i.test(combined);
  const isTenantWork =
    /tenant improvement|t\.?i\.?|\bti\b|alter\/repair|alteration|buildout|build-out|renovation|remodel/i.test(combined);
  const isSign = /\bsign|awning|channel letter/i.test(combined);
  const isResidential =
    /\b(single family|dwelling|accessory dwelling|adu|duplex|apartment|residential)\b/i.test(combined);

  if (hasRestaurantScope) {
    return {
      label: "High relevance",
      description: "Permit scope mentions restaurant, kitchen, food-service, or bar work.",
      tone: "strong",
      strength: 3,
    };
  }

  if (isSign && signText.length > 0) {
    return {
      label: "Sign context",
      description: `Sign description includes named text: ${signText.join(", ")}.`,
      tone: "context",
      strength: 2,
    };
  }

  if (isSign) {
    return {
      label: "Weak relevance",
      description: "Sign permit is useful timing context, but the saved description does not name the restaurant.",
      tone: "weak",
      strength: 1,
    };
  }

  if (isResidential) {
    return {
      label: "Likely unrelated",
      description: "Permit describes residential use rather than restaurant build-out.",
      tone: "weak",
      strength: 1,
    };
  }

  if (isTenantWork) {
    return {
      label: "Context only",
      description: "Build-out or tenant-improvement permit; restaurant connection is indirect in the saved text.",
      tone: "context",
      strength: 2,
    };
  }

  if (!description) {
    return {
      label: "Needs review",
      description: "Saved permit record is missing a useful scope description.",
      tone: "weak",
      strength: 1,
    };
  }

  return {
    label: "Context only",
    description: "Permit provides timeline context, but the scope is not clearly restaurant-specific.",
    tone: "context",
    strength: 2,
  };
}

function summarizePermitRelevance(permits: EvidenceRecord[]): EvidenceRelevance {
  const relevance = permits.map(assessPermitRelevance);
  const strengths = new Set(relevance.map((item) => item.strength));
  if (strengths.size === 1) return relevance[0];

  const strong = relevance.filter((item) => item.strength === 3).length;
  const context = relevance.filter((item) => item.strength === 2).length;
  const weak = relevance.filter((item) => item.strength === 1).length;
  const parts = [
    strong ? `${strong} strong` : null,
    context ? `${context} contextual` : null,
    weak ? `${weak} weak` : null,
  ].filter(Boolean);

  return {
    label: "Mixed relevance",
    description: `${parts.join(", ")} permit records in this group.`,
    tone: weak ? "weak" : "context",
    strength: weak ? 1 : 2,
  };
}

function buildPermitDetailItem(permit: EvidenceRecord, index: number): TimelineDetailItem {
  const permitNumber = displayValue(permit.permit_number || permit.permit_no || permit.permitnum || permit.record_id);
  const permitType = permitTypeValue(permit);
  const status = displayValue(permit.status || permit.statuscurrent || permit.permit_status || permit.record_status);
  const useDesc = displayValue(permit.use_desc || permit.proposed_use);
  const contractor = displayValue(permit.contractor || permit.companyname || permit.contractor_name);
  const valuation = formatCurrency(permit.valuation || permit.project_valuation || permit.estimated_value);
  const date = permitDateValue(permit);
  const meta = [
    permitNumber && `#${permitNumber}`,
    status,
    useDesc,
    contractor,
    valuation && `${valuation} value`,
  ].filter((item): item is string => Boolean(item));

  return {
    id: permitNumber ? `${permitNumber}-${index}` : `${permitType}-${index}`,
    title: permitType,
    date: date ? formatTimelineDate(date) : undefined,
    meta,
    description: permitWorkDescription(permit),
    href: displayValue(permit.portal_url || permit.url || permit.details_url) || undefined,
    relevance: assessPermitRelevance(permit),
  };
}

function isPredecessorHealthEvidence(value: unknown): boolean {
  const health = asRecord(value);
  const assessment = asRecord(health?.assessment);
  if (!assessment) return false;

  const assessmentText = [
    assessment.evidence_classification,
    assessment.relevance_reasoning,
    assessment.name_match_explanation,
    assessment.cross_source_corroboration,
  ]
    .map(textValue)
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return /\b(predecessor|incumbent|prior tenant|previous tenant|former tenant|different tenant|does not match|change of ownership|rebrand(?:ing)?)\b/.test(assessmentText);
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
      status: filingTs <= now ? "completed" : "upcoming",
    });
  }

  // FBN (Fictitious Business Name / DBA) filing — county-level, co-equal to
  // the state-level CA SOS filing. la_county_fbn shape exposes filed_date.
  const fbn = (restaurant.evidence as any)?.fbn_filing;
  const fbnFiledDate =
    fbn?.la_county_fbn?.filed_date ??
    fbn?.filed_date ??
    fbn?.signal_date;
  if (fbnFiledDate) {
    const ts = new Date(fbnFiledDate).getTime();
    const fbnNumber = fbn?.la_county_fbn?.filing_number ?? fbn?.license_number;
    events.push({
      id: "fbn_filing",
      label: "DBA / FBN Filed",
      date: formatTimelineDate(fbnFiledDate),
      detail: fbnNumber ? `#${fbnNumber}` : undefined,
      icon: ScrollText,
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // CEQA filings (Conditional Use Permit / Notice of Exemption). Submitted
  // date marks the start of the entitlement clock.
  const ceqaCup = (restaurant.evidence as any)?.ceqa_cup;
  const ceqaSubmitted =
    ceqaCup?.submitted_date ?? ceqaCup?.signal_date;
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

  // LA City Planning bi-weekly case (CUB / RBPA / ZAA / DIR / ENV).
  // 6-12mo pre-open signal — the earliest entitlement event in LA City.
  const laPlanning = (restaurant.evidence as any)?.la_city_planning_case;
  if (laPlanning?.case_number) {
    const filingDate =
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
        status: ts <= now ? "completed" : "upcoming",
      });
    }
  }

  // SD City development permits (DSD building permits — restaurant TI /
  // change-of-use). 2-6mo pre-open.
  const sdCityPermit = (restaurant.evidence as any)?.sd_city_dev_permit;
  if (sdCityPermit?.approval_id || sdCityPermit?.permit_number) {
    const permitDate =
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
    const evDate = ev.signal_date || ev.application_date || ev.date;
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

  // Building Permits — compact same-day/same-type groups.
  // Permits arrive as an already-flattened array via the API merger
  // (`flattenObjectArrayField(payloads, "permits")`). Keep the timeline
  // scannable, but retain raw permit descriptions inside the disclosure.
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
      const da = parseTimelineDate(permitDateValue(a))?.getTime() ?? 0;
      const db = parseTimelineDate(permitDateValue(b))?.getTime() ?? 0;
      return db - da;
    });

    const groups = new Map<string, EvidenceRecord[]>();
    sorted.forEach((permit) => {
      const permitDate = permitDateValue(permit);
      const dateKey = localDateKey(permitDate);
      if (!permitDate || !dateKey) return;
      const key = `${dateKey}-${permitGroupKey(permit)}`;
      groups.set(key, [...(groups.get(key) ?? []), permit]);
    });

    Array.from(groups.values()).forEach((group, groupIndex) => {
      const firstPermit = group[0];
      const permitDate = permitDateValue(firstPermit);
      const permitTs = parseTimelineDate(permitDate)?.getTime();
      if (!permitDate || !permitTs) return;
      const isRecent = (now - permitTs) < (90 * 24 * 60 * 60 * 1000);
      const detailItems = group.map(buildPermitDetailItem);
      const statuses = new Set(
        group
          .map((permit) => displayValue(permit.status || permit.statuscurrent || permit.permit_status))
          .filter(Boolean)
      );
      const useDescriptions = new Set(
        group
          .map((permit) => displayValue(permit.use_desc || permit.proposed_use))
          .filter(Boolean)
      );
      const summaryParts = [
        statuses.size === 1
          ? Array.from(statuses)[0]
          : statuses.size > 1
            ? `${statuses.size} statuses`
            : null,
        useDescriptions.size === 1 ? Array.from(useDescriptions)[0] : null,
      ].filter(Boolean);
      const shouldShowDetails = detailItems.some((item) => item.description || item.href);
      const eventId =
        groupIndex === 0
          ? "permit"
          : `permit_${localDateKey(permitDate)}_${permitGroupKey(firstPermit)}_${groupIndex}`;

      events.push({
        id: eventId,
        category: "permit",
        label: permitGroupLabel(group),
        date: formatTimelineDate(permitDate),
        detail: summaryParts.join(" · ") || undefined,
        icon: HardHat,
        status: permitTs <= now ? (isRecent ? "recent" : "completed") : "upcoming",
        href:
          group.length === 1 && !shouldShowDetails
            ? displayValue(firstPermit.portal_url || firstPermit.url || firstPermit.details_url) || undefined
            : undefined,
        relevance: summarizePermitRelevance(group),
        detailItems: shouldShowDetails ? detailItems : undefined,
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
        category: "permit",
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
  const abcTimelineLicenses = recordArray(abc, "licenses").filter((license) => {
    const status = normalizedToken(license.status ?? license.license_status);
    return Boolean(license.license_number) && status !== "not_found";
  });
  if (abcTimelineLicenses.length > 0) {
    const license = abcTimelineLicenses[0];
    const licenseStatus = String(license.status ?? license.license_status ?? "");
    const licenseStatusToken = normalizedToken(licenseStatus);
    const isPending =
      licenseStatusToken.includes("pending") ||
      normalizedToken(license.type_status) === "pend" ||
      normalizedToken(license.lic_or_app) === "app";
    const isActive = licenseStatusToken.includes("active");
    const applicationDate = firstDateValue(
      license.applied_date,
      license.application_date,
      license.application_status_date,
      license.status_date,
      license.report_date,
      license.abc_export_report_date,
      license.collected_at
    );
    const issuedDate = firstDateValue(
      license.issue_date,
      license.issued_date,
      license.original_issue_date
    );
    const licenseDate = isPending
      ? applicationDate ?? issuedDate
      : issuedDate ?? applicationDate;
    const licenseType =
      typeof license.license_type === "string"
        ? license.license_type.replace(/^(\d+)\s*-\s*/, "Type $1 ")
        : null;
    const detailParts = [
      license.license_number ? `#${license.license_number}` : null,
      licenseType,
      licenseStatus ? `Status: ${licenseStatus}` : null,
    ].filter(Boolean);

    if (licenseDate) {
      events.push({
        id: "alcohol",
        label: isPending ? "ABC Application Pending" : "Alcohol License",
        date: formatTimelineDate(licenseDate),
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: Wine,
        status: isActive ? "completed" : isPending ? "pending" : "upcoming",
      });
    } else if (isActive) {
      // We know the license is active but issue date is missing — still surface it.
      events.push({
        id: "alcohol",
        label: "Alcohol License",
        date: "Active",
        detail: license.license_number ? `#${license.license_number}` : undefined,
        icon: Wine,
        status: "completed",
      });
    }
  }

  // Business License — separate from SOS. Some portals (LA, Lakewood, Whittier)
  // expose an issue_date; others (la_city_naics) only confirm active status.
  const bizLic = (restaurant.evidence as any)?.business_license;
  if (bizLic && typeof bizLic === "object") {
    const bizDate =
      bizLic.issue_date ||
      bizLic.application_date ||
      bizLic.la_city_data?.location_start_date ||
      bizLic.location_start_date ||
      (Array.isArray(bizLic.licenses) && bizLic.licenses[0]?.issue_date) ||
      bizLic.source_query_to_date ||
      bizLic.query_to_date ||
      bizLic.source_query_from_date ||
      bizLic.query_from_date;
    const bizStatus: string | undefined =
      typeof bizLic.status === "string"
        ? bizLic.status
        : (bizLic.source_query_to_date || bizLic.query_to_date ? "recently listed" : undefined);
    const bizType: string | undefined =
      bizLic.license_type || bizLic.business_type || bizLic.naics_description;
    const detailParts: string[] = [];
    if (bizLic.license_number || bizLic.account_num) {
      detailParts.push(`#${bizLic.license_number || bizLic.account_num}`);
    }
    if (bizType) detailParts.push(bizType);
    if (bizDate) {
      const ts = new Date(bizDate).getTime();
      events.push({
        id: "business_license",
        label: "Business License",
        date: formatTimelineDate(bizDate),
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: Building2,
        status: ts <= now ? "completed" : "upcoming",
      });
    } else if (bizStatus?.toLowerCase() === "active" || bizStatus?.toLowerCase() === "issued") {
      events.push({
        id: "business_license",
        label: "Business License",
        date: "Active",
        detail: detailParts.length ? detailParts.join(" · ") : undefined,
        icon: Building2,
        status: "completed",
      });
    }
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
      date: formatTimelineDate(planCheckDate),
      detail: [program, stage].filter(Boolean).join(" · ") || undefined,
      icon: ClipboardCheck,
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // SD County Dept of Environmental Health permit — county-specific
  // pre-opening permit. ingested_at is when we first saw it on the portal.
  const sdDeh = (restaurant.evidence as any)?.sd_deh_permit;
  const sdDehDate: string | undefined =
    sdDeh?.signal_date ?? sdDeh?.ingested_at;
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
      status: ts <= now ? "completed" : "upcoming",
    });
  }

  // Job postings — hiring is the strongest "opening within weeks" signal.
  // Use the job's posted_at if present, else the evidence collected_at.
  const jobs = (restaurant.evidence as any)?.job_postings;
  const jobArray: any[] = Array.isArray(jobs?.jobs) ? jobs.jobs : [];
  if (jobArray.length > 0 || (jobs && jobs.entity_status === "opening_soon")) {
    const firstJob = jobArray[0];
    const jobDate: string | undefined =
      firstJob?.posted_at ??
      firstJob?.published_at ??
      jobs?.collected_at;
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
  const mediaItems: any[] = Array.isArray(mediaFeed) ? mediaFeed : (mediaFeed ? [mediaFeed] : []);
  mediaItems
    .filter((m) => m?.article_published_at)
    .sort((a, b) =>
      new Date(b.article_published_at).getTime() -
      new Date(a.article_published_at).getTime()
    )
    .slice(0, 3)
    .forEach((m, idx) => {
      const ts = new Date(m.article_published_at).getTime();
      const feed = typeof m.feed_source === "string" ? m.feed_source.replace(/_/g, " ") : null;
      events.push({
        id: `media-${idx}`,
        label: "News Mention",
        date: formatTimelineDate(m.article_published_at),
        detail: m.article_title
          ? feed
            ? `${feed} · ${m.article_title}`
            : m.article_title
          : feed ?? undefined,
        icon: Newspaper,
        status: ts <= now ? "completed" : "upcoming",
        href: typeof m.article_url === "string" ? m.article_url : undefined,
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
    const raw = (restaurant.evidence as any)?.[key];
    const items: any[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
    items
      .filter((it) => it?.signal_date)
      .slice(0, 2)
      .forEach((it, idx) => {
        const ts = new Date(it.signal_date).getTime();
        const itemTitle: string | undefined =
          (typeof it.title === "string" && it.title) ||
          (typeof it.publisher === "string" && it.publisher) ||
          undefined;
        events.push({
          id: `${key}-${idx}`,
          label,
          date: formatTimelineDate(it.signal_date),
          detail: itemTitle,
          icon,
          status: ts <= now ? "completed" : "upcoming",
          href: typeof it.url === "string" ? it.url : undefined,
        });
      });
  }

  // Press coverage — render each article on the timeline by its publish date.
  // Source: press_coverage evidence row's `articles` array.
  const pressCoverage = (restaurant.evidence as any)?.press_coverage;
  const pressArticles: any[] = Array.isArray(pressCoverage?.articles)
    ? pressCoverage.articles
    : [];
  pressArticles
    .filter((a) => a?.published_date)
    .slice(0, 4)
    .forEach((article, idx) => {
      const ts = new Date(article.published_date).getTime();
      const publication = article.publication
        ? String(article.publication).replace(/\s*\([^)]+\)\s*$/, "")
        : null;
      events.push({
        id: `press-${idx}`,
        label: "Press Coverage",
        date: formatTimelineDate(article.published_date),
        detail: publication
          ? article.title
            ? `${publication} · ${article.title}`
            : publication
          : article.title,
        icon: Newspaper,
        status: ts <= now ? "completed" : "upcoming",
        href: typeof article.url === "string" ? article.url : undefined,
      });
    });

  // Health Inspection - show first inspection chronologically
  const healthEvidence = (restaurant.evidence as any)?.health_inspection;
  const health = healthEvidence?.inspections;
  const healthIsPredecessor = isPredecessorHealthEvidence(healthEvidence);
  if (!healthIsPredecessor && health && Array.isArray(health) && health.length > 0) {
    const sortedHealth = [...health].sort((a: any, b: any) => {
      const dateA = new Date(a.inspection_date || a.date || 0).getTime();
      const dateB = new Date(b.inspection_date || b.date || 0).getTime();
      return dateA - dateB;
    });
    const firstInspection = sortedHealth[0];
    const inspectionDate = firstInspection.inspection_date || firstInspection.date;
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
  const hasListing = !!(gmaps?.place_id || gmaps?.cid || gmaps?.google_maps_url || gmaps?.url);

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

  const healthInspections = healthIsPredecessor
    ? null
    : (restaurant.evidence as any)?.health_inspection?.inspections;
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

  const pressCoverageForOpen = (restaurant.evidence as any)?.press_coverage?.articles;
  const hasPastGrandOpeningPress: boolean =
    Array.isArray(pressCoverageForOpen) &&
    pressCoverageForOpen.some((a: any) => {
      const text = `${a?.title ?? ""} ${a?.concept_summary ?? ""}`.toLowerCase();
      const mentionsOpening = /\b(now open|grand opening|just opened|recently opened|opens? today)\b/.test(
        text,
      );
      const dateStr = a?.published_date;
      const dateOk = dateStr ? new Date(dateStr).getTime() <= now : false;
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
      detailBits.push(`★ ${rating}${reviewCount ? ` (${reviewCount} reviews)` : ''}`);
    } else if (reviewCount) {
      detailBits.push(`${reviewCount} reviews`);
    }
    if (gmapsStatus && gmapsStatus !== "OPERATIONAL") {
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

  // Estimated Opening - only if exists
  if (restaurant.estimated_opening_start || restaurant.estimated_opening_end) {
    const openingDate = restaurant.estimated_opening_start || restaurant.estimated_opening_end;
    const openingTs = new Date(openingDate!).getTime();

    let dateDisplay = formatTimelineDate(openingDate!);
    if (restaurant.estimated_opening_start && restaurant.estimated_opening_end &&
        restaurant.estimated_opening_start !== restaurant.estimated_opening_end) {
      dateDisplay = `${formatTimelineDate(restaurant.estimated_opening_start)} - ${formatTimelineDate(restaurant.estimated_opening_end)}`;
    }

    // opening_estimate_method values look like "review_based", "permit_based",
    // "filing_based" — strip the redundant "_based" suffix before formatting
    // so we don't render "Based on review based".
    const methodLabel = restaurant.opening_estimate_method
      ? restaurant.opening_estimate_method
          .replace(/[_-]?based$/i, "")
          .replace(/[_-]/g, " ")
          .trim()
      : null;
    events.push({
      id: "opening",
      label: "Est. Opening",
      date: dateDisplay,
      detail: methodLabel ? `Based on ${methodLabel}` : undefined,
      icon: Calendar,
      status: openingTs <= now ? "completed" : "upcoming",
    });
  } else if (restaurant.location_start_date) {
    const openingTs = new Date(restaurant.location_start_date).getTime();
    events.push({
      id: "opening",
      label: "Intended Opening",
      date: formatTimelineDate(restaurant.location_start_date),
      detail: "From registration",
      icon: Calendar,
      status: openingTs <= now ? "completed" : "upcoming",
    });
  }

  // Sort events by date (completed first, then by actual date)
  events.sort((a, b) => {
    if (a.id === "operational") return 1;
    if (b.id === "operational") return -1;

    try {
      const dateA = a.date.includes("operational") ? Infinity : new Date(a.date).getTime();
      const dateB = b.date.includes("operational") ? Infinity : new Date(b.date).getTime();
      return dateA - dateB;
    } catch {
      return 0;
    }
  });

  // Add pending next-step milestones
  const completedIds = new Set(
    events.flatMap((event) => [event.id, event.category].filter(Boolean) as string[])
  );
  let lastCompletedIndex = -1;
  for (let i = MILESTONE_SEQUENCE.length - 1; i >= 0; i--) {
    if (completedIds.has(MILESTONE_SEQUENCE[i].id)) {
      lastCompletedIndex = i;
      break;
    }
  }

  // Only add pending steps that come AFTER the last completed step
  if (lastCompletedIndex >= 0) {
    for (let i = lastCompletedIndex + 1; i < MILESTONE_SEQUENCE.length; i++) {
      const milestone = MILESTONE_SEQUENCE[i];
      if (!completedIds.has(milestone.id)) {
        events.push({
          id: milestone.id,
          label: milestone.label,
          date: "",
          icon: milestone.icon,
          status: "pending",
        });
      }
    }
  }

  return events;
}

function relevanceBadgeClass(relevance: EvidenceRelevance): string {
  if (relevance.tone === "strong") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (relevance.tone === "weak") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-sky-200 bg-sky-50 text-sky-700";
}

function TimelineDetailDisclosure({ items }: { items: TimelineDetailItem[] }) {
  if (items.length === 0) return null;

  return (
    <details className="group mt-2 rounded-md border border-slate-200 bg-slate-50/70">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:bg-white/70 [&::-webkit-details-marker]:hidden">
        <span>
          {items.length} {items.length === 1 ? "record" : "records"}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-2 border-t border-slate-200 px-2.5 py-2">
        {items.map((item) => (
          <div key={item.id} className="rounded-md bg-white px-2.5 py-2 ring-1 ring-inset ring-slate-200">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {item.title}
                </p>
                {item.meta.length > 0 && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                    {item.meta.join(" · ")}
                  </p>
                )}
              </div>
              {item.date && (
                <span className="shrink-0 text-[11px] text-slate-400">{item.date}</span>
              )}
            </div>
            {item.relevance && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    "inline-flex max-w-full items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                    relevanceBadgeClass(item.relevance)
                  )}
                >
                  {item.relevance.label}
                </span>
                <span className="min-w-0 flex-1 text-[10px] leading-relaxed text-slate-500">
                  {item.relevance.description}
                </span>
              </div>
            )}
            {item.description && (
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-700">
                {item.description}
              </p>
            )}
            {item.href && (
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition-colors hover:text-slate-900"
              >
                <ExternalLink className="h-3 w-3" />
                Source record
              </a>
            )}
          </div>
        ))}
      </div>
    </details>
  );
}

export function RestaurantTimeline({ restaurant, className }: RestaurantTimelineProps) {
  const events = getTimelineEvents(restaurant);

  if (events.length === 0) {
    return (
      <div className={cn("text-sm text-gray-400 italic py-4 text-center", className)}>
        No timeline events available yet
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {/* Timeline connector line */}
      {events.length > 1 && (
        <div className="absolute left-4 top-6 bottom-6 w-0.5 bg-gray-200" />
      )}

      <div className="space-y-4">
        {events.map((event) => {
          const Icon = event.icon;
          const statusColors = {
            completed: {
              border: "border-emerald-500",
              icon: "text-emerald-500",
              text: "text-gray-900",
              dateText: "text-emerald-600",
              detailText: "text-gray-500",
              bg: "bg-white",
            },
            recent: {
              border: "border-blue-500",
              icon: "text-blue-500",
              text: "text-gray-900",
              dateText: "text-blue-600",
              detailText: "text-gray-500",
              bg: "bg-white",
            },
            upcoming: {
              border: "border-amber-500",
              icon: "text-amber-500",
              text: "text-gray-700",
              dateText: "text-amber-600",
              detailText: "text-gray-400",
              bg: "bg-white",
            },
            pending: {
              border: "border-gray-300 border-dashed",
              icon: "text-gray-300",
              text: "text-gray-400",
              dateText: "text-gray-300",
              detailText: "text-gray-300",
              bg: "bg-gray-50",
            },
          };
          const colors = statusColors[event.status];

          const content = (
            <>
              {/* Icon circle */}
              <div
                className={cn(
                  "relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2",
                  colors.border,
                  colors.bg
                )}
              >
                <Icon className={cn("w-4 h-4", colors.icon)} />
              </div>

              {/* Content */}
              <div className="flex-1 pt-0.5 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className={cn("font-medium text-sm", colors.text)}>
                      {event.label}
                    </span>
                    {(event.relevance || event.detail) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                        {event.relevance && (
                          <span
                            className={cn(
                              "inline-flex max-w-full items-center rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                              relevanceBadgeClass(event.relevance)
                            )}
                          >
                            {event.relevance.label}
                          </span>
                        )}
                        {event.detail && (
                          <span className={cn("min-w-0 text-xs line-clamp-2", colors.detailText)}>
                            {event.detail}
                          </span>
                        )}
                      </div>
                    )}
                    {event.relevance?.description && (
                      <p className={cn("mt-1 text-[11px] leading-relaxed line-clamp-2", colors.detailText)}>
                        {event.relevance.description}
                      </p>
                    )}
                    {event.detailItems && <TimelineDetailDisclosure items={event.detailItems} />}
                  </div>
                  {event.date && (
                    <span className={cn("text-sm whitespace-nowrap", colors.dateText)}>
                      {event.date}
                    </span>
                  )}
                </div>
              </div>
            </>
          );

          return event.href ? (
            <a
              key={event.id}
              href={event.href}
              target="_blank"
              rel="noopener noreferrer"
              className="relative flex items-start gap-4 -mx-1 px-1 rounded-md transition-colors hover:bg-slate-50"
            >
              {content}
            </a>
          ) : (
            <div key={event.id} className="relative flex items-start gap-4">
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Compact horizontal timeline for cards
interface RestaurantTimelineCompactProps {
  restaurant: Restaurant;
  className?: string;
}

export function RestaurantTimelineCompact({
  restaurant,
  className,
}: RestaurantTimelineCompactProps) {
  const events = getTimelineEvents(restaurant).filter(
    (e) => e.status !== "pending"
  );

  if (events.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {events.slice(0, 4).map((event, index) => {
        const Icon = event.icon;
        const isLast = index === Math.min(events.length, 4) - 1;

        return (
          <div key={event.id} className="flex items-center">
            <div
              className={cn(
                "flex items-center justify-center w-5 h-5 rounded-full",
                event.status === "completed" && "bg-emerald-100",
                event.status === "recent" && "bg-blue-100",
                event.status === "upcoming" && "bg-amber-100"
              )}
              title={`${event.label}: ${event.date}${event.detail ? ` - ${event.detail}` : ""}`}
            >
              <Icon
                className={cn(
                  "w-3 h-3",
                  event.status === "completed" && "text-emerald-600",
                  event.status === "recent" && "text-blue-600",
                  event.status === "upcoming" && "text-amber-600"
                )}
              />
            </div>
            {!isLast && (
              <div
                className={cn(
                  "w-3 h-0.5",
                  event.status === "completed" ? "bg-emerald-300" :
                  event.status === "recent" ? "bg-blue-300" : "bg-gray-200"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
