"use client";

import { useState } from "react";
import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { RestaurantEmails } from "../RestaurantEmails";
import { normalizeEmails } from "@/lib/restaurant-contacts";
import {
  formatDate,
  formatSnakeCaseLabel,
  getCaseTypeLabel,
  getCaseDeterminationStyle,
  getSourceIconAndDomain,
} from "./helpers";
import {
  FileText,
  Gavel,
  HardHat,
  Wine,
  HeartPulse,
  Store,
  Search,
  ExternalLink,
  Phone,
  Building2,
  Globe2,
  ScrollText,
  Instagram,
  Globe,
  Link,
  Camera,
  CheckCircle,
} from "lucide-react";

interface EvidenceFeedProps {
  restaurant: Restaurant;
}

interface EvidenceCard {
  type: string;
  date: string | null; // ISO or parseable date for sorting
  sortOrder: number; // secondary sort for same date
  render: () => React.ReactNode;
}

const typeAccentColors: Record<string, string> = {
  ca_sos: "border-l-blue-400",
  abc_license: "border-l-amber-400",
  building_permit: "border-l-sky-400",
  health_inspection: "border-l-rose-400",
  cub_entitlement: "border-l-violet-400",
  business_license: "border-l-teal-400",
  google_maps: "border-l-green-400",
  web_research: "border-l-orange-400",
  restaurant_info: "border-l-slate-400",
  fbn_filing: "border-l-indigo-400",
  instagram: "border-l-pink-400",
  instagram_analysis: "border-l-fuchsia-400",
  website: "border-l-cyan-400",
  web_presence: "border-l-emerald-400",
};

type CanonicalEvidenceSource = Record<string, unknown> | null;

interface NormalizedWebResearchSignal {
  title: string;
  url?: string;
  outlet?: string;
  snippet?: string;
  sourceType?: string;
  relevanceScore?: number;
}

interface NormalizedWebResearch {
  summary?: string;
  openingDateText?: string;
  openingDateMeta?: string;
  sourcesAnalyzed?: number;
  website?: string | null;
  socialMediaPages: Array<{ platform: string; url: string; handle?: string }>;
  deliveryApps: Array<{ platform: string; url: string }>;
  sources: NormalizedWebResearchSignal[];
}

const toStringValue = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const normalizeUrl = (value: unknown): string | null => {
  const raw = toStringValue(value);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
};

function normalizeOpeningDate(rawDate: unknown): {
  text: string | null;
  meta: string | null;
} {
  if (!rawDate || typeof rawDate !== "object") {
    return { text: null, meta: null };
  }

  const payload = rawDate as Record<string, unknown>;
  const exactDate = toStringValue(payload.exact_date);
  if (exactDate) {
    return {
      text: formatDate(exactDate),
      meta: [toStringValue(payload.date_type), toStringValue(payload.confidence)]
        .filter(Boolean)
        .join(" • "),
    };
  }

  const startDate = formatDate(toStringValue(payload.date_range_start));
  const endDate = formatDate(toStringValue(payload.date_range_end));
  if (startDate && endDate) {
    return {
      text: `${startDate} - ${endDate}`,
      meta: [toStringValue(payload.date_type), toStringValue(payload.confidence)]
        .filter(Boolean)
        .join(" • "),
    };
  }

  return {
    text: startDate || endDate,
    meta: [toStringValue(payload.date_type), toStringValue(payload.confidence)]
      .filter(Boolean)
      .join(" • "),
  };
}

function normalizeNumber(value: unknown): number | undefined {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function normalizePlatform(value: unknown): string {
  return toStringValue(value)?.toLowerCase() ?? "source";
}

function normalizeSourceType(value: unknown): string | undefined {
  const sourceType = toStringValue(value);
  if (!sourceType) return undefined;
  if (/restaurant\s*finder/i.test(sourceType)) return "OpeningSignal";
  return formatSnakeCaseLabel(sourceType) || sourceType;
}

function domainFromUrl(value: string): string | null {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function extractSocialHandle(platform: string, rawUrl: string): string | undefined {
  const platformKey = platform.toLowerCase();
  try {
    const parsed = new URL(rawUrl);
    const candidateSegments = parsed.pathname
      .split("/")
      .map((segment) => segment.trim())
      .filter(Boolean)
      .map((segment) => segment.replace(/^@/, ""));

    const blockedInstagramSegments = new Set([
      "p",
      "reels",
      "reel",
      "stories",
      "explore",
      "tv",
      "share",
    ]);

    if (platformKey.includes("instagram") && candidateSegments.length > 0) {
      const first = candidateSegments[0].toLowerCase();
      if (blockedInstagramSegments.has(first)) {
        return undefined;
      }
      return candidateSegments[0] || undefined;
    }

    const firstSegment = candidateSegments[0];
    if (firstSegment) {
      return firstSegment;
    }

    const handleFromQuery =
      parsed.searchParams.get("user") ||
      parsed.searchParams.get("username") ||
      parsed.searchParams.get("handle");
    if (handleFromQuery) {
      return handleFromQuery.replace(/^@/, "");
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function normalizeSourceDisplay(platform: string): string {
  return formatSnakeCaseLabel(platform) || platform;
}

function formatSocialLabel(platform: string, handle: string | undefined): string {
  const normalized = platform.toLowerCase();
  if (!handle) {
    return `${normalizeSourceDisplay(platform)} Profile`;
  }

  if (normalized.includes("instagram")) {
    return `@${handle}`;
  }

  if (normalized.includes("facebook")) {
    return handle;
  }

  return `${normalizeSourceDisplay(platform)} @${handle}`;
}

function formatRelevanceScore(score: number | undefined): string | undefined {
  if (score === undefined) return undefined;
  const percent = score <= 1 ? score * 100 : score;
  return `relevance ${Math.round(percent)}%`;
}

interface SourceDomainGroup {
  domain: string;
  sources: NormalizedWebResearchSignal[];
}

function getSourceDomainGroups(sources: NormalizedWebResearchSignal[]): SourceDomainGroup[] {
  const map = new Map<string, SourceDomainGroup>();
  for (const source of sources) {
    const domain = source.url
      ? domainFromUrl(source.url) || "web source"
      : source.sourceType || "web source";
    const key = domain.toLowerCase();
    if (map.has(key)) {
      map.get(key)!.sources.push(source);
    } else {
      map.set(key, { domain, sources: [source] });
    }
  }
  return Array.from(map.values());
}

function normalizeWebResearchPayload(raw: unknown): NormalizedWebResearch {
  if (!raw || typeof raw !== "object") {
    return {
      socialMediaPages: [],
      deliveryApps: [],
      sources: [],
    };
  }

  const payload = raw as CanonicalEvidenceSource as Record<string, unknown>;

  const summary = toStringValue(payload.summary);
  const opening = normalizeOpeningDate(payload.opening_date);

  const ownWebsite = normalizeUrl(
    payload.own_website ??
      payload.website ??
      payload.website_url ??
      (payload.official_website as Record<string, unknown>)?.url
  );

  const socialFromWebPresence: Array<{
    platform: string;
    url: string;
    handle?: string;
  }> = [];
  if (payload.social_media && typeof payload.social_media === "object") {
    for (const [platformRaw, platformValue] of Object.entries(
      payload.social_media as Record<string, unknown>
    )) {
      const normalizedPlatform = normalizeUrl(
        typeof platformValue === "string"
          ? platformValue
          : (platformValue as Record<string, unknown>)?.url
      );
      const url = normalizedPlatform;
      if (url) {
        socialFromWebPresence.push({
          platform: platformRaw,
          url,
          handle: extractSocialHandle(platformRaw, url),
        });
      }
    }
  }

  const socialFromResearch: Array<{ platform: string; url: string; handle?: string }> = [];
  if (Array.isArray(payload.social_media_pages)) {
    for (const entry of payload.social_media_pages as unknown[]) {
      if (!entry || typeof entry !== "object") continue;
      const platform = normalizePlatform((entry as Record<string, unknown>).platform);
      const rawUrlValue = toStringValue((entry as Record<string, unknown>).url);
      if (!rawUrlValue || !rawUrlValue.includes(".")) continue;
      const url = normalizeUrl(rawUrlValue);
      if (!url) continue;

      socialFromResearch.push({
        platform,
        url,
        handle: extractSocialHandle(platform, url),
      });
    }
  }

  const socialMediaPages = [...socialFromResearch, ...socialFromWebPresence].filter(
    (item, index, all) =>
      index ===
      all.findIndex(
        (other) =>
          other.url === item.url &&
          other.platform.toLowerCase() === item.platform.toLowerCase()
      )
  );

  const deliveryFromResearch: Array<{ platform: string; url: string }> = Array.isArray(
    payload.delivery_apps
  )
    ? (payload.delivery_apps as unknown[])
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const platform = normalizePlatform((entry as Record<string, unknown>).platform);
          const url = normalizeUrl((entry as Record<string, unknown>).url);
          if (!url) return null;
          return { platform, url };
        })
        .filter((entry): entry is { platform: string; url: string } =>
          Boolean(entry)
        )
    : [];

  const deliveryFromWebPresence: Array<{ platform: string; url: string }> =
    Array.isArray(payload.delivery_apps)
      ? (payload.delivery_apps as unknown[])
          .map((entry) => {
            if (!entry || typeof entry !== "object") return null;
            const platform = normalizePlatform((entry as Record<string, unknown>).platform);
            const url = normalizeUrl((entry as Record<string, unknown>).url);
            if (!url) return null;
            return { platform, url };
          })
          .filter((entry): entry is { platform: string; url: string } =>
            Boolean(entry)
          )
      : [];

  const deliveryApps = [...deliveryFromResearch, ...deliveryFromWebPresence].filter(
    (item, index, all) =>
      index ===
      all.findIndex(
        (other) =>
          other.url === item.url &&
          other.platform.toLowerCase() === item.platform.toLowerCase()
      )
  );

  const sourceRows = Array.isArray(payload.sources)
    ? (payload.sources as unknown[])
    : Array.isArray(payload.signals)
      ? (payload.signals as unknown[])
      : [];

  const newsArticles: Array<NormalizedWebResearchSignal> = [];
  if (Array.isArray(payload.news_articles)) {
    for (const entry of payload.news_articles as unknown[]) {
      if (!entry || typeof entry !== "object") continue;
      const title =
        toStringValue((entry as Record<string, unknown>).title) ||
        toStringValue((entry as Record<string, unknown>).headline);
      if (!title) continue;
      const url = normalizeUrl((entry as Record<string, unknown>).url);
      newsArticles.push({
        title,
        url: url ?? undefined,
        outlet: toStringValue((entry as Record<string, unknown>).outlet) ?? undefined,
        snippet: toStringValue((entry as Record<string, unknown>).snippet) ?? undefined,
        sourceType: "News",
      });
    }
  }

  const mappedSources = (Array.isArray(sourceRows) ? sourceRows : [])
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const title =
        toStringValue((entry as Record<string, unknown>).title) ||
        toStringValue((entry as Record<string, unknown>).headline) ||
        toStringValue((entry as Record<string, unknown>).name);
      if (!title) return null;
      const url = normalizeUrl((entry as Record<string, unknown>).url);
      const sourceType =
        normalizeSourceType(
          (entry as Record<string, unknown>).source_type ??
            (entry as Record<string, unknown>).sourceType
        ) ?? "Signal";
      const relevance = normalizeNumber(
        (entry as Record<string, unknown>).relevance_score ??
          (entry as Record<string, unknown>).relevanceScore
      );
      return {
        title,
        url: url ?? undefined,
        sourceType,
        relevanceScore: relevance,
        outlet: toStringValue((entry as Record<string, unknown>).outlet),
        snippet: toStringValue((entry as Record<string, unknown>).snippet),
      } as NormalizedWebResearchSignal;
    })
    .filter((entry): entry is NormalizedWebResearchSignal => Boolean(entry));

  return {
    summary: summary ?? undefined,
    openingDateText: opening.text ?? undefined,
    openingDateMeta: opening.meta ?? undefined,
    sourcesAnalyzed: normalizeNumber(payload.sources_analyzed),
    website: ownWebsite,
    socialMediaPages,
    deliveryApps,
    sources: [...mappedSources, ...newsArticles],
  };
}

function CardHeader({
  icon: Icon,
  title,
  date,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  date?: string | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <div className="flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 text-gray-500" />
        <span className="text-xs font-semibold text-gray-800">{title}</span>
      </div>
      {date && (
        <span className="text-[11px] text-gray-400 whitespace-nowrap">
          {formatDate(date)}
        </span>
      )}
    </div>
  );
}

function StatusBadge({
  status,
  positiveValues = [],
  warningValues = [],
}: {
  status: string;
  positiveValues?: string[];
  warningValues?: string[];
}) {
  const lower = status.toLowerCase();
  const isPositive = positiveValues.some((v) => lower.includes(v));
  const isWarning = warningValues.some((v) => lower.includes(v));
  return (
    <span
      className={cn(
        "inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border",
        isPositive
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : isWarning
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : "bg-gray-100 text-gray-700 border-gray-200"
      )}
    >
      {status}
    </span>
  );
}

function ExpandableDescription({ text }: { text: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const maxChars = 120;
  const needsTruncation = text.length > maxChars;

  return (
    <p className="text-[11px] text-gray-600 mt-1">
      {isExpanded ? text : needsTruncation ? text.slice(0, maxChars) : text}
      {needsTruncation && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-blue-500 hover:text-blue-600 ml-0.5"
        >
          {isExpanded ? " less" : "...more"}
        </button>
      )}
    </p>
  );
}

export function buildEvidenceFeed(restaurant: Restaurant): EvidenceCard[] {
  const evidence = restaurant.evidence as any;
  const cards: EvidenceCard[] = [];

  // --- CA SOS ---
  const evidenceSos = evidence?.ca_sos;
  const sosFilingDate = evidenceSos?.initial_filing_date;
  const sosStatus = evidenceSos?.status;
  const entityName =
    restaurant.business_entity_name ??
    restaurant.llc_name ??
    evidenceSos?.entity_name;

  if (sosFilingDate || sosStatus || entityName) {
    cards.push({
      type: "ca_sos",
      date: sosFilingDate || null,
      sortOrder: 0,
      render: () => (
        <div key="ca_sos">
          <CardHeader icon={FileText} title="CA SOS Filing" date={sosFilingDate} />
          {entityName && (
            <p className="text-sm font-medium text-gray-900 mb-1">
              {entityName}
            </p>
          )}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {sosStatus && (
              <StatusBadge
                status={sosStatus}
                positiveValues={["active"]}
                warningValues={["suspended", "dissolved"]}
              />
            )}
            {evidenceSos?.filing_date && evidenceSos.filing_date !== sosFilingDate && (
              <span className="text-gray-500">
                Filed: {formatDate(evidenceSos.filing_date)}
              </span>
            )}
          </div>
          {typeof evidenceSos?.principal_address === "string" && evidenceSos.principal_address && (
            <p className="text-[11px] text-gray-500 mt-1">
              {evidenceSos.principal_address}
            </p>
          )}
          {typeof evidenceSos?.filing_agent === "string" &&
            evidenceSos.filing_agent !== "Good" && (
              <p className="text-[11px] text-gray-500 mt-0.5">
                Filing Agent: {evidenceSos.filing_agent}
              </p>
            )}
        </div>
      ),
    });
  }

  // --- ABC Licenses ---
  const abcLicenses: any[] = Array.isArray(evidence?.abc_licenses)
    ? evidence.abc_licenses
    : Array.isArray(restaurant.alcohol_license_details)
      ? restaurant.alcohol_license_details
      : [];

  abcLicenses.slice(0, 3).forEach((lic: any, idx: number) => {
    const licenseNum = lic.license_number || lic.license_no || lic.number;
    const licenseType = lic.type || lic.license_type;
    const licenseStatus = lic.status || lic.license_status;
    const filedDate = lic.filed_date || lic.file_date || lic.filing_date;
    const issueDate = lic.issue_date || lic.issued_date;
    const decisionDate = lic.status_date || lic.decision_date;
    const bestDate = filedDate || issueDate || decisionDate;

    cards.push({
      type: "abc_license",
      date: bestDate || null,
      sortOrder: idx,
      render: () => (
        <div key={`abc-${idx}`}>
          <CardHeader icon={Wine} title="ABC License" date={bestDate} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {licenseNum && (
              <span className="text-gray-900 font-medium font-mono">
                {licenseNum}
              </span>
            )}
            {licenseType && (
              <span className="text-gray-600">Type {licenseType}</span>
            )}
            {licenseStatus && (
              <StatusBadge
                status={licenseStatus}
                positiveValues={["active"]}
                warningValues={["pending"]}
              />
            )}
          </div>
          {issueDate && filedDate && (
            <p className="text-[11px] text-gray-500 mt-1">
              Issued: {formatDate(issueDate)}
            </p>
          )}
        </div>
      ),
    });
  });

  // --- Building Permits ---
  const buildingPermits: any[] = Array.isArray(evidence?.building_permits)
    ? evidence.building_permits
    : [];

  buildingPermits.slice(0, 5).forEach((p: any, idx: number) => {
    const permitNum = p.permit_number || p.number || "Permit";
    const status = p.permit_status || p.status || p.status_desc;
    const permitType = p.type || p.permit_type;
    const workDesc = p.work_description || p.description || p.work_desc;
    const issueDate =
      p.permit_issue_date || p.issue_date || p.date || p.issued_at || p.issueDate;
    const valuation = p.valuation;

    cards.push({
      type: "building_permit",
      date: issueDate || null,
      sortOrder: idx,
      render: () => (
        <div key={`permit-${idx}`}>
          <CardHeader icon={HardHat} title="Building Permit" date={issueDate} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <span className="text-gray-900 font-medium font-mono">
              {permitNum}
            </span>
            {status && (
              <StatusBadge
                status={status}
                positiveValues={["issued", "completed", "finaled"]}
                warningValues={["pending", "plan check"]}
              />
            )}
            {permitType && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium border bg-gray-100 text-gray-600 border-gray-200">
                {permitType}
              </span>
            )}
            {valuation != null && valuation > 0 && (
              <span className="text-gray-500">
                ${Number(valuation).toLocaleString()}
              </span>
            )}
          </div>
          {workDesc && <ExpandableDescription text={workDesc} />}
        </div>
      ),
    });
  });

  // --- Health Inspection ---
  const health = evidence?.health_inspection?.inspections;
  const healthLastScore = evidence?.health_inspection?.last_score;
  if (health && Array.isArray(health) && health.length > 0) {
    const sortedHealth = [...health].sort((a: any, b: any) => {
      const dateA = new Date(a.inspection_date || a.date || 0).getTime();
      const dateB = new Date(b.inspection_date || b.date || 0).getTime();
      return dateB - dateA; // newest first
    });

    sortedHealth.slice(0, 3).forEach((inspection: any, idx: number) => {
      const inspectionDate =
        inspection.inspection_date || inspection.date;
      const grade = inspection.grade || inspection.result;
      const score =
        inspection.score ?? inspection.inspection_score ?? (idx === 0 ? healthLastScore : undefined);
      const numericScore = typeof score === "number" ? score : typeof score === "string" ? Number(score) : undefined;
      const validScore = numericScore !== undefined && Number.isFinite(numericScore) ? numericScore : undefined;

      cards.push({
        type: "health_inspection",
        date: inspectionDate || null,
        sortOrder: idx,
        render: () => (
          <div key={`health-${idx}`}>
            <CardHeader
              icon={HeartPulse}
              title="Health Inspection"
              date={inspectionDate}
            />
            <div className="flex items-center gap-2 text-xs">
              {grade && (
                <span
                  className={cn(
                    "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                    grade === "A"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : grade === "B"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-gray-100 text-gray-700 border-gray-200"
                  )}
                >
                  Grade: {grade}
                </span>
              )}
              {validScore !== undefined && (
                <span className="text-gray-600">Score: {validScore}</span>
              )}
            </div>
          </div>
        ),
      });
    });
  }

  // --- CUB/Zoning Entitlement ---
  const cubEntitlement = evidence?.cub_entitlement;
  if (cubEntitlement) {
    cards.push({
      type: "cub_entitlement",
      date: cubEntitlement.filing_date || null,
      sortOrder: 0,
      render: () => (
        <div key="cub">
          <CardHeader
            icon={Gavel}
            title="Zoning / Entitlement"
            date={cubEntitlement.filing_date}
          />
          <div className="flex items-center gap-2 flex-wrap text-xs mb-1">
            {cubEntitlement.case_number && (
              <span className="text-gray-900 font-medium font-mono">
                {cubEntitlement.case_number}
              </span>
            )}
            {cubEntitlement.case_type && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-100 text-violet-700 border border-violet-200">
                {cubEntitlement.case_type}
              </span>
            )}
            {cubEntitlement.case_determination ? (
              <span
                className={cn(
                  "inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border",
                  getCaseDeterminationStyle(cubEntitlement.case_determination).bg,
                  getCaseDeterminationStyle(cubEntitlement.case_determination)
                    .text,
                  getCaseDeterminationStyle(cubEntitlement.case_determination)
                    .border
                )}
              >
                {cubEntitlement.case_determination}
              </span>
            ) : (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
                Pending
              </span>
            )}
          </div>
          {cubEntitlement.case_type && (
            <p className="text-[11px] text-gray-600">
              {getCaseTypeLabel(cubEntitlement.case_type)}
            </p>
          )}
          {cubEntitlement.short_description && (
            <ExpandableDescription text={cubEntitlement.short_description} />
          )}
        </div>
      ),
    });
  }

  // --- Business License ---
  if (evidence?.business_license) {
    const bl = evidence.business_license;
    const laCityData = bl.la_city_data ?? bl;
    const naicsDesc = laCityData?.naics_description ?? laCityData?.naics_code_description ?? bl.naics_description;
    const ownerName = laCityData?.owner_name ?? laCityData?.business_owner ?? bl.owner_name;
    const locationStartDate = laCityData?.location_start_date ?? bl.location_start_date;
    const councilDistrict = laCityData?.council_district ?? bl.council_district;
    cards.push({
      type: "business_license",
      date: locationStartDate || null,
      sortOrder: 0,
      render: () => (
        <div key="biz-lic">
          <CardHeader icon={Building2} title="Business License" date={locationStartDate} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {bl.license_number && (
              <span className="text-gray-900 font-medium font-mono">
                {bl.license_number}
              </span>
            )}
            {bl.status && (
              <StatusBadge
                status={bl.status}
                positiveValues={["active", "issued"]}
                warningValues={["intake", "pending"]}
              />
            )}
            {bl.has_alcohol !== undefined && (
              <span
                className={
                  bl.has_alcohol
                    ? "text-purple-700 font-medium"
                    : "text-gray-500"
                }
              >
                Alcohol: {bl.has_alcohol ? "Yes" : "No"}
              </span>
            )}
          </div>
          {naicsDesc && (
            <p className="text-[11px] text-gray-600 mt-1">{naicsDesc}</p>
          )}
          {ownerName && (
            <p className="text-[11px] text-gray-500 mt-0.5">Owner: {ownerName}</p>
          )}
          {councilDistrict && (
            <p className="text-[11px] text-gray-500 mt-0.5">Council District: {councilDistrict}</p>
          )}
        </div>
      ),
    });
  }

  // --- Google Maps ---
  const gmaps = evidence?.google_maps;
  const gmapsHasPlace = gmaps && gmaps.place_id;
  if (gmapsHasPlace) {
    const rawGmapsPhone = gmaps.phone_number ?? gmaps.formatted_phone_number ?? gmaps.phone;
    const gmapsPhone = typeof rawGmapsPhone === "string"
      ? rawGmapsPhone
      : rawGmapsPhone && typeof rawGmapsPhone === "object" && rawGmapsPhone.number
        ? String(rawGmapsPhone.number)
        : null;
    const gmapsWebsite = typeof (gmaps.website ?? gmaps.website_url) === "string" ? (gmaps.website ?? gmaps.website_url) : null;
    const gmapsUrl = typeof (gmaps.google_maps_url ?? gmaps.url ?? gmaps.maps_url) === "string" ? (gmaps.google_maps_url ?? gmaps.url ?? gmaps.maps_url) : null;
    const rawGmapsAddress = gmaps.address ?? gmaps.formatted_address;
    const gmapsAddress = typeof rawGmapsAddress === "string" ? rawGmapsAddress : null;
    const closedBusinesses: any[] = Array.isArray(gmaps.closed_businesses_at_address)
      ? gmaps.closed_businesses_at_address
      : [];

    cards.push({
      type: "google_maps",
      date: null,
      sortOrder: 0,
      render: () => (
        <div key="gmaps">
          <CardHeader icon={Store} title="Google Maps" />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {typeof gmaps.business_status === "string" && gmaps.business_status && (
              <StatusBadge
                status={gmaps.business_status}
                positiveValues={["operational"]}
                warningValues={["closed"]}
              />
            )}
            {(typeof gmaps.rating === "number" || typeof gmaps.rating === "string") && gmaps.rating && (
              <span className="text-gray-700">
                ★ {gmaps.rating}
                {(typeof gmaps.user_rating_count === "number" || typeof gmaps.user_rating_count === "string") && gmaps.user_rating_count && (
                  <span className="text-gray-500">
                    {" "}
                    ({gmaps.user_rating_count} reviews)
                  </span>
                )}
              </span>
            )}
          </div>
          {gmapsPhone && (
            <a
              href={`tel:${String(gmapsPhone).replace(/\D/g, "")}`}
              className="flex items-center gap-1 text-[11px] text-blue-700 hover:underline mt-1"
            >
              <Phone className="w-3 h-3" />
              {gmapsPhone}
            </a>
          )}
          {gmapsAddress && (
            <p className="text-[11px] text-gray-500 mt-0.5">{gmapsAddress}</p>
          )}
          {(gmapsWebsite || gmapsUrl) && (
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {gmapsWebsite && (
                <a
                  href={String(gmapsWebsite).startsWith("http") ? gmapsWebsite : `https://${gmapsWebsite}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                >
                  <Globe2 className="w-3 h-3" />
                  Website
                  <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                </a>
              )}
              {gmapsUrl && (
                <a
                  href={gmapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                >
                  <Store className="w-3 h-3" />
                  Google Maps
                  <ExternalLink className="w-2.5 h-2.5 opacity-75" />
                </a>
              )}
            </div>
          )}
          {closedBusinesses.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 mt-1.5">
              <span className="text-[10px] text-gray-400">Previously:</span>
              {closedBusinesses.slice(0, 3).map((biz: any, i: number) => (
                <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-gray-100 text-gray-500 border border-gray-200">
                  {biz.name || biz.business_name || "Closed business"}
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    });
  }

  // --- Web Research ---
  const normalizedWebResearch = normalizeWebResearchPayload(
    evidence?.web_research
  );

  const hasWebResearchContent =
    Boolean(normalizedWebResearch.summary) ||
    Boolean(normalizedWebResearch.website) ||
    Boolean(normalizedWebResearch.openingDateText) ||
    normalizedWebResearch.socialMediaPages.length > 0 ||
    normalizedWebResearch.deliveryApps.length > 0 ||
    normalizedWebResearch.sources.length > 0;

  if (hasWebResearchContent) {
    cards.push({
      type: "web_research",
      date: normalizedWebResearch.openingDateText ?? null,
      sortOrder: 0,
      render: () => {
        const sourceDomainGroups = getSourceDomainGroups(normalizedWebResearch.sources);
        const knownSocials = normalizedWebResearch.socialMediaPages.filter((s) => {
          const p = s.platform.toLowerCase();
          return p !== "unknown" && p !== "source" && p.length > 0;
        });
        const isSingleSocial = knownSocials.length === 1;
        const singleSocial = isSingleSocial ? knownSocials[0] : null;
        const socialHandle =
          singleSocial?.handle ??
          extractSocialHandle(singleSocial?.platform || "", singleSocial?.url || "");
        const socialDisplay = isSingleSocial && singleSocial
          ? {
              icon: getSourceIconAndDomain(singleSocial.url).icon,
              label: formatSocialLabel(singleSocial.platform, socialHandle),
            }
          : null;

        return (
          <div key="web-research" className="space-y-2">
            <CardHeader icon={Search} title="Web Research" />

            {normalizedWebResearch.summary && (
              <div className="space-y-1">
                <p className="text-xs text-gray-700 leading-relaxed">
                  {normalizedWebResearch.summary}
                </p>
                {sourceDomainGroups.length > 0 && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="inline-flex h-6 items-center text-[11px] text-gray-500 font-medium leading-none">
                      Sources:
                    </span>
                    <div className="flex flex-wrap gap-1.5 flex-1 min-w-0">
                      {sourceDomainGroups.slice(0, 6).map((group) => {
                        const primarySource = group.sources.find((source) => source.url);
                        const mainUrl = primarySource?.url ?? "#";
                        return (
                          <div
                            key={group.domain}
                            className="relative inline-block group"
                          >
                            {mainUrl === "#" ? (
                              <span className="inline-flex h-6 items-center px-2 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-medium leading-none">
                                {group.domain}
                                {group.sources.length > 1 && (
                                  <span className="ml-1 text-[9px] text-slate-400 leading-none">
                                    ({group.sources.length})
                                  </span>
                                )}
                              </span>
                            ) : (
                              <a
                                href={mainUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex h-6 items-center px-2 rounded-full bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-medium leading-none hover:bg-slate-200 transition-colors"
                              >
                                {group.domain}
                                {group.sources.length > 1 && (
                                  <span className="ml-1 text-[9px] text-slate-400 leading-none">
                                    ({group.sources.length})
                                  </span>
                                )}
                              </a>
                            )}
                            <div className="absolute left-0 top-full mt-0.5 w-80 rounded-md border border-slate-200 bg-white shadow-lg p-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-20">
                              <div className="max-h-48 overflow-y-auto space-y-0.5">
                                {group.sources.map((source) => {
                                  const sourceFooter = [
                                    source.sourceType,
                                    source.outlet,
                                    formatRelevanceScore(source.relevanceScore),
                                  ].filter(Boolean);
                                  const sourceRow = (
                                    <>
                                      <p className="font-medium text-slate-900 line-clamp-2">
                                        {source.title}
                                      </p>
                                      {source.snippet && (
                                        <p className="text-slate-500 text-[10px] mt-0.5 line-clamp-1">
                                          {source.snippet}
                                        </p>
                                      )}
                                      {sourceFooter.length > 0 && (
                                        <p className="text-slate-400 text-[10px] mt-0.5">
                                          {sourceFooter.join(" • ")}
                                        </p>
                                      )}
                                    </>
                                  );

                                  return (
                                    source.url ? (
                                      <a
                                        key={source.url ?? source.title}
                                        href={source.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block px-1.5 py-1 rounded-md text-left text-[11px] text-slate-700 hover:bg-slate-50"
                                      >
                                        {sourceRow}
                                      </a>
                                    ) : (
                                      <div
                                        key={source.title}
                                        className="px-1.5 py-1 rounded-md text-left text-[11px] text-slate-700"
                                      >
                                        {sourceRow}
                                      </div>
                                    )
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-[10px]">
              {normalizedWebResearch.openingDateText && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                  <span className="font-medium">Opening:</span>
                  <span>{normalizedWebResearch.openingDateText}</span>
                  {normalizedWebResearch.openingDateMeta && (
                    <span className="text-indigo-500">
                      {normalizedWebResearch.openingDateMeta}
                    </span>
                  )}
                </span>
              )}

            </div>

            {(normalizedWebResearch.website || isSingleSocial) && (
              <div
                className={
                  isSingleSocial && normalizedWebResearch.website
                    ? "grid grid-cols-1 md:grid-cols-2 gap-2"
                    : "block"
                }
              >
                {normalizedWebResearch.website && (
                  <a
                    href={normalizedWebResearch.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-slate-700 text-[11px] hover:border-slate-300 transition-colors w-full min-w-0"
                    title={normalizedWebResearch.website}
                  >
                    <Globe2 className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="inline-flex items-center gap-1 min-w-0 w-full">
                      <span className="font-medium text-slate-700 truncate">
                        {normalizedWebResearch.website.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
                      </span>
                      <ExternalLink className="w-3 h-3 opacity-75 flex-shrink-0" />
                    </span>
                  </a>
                )}

                {socialDisplay && singleSocial && (
                  <a
                    href={singleSocial.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-col items-start gap-1 px-2.5 py-1.5 rounded-md bg-sky-50 border border-sky-100 text-[11px] text-sky-700 hover:bg-sky-100 transition-colors w-full"
                  >
                    <span className="inline-flex items-center gap-1">
                      {socialDisplay.icon && (
                        <img
                          src={socialDisplay.icon}
                          alt=""
                          className="w-3 h-3 object-contain"
                        />
                      )}
                      <span className="font-semibold">{socialDisplay.label}</span>
                    </span>
                  </a>
                )}
              </div>
            )}

            {normalizedWebResearch.socialMediaPages.length > 1 && (() => {
              const validSocials = normalizedWebResearch.socialMediaPages
                .filter((s) => {
                  const p = s.platform.toLowerCase();
                  return p !== "unknown" && p !== "source" && p.length > 0;
                });
              if (validSocials.length === 0) return null;
              return (
                <div>
                  <p className="text-[11px] text-gray-500 mb-1.5">Social channels</p>
                  <div className="flex flex-wrap gap-1.5">
                    {validSocials
                      .slice(0, 6)
                      .map((social, idx) => {
                        const { icon } = getSourceIconAndDomain(social.url);
                        const handle = social.handle ?? extractSocialHandle(social.platform, social.url);
                        const label = formatSocialLabel(social.platform, handle);
                        return (
                          <a
                            key={`${social.platform}-${idx}`}
                            href={social.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-sky-50 border border-sky-100 text-[11px] text-sky-700 hover:bg-sky-100 transition-colors"
                          >
                            {icon && (
                              <img
                                src={icon}
                                alt=""
                                className="w-3 h-3 object-contain"
                              />
                            )}
                            <span className="font-medium">{label}</span>
                          </a>
                        );
                      })}
                  </div>
                </div>
              );
            })()}

            {normalizedWebResearch.deliveryApps.length > 0 && (
              <div>
                <p className="text-[11px] text-gray-500 mb-1.5">Delivery</p>
                <div className="flex flex-wrap gap-1.5">
                  {normalizedWebResearch.deliveryApps.map((app, idx) => (
                    <a
                      key={`${app.platform}-${idx}`}
                      href={app.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-[11px] text-emerald-700 hover:bg-emerald-100 transition-colors"
                    >
                      <span className="font-medium">
                        {normalizeSourceDisplay(app.platform)}
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

          </div>
        );
      },
    });
  }

  // --- FBN Filing ---
  const fbnFiling = evidence?.fbn_filing;
  if (fbnFiling) {
    const fbn = fbnFiling.la_county_fbn ?? fbnFiling;
    const filingNumber = fbn.filing_number ?? fbn.fbn_number ?? fbnFiling.filing_number;
    const fbnStatus = fbn.status ?? fbnFiling.status;
    const businessName = fbn.business_name ?? fbnFiling.business_name;
    const registeredOwner = fbn.registered_owner ?? fbn.owner_name ?? fbnFiling.registered_owner;
    const filingType = fbn.filing_type ?? fbnFiling.filing_type;
    const filedDate = fbn.filed_date ?? fbn.filing_date ?? fbnFiling.filed_date ?? fbnFiling.filing_date;

    cards.push({
      type: "fbn_filing",
      date: filedDate || null,
      sortOrder: 0,
      render: () => (
        <div key="fbn-filing">
          <CardHeader icon={ScrollText} title="FBN Filing" date={filedDate} />
          {businessName && (
            <p className="text-sm font-medium text-gray-900 mb-1">{businessName}</p>
          )}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {filingNumber && (
              <span className="text-gray-900 font-medium font-mono">{filingNumber}</span>
            )}
            {fbnStatus && (
              <StatusBadge
                status={fbnStatus}
                positiveValues={["active", "filed"]}
                warningValues={["expired", "abandoned"]}
              />
            )}
            {filingType && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                {filingType}
              </span>
            )}
          </div>
          {registeredOwner && (
            <p className="text-[11px] text-gray-500 mt-1">Owner: {registeredOwner}</p>
          )}
        </div>
      ),
    });
  }

  // --- Instagram ---
  const instagramEvidence = evidence?.instagram;
  if (instagramEvidence) {
    const igUrl = instagramEvidence.url;
    const igNote = instagramEvidence.note;

    if (igUrl || igNote) {
      cards.push({
        type: "instagram",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="instagram">
            <CardHeader icon={Instagram} title="Instagram" />
            {igUrl && (
              <a
                href={String(igUrl).startsWith("http") ? igUrl : `https://${igUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-pink-700 hover:underline"
              >
                <Link className="w-3 h-3" />
                <span className="truncate">{String(igUrl).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-75 flex-shrink-0" />
              </a>
            )}
            {igNote && (
              <p className="text-[11px] text-gray-600 mt-1">{igNote}</p>
            )}
          </div>
        ),
      });
    }
  }

  // --- Website ---
  const websiteEvidence = evidence?.website;
  if (websiteEvidence) {
    const siteUrl = websiteEvidence.url;

    if (siteUrl) {
      cards.push({
        type: "website",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="website">
            <CardHeader icon={Globe2} title="Website" />
            <a
              href={String(siteUrl).startsWith("http") ? siteUrl : `https://${siteUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-cyan-50 border border-cyan-200 text-cyan-800 text-[11px] hover:border-cyan-300 transition-colors"
            >
              <Globe2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate">{String(siteUrl).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span>
              <ExternalLink className="w-3 h-3 opacity-75 flex-shrink-0" />
            </a>
          </div>
        ),
      });
    }
  }

  // --- Web Presence ---
  const webPresence = evidence?.web_presence;
  if (webPresence) {
    const wpWebsiteRaw = webPresence.official_website?.url ?? webPresence.website_url ?? webPresence.website;
    const wpWebsite = typeof wpWebsiteRaw === "string" && wpWebsiteRaw.includes(".") ? wpWebsiteRaw : null;
    const wpSocialMediaRaw = webPresence.social_media && typeof webPresence.social_media === "object"
      ? webPresence.social_media
      : null;
    // Extract social accounts from either flat {instagram: {url}} or nested claude_analysis.accounts_found
    const wpSocialMedia: Record<string, { url?: string; handle?: string }> | null = (() => {
      if (!wpSocialMediaRaw) return null;
      const raw = wpSocialMediaRaw as Record<string, unknown>;
      // Check for nested claude_analysis.accounts_found structure
      const claudeAnalysis = raw.claude_analysis as Record<string, unknown> | undefined;
      const accountsFound = claudeAnalysis?.accounts_found;
      if (Array.isArray(accountsFound) && accountsFound.length > 0) {
        const result: Record<string, { url?: string; handle?: string }> = {};
        for (const acct of accountsFound as any[]) {
          if (!acct?.platform || !acct?.url) continue;
          const p = String(acct.platform).toLowerCase();
          result[p] = { url: acct.url, handle: acct.handle };
        }
        return Object.keys(result).length > 0 ? result : null;
      }
      // Flat structure: {instagram: {url: "..."}} or {instagram: "@handle"}
      const WP_SM_KEYS = new Set(["instagram", "facebook", "twitter", "x", "tiktok", "yelp", "linkedin", "youtube", "pinterest", "snapchat", "threads"]);
      // System paths that are not valid Instagram profiles
      const INSTAGRAM_SYSTEM_PATHS = new Set(["p", "reel", "reels", "stories", "explore", "accounts", "tv", "direct", "share"]);
      const flat: Record<string, { url?: string; handle?: string }> = {};
      for (const [key, val] of Object.entries(raw)) {
        const platformKey = key.toLowerCase();
        if (!WP_SM_KEYS.has(platformKey)) continue;
        const isInstagram = platformKey === "instagram";

        if (typeof val === "string" && val.trim()) {
          const trimmed = val.trim();
          if (trimmed.startsWith("http")) {
            // It's a URL — for Instagram, validate it's a real profile page
            if (isInstagram) {
              try {
                const parsed = new URL(trimmed);
                if (parsed.hostname.replace(/^www\./, "") !== "instagram.com") continue; // not instagram.com
                const firstSegment = parsed.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
                if (firstSegment && INSTAGRAM_SYSTEM_PATHS.has(firstSegment)) continue; // post/reel/explore page
                // Strip to canonical profile URL
                const handle = parsed.pathname.split("/").filter(Boolean)[0];
                flat[key] = { url: `https://www.instagram.com/${handle}/`, handle: handle ? `@${handle}` : undefined };
              } catch { continue; }
            } else {
              flat[key] = { url: trimmed };
            }
          } else {
            // It's a handle (e.g. "@handle", "@handle.ext", "handle")
            const handle = trimmed.replace(/^@/, "");
            if (!handle) continue;
            if (isInstagram) {
              flat[key] = { handle: `@${handle}`, url: `https://www.instagram.com/${handle}/` };
            } else if (trimmed.includes(".")) {
              // Looks like a domain, treat as URL
              flat[key] = { url: `https://${trimmed}` };
            }
          }
        } else if (val && typeof val === "object" && (val as any).url) {
          const entry = val as { url?: string; handle?: string };
          if (isInstagram && entry.url) {
            // Validate the stored URL is a real Instagram profile
            try {
              const parsed = new URL(entry.url.startsWith("http") ? entry.url : `https://${entry.url}`);
              if (parsed.hostname.replace(/^www\./, "") !== "instagram.com") {
                // URL is not instagram.com — fall back to handle if available
                if (entry.handle) {
                  const handle = entry.handle.replace(/^@/, "");
                  flat[key] = { handle: `@${handle}`, url: `https://www.instagram.com/${handle}/` };
                }
                continue;
              }
              const firstSegment = parsed.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
              if (firstSegment && INSTAGRAM_SYSTEM_PATHS.has(firstSegment)) {
                // It's a post/reel/explore page — if we have a handle, use it; otherwise skip
                if (entry.handle) {
                  const handle = entry.handle.replace(/^@/, "");
                  flat[key] = { handle: `@${handle}`, url: `https://www.instagram.com/${handle}/` };
                }
                continue;
              }
              // Strip to canonical profile URL
              const profileHandle = parsed.pathname.split("/").filter(Boolean)[0];
              flat[key] = { url: `https://www.instagram.com/${profileHandle}/`, handle: profileHandle ? `@${profileHandle}` : entry.handle };
            } catch { continue; }
          } else {
            flat[key] = entry;
          }
        }
      }
      return Object.keys(flat).length > 0 ? flat : null;
    })();
    const wpVerifiedSources: any[] = (Array.isArray(webPresence.verified_sources)
      ? webPresence.verified_sources
      : []).filter((src: any) => {
        if (!src || typeof src !== "object") return false;
        const title = typeof src.title === "string" ? src.title : "";
        const url = typeof src.url === "string" ? src.url : "";
        return title.length > 0 || url.length > 0;
      });
    const wpEmails: string[] = Array.isArray(webPresence.emails)
      ? webPresence.emails.filter((e: unknown) => typeof e === "string")
      : typeof webPresence.email === "string"
        ? [webPresence.email]
        : [];
    const wpSearchQuality = webPresence.search_quality_score ?? webPresence.searchQualityScore;
    const KNOWN_SOCIAL_PLATFORMS = new Set([
      "instagram", "facebook", "twitter", "x", "tiktok", "yelp",
      "linkedin", "youtube", "pinterest", "snapchat", "threads",
    ]);
    const wpSocialPlatforms: string[] = Array.isArray(webPresence.social_platforms)
      ? webPresence.social_platforms
          .filter((p: unknown) => typeof p === "string")
          .filter((p: string) => KNOWN_SOCIAL_PLATFORMS.has(p.toLowerCase()))
      : [];

    const hasSocialEntries = wpSocialMedia && Object.keys(wpSocialMedia).length > 0;
    const hasContent = wpWebsite || hasSocialEntries || wpSocialPlatforms.length > 0 || wpVerifiedSources.length > 0 || wpEmails.length > 0 || wpSearchQuality != null;

    if (hasContent) {
      cards.push({
        type: "web_presence",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="web-presence" className="space-y-1.5">
            <CardHeader icon={Globe} title="Web Presence" />
            {wpWebsite && (
              <a
                href={String(wpWebsite).startsWith("http") ? wpWebsite : `https://${wpWebsite}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] hover:border-emerald-300 transition-colors w-full min-w-0"
              >
                <Globe2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate font-medium">{String(wpWebsite).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</span>
                <ExternalLink className="w-3 h-3 opacity-75 flex-shrink-0" />
              </a>
            )}
            {hasSocialEntries && (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(wpSocialMedia!).map(([platform, data]) => {
                  const url = data?.url;
                  if (!url) return null;
                  const isInstagram = platform.toLowerCase() === "instagram";
                  const finalUrl = String(url).startsWith("http") ? url : `https://${url}`;
                  // For Instagram, hard-validate the URL is actually instagram.com
                  if (isInstagram) {
                    try {
                      const parsed = new URL(finalUrl);
                      if (parsed.hostname.replace(/^www\./, "") !== "instagram.com") return null;
                    } catch { return null; }
                  }
                  return (
                    <a
                      key={platform}
                      href={finalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] transition-colors ${
                        isInstagram
                          ? "bg-gradient-to-r from-purple-500 via-pink-500 to-orange-400 text-white hover:from-purple-600 hover:via-pink-600 hover:to-orange-500"
                          : "bg-sky-50 border border-sky-100 text-sky-700 hover:bg-sky-100"
                      }`}
                    >
                      {isInstagram && <Instagram className="w-3 h-3" />}
                      <span className="font-medium capitalize">{platform}</span>
                      {!isInstagram && <ExternalLink className="w-2.5 h-2.5 opacity-50" />}
                    </a>
                  );
                })}
              </div>
            )}
            {!hasSocialEntries && wpSocialPlatforms.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {wpSocialPlatforms.map((p) => (
                  <Badge key={p} variant="outline" className="text-[10px] capitalize">{p}</Badge>
                ))}
              </div>
            )}
            {wpVerifiedSources.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {wpVerifiedSources.slice(0, 5).map((src: any, i: number) => {
                  const srcUrl = src?.url;
                  const srcTitle = src?.title || (srcUrl ? domainFromUrl(String(srcUrl).startsWith("http") ? srcUrl : `https://${srcUrl}`) : null) || "Source";
                  return srcUrl ? (
                    <a
                      key={i}
                      href={String(srcUrl).startsWith("http") ? srcUrl : `https://${srcUrl}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 transition-colors"
                    >
                      {srcTitle}
                      <ExternalLink className="w-2.5 h-2.5 opacity-50" />
                    </a>
                  ) : (
                    <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
                      {srcTitle}
                    </span>
                  );
                })}
              </div>
            )}
            {wpEmails.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {wpEmails.slice(0, 3).map((email) => (
                  <a
                    key={email}
                    href={`mailto:${email}`}
                    className="text-[11px] text-blue-700 hover:underline"
                  >
                    {email}
                  </a>
                ))}
              </div>
            )}
            {wpSearchQuality != null && (
              <p className="text-[10px] text-gray-400">
                Search quality: {typeof wpSearchQuality === "number" ? `${Math.round(wpSearchQuality * (wpSearchQuality <= 1 ? 100 : 1))}%` : wpSearchQuality}
              </p>
            )}
          </div>
        ),
      });
    }
  }

  // --- Instagram Analysis ---
  const rawIgAnalysis = evidence?.instagram_analysis;
  const igEntries: any[] = Array.isArray(rawIgAnalysis)
    ? rawIgAnalysis
    : rawIgAnalysis && typeof rawIgAnalysis === "object"
      ? [rawIgAnalysis]
      : [];

  const fmtCount = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
      : n >= 1_000 ? `${(n / 1_000).toFixed(1)}K`
      : String(n);

  const igSignalTypeConfig: Record<string, { label: string; className: string }> = {
    now_open: { label: "Now Open", className: "bg-emerald-100 text-emerald-700" },
    grand_opening: { label: "Grand Opening", className: "bg-emerald-100 text-emerald-700" },
    coming_soon: { label: "Coming Soon", className: "bg-amber-100 text-amber-700" },
    soft_opening: { label: "Soft Opening", className: "bg-blue-100 text-blue-700" },
    reopening: { label: "Reopening", className: "bg-sky-100 text-sky-700" },
    relocation: { label: "Relocation", className: "bg-purple-100 text-purple-700" },
    other: { label: "Mentioned", className: "bg-gray-100 text-gray-700" },
  };

  igEntries.slice(0, 5).forEach((ig: Record<string, any>, idx: number) => {
    const isThirdParty = ig.source_type === "third_party_news";

    if (isThirdParty) {
      // Third-party news account mentioning the restaurant
      const cov = ig.coverage || {};
      const covDetails = cov.details || {};
      const sourcePosts: { post_url?: string; date_posted?: string }[] = Array.isArray(cov.source_posts) ? cov.source_posts : [];
      const signalType = cov.signal_type || "other";
      const signalConfig = igSignalTypeConfig[signalType] || igSignalTypeConfig.other;
      const covConfidence = cov.confidence ?? ig.summary?.confidence;
      const handle = (ig.handle || "").replace(/^@/, "");
      const profileUrl = ig.profile_url || `https://instagram.com/${handle}`;
      const openingSummary = ig.summary?.opening_summary;

      cards.push({
        type: "instagram_analysis",
        date: sourcePosts[0]?.date_posted || ig.fetched_at || null,
        sortOrder: 5 + idx,
        render: () => (
          <div key={`ig-third-party-${idx}`} className="space-y-1">
            {/* Row 1: Handle pill + third-party badge + signal type + confidence */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-400 text-white text-[11px] font-semibold hover:opacity-90 transition-opacity"
              >
                <Instagram className="w-3 h-3" />
                @{handle}
              </a>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-600">Third-party</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${signalConfig.className}`}>
                {signalConfig.label}
              </span>
              {covConfidence != null && (
                <span className={`ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-medium ${
                  covConfidence >= 0.7 ? "bg-green-100 text-green-700"
                  : covConfidence >= 0.4 ? "bg-yellow-100 text-yellow-700"
                  : "bg-red-100 text-red-700"
                }`}>
                  {(covConfidence * 100).toFixed(0)}%
                </span>
              )}
            </div>

            {/* Row 2: Opening summary */}
            {openingSummary && (
              <div className="px-2 py-1 bg-fuchsia-50 border border-fuchsia-100 rounded text-[11px]">
                <span className="text-fuchsia-800">{openingSummary}</span>
              </div>
            )}

            {/* Row 3: Details */}
            {covDetails.other_notes && (
              <p className="text-[11px] text-gray-600 line-clamp-2">{covDetails.other_notes}</p>
            )}

            {/* Row 4: Source post links */}
            {sourcePosts.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {sourcePosts.map((post, i) => (
                  post.post_url && (
                    <a
                      key={i}
                      href={post.post_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-pink-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      View post{post.date_posted ? ` · ${formatDate(post.date_posted)}` : ""} <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )
                ))}
              </div>
            )}
          </div>
        ),
      });
    } else {
      // Official restaurant Instagram account analysis
      const igAccount = ig.account || {};
      const igSummary = ig.summary || {};
      const igHandle = igAccount.handle || ig.handle;
      const igProfileUrl = igAccount.profile_url || ig.profile_url;
      const igFollowers = igAccount.followers;
      const igGrand = igSummary.grand_opening_post;
      const igConfidence = igSummary.confidence;

      cards.push({
        type: "instagram_analysis",
        date: ig.fetched_at || null,
        sortOrder: 5 + idx,
        render: () => (
          <div key={`ig-official-${idx}`} className="space-y-1">
            {/* Row 1: IG handle pill + followers + confidence */}
            <div className="flex items-center gap-2">
              <a
                href={igProfileUrl || `https://instagram.com/${(igHandle || "").replace(/^@/, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-400 text-white text-[11px] font-semibold hover:opacity-90 transition-opacity"
              >
                <Instagram className="w-3 h-3" />
                @{(igHandle || "").replace(/^@/, "")}
                {igAccount.verified && <CheckCircle className="w-2.5 h-2.5" />}
              </a>
              {igFollowers != null && (
                <span className="text-sm font-bold text-gray-800">{fmtCount(igFollowers)}<span className="text-[10px] font-normal text-gray-400 ml-0.5">followers</span></span>
              )}
              {igAccount.posts_count != null && (
                <span className="text-[10px] text-gray-400">{fmtCount(igAccount.posts_count)} posts</span>
              )}
              {igAccount.avg_engagement != null && (
                <span className="text-[10px] text-gray-400">{(igAccount.avg_engagement * 100).toFixed(1)}% eng</span>
              )}
              {igConfidence != null && (
                <span className={`ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-medium ${
                  igConfidence >= 0.7 ? "bg-green-100 text-green-700"
                  : igConfidence >= 0.4 ? "bg-yellow-100 text-yellow-700"
                  : "bg-red-100 text-red-700"
                }`}>
                  {(igConfidence * 100).toFixed(0)}%
                </span>
              )}
            </div>

            {/* Row 2: Opening intel */}
            {(igSummary.opening_summary || igGrand) && (
              <div className="px-2 py-1 bg-fuchsia-50 border border-fuchsia-100 rounded text-[11px]">
                {igSummary.opening_summary && <span className="text-fuchsia-800">{igSummary.opening_summary}</span>}
                {igGrand?.post_url && (
                  <a href={igGrand.post_url} target="_blank" rel="noopener noreferrer" className="ml-1 text-pink-600 hover:underline whitespace-nowrap">
                    View post{igGrand.posted_at ? ` from ${formatDate(igGrand.posted_at)}` : ""} <ExternalLink className="w-2.5 h-2.5 inline" />
                  </a>
                )}
                {igSummary.earliest_visible_post_date && (
                  <span className="ml-1 text-fuchsia-600 whitespace-nowrap">
                    First post: {igSummary.earliest_visible_post_url ? (
                      <a href={igSummary.earliest_visible_post_url} target="_blank" rel="noopener noreferrer" className="text-pink-600 hover:underline">
                        {formatDate(igSummary.earliest_visible_post_date)} <ExternalLink className="w-2.5 h-2.5 inline" />
                      </a>
                    ) : formatDate(igSummary.earliest_visible_post_date)}
                  </span>
                )}
              </div>
            )}

            {/* Row 3: Notable details + external URL */}
            {(igSummary.notable_details?.length > 0 || igAccount.external_url) && (
              <div className="flex flex-wrap gap-0.5">
                {igSummary.notable_details?.slice(0, 3).map((item: string, i: number) => (
                  <span key={i} className="text-[10px] text-gray-500 bg-gray-50 border border-gray-100 rounded px-1.5 py-0.5">{item}</span>
                ))}
                {igAccount.external_url && (() => {
                  try {
                    return (
                      <a href={igAccount.external_url} target="_blank" rel="noopener noreferrer"
                         className="text-[10px] text-blue-600 bg-blue-50 border border-blue-100 rounded px-1.5 py-0.5 hover:underline inline-flex items-center gap-0.5">
                        {new URL(igAccount.external_url).hostname.replace(/^www\./, "")} <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    );
                  } catch {
                    return null;
                  }
                })()}
              </div>
            )}
          </div>
        ),
      });
    }
  });

  // --- Restaurant Info (phones, emails, description, tags) ---
  const restaurantEmails = normalizeEmails(restaurant.emails);
  const hasPhones =
    Array.isArray(restaurant.phone_numbers) &&
    restaurant.phone_numbers.length > 0;
  const hasBizDesc = Boolean(restaurant.business_description);
  const hasTags =
    Array.isArray(restaurant.tags) && restaurant.tags.length > 0;
  const hasRestType =
    restaurant.restaurant_type && restaurant.restaurant_type !== "unknown";

  if (hasPhones || restaurantEmails.length > 0 || hasBizDesc || hasTags || hasRestType) {
    cards.push({
      type: "restaurant_info",
      date: null,
      sortOrder: 99,
      render: () => (
        <div key="restaurant-info" className="space-y-2">
          <CardHeader icon={Building2} title="Business Details" />

          {hasPhones && (
            <div className="space-y-1">
              {(restaurant.phone_numbers as any[]).map(
                (phone: any, idx: number) => {
                  const phoneStr =
                    typeof phone === "string"
                      ? phone
                      : typeof phone === "object" && phone?.number
                        ? String(phone.number)
                        : "";
                  if (!phoneStr) return null;
                  const digits = phoneStr.replace(/\D/g, "");
                  const display =
                    digits.length === 10
                      ? `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
                      : digits.length === 11 && digits.startsWith("1")
                        ? `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`
                        : phoneStr;
                  return (
                    <a
                      key={idx}
                      href={`tel:${digits}`}
                      className="flex items-center gap-1.5 text-xs text-blue-700 hover:underline"
                    >
                      <Phone className="w-3 h-3" />
                      {display}
                    </a>
                  );
                }
              )}
            </div>
          )}

          {restaurantEmails.length > 0 && (
            <RestaurantEmails
              value={restaurant.emails}
              className="space-y-1"
            />
          )}

          {hasBizDesc && (
            <p className="text-xs text-gray-700">
              {restaurant.business_description}
            </p>
          )}

          <div className="flex items-center gap-1.5 flex-wrap">
            {hasRestType && (
              <Badge variant="outline" className="text-[11px]">
                {restaurant.restaurant_type}
              </Badge>
            )}
            {restaurant.concept_type &&
              restaurant.concept_type !== restaurant.restaurant_type && (
                <Badge variant="outline" className="text-[11px]">
                  {restaurant.concept_type}
                </Badge>
              )}
            {hasTags &&
              (restaurant.tags as any[]).filter((t): t is string => typeof t === "string").map((tag, idx) => (
                <Badge
                  key={idx}
                  variant="outline"
                  className="text-[11px] bg-blue-50 text-blue-700 border-blue-200"
                >
                  {tag}
                </Badge>
              ))}
          </div>
        </div>
      ),
    });
  }

  // Sort: newest first, null dates last
  cards.sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0;
    const dateB = b.date ? new Date(b.date).getTime() : 0;
    if (dateA && dateB) return dateB - dateA;
    if (dateA && !dateB) return -1;
    if (!dateA && dateB) return 1;
    return a.sortOrder - b.sortOrder;
  });

  return cards;
}

export function EvidenceFeed({ restaurant }: EvidenceFeedProps) {
  const cards = buildEvidenceFeed(restaurant);

  if (cards.length === 0) {
    return (
      <div className="px-3 md:px-4">
        <p className="text-xs text-gray-400 italic text-center py-4">
          No evidence available yet
        </p>
      </div>
    );
  }

  return (
    <div className="px-3 md:px-4 space-y-2">
      <h3 className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5" />
        Evidence
      </h3>

      <div className="space-y-2">
        {cards.map((card, idx) => (
          <div
            key={idx}
            className={cn(
              "rounded-lg border border-gray-200 bg-white p-2.5 border-l-4",
              typeAccentColors[card.type] || "border-l-gray-300"
            )}
          >
            {card.render()}
          </div>
        ))}
      </div>
    </div>
  );
}
