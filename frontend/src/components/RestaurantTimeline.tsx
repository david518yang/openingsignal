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
} from "lucide-react";

interface TimelineEvent {
  id: string;
  label: string;
  date: string;
  detail?: string;
  icon: React.ComponentType<{ className?: string }>;
  status: "completed" | "upcoming" | "recent" | "pending";
  href?: string;
}

interface RestaurantTimelineProps {
  restaurant: Restaurant;
  className?: string;
}

type EvidenceRecord = Record<string, unknown>;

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
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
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

  // Building Permits - only if date exists
  const permits = (restaurant.evidence as any)?.building_permits;
  if (restaurant.latest_permit_date || (permits && permits.length > 0)) {
    const permitDate = restaurant.latest_permit_date || permits?.[0]?.permit_issue_date || permits?.[0]?.issue_date;
    const permitType = restaurant.latest_permit_type || permits?.[0]?.permit_type;

    if (permitDate) {
      const permitTs = new Date(permitDate).getTime();
      const isRecent = (now - permitTs) < (90 * 24 * 60 * 60 * 1000);

      events.push({
        id: "permit",
        label: permitType ? `Permit: ${permitType}` : "Building Permit",
        date: formatTimelineDate(permitDate),
        detail: permits?.length > 1 ? `${permits.length} permits total` : undefined,
        icon: HardHat,
        status: permitTs <= now ? (isRecent ? "recent" : "completed") : "upcoming",
      });
    }
  }

  // ABC License - only if exists
  const abc = (restaurant.evidence as any)?.abc_licenses ?? restaurant.alcohol_license_details;
  if (abc && Array.isArray(abc) && abc.length > 0) {
    const license = abc[0];
    const licenseDate = license.issue_date || license.issued_date;
    const licenseStatus = license.status || license.license_status;

    if (licenseDate) {
      events.push({
        id: "alcohol",
        label: "Alcohol License",
        date: formatTimelineDate(licenseDate),
        detail: licenseStatus ? `Status: ${licenseStatus}` : undefined,
        icon: Wine,
        status: licenseStatus?.toLowerCase().includes("active") ? "completed" : "upcoming",
      });
    } else if (licenseStatus?.toLowerCase().includes("active")) {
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
      (Array.isArray(bizLic.licenses) && bizLic.licenses[0]?.issue_date);
    const bizStatus: string | undefined =
      typeof bizLic.status === "string" ? bizLic.status : undefined;
    const bizType: string | undefined =
      bizLic.license_type || bizLic.naics_description;
    const detailParts: string[] = [];
    if (bizLic.license_number) detailParts.push(`#${bizLic.license_number}`);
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
  const health = (restaurant.evidence as any)?.health_inspection?.inspections;
  if (health && Array.isArray(health) && health.length > 0) {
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

  // Google Maps Listing — completed only when the listing belongs to this lead.
  // Serper-sourced records have found=true + cid but no business_status,
  // so keying on business_status alone drops most valid matches. Treat the
  // listing as a completed milestone only when it isn't flagged as a
  // predecessor, mismatch, host venue, or closed tenant.
  const gmaps = firstRecord(evidence?.google_maps);
  const gmapsStatus = typeof gmaps?.business_status === "string"
    ? gmaps.business_status.toUpperCase()
    : undefined;
  const hasListing = !!(gmaps?.place_id || gmaps?.cid || gmaps?.google_maps_url || gmaps?.url);
  if (
    isOfficialGoogleMapsRolloutEvidence(gmaps)
    && hasListing
  ) {
    const rawReviewCount = gmaps.user_rating_count ?? gmaps.review_count;
    const reviewCount =
      typeof rawReviewCount === "number" || typeof rawReviewCount === "string"
        ? rawReviewCount
        : null;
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
    const firstReview =
      typeof gmaps.first_review_date === "string"
        ? gmaps.first_review_date
        : typeof gmaps.earliest_review_date === "string"
          ? gmaps.earliest_review_date
          : null;
    events.push({
      id: "operational",
      label: gmapsStatus === "OPERATIONAL" || !gmapsStatus ? "Now Open" : "Listed on Google Maps",
      date: firstReview ? formatTimelineDate(firstReview) : "Currently operational",
      detail: detailBits.length ? detailBits.join(" · ") : undefined,
      icon: Store,
      status: "completed",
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
  const completedIds = new Set(events.map((e) => e.id));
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
                    {event.detail && (
                      <p className={cn("text-xs mt-0.5 line-clamp-2", colors.detailText)}>
                        {event.detail}
                      </p>
                    )}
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
