"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type {
  LeadPhoto,
  MediaFeedEvidence,
  MediaFeedSignalType,
  Restaurant,
} from "@/lib/api";
import { cn } from "@/lib/utils";

/** Shared chrome for small evidence chips (status, leftover facts, identifiers). */
const EVIDENCE_CHIP_SM =
  "inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium leading-none";
/** Shared chrome for larger source / signal chips. */
const EVIDENCE_CHIP_LG =
  "inline-flex h-7 max-w-full items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium leading-none shadow-sm transition-colors";
const EVIDENCE_CHIP_ICON_TILE =
  "inline-flex h-4 w-4 flex-shrink-0 items-center justify-center overflow-hidden rounded-[3px] bg-white/80 ring-1 ring-black/5";
import { stripRevokedEvidence } from "@/lib/evidence-revocation";
import { hasVerifiedGoogleMapsPlace } from "@/lib/location-quality";
import { sanitizeCustomerAnalysisText } from "@/lib/customer-analysis-text";
import { dropPrivatePressPayload, isPrivatePressPayload } from "@/lib/private-press";
import {
  isWhatsOpeningPayload,
  isWhatsOpeningSourceValue,
  isWhatsOpeningUrl,
  rejectWhatsOpeningItems,
} from "@/lib/whatsopening-source";
import { Badge } from "../ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import {
  formatDate,
  formatSnakeCaseLabel,
  getCaseTypeLabel,
  getCaseDeterminationStyle,
  getSourceIconAndDomain,
  matchesStatusWord,
} from "./helpers";
import { sourceRecordUrl, sourceLabel, resolvedPublicRecordUrl } from "./sourceUrls";
import {
  articleHostFromUrl,
  articlePublicationName,
  articleSourceLabel,
  articleSourcePresentation,
  faviconUrlForArticle,
  faviconUrlForHost,
  isGenericArticleSourceLabel,
} from "@/lib/article-source";
import { brandForSource, brandForUrl, isSquareBrand } from "@/lib/evidence-brands";
import { firstPartyWebsiteFromMapsRecord, getLeadTopLinks } from "@/lib/lead-links";
import {
  alcoholProgramLabel,
  compactMoney,
  evidenceAge,
  filingHeadline,
} from "@/lib/evidence-phrasing";
import {
  alcoholRecordIdentifier,
  evidenceRecordIdentifier,
  isGrantedLicenseRecord,
  isPendingApplicationRecord,
} from "@/lib/evidence-identifiers";
import {
  aliasCandidates,
  aliasesForBucket,
  baseSource,
  bucketForRecord,
  coerceEvidenceDate,
  collectBucketRecords,
  evidenceTrustTier,
  isNonDisplaySource,
  isPlainRecord,
  lookupAliasRaw,
  lowercaseFieldIndex,
  portalLabel,
  departmentLabelForSource,
  type EvidenceBucket,
} from "./evidenceSourceBuckets";
import { isOfficialTimelineBucket } from "./evidenceTimeline";
import {
  FALLBACK_EVIDENCE_THEME,
  getEvidenceTheme,
  type EvidenceTheme,
} from "./evidenceThemes";
import {
  abcLicenseDates,
  firstDateValue,
  normalizeEvidenceDate,
} from "./evidenceDates";
import {
  formatHearingPeriod,
  indianaAtcAddress,
  indianaAtcDispositionLabel,
  indianaMyLicenseSearchHref,
  isIndianaAtcRecord,
} from "./indianaAtc";
import { officialAbcAddressLine, officialAbcFields } from "./officialAbc";
import { officialCardDate, officialFacts } from "./officialFacts";
import {
  resolvedInstagramProfile,
  resolvedWebsiteUrl,
} from "@/lib/web-presence-resolved";
import {
  extractSocialHandle as extractGuardedSocialHandle,
  socialPlatformForUrl,
  socialUrlKind,
} from "@/lib/social-links";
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
  CheckCircle,
  ClipboardCheck,
  Eye,
  AlertTriangle,
  Rss,
  Briefcase,
  RefreshCw,
  Newspaper,
  MapPin,
  User,
  Calendar,
  Copy,
  Check,
} from "lucide-react";

interface EvidenceFeedProps {
  restaurant: Restaurant;
}

interface EvidenceCard {
  type: string;
  date: string | null; // ISO or parseable date for sorting
  sortOrder: number; // secondary sort for same date
  render: () => React.ReactNode;
  /** The `evidence` key this card was built from. Set it and the bucketed
   *  fallback stands down for that key, because a card already speaks for it.
   *  Leave it unset and the key falls through — the safe direction, since a
   *  duplicate bucketed card is recoverable and a silent drop is not. */
  evidenceKey?: string;
}


// Card types that are dated regulatory/permit events. These are rendered on
// the RestaurantTimeline (each as a discrete dot/event) and should NOT also
// appear in the bottom Evidence feed — keep the bottom for content sources
// (news articles, Instagram, web research, Yelp listing).
// Dated regulatory events also render on RestaurantTimeline. Keep a small
// set here for sources that are *only* timeline dots (busy permit noise).
// Official identity / ABC / planning decision letters stay in the Evidence
// feed so undated-but-real filings (e.g. pending ABC with no applied_date)
// still surface as customer-visible cards.
const TIMELINE_EVENT_CARD_TYPES = new Set<string>([
  "building_permit",
  "building_permits",
  "health_inspection",
  "business_license",
  "fbn_filing",
  "cub_entitlement",
  "la_city_planning_case",
  "sd_deh_permit",
  "sd_county_deh_aca",
  "sb_county_official",
  "sd_city_dev_permit",
  "chula_vista_building",
  "chula_vista_planning",
  "anaheim_planning",
  "ceqanet_pdf",
  "ceqa_cup",
  "plan_check",
  "kern_county_eh",
  "glendale_energov",
  "job_postings",
]);

/**
 * Which section a card belongs to — the one place the split is decided.
 *
 * Dated official filings from the bucketed lane now have a timeline slot
 * (`collectBucketedTimelineEvents`). They leave this feed the same way the
 * hand-written permit keys do. Undated official records stay here.
 */
function isTimelineEventCard(card: EvidenceCard): boolean {
  if (TIMELINE_EVENT_CARD_TYPES.has(card.type)) return true;
  // Dated official filings from the bucketed lane now have a timeline slot.
  // Undated ones stay here — a pending ABC with no applied_date is still a
  // card a rep needs to see.
  if (card.type.startsWith("bucket:")) {
    const bucket = card.type.slice("bucket:".length) as EvidenceBucket;
    return isOfficialTimelineBucket(bucket) && Boolean(card.date);
  }
  return false;
}

type CanonicalEvidenceSource = Record<string, unknown> | null;

interface NormalizedWebResearchSignal {
  title: string;
  url?: string;
  outlet?: string;
  snippet?: string;
  sourceType?: string;
  relevanceScore?: number;
  imageUrl?: string;
  author?: string;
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

interface NormalizedMediaFeedExtraction {
  restaurantName?: string;
  address?: string;
  city?: string;
  zipCode?: string;
  neighborhood?: string;
  signalType?: MediaFeedSignalType;
  openingDateEstimate?: string;
  cuisineType?: string;
  chefOrOwner?: string;
  confidence?: number;
  keyExcerpt?: string;
}

interface NormalizedMediaFeedEntry {
  feedSource?: string;
  feedType?: string;
  articleUrl?: string;
  articleTitle?: string;
  articlePublishedAt?: string;
  fetchedAt?: string;
  llmModel?: string;
  publication?: string;
  publisher?: string;
  outlet?: string;
  extraction: NormalizedMediaFeedExtraction;
}

const toStringValue = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const toRecordValue = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const normalizeUrl = (value: unknown): string | null => {
  const raw = toStringValue(value);
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `https://${raw}`;
};

const comparableUrl = (value: unknown): string | null => {
  const normalized = normalizeUrl(value);
  if (!normalized) return null;

  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const pathname = parsed.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${pathname}`;
  } catch {
    return normalized.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase();
  }
};

function isInstagramPhoto(photo: LeadPhoto): boolean {
  const source = photo.source?.toLowerCase() ?? "";
  return source.includes("instagram") || source === "ig" || source.startsWith("ig_");
}

function collectInstagramPostUrls(record: Record<string, unknown>): string[] {
  const urls = [
    record.post_url,
    record.source_url,
    record.url,
    record.permalink,
    record.instagram_url,
  ]
    .map(toStringValue)
    .filter((url): url is string => Boolean(url));

  const sourcePosts = Array.isArray(record.source_posts)
    ? (record.source_posts as unknown[])
    : [];
  sourcePosts.forEach((post) => {
    if (!post || typeof post !== "object") return;
    const postUrl = toStringValue((post as Record<string, unknown>).post_url);
    if (postUrl) urls.push(postUrl);
  });

  return Array.from(new Set(urls));
}

function collectPostImageUrls(record: Record<string, unknown>): string[] {
  const singleUrls = [
    record.stored_image_url,
    record.storage_image_url,
    record.supabase_image_url,
    record.public_image_url,
    record.image_public_url,
    record.image_url,
  ]
    .map(toStringValue)
    .filter((url): url is string => Boolean(url));

  const arrayUrls = [
    record.stored_image_urls,
    record.storage_image_urls,
    record.supabase_image_urls,
    record.public_image_urls,
    record.image_public_urls,
    record.image_urls,
  ].flatMap((value) =>
    Array.isArray(value)
      ? value.map(toStringValue).filter((url): url is string => Boolean(url))
      : []
  );

  return Array.from(new Set([...singleUrls, ...arrayUrls]));
}

function getStoredInstagramPhotos(
  photos: LeadPhoto[] | null | undefined,
  postUrls: string[],
  fallbackIndex: number
): LeadPhoto[] {
  const instagramPhotos = (photos ?? []).filter(
    (photo) => photo.public_url && isInstagramPhoto(photo)
  );
  if (instagramPhotos.length === 0) return [];

  const postKeys = postUrls.map(comparableUrl).filter((key): key is string => Boolean(key));
  if (postKeys.length > 0) {
    const matched = instagramPhotos.filter((photo) => {
      const sourceKey = comparableUrl(photo.source_url);
      return Boolean(sourceKey && postKeys.includes(sourceKey));
    });
    if (matched.length > 0) return matched;
  }

  const fallback = instagramPhotos[fallbackIndex];
  return fallback ? [fallback] : [];
}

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

const MEDIA_FEED_SOURCE_LABELS: Record<string, string> = {
  whatnow_la: "What Now LA",
};

const MEDIA_FEED_SIGNAL_TYPE_CONFIG: Record<
  MediaFeedSignalType,
  { label: string; className: string }
> = {
  coming_soon: {
    label: "Coming Soon",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  soft_opening: {
    label: "Soft Opening",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  grand_opening: {
    label: "Grand Opening",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  now_open: {
    label: "Now Open",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  expansion: {
    label: "Expansion",
    className: "bg-violet-50 text-violet-700 border-violet-200",
  },
  relocation: {
    label: "Relocation",
    className: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
  },
};

function formatMediaFeedSourceLabel(
  value: string | undefined,
  url?: string | null,
  namedOutlet?: { publication?: string; publisher?: string; outlet?: string }
): string | null {
  if (value) {
    const lower = value.trim().toLowerCase();
    if (MEDIA_FEED_SOURCE_LABELS[lower]) {
      return MEDIA_FEED_SOURCE_LABELS[lower];
    }
  }
  const named = articleSourceLabel({
    url,
    feedSource: value,
    publication: namedOutlet?.publication,
    publisher: namedOutlet?.publisher,
    outlet: namedOutlet?.outlet,
  });
  if (named) return named;
  if (!value || isGenericArticleSourceLabel(value)) return null;
  return value
    .trim()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((token) =>
      /^[a-z]+$/.test(token) && token.length <= 3
        ? token.toUpperCase()
        : token.charAt(0).toUpperCase() + token.slice(1)
    )
    .join(" ");
}

function normalizeMediaFeedSignalType(
  value: unknown
): MediaFeedSignalType | undefined {
  const normalized = toStringValue(value)?.toLowerCase();
  if (!normalized) return undefined;
  if (normalized in MEDIA_FEED_SIGNAL_TYPE_CONFIG) {
    return normalized as MediaFeedSignalType;
  }
  return undefined;
}

function formatConfidencePercent(value: number | undefined): string | null {
  if (value === undefined || !Number.isFinite(value)) return null;
  const percent = value <= 1 ? value * 100 : value;
  return `${Math.round(percent)}% confidence`;
}

function normalizeMediaFeedPayload(raw: unknown): NormalizedMediaFeedEntry[] {
  const entries = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? [raw]
      : [];

  return entries
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;

      const payload = entry as MediaFeedEvidence & Record<string, unknown>;
      const extractionRaw =
        payload.extraction && typeof payload.extraction === "object"
          ? payload.extraction
          : null;
      const extraction =
        extractionRaw as (MediaFeedEvidence["extraction"] & Record<string, unknown>) | null;

      const normalizedEntry: NormalizedMediaFeedEntry = {
        feedSource: toStringValue(payload.feed_source) ?? undefined,
        feedType: toStringValue(payload.feed_type) ?? undefined,
        articleUrl: normalizeUrl(payload.article_url) ?? undefined,
        articleTitle: toStringValue(payload.article_title) ?? undefined,
        articlePublishedAt: toStringValue(payload.article_published_at) ?? undefined,
        fetchedAt: toStringValue(payload.fetched_at) ?? undefined,
        llmModel: toStringValue(payload.llm_model) ?? undefined,
        publication: toStringValue(payload.publication) ?? undefined,
        publisher: toStringValue(payload.publisher) ?? undefined,
        outlet: toStringValue(payload.outlet) ?? undefined,
        extraction: {
          restaurantName: extraction ? toStringValue(extraction.restaurant_name) ?? undefined : undefined,
          address: extraction ? toStringValue(extraction.address) ?? undefined : undefined,
          city: extraction ? toStringValue(extraction.city) ?? undefined : undefined,
          zipCode: extraction ? toStringValue(extraction.zip_code) ?? undefined : undefined,
          neighborhood: extraction ? toStringValue(extraction.neighborhood) ?? undefined : undefined,
          signalType: extraction ? normalizeMediaFeedSignalType(extraction.signal_type) : undefined,
          openingDateEstimate: extraction ? toStringValue(extraction.opening_date_estimate) ?? undefined : undefined,
          cuisineType: extraction ? toStringValue(extraction.cuisine_type) ?? undefined : undefined,
          chefOrOwner: extraction ? toStringValue(extraction.chef_or_owner) ?? undefined : undefined,
          confidence: extraction ? normalizeNumber(extraction.confidence) : undefined,
          keyExcerpt: extraction ? toStringValue(extraction.key_excerpt) ?? undefined : undefined,
        },
      };

      const hasContent =
        Boolean(normalizedEntry.articleTitle) ||
        Boolean(normalizedEntry.articleUrl) ||
        Boolean(normalizedEntry.feedSource) ||
        Boolean(normalizedEntry.extraction.restaurantName) ||
        Boolean(normalizedEntry.extraction.keyExcerpt) ||
        Boolean(normalizedEntry.extraction.signalType);

      return hasContent ? normalizedEntry : null;
    })
    .filter((entry): entry is NormalizedMediaFeedEntry => Boolean(entry))
    .filter(
      (entry) =>
        !isWhatsOpeningSourceValue(entry.feedSource) &&
        !isWhatsOpeningUrl(entry.articleUrl)
    );
}

function domainFromUrl(value: string): string | null {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function canonicalDomainFromValue(value: unknown): string | null {
  const url = normalizeUrl(value);
  return url ? domainFromUrl(url)?.toLowerCase() ?? null : null;
}

function canonicalSocialKey(platform: string, url: string | undefined): string | null {
  if (!url) return null;
  const normalizedPlatform = normalizePlatform(platform);
  const destination = getSocialDestinationKind(normalizedPlatform, url);
  if (destination !== "profile") {
    return `${normalizedPlatform}:${url.replace(/[?#].*$/, "").replace(/\/$/, "")}`;
  }
  const handle = extractSocialHandle(normalizedPlatform, url)?.toLowerCase();
  if (handle) return `${normalizedPlatform}:${handle}`;

  const domain = canonicalDomainFromValue(url);
  return domain ? `${normalizedPlatform}:${domain}` : null;
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter(
      (entry): entry is Record<string, unknown> =>
        Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)
    );
  }
  const record = toRecordValue(value);
  return record ? [record] : [];
}

function firstStringValue(...values: unknown[]): string | null {
  for (const value of values) {
    const str = toStringValue(value);
    if (str) return str;
  }
  return null;
}

function formatPortalLabel(value: unknown): string | null {
  const raw = toStringValue(value);
  if (!raw) return null;
  const known: Record<string, string> = {
    ladbs: "LA DBS",
    chino_hills_energov: "Chino Hills EnerGov",
    glendale_energov: "Glendale EnerGov",
    burbank_ccpa: "Burbank Public Access",
    sd_deh: "SD DEH",
  };
  const lower = raw.toLowerCase();
  return known[lower] ?? formatSnakeCaseLabel(lower) ?? raw;
}

function formatCurrency(value: unknown): string | null {
  const amount = normalizeNumber(value);
  if (amount === undefined || amount <= 0) return null;
  return `$${Math.round(amount).toLocaleString()}`;
}

function formatNumberLabel(value: unknown, suffix: string): string | null {
  const number = normalizeNumber(value);
  if (number === undefined || number <= 0) return null;
  return `${Math.round(number).toLocaleString()} ${suffix}`;
}

function getPermitSignalTitle(
  permitType: string | null,
  workclass: string | null,
  workDesc: string | null
): string {
  const combined = [permitType, workclass, workDesc].filter(Boolean).join(" ").toLowerCase();
  if (/\brestaurant\b|\bcafe\b|\bcoffee\b|\bkitchen\b|\bfood\b|\bbar\b/.test(combined)) {
    return "Restaurant Buildout";
  }
  if (/tenant improvement|t\.?i\.?|\bti\b|alter\/repair|alteration/.test(combined)) {
    return "Tenant Improvement";
  }
  if (/sign|awning/.test(combined)) {
    return "Sign Permit";
  }
  if (/plan check|review/.test(combined)) {
    return "Plan Check";
  }
  return "Building Permit";
}

type RegulatoryTone =
  | "neutral"
  | "slate"
  | "blue"
  | "green"
  | "amber"
  | "violet"
  | "rose"
  | "sky"
  | "teal";

interface RegulatoryChip {
  label: string;
  tone?: RegulatoryTone;
}

interface RegulatoryMetric {
  label: string;
  value: string;
  tone?: RegulatoryTone;
}

interface RegulatoryLink {
  label: string;
  url: string;
}

interface NormalizedRegulatoryEvidence {
  type: string;
  source: string;
  key: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  date: string | null;
  record: Record<string, unknown>;
  identifier?: string | null;
  status?: string | null;
  statusPositiveValues?: string[];
  statusWarningValues?: string[];
  headline?: string | null;
  summary?: string | null;
  description?: string | null;
  address?: string | null;
  actorLabel?: string;
  actor?: string | null;
  chips?: RegulatoryChip[];
  metrics?: RegulatoryMetric[];
  secondaryMeta?: string[];
  missingFields?: string[];
  links?: RegulatoryLink[];
  /** The lead's own name, so the row can decline to repeat it back. */
  leadName?: string | null;
}

function toDisplayValue(value: unknown): string | null {
  const stringValue = toStringValue(value);
  if (stringValue) return stringValue;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function firstDisplayValue(...values: unknown[]): string | null {
  for (const value of values) {
    const display = toDisplayValue(value);
    if (display) return display;
  }
  return null;
}

function valueFromKeys(record: Record<string, unknown>, keys: string[]): string | null {
  return firstDisplayValue(...keys.map((key) => record[key]));
}

function recordArrayFromRaw(
  raw: unknown,
  nestedKeys: string[] = []
): Record<string, unknown>[] {
  if (Array.isArray(raw)) return asRecordArray(raw);
  const record = toRecordValue(raw);
  if (!record) return [];
  for (const key of nestedKeys) {
    if (Array.isArray(record[key])) return asRecordArray(record[key]);
  }
  return [record];
}

function appendDistinctAddressPart(parts: string[], value: string | null) {
  if (!value) return;
  const normalizedValue = value.toLowerCase();
  if (parts.some((part) => part.toLowerCase().includes(normalizedValue))) return;
  parts.push(value);
}

function addressFromRecord(
  record: Record<string, unknown>,
  streetKeys: string[] = ["address", "street_address", "facility_address", "permit_address"],
  cityKeys: string[] = ["city", "facility_city"],
  stateKeys: string[] = ["state"],
  zipKeys: string[] = ["zip_code", "zip", "postal_code"]
): string | null {
  const street = valueFromKeys(record, streetKeys);
  const city = valueFromKeys(record, cityKeys);
  const state = valueFromKeys(record, stateKeys);
  const zip = valueFromKeys(record, zipKeys);
  const parts: string[] = [];
  appendDistinctAddressPart(parts, street);
  appendDistinctAddressPart(parts, city);
  appendDistinctAddressPart(parts, state);
  appendDistinctAddressPart(parts, zip);
  return parts.length > 0 ? parts.join(", ") : null;
}

function missingFieldLabels(
  entries: Array<[label: string, value: unknown]>
): string[] {
  return entries
    .filter(([, value]) => {
      if (typeof value === "number") return !Number.isFinite(value);
      if (typeof value === "string") return value.trim().length === 0;
      return !value;
    })
    .map(([label]) => label);
}

function isRegulatoryEvidenceRenderable(item: NormalizedRegulatoryEvidence): boolean {
  return Boolean(
    item.identifier ||
      item.status ||
      item.headline ||
      item.summary ||
      item.description ||
      item.address ||
      item.actor ||
      item.date ||
      item.chips?.length ||
      item.metrics?.length
  );
}

function regulatoryChipClasses(tone: RegulatoryTone = "neutral"): string {
  const classes: Record<RegulatoryTone, string> = {
    neutral: "border-slate-200 bg-slate-50 text-slate-600",
    slate: "border-slate-200 bg-slate-50 text-slate-600",
    blue: "border-blue-200 bg-blue-50 text-blue-700",
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    violet: "border-violet-200 bg-violet-50 text-violet-700",
    rose: "border-rose-200 bg-rose-50 text-rose-700",
    sky: "border-sky-200 bg-sky-50 text-sky-700",
    teal: "border-teal-200 bg-teal-50 text-teal-700",
  };
  return classes[tone];
}

/* ─────────────────────────────────────────────────────────────────────
 *  Filing ledger
 *
 *  Institutional records are dated events from an agency about a business,
 *  and the question a rep is actually scanning for is "what moved, and how
 *  recently". So they render as a ledger on a shared time rail rather than as
 *  a stack of cards: chronology becomes the structure instead of something
 *  each row has to restate in its own date pill.
 *
 *  What the rail encodes — one mark doing real work rather than decoration:
 *    fill    trust tier. Solid = official filing, ring = corroborated
 *            record, hollow = derived. Mirrors agent/evidence_trust.py.
 *    accent  reserved for a completed milestone (issued / approved / active),
 *            which is the buy signal. Everything else is ink.
 *    opacity recency. A cluster of dark marks reads as an active lead at a
 *            glance; a faded column reads as a stale one.
 *
 *  Deliberate omissions: no per-row icon, no card border, no calendar glyph,
 *  no status chip. The department and its status fuse into one verb phrase
 *  ("Building permit issued"), and the record number IS the portal link, so
 *  nothing on the row is said twice.
 *  ───────────────────────────────────────────────────────────────────── */

/** Portals shout. `537 W HARVARD BL SANTA PAULA CA 93060` is the agency's
 *  storage format, not a thing to render at a customer. Title-case anything
 *  overwhelmingly uppercase, leaving acronyms and unit numbers intact. */
function softenPortalCaps(value: string): string {
  const letters = value.replace(/[^A-Za-z]/g, "");
  if (letters.length < 6) return value;
  const upper = value.replace(/[^A-Z]/g, "").length;
  if (upper / letters.length < 0.8) return value;
  return value
    .toLowerCase()
    .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    .replace(/\b(Llc|Inc|Bl|Blvd|Ave|St|Rd|Dr|Ca|Tn|Ny|Tx|Fl|Wa|Ste|Dba)\b/g, (w) =>
      w.length <= 2 ? w.toUpperCase() : w
    );
}

/** Text carries no new information when the reader has already read it on a
 *  line above. Compared on letters only, so casing and punctuation differences
 *  do not smuggle a duplicate through. */
function alreadySaid(candidate: string | null, ...seen: (string | null | undefined)[]): boolean {
  if (!candidate) return true;
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
  const c = norm(candidate);
  if (!c) return true;
  return seen.some((other) => {
    if (!other) return false;
    const o = norm(other);
    return o.includes(c) || c.includes(o);
  });
}

/** Drop a leading restatement of the subject: the Ventura payload writes
 *  "Dutch Bros New walk-up and drive-thru Dutch Bros Coffee" under a record
 *  already titled Dutch Bros. */
function stripLeadingSubject(body: string, subject: string | null): string {
  if (!subject) return body;
  const trimmed = body.trimStart();
  if (!trimmed.toLowerCase().startsWith(subject.toLowerCase())) return body;
  const rest = trimmed.slice(subject.length).replace(/^[\s,:;.\u2013\u2014-]+/, "");
  if (rest.length < 12) return body;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** Month/day for the rail; the year only when it is not the current one. */
function railDate(value: string | null): { primary: string; full: string } | null {
  if (!value) return null;
  const monthOnly = value.trim().match(/^(\d{4})-(\d{2})$/);
  if (monthOnly) {
    const parsed = new Date(Date.UTC(Number(monthOnly[1]), Number(monthOnly[2]) - 1, 1));
    return {
      primary: parsed.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      full: parsed.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const sameYear = parsed.getUTCFullYear() === new Date().getUTCFullYear();
  // Day precision for this year, month-and-year for older records. Keeping the
  // day on a 2024 filing wrapped the rail column and bought nothing — nobody
  // schedules outreach off the exact day of a two-year-old permit.
  const primary = sameYear
    ? parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
    : `${parsed.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })} \u2019${String(
        parsed.getUTCFullYear()
      ).slice(2)}`;
  return {
    primary,
    full: parsed.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }),
  };
}

/** 1 for anything inside 60 days, easing to 0.45 across two years. Age is the
 *  only thing dimming a row, so a faded column always means "stale", never
 *  "unimportant". */
function recencyInk(value: string | null): number {
  if (!value) return 0.45;
  const parsed = new Date(value).getTime();
  if (Number.isNaN(parsed)) return 0.45;
  const days = (Date.now() - parsed) / 86_400_000;
  if (days <= 60) return 1;
  return Math.max(0.45, 1 - ((days - 60) / 670) * 0.55);
}

/**
 * Where a record stands, as a dot and a word.
 *
 * The state matters more than its spelling — a rep scanning the panel needs
 * "granted" or "still pending" at a glance, and every agency words those
 * differently ("ACTIVE", "IntakeComplete", "Under Review"). The dot carries the
 * meaning; the agency's own word rides beside it so nothing is paraphrased.
 */
/** Permit number as copyable text — never a minted Details.aspx GUID. */
function CopyablePermitChip({
  code,
  label,
}: {
  code: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard can fail in insecure contexts; the number stays visible.
        }
      }}
      aria-label={copied ? `${code} copied` : `Copy ${label} ${code}`}
      title={copied ? "Copied" : `Copy ${code}`}
      className="inline-flex max-w-full items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 transition-colors hover:bg-slate-100"
    >
      <span className="flex-none text-[9.5px] uppercase tracking-[0.04em] text-slate-400">
        {label}
      </span>
      <span className="truncate font-mono text-[10.5px] leading-[1.5] tabular-nums text-slate-700">
        {code}
      </span>
      {copied ? (
        <Check className="h-2.5 w-2.5 flex-none text-emerald-600" aria-hidden />
      ) : (
        <Copy className="h-2.5 w-2.5 flex-none text-slate-300" aria-hidden />
      )}
    </button>
  );
}

function StatusPill({ label }: { label: string }) {
  const token = label.toLowerCase();
  // Order matters, because agencies build their in-progress words out of their
  // finished ones. "IntakeComplete" and "Incomplete" both contain "complete",
  // and neither is a granted record — testing for the finished word first
  // paints an open application as a done deal, which is the one reading a rep
  // must never get wrong. So: still-open first, closed-negative second, granted
  // last.
  const tone = /incomplete|not complete|pend|submit|receiv|intake|review|applied|in progress|escrow|transfer/.test(
    token
  )
    ? "amber"
    : /denied|revoked|expired|withdrawn|cancell?ed|rejected|inactive/.test(token)
      ? "slate"
      : /active|issued|approved|complete|final|good standing|granted/.test(token)
        ? "brand"
        : "slate";

  return (
    <span
      title={label}
      className={cn(
        EVIDENCE_CHIP_SM,
        tone === "amber"
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : tone === "brand"
            ? "border-[hsl(var(--brand))]/20 bg-[hsl(var(--brand))]/10 text-[hsl(var(--brand))]"
            : "border-slate-200 bg-slate-100 text-slate-500"
      )}
    >
      <span
        className={cn(
          "h-[4px] w-[4px] flex-none rounded-full",
          tone === "amber"
            ? "bg-amber-500"
            : tone === "brand"
              ? "bg-[hsl(var(--brand))]"
              : "bg-slate-400"
        )}
        aria-hidden
      />
      <span className="truncate">{label}</span>
    </span>
  );
}

function RegulatoryEvidenceCard({ item }: { item: NormalizedRegulatoryEvidence }) {
  const rawChips = item.chips?.filter((chip) => chip.label) ?? [];
  const metrics = item.metrics?.filter((metric) => metric.label && metric.value) ?? [];
  const meta = item.secondaryMeta?.filter(Boolean) ?? [];
  const links = item.links?.filter((link) => link.url) ?? [];
  const recordLink = links[0] ?? sourceHeaderLink(item.source, item.record);

  const headline = filingHeadline(item.title, item.status);
  // Portals store machine tokens (`plan_check`) in the same columns as human
  // labels, and a qualifier the headline already stated is noise.
  const chips = rawChips
    .map((chip) => ({ ...chip, label: formatSnakeCaseLabel(chip.label) ?? chip.label }))
    .filter((chip) => !alreadySaid(chip.label, item.title, headline.text));
  const date = railDate(item.date);
  const ink = recencyInk(item.date);
  // Trust follows the link the reader will open, not the lane that fetched it —
  // a permit lane pointing at a delivery app is not a government filing.
  const tier = evidenceTrustTier(item.source, recordLink?.url);

  // The lead's own name repeated back is noise; a trading name only earns a
  // line when it is genuinely new next to the headline and the body.
  const rawBody = item.summary ?? item.description ?? null;
  const rawSubject = item.headline ?? null;
  const subject =
    rawSubject && !alreadySaid(rawSubject, item.title, item.leadName)
      ? softenPortalCaps(rawSubject)
      : null;
  const body = rawBody
    ? softenPortalCaps(stripLeadingSubject(rawBody, subject ?? rawSubject))
    : null;
  // A body that only restates the subject is not worth its own line.
  const bodyText = body && !alreadySaid(body, subject, item.title) ? body : null;
  const address = item.address ? softenPortalCaps(item.address) : null;

  // The panel is 416px of content (`md:max-w-md` less its padding), so the old
  // layout spent 69px — a sixth of the row — on a date gutter and a rail that
  // were blank whenever the record carried no date, which is most of them. The
  // gutter is now an icon tile: same left anchor, never empty, and it says what
  // kind of record this is before a word is read. The date moves inline, where
  // it costs nothing when absent.
  const BucketIcon = item.icon ?? FileText;
  // A recognizable mark identifies the issuing body faster than a generic
  // bucket glyph — the portal is the whole reason the record is credible.
  const recordUrl =
    item.links?.find((link) => link.url)?.url ?? bucketedRecordUrl(item.source, item.record);
  const resolvedBrand = brandForSource(item.source, recordUrl, item.record);
  // Wide lockups are unreadable in a 20px tile; those keep the bucket glyph.
  const brand = isSquareBrand(resolvedBrand) ? resolvedBrand : null;
  const hostFavicon = !brand ? faviconUrlForArticle(recordUrl) : null;
  const age = evidenceAge(item.date);
  // What the record says about the venue, ranked by what a rep acts on: how
  // big the job is, then how big the room is, then what will be served. These
  // used to render last, in grey, at the size of a footnote.
  const rec = isPlainRecord(item.record) ? item.record : {};
  const valueFacts = compactRegulatoryMetrics([
    {
      label: "job",
      value:
        compactMoney(rec.valuation ?? rec.project_valuation ?? rec.estimated_value ?? rec.job_value) ??
        "",
    },
    {
      label: "size",
      value: formatNumberLabel(rec.square_footage ?? rec.sqft ?? rec.area, "sq ft") ?? "",
    },
    {
      label: "seats",
      value: formatNumberLabel(rec.seats ?? rec.seating ?? rec.occupancy, "seats") ?? "",
    },
    {
      label: "bar",
      value: alcoholProgramLabel(rec.license_type, rec.license_type_label) ?? "",
    },
  ]).concat(metrics.filter((m) => !/valuation|sq ft|square|seats/i.test(m.label)));
  return (
    <div
      key={item.key}
      className="group grid grid-cols-[1.375rem_minmax(0,1fr)] gap-x-2.5 pb-2 last:pb-0"
    >
      {/* Kind column. Filled tile for an official record, outlined for a
          derived one — the trust tier reads as weight rather than a word. */}
      <div className="relative" style={{ opacity: ink }}>
        <span
          className={cn(
            "flex h-[1.375rem] w-[1.375rem] items-center justify-center rounded-[5px]",
            tier === "official"
              ? headline.isMilestone
                ? "bg-[hsl(var(--brand))]/12 text-[hsl(var(--brand))] ring-1 ring-inset ring-[hsl(var(--brand))]/25"
                : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
              : "bg-white text-slate-400 ring-1 ring-inset ring-slate-200"
          )}
        >
          {brand ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={brand.iconSrc}
              alt={brand.label}
              title={brand.label}
              className="h-[13px] w-[13px] object-contain"
            />
          ) : hostFavicon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hostFavicon}
              alt=""
              title={articleHostFromUrl(recordUrl) || undefined}
              className="h-[13px] w-[13px] object-contain"
            />
          ) : (
            <BucketIcon className="h-[11px] w-[11px]" />
          )}
        </span>
        {/* Connector, so a run of records still reads as one ledger. */}
        <span
          className="absolute left-1/2 top-[1.5rem] bottom-[-0.625rem] w-px -translate-x-1/2 bg-slate-150 bg-slate-200 group-last:hidden"
          aria-hidden
        />
      </div>

      {/* Entry */}
      <div className="min-w-0">
        {/* Line 1 — what happened, and how long ago.
            "3w" answers the reader's real question, which is whether this is
            news; "MAR 16, 2026" makes them do the subtraction first. The exact
            date stays in the tooltip. A fresh filing keeps full contrast; an
            old one fades, so age is legible before it is read. */}
        <div className="flex items-baseline gap-2">
          <h4
            className={cn(
              "min-w-0 flex-1 truncate text-[12.5px] leading-[1.35] text-slate-900",
              headline.isMilestone ? "font-semibold" : "font-medium"
            )}
            title={headline.text}
          >
            {headline.text}
          </h4>
          {age && (
            <time
              dateTime={item.date ?? undefined}
              title={`${date?.full ?? item.date} — ${age.long}`}
              className={cn(
                "flex-none text-[10px] font-medium leading-tight tabular-nums",
                age.isFresh ? "text-slate-500" : "text-slate-400"
              )}
              style={{ opacity: ink }}
            >
              {age.short}
            </time>
          )}
        </div>

        {/* Line 2 — who or what the record is about. */}
        {subject && (
          <p className="truncate text-[12px] leading-[1.35] text-slate-600" title={subject}>
            {subject}
          </p>
        )}

        {/* Line 3 — the record number, which is also the link to the portal,
            beside its status. These two answer "is this real, and where is it
            up to", so they share a line and nothing else joins them. */}
        {(item.identifier || recordLink || headline.residualStatus || chips.length > 0) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {item.identifier &&
              (recordLink ? (
                <a
                  href={recordLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={recordLink.label}
                  className="inline-flex min-w-0 max-w-full items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  <span className="truncate tabular-nums" title={item.identifier}>{item.identifier}</span>
                  <ExternalLink className="h-2.5 w-2.5 flex-none opacity-0 transition-opacity group-hover:opacity-60" />
                </a>
              ) : (
                <span
                  className="max-w-full truncate rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tabular-nums text-slate-600"
                  title={item.identifier}
                >
                  {item.identifier}
                </span>
              ))}
            {!item.identifier && recordLink && (
              <a
                href={recordLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-w-0 max-w-full items-center gap-0.5 text-[11px] text-slate-500 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-slate-900"
              >
                <span className="truncate">{recordLink.label}</span>
                <ExternalLink className="h-2.5 w-2.5 flex-none" />
              </a>
            )}
            {headline.residualStatus && (
              <StatusPill label={headline.residualStatus} />
            )}
            {chips.slice(0, 2).map((chip) => (
              <span
                key={`${item.key}-${chip.label}`}
                title={chip.label}
                className={cn(
                  EVIDENCE_CHIP_SM,
                  "truncate",
                  chip.tone === "green"
                    ? "border-[hsl(var(--brand))]/20 bg-[hsl(var(--brand))]/10 text-[hsl(var(--brand))]"
                    : chip.tone === "amber" || chip.tone === "rose"
                      ? "border-amber-200 bg-amber-50 text-amber-700"
                      : "border-slate-200 bg-slate-50 text-slate-500"
                )}
              >
                {chip.label}
              </span>
            ))}
          </div>
        )}

        {bodyText && (
          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600">
            {bodyText}
          </p>
        )}

        {/* What the filing says about the venue. Promoted above the paperwork,
            because "$450K job, 2,400 sq ft, full bar" is what a rep opens the
            card for — the record number only proves it. */}
        {valueFacts.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {valueFacts.slice(0, 3).map((fact) => (
              <span
                key={`${item.key}-fact-${fact.label}`}
                className="inline-flex items-baseline gap-1"
              >
                <span className="text-[12px] font-semibold leading-none tabular-nums text-slate-800">
                  {fact.value}
                </span>
                <span className="text-[9.5px] uppercase leading-none tracking-[0.05em] text-slate-400">
                  {fact.label}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Who to call, and where. The person is the one thing on the card the
            reader can act on today, so it is set as a chip rather than as the
            tail of a grey run-on. */}
        {(item.actor || address || meta.length > 0) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] leading-[1.55] text-slate-500">
            {item.actor && (
              <span
                className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-slate-600"
                title={`${item.actorLabel ?? "Contact"}: ${item.actor}`}
              >
                <User className="h-2.5 w-2.5 flex-none text-slate-400" />
                <span className="truncate">{item.actor}</span>
              </span>
            )}
            {address && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-2.5 w-2.5 flex-none text-slate-300" />
                <span className="truncate">{address}</span>
              </span>
            )}
            {meta.length > 0 && <span className="truncate">{meta.join(" · ")}</span>}
          </div>
        )}

        {links.length > 1 && (
          <div className="mt-1 flex flex-wrap gap-x-2.5 text-[10.5px]">
            {links.slice(1).map((link) => (
              <a
                key={`${item.key}-${link.url}`}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate text-slate-500 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-slate-900"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface HearingSnippet {
  label: string;
  text: string;
  page?: number;
}

interface HearingDocumentView {
  caseNumber?: string | null;
  hearingDate?: string | null;
  hearingTime?: string | null;
  requestedAction?: string | null;
  businessName?: string | null;
  applicant?: string | null;
  representative?: string | null;
  address?: string | null;
  councilDistrict?: string | null;
  communityPlan?: string | null;
  zone?: string | null;
  environmentalCase?: string | null;
  alcoholType?: string | null;
  establishmentType?: string | null;
  openingSignalType?: string | null;
  relatedCases?: string[];
  previewImageUrl?: string | null;
  previewImageCaption?: string | null;
  hearingDocUrl?: string | null;
  snippets: HearingSnippet[];
  documentRole?: string | null;
  label?: string | null;
}

function formatHearingSchedule(date?: string | null, time?: string | null): string | null {
  const parts: string[] = [];
  if (date) parts.push(formatDate(date));
  if (time) parts.push(time);
  return parts.length > 0 ? parts.join(" · ") : null;
}

function alcoholChipLabel(alcoholType?: string | null): string | null {
  if (!alcoholType) return null;
  const normalized = alcoholType.toLowerCase();
  if (normalized.includes("full_line")) return "Full-line alcohol";
  if (normalized.includes("beer_wine")) return "Beer & wine";
  if (normalized.includes("none")) return null;
  return formatSnakeCaseLabel(alcoholType);
}

function normalizeHearingDocument(
  document: Record<string, unknown>,
  fallbackRole?: string | null
): HearingDocumentView {
  const snippetsRaw = Array.isArray(document.exact_snippets)
    ? document.exact_snippets
    : [];
  const snippets = snippetsRaw
    .map((entry) => toRecordValue(entry))
    .filter((entry): entry is Record<string, unknown> => Boolean(entry))
    .map((entry) => ({
      label: firstDisplayValue(entry.label) ?? "Notice excerpt",
      text: firstDisplayValue(entry.text) ?? "",
      page: typeof entry.page === "number" ? entry.page : undefined,
    }))
    .filter((entry) => entry.text);

  return {
    caseNumber: firstDisplayValue(document.case_number),
    hearingDate: firstDisplayValue(document.hearing_date, document.signal_date),
    hearingTime: firstDisplayValue(document.hearing_time),
    requestedAction: firstDisplayValue(document.requested_action),
    businessName: firstDisplayValue(document.business_name, document.concept_hint),
    applicant: firstDisplayValue(document.applicant, document.business_owner_operator),
    representative: firstDisplayValue(document.representative),
    address: addressFromRecord(document, ["facility_address", "project_address", "address"]),
    councilDistrict: firstDisplayValue(document.council_district),
    communityPlan: firstDisplayValue(document.community_plan_area),
    zone: firstDisplayValue(document.zone),
    environmentalCase: firstDisplayValue(document.environmental_case),
    alcoholType: firstDisplayValue(document.alcohol_type),
    establishmentType: firstDisplayValue(document.establishment_type),
    openingSignalType: firstDisplayValue(document.opening_signal_type),
    relatedCases: Array.isArray(document.related_case_numbers)
      ? document.related_case_numbers.map((value) => String(value)).filter(Boolean)
      : [],
    previewImageUrl: firstDisplayValue(
      document.preview_image_url,
      Array.isArray(document.images) && document.images.length > 0
        ? toRecordValue(document.images[0])?.preview_image_url
        : null
    ),
    previewImageCaption: firstDisplayValue(
      document.preview_image_caption,
      Array.isArray(document.images) && document.images.length > 0
        ? toRecordValue(document.images[0])?.caption
        : null
    ),
    hearingDocUrl: sourceRecordUrl("la_city_planning_hearing", document),
    snippets,
    documentRole: firstDisplayValue(document.document_role, fallbackRole),
  };
}

function normalizeHearingEvidence(raw: Record<string, unknown>): {
  primary: HearingDocumentView;
  related: HearingDocumentView[];
  date: string | null;
} | null {
  const primaryRaw =
    toRecordValue(raw.primary_document) ??
    toRecordValue(raw);
  if (!primaryRaw) return null;

  const relatedRaw = [
    ...asRecordArray(raw.related_documents),
    ...asRecordArray(raw.documents).filter((document) => {
      const role = firstDisplayValue(document.document_role);
      return role === "related_context";
    }),
  ];
  const primary = normalizeHearingDocument(primaryRaw, "primary");
  const related = relatedRaw
    .map((document) => normalizeHearingDocument(document, "related_context"))
    .filter((document) => document.caseNumber || document.requestedAction);

  const seen = new Set<string>();
  const dedupedRelated = related.filter((document) => {
    const key = document.caseNumber ?? document.hearingDocUrl ?? document.requestedAction ?? "";
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return document.documentRole === "related_context"
      || document.caseNumber !== primary.caseNumber;
  });

  if (
    !primary.caseNumber &&
    !primary.requestedAction &&
    !primary.hearingDate &&
    dedupedRelated.length === 0
  ) {
    return null;
  }

  return {
    primary,
    related: dedupedRelated,
    date: primary.hearingDate ?? null,
  };
}

function HearingDocumentSection({
  document,
}: {
  document: HearingDocumentView;
}) {
  const schedule = formatHearingSchedule(document.hearingDate, document.hearingTime);
  const alcoholLabel = alcoholChipLabel(document.alcoholType);
  const isRelated = document.documentRole === "related_context";
  const pdfLink = document.hearingDocUrl;
  const previewLink = document.previewImageUrl;

  return (
    <div className={cn("min-w-0", isRelated && "mt-1.5 border-t border-slate-100 pt-1.5")}>
      <div className="flex items-start gap-2">
        {previewLink && (
          <a
            href={pdfLink ?? previewLink}
            target="_blank"
            rel="noopener noreferrer"
            className="relative h-12 w-12 flex-none overflow-hidden rounded bg-slate-100 ring-1 ring-inset ring-slate-200"
          >
            <Image
              src={previewLink}
              alt=""
              fill
              className="object-cover"
              sizes="48px"
              unoptimized
            />
          </a>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            {document.caseNumber && (
              pdfLink ? (
                <a
                  href={pdfLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[11px] font-semibold text-slate-800 underline decoration-slate-200 underline-offset-2 hover:text-slate-950"
                >
                  {document.caseNumber}
                </a>
              ) : (
                <span className="font-mono text-[11px] font-semibold text-slate-800">
                  {document.caseNumber}
                </span>
              )
            )}
            {schedule && (
              <span className="text-[10.5px] tabular-nums text-slate-500">{schedule}</span>
            )}
            {alcoholLabel && (
              <span className="text-[10.5px] text-amber-800">{alcoholLabel}</span>
            )}
            {isRelated && (
              <span className="text-[10px] text-slate-400">related</span>
            )}
          </div>
          {document.requestedAction && (
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-600">
              {document.requestedAction}
            </p>
          )}
          {document.applicant && (
            <p className="mt-0.5 truncate text-[10.5px] text-slate-500">
              {document.applicant}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function LaCityPlanningHearingCard({ raw }: { raw: Record<string, unknown> }) {
  const normalized = normalizeHearingEvidence(raw);
  if (!normalized) return null;
  const link = sourceHeaderLink("la_city_planning_hearing", raw);

  return (
    <div>
      <CardHeader
        icon={Gavel}
        title="LA City Planning Hearing"
        date={normalized.date}
        link={link}
      />
      <HearingDocumentSection document={normalized.primary} />
      {normalized.related.map((document) => (
        <HearingDocumentSection
          key={document.caseNumber ?? document.hearingDocUrl ?? document.requestedAction}
          document={document}
        />
      ))}
    </div>
  );
}

function pushRegulatoryCard(
  cards: EvidenceCard[],
  item: NormalizedRegulatoryEvidence | null,
  sortOrder: number
) {
  if (!item || !isRegulatoryEvidenceRenderable(item)) return;
  cards.push({
    type: item.type,
    date: item.date,
    sortOrder,
    evidenceKey: item.source,
    render: () => <RegulatoryEvidenceCard item={item} />,
  });
}

/* ─────────────────────────────────────────────────────────────────────
 *  Bucketed fallback rendering
 *
 *  Every hand-written branch below reads one named evidence key. Sources
 *  without a branch used to reach the client inside `restaurant.evidence`
 *  and render nothing. These helpers give them a card built from their
 *  bucket (see ./evidenceSourceBuckets.ts), so a new scraper is visible the
 *  day it lands instead of the day someone writes a card for it.
 *  ───────────────────────────────────────────────────────────────────── */

/**
 * Which evidence keys the hand-written branches above actually drew a card for
 * — measured on this lead's payload, not declared in advance.
 *
 * This used to be a static list of keys that *have* a hand-written branch, and
 * the fallback skipped every one of them. That reads "a card exists" as "a card
 * rendered", and the two part company the moment a scraper changes shape: the
 * hand-written branch matches nothing, the fallback stands down because the key
 * is on the list, and the lead shows an empty Evidence panel while its evidence
 * sits in the table. That is exactly how a pending Type 47 application at
 * 743 5th Ave rendered as "No evidence available yet".
 *
 * Deciding at runtime removes the failure mode: a branch that renders keeps its
 * hand-written card, and a branch that renders nothing falls through to the
 * bucketed card. Silence now requires the payload to hold no facts at all.
 */
/** Hand-written card types that are named differently from the evidence key
 *  they read. Anything absent here falls through to the key of the same name,
 *  and anything matching neither is treated as "did not render" — the safe
 *  default, since the cost is one extra bucketed card. */
const CARD_TYPE_EVIDENCE_KEY: Readonly<Record<string, string>> = {
  abc_license: "abc_licenses",
  building_permit: "building_permits",
  business_entity: "ca_sos",
  la_city_planning_hearing: "la_city_planning_case",
  glendale_decision_letter: "gov_decision_letter",
  gov_record: "gov_decision_letter",
};

function evidenceKeyOfCard(card: EvidenceCard): string | null {
  if (card.evidenceKey) return baseSource(card.evidenceKey);
  const mapped = CARD_TYPE_EVIDENCE_KEY[card.type];
  if (mapped) return mapped;
  if (card.type.startsWith("bucket:")) return null;
  return card.type;
}

function evidenceKeysWithRenderedCards(cards: EvidenceCard[]): Set<string> {
  const rendered = new Set<string>();
  for (const card of cards) {
    const key = evidenceKeyOfCard(card);
    if (key) rendered.add(key);
  }
  return rendered;
}

/** Card types whose hand-written branch owns its evidence key outright: the
 *  card is a considered editorial view of the payload (a lead brief, an
 *  Instagram roll-up), and a bucketed field dump beside it would be noise
 *  rather than recovered evidence. */
const EDITORIAL_EVIDENCE_KEYS: ReadonlySet<string> = new Set([
  "opening_analysis",
  "manual_audit",
  "instagram_analysis",
  "instagram_community_feed",
  // `web_presence` carries `results[]` — raw search hits whose snippets are
  // scraped page markdown. The generic fallback renders one card per hit, so
  // whenever the hand-written card draws nothing (no site, no socials, or its
  // only link already lifted into the analysis card) the panel filled with
  // "**This article has multiple issues.** Please help **improve it**".
  // There is no version of that payload worth a generic card.
  "web_presence",
]);

const BUCKET_ICONS: Record<EvidenceBucket, React.ComponentType<{ className?: string }>> = {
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
  web_presence: Globe2,
  other: ScrollText,
};

const BUCKET_SORT_ORDER: Record<EvidenceBucket, number> = {
  plan_check: 1, building_permit: 1, health_permit: 1, alcohol_license: 1,
  planning: 2, business_license: 2, business_entity: 2, economic_program: 2,
  press_media: 3, tenant_directory: 4, social: 5, web_presence: 6, other: 7,
};

/** First alias whose value can be shown as text. */
function lookupAlias(index: Map<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    for (const candidate of aliasCandidates(index, key)) {
      const value = toDisplayValue(candidate);
      if (value) return value;
    }
  }
  return null;
}

function bucketedRecordUrl(source: string, record: Record<string, unknown>): string | null {
  return resolvedPublicRecordUrl(baseSource(source), record, [
    record.source_record_url,
    record.detail_url,
    record.source_url,
    record.url,
    record.article_url,
    record.profile_url,
    record.link,
  ]);
}

function normalizeBucketedRecord(
  source: string,
  record: Record<string, unknown>,
  index: number,
  leadName?: string | null,
  leadAddress?: string | null
): NormalizedRegulatoryEvidence | null {
  // A negative probe ("we looked, found nothing") is not customer evidence.
  if (record.found === false || record.found === "false") return null;

  // Bucket by the record's own link when the host is one we can name: the lane
  // name says who fetched the row, the link says what the reader will open.
  const recordUrl = bucketedRecordUrl(source, record);
  const bucket = bucketForRecord(source, recordUrl);
  const aliases = aliasesForBucket(bucket);
  const fields = lowercaseFieldIndex(record);

  // The card is titled by department ("Building Permit"), not by city. The
  // jurisdiction belongs on the portal link, where it tells the reader where
  // the record actually lives.
  const title = departmentLabelForSource(source);
  const portal = portalLabel(source, record, recordUrl);

  const official = bucket === "alcohol_license" ? officialAbcFields(record) : null;
  const facts = officialFacts(record);
  const headline =
    lookupAlias(fields, aliases.headline) ??
    official?.dba ??
    official?.entity ??
    facts.dba ??
    facts.entity ??
    null;
  const identifier =
    official?.licenseNumber ??
    facts.identifier ??
    lookupAlias(fields, aliases.identifier);
  const status =
    official?.status ?? facts.status ?? lookupAlias(fields, aliases.status);
  let date = coerceEvidenceDate(
    officialCardDate(record, bucket, official?.issued ?? facts.issued)
  );
  const description = lookupAlias(fields, aliases.description);
  const actor =
    lookupAlias(fields, aliases.actor) ??
    official?.personnel[0]?.name ??
    official?.entity ??
    facts.actor ??
    facts.entity ??
    null;

  const hearingPeriod =
    typeof record.hearing_period === "string" ? record.hearing_period.trim() : "";
  if (
    date &&
    hearingPeriod &&
    date.slice(0, 7) === hearingPeriod.slice(0, 7) &&
    /^\d{4}-\d{2}-01$/.test(hearingPeriod)
  ) {
    date = hearingPeriod.slice(0, 7);
  }

  const rawAddress = addressFromRecord(record, [
    "address", "site_location", "work_location", "facility_address",
    "street_address", "formatted_address", "resolved_address", "location",
  ]);
  // A commercial-real-estate listing headlines its own address. Printing it
  // twice reads as two facts.
  let address = rawAddress && rawAddress === headline ? null : rawAddress;
  if (!address) address = indianaAtcAddress(record, leadAddress);

  const kind =
    official?.licenseType ?? facts.kind ?? lookupAlias(fields, aliases.kind);
  const kindIsDisposition = Boolean(kind && indianaAtcDispositionLabel(kind));
  const chips = compactRegulatoryChips([
    kind && !kindIsDisposition
      ? { label: formatSnakeCaseLabel(kind) ?? kind, tone: "slate" }
      : null,
    record.menu_live === true ? { label: "Ordering live", tone: "green" } : null,
    record.has_alcohol === true ? { label: "Alcohol", tone: "violet" } : null,
  ]);

  // Quantities the hand-written LA permit path already shows. A long-tail
  // portal publishes the same facts under its own field names.
  const metrics = compactRegulatoryMetrics([
    (() => {
      const valuation = formatCurrency(
        lookupAliasRaw(fields, [
          "const_cost", "valuation", "project_valuation",
          "estimated_value", "job_value", "award_amount",
        ])
      );
      return valuation ? { label: "Valuation", value: valuation, tone: "green" as const } : null;
    })(),
    (() => {
      const size = formatNumberLabel(
        lookupAliasRaw(fields, ["square_footage", "size_sqft", "sqft"]),
        "sq ft"
      );
      return size ? { label: "Size", value: size } : null;
    })(),
    facts.firstSales
      ? { label: "First sales", value: formatDate(facts.firstSales) }
      : null,
  ]);

  // Nothing worth a card — a bare `{found: true, freshness_state: "fresh"}`
  // stub would otherwise render an empty box. This gate matches
  // `isRegulatoryEvidenceRenderable` field for field; anything narrower
  // silently discards rows the renderer would have drawn fine, because a
  // status, an address or a chip is a fact too.
  if (
    !headline && !identifier && !date && !description &&
    !status && !actor && !address && chips.length === 0 && metrics.length === 0
  ) {
    return null;
  }

  const url = bucketedRecordUrl(source, record);

  return {
    type: `bucket:${bucket}`,
    source: baseSource(source),
    key: `bucket-${baseSource(source)}-${index}`,
    title,
    icon: BUCKET_ICONS[bucket],
    date,
    record,
    identifier,
    status,
    statusPositiveValues: ["approved", "issued", "active", "complete", "final"],
    statusWarningValues: [
      "pending",
      "submitted",
      "in review",
      "received",
      "expired",
      "in escrow",
      "transfer",
      "new application",
    ],
    headline,
    description,
    address,
    actorLabel: aliases.actorLabel,
    actor,
    chips,
    metrics,
    leadName,
    // No URL for this portal? Still name it, so the reader knows the issuer.
    // With a URL the portal name becomes the link; without one it still gets
    // named, so the reader always knows who issued the record.
    secondaryMeta: url ? undefined : [portal],
    links: url ? [{ label: portal, url }] : undefined,
  };
}

/** What the reader actually sees on a ledger row. Two rows that agree on every
 *  one of these are the same row twice, whatever differs in the raw payload. */
function renderedRegulatoryFingerprint(item: NormalizedRegulatoryEvidence): string {
  return JSON.stringify([
    item.title, item.identifier, item.status, item.date, item.headline,
    item.description, item.address, item.actor,
    item.chips?.map((chip) => chip.label) ?? [],
    item.metrics?.map((metric) => `${metric.label}:${metric.value}`) ?? [],
    item.links?.map((link) => link.url) ?? [],
  ]);
}

/** Push a card for every evidence key that has not already rendered one. */
function pushBucketedCards(
  cards: EvidenceCard[],
  evidence: Record<string, unknown> | null | undefined,
  leadName?: string | null,
  leadAddress?: string | null
) {
  if (!isPlainRecord(evidence)) return;
  const alreadyRendered = evidenceKeysWithRenderedCards(cards);
  for (const [key, payload] of Object.entries(evidence)) {
    if (key.startsWith("_")) continue;
    const base = baseSource(key);
    // A hand-written card that drew something speaks for its key. One that drew
    // nothing does not, whatever the source list says.
    if (alreadyRendered.has(base)) continue;
    if (EDITORIAL_EVIDENCE_KEYS.has(base)) continue;
    if (isNonDisplaySource(key)) continue;
    if (isWhatsOpeningPayload(payload)) continue;
    if (isPrivatePressPayload(payload)) continue;
    // Portals repeat a row per joined child record — every `license_rows`
    // payload we sampled from `tn_abc_rlps_licenses` carried the same licence
    // three times. Keep the first of each rendered shape.
    const seen = new Set<string>();
    collectBucketRecords(payload).forEach((record, index) => {
      const item = normalizeBucketedRecord(key, record, index, leadName, leadAddress);
      if (!item) return;
      const fingerprint = renderedRegulatoryFingerprint(item);
      if (seen.has(fingerprint)) return;
      seen.add(fingerprint);
      // Sort by the bucket the record actually rendered as. Two records under
      // one key can differ now that a named link can re-bucket one of them.
      const bucket = bucketForRecord(key, bucketedRecordUrl(key, record));
      pushRegulatoryCard(cards, item, BUCKET_SORT_ORDER[bucket]);
    });
  }
}

function compactRegulatoryChips(
  chips: Array<RegulatoryChip | null | undefined>
): RegulatoryChip[] {
  return chips.filter((chip): chip is RegulatoryChip => Boolean(chip?.label));
}

function compactRegulatoryMetrics(
  metrics: Array<RegulatoryMetric | null | undefined>
): RegulatoryMetric[] {
  return metrics.filter((metric): metric is RegulatoryMetric =>
    Boolean(metric?.label && metric.value)
  );
}

function normalizeBuildingPermitRecord(
  permit: Record<string, unknown>,
  idx: number
): NormalizedRegulatoryEvidence | null {
  const identifier = firstDisplayValue(
    permit.permit_number,
    permit.permit_id,
    permit.record_id,
    permit.project_number,
    permit.number,
    permit.case_number
  );
  const headline = firstDisplayValue(
    permit.project_name,
    permit.business_name,
    permit.dba,
    permit.tenant_name
  );
  const status = firstDisplayValue(
    permit.permit_status,
    permit.status,
    permit.status_desc,
    permit.record_status
  );
  const permitType = firstDisplayValue(
    permit.permit_type,
    permit.type,
    permit.permit_group,
    permit.permit_category,
    permit.permit_sub_type
  );
  const workclass = firstDisplayValue(
    permit.workclass,
    permit.work_class,
    permit.business_unit,
    permit.record_type
  );
  const workDescription = firstDisplayValue(
    permit.work_description,
    permit.project_description,
    permit.description,
    permit.permit_description,
    permit.work_desc,
    permit.scope_of_work,
    permit.request_summary,
    permit.job_description
  );
  const date = firstDisplayValue(
    permit.permit_issue_date,
    permit.issue_date,
    permit.issued_date,
    permit.permit_date,
    permit.date,
    permit.issued_at,
    permit.issueDate,
    permit.file_date,
    permit.submitted_date,
    permit.application_date,
    permit.applied_date
  );
  const valuation = formatCurrency(
    permit.valuation ?? permit.project_valuation ?? permit.estimated_value ?? permit.job_value
  );
  const squareFootage = formatNumberLabel(
    permit.square_footage ?? permit.sqft ?? permit.area,
    "sq ft"
  );
  const applicant = firstDisplayValue(
    permit.applicant_name,
    permit.contractor_name,
    permit.owner_name,
    permit.licensed_professional,
    permit.contact_name
  );
  const portalLabel = formatPortalLabel(permit.source_portal);
  const address = addressFromRecord(permit);
  const title = getPermitSignalTitle(permitType, workclass, workDescription);
  const chips = [
    permitType ? { label: permitType, tone: "sky" as const } : null,
    workclass && workclass !== permitType ? { label: workclass, tone: "blue" as const } : null,
    portalLabel ? { label: portalLabel, tone: "slate" as const } : null,
  ];
  const metrics = [
    valuation ? { label: "Valuation", value: valuation, tone: "green" as const } : null,
    squareFootage ? { label: "Size", value: squareFootage } : null,
  ];

  return {
    type: "building_permit",
    source: "building_permits",
    key: `permit-${idx}`,
    title,
    icon: HardHat,
    date,
    record: permit,
    identifier,
    status,
    statusPositiveValues: ["issued", "approved", "completed", "finaled", "ready"],
    statusWarningValues: ["pending", "plan check", "review", "correction", "revision"],
    headline,
    description: workDescription,
    address,
    actorLabel: "Applicant",
    actor: applicant,
    chips: compactRegulatoryChips(chips),
    metrics: compactRegulatoryMetrics(metrics),
    missingFields: missingFieldLabels([
      ["permit number", identifier],
      ["status", status],
      ["date", date],
      ["scope", workDescription ?? headline],
    ]),
  };
}

function getHealthSignalTitle(description: string | null, fallback = "Health Inspection"): string {
  const combined = (description ?? "").toUpperCase();
  if (/PLAN REVIEW|PLAN CHECK|FP0?9|FP10/.test(combined)) return "Health Plan Review";
  if (/\bCOMMISSARY\b/.test(combined)) return "Commissary Permit";
  if (/\bMOBILE\b|FOOD TRUCK/.test(combined)) return "Mobile Food Permit";
  if (/WALK ?THR(U|OUGH)/.test(combined)) return "Health Walkthrough";
  if (/RE0?\d|RE1\d|ROUTINE/.test(combined)) return "Health Permit";
  return fallback;
}

function stripTrailingTag(value: string | null): { tag: string | null; text: string | null } {
  if (!value) return { tag: null, text: null };
  const tagMatch = value.match(/\[([^\]]+)\]\s*$/);
  const tag = tagMatch ? tagMatch[1] : null;
  const text = value.replace(/\s*\[[^\]]+\]\s*$/, "").trim();
  return { tag, text: text || value };
}

function normalizeHealthFacilityRecord(
  facility: Record<string, unknown>,
  idx: number
): NormalizedRegulatoryEvidence | null {
  const headline = firstDisplayValue(facility.name, facility.facility_name, facility.business_name);
  const address = addressFromRecord(facility, ["address", "facility_address", "street_address"]);
  const date = firstDisplayValue(
    facility.last_inspection_date,
    facility.inspection_date,
    facility.date,
    facility.collected_at
  );
  const rawScore = facility.score ?? facility.inspection_score;
  const score = firstDisplayValue(rawScore);
  const city = firstDisplayValue(facility.city, facility.facility_city);
  const identifier = firstDisplayValue(
    facility.facility_id,
    facility.record_number,
    facility.record_id,
    facility.id
  );

  return {
    type: "health_inspection",
    source: "health_inspection",
    key: `health-facility-${idx}`,
    title: "Health Facility Match",
    icon: HeartPulse,
    date,
    record: facility,
    identifier: identifier ? `Facility ${identifier}` : null,
    headline,
    address,
    chips: city ? [{ label: city, tone: "slate" }] : [],
    metrics: score ? [{ label: "Score", value: score, tone: "green" }] : [],
    missingFields: missingFieldLabels([
      ["facility name", headline],
      ["date", date],
      ["address", address],
    ]),
  };
}

function normalizeHealthInspectionRecord(
  inspection: Record<string, unknown>,
  idx: number,
  lastScore?: unknown
): NormalizedRegulatoryEvidence | null {
  const date = firstDisplayValue(
    inspection.inspection_date,
    inspection.date,
    inspection.last_inspection_date,
    inspection.approved_date,
    inspection.collected_at
  );
  const rawDescription = firstDisplayValue(
    inspection.description,
    inspection.inspection_type,
    inspection.permit_type,
    inspection.program_element,
    inspection.result_description
  );
  const { tag, text: description } = stripTrailingTag(rawDescription);
  const status = firstDisplayValue(inspection.status, inspection.result, inspection.disposition);
  const grade = firstDisplayValue(inspection.grade);
  const score = firstDisplayValue(
    inspection.score,
    inspection.inspection_score,
    idx === 0 ? lastScore : undefined
  );
  const headline = firstDisplayValue(
    inspection.facility_name,
    inspection.business_name,
    inspection.dba,
    inspection.name
  );
  const identifier = firstDisplayValue(
    inspection.record_number,
    inspection.record_id,
    inspection.facility_id,
    inspection.permit_number,
    inspection.id
  );
  const address = addressFromRecord(inspection, [
    "facility_address",
    "address",
    "street_address",
  ]);
  const jurisdiction = firstDisplayValue(inspection.jurisdiction, inspection.county, inspection.source_portal);
  const detailHref = normalizeUrl(inspection.detail_href);

  return {
    type: "health_inspection",
    source: "health_inspection",
    key: `health-${idx}`,
    title: getHealthSignalTitle(description, "Health Inspection"),
    icon: HeartPulse,
    date,
    record: inspection,
    identifier,
    status: status ?? grade,
    statusPositiveValues: ["pass", "approved", "issued", "active", "satisfactory", "a"],
    statusWarningValues: ["pending", "review", "correction", "violation", "closed", "b", "c"],
    headline,
    description,
    address,
    chips: compactRegulatoryChips([
      tag ? { label: tag, tone: "violet" as const } : null,
      grade && status !== grade ? { label: `Grade ${grade}`, tone: grade === "A" ? "green" as const : "amber" as const } : null,
      jurisdiction ? { label: jurisdiction, tone: "slate" as const } : null,
    ]),
    metrics: score ? [{ label: "Score", value: score, tone: "green" }] : [],
    missingFields: missingFieldLabels([
      ["record number", identifier],
      ["date", date],
      ["result", status ?? grade],
      ["description", description],
    ]),
    links: detailHref ? [{ label: "View health record", url: detailHref }] : [],
  };
}

function normalizeSdDehPermitRecord(
  permit: Record<string, unknown>,
  idx: number
): NormalizedRegulatoryEvidence | null {
  const headline = firstDisplayValue(permit.dba, permit.business_name, permit.name);
  const permitType = firstDisplayValue(permit.permit_type, permit.type);
  const status = firstDisplayValue(permit.permit_status, permit.status);
  const identifier = firstDisplayValue(permit.record_id, permit.permit_number, permit.id);
  const owner = firstDisplayValue(permit.owner, permit.owner_name);
  const date = firstDisplayValue(permit.source_event_date, permit.signal_date, permit.issue_date);
  const address = addressFromRecord(permit, ["street_address", "address", "facility_address"]);
  const gateReason = firstDisplayValue(permit.gate_reason, permit.reason, permit.description);
  const gateUrl = normalizeUrl(permit.gate_url);
  const conceptType = firstDisplayValue(permit.gate_concept_type, permit.concept_type);

  return {
    type: "sd_deh_permit",
    source: "sd_deh_permit",
    key: `sd-deh-${idx}`,
    title: "SD Food Permit",
    icon: HeartPulse,
    date,
    record: permit,
    identifier,
    status,
    statusPositiveValues: ["issued", "approved", "active"],
    statusWarningValues: ["pending", "review", "inspection", "applicant"],
    headline,
    description: gateReason,
    address,
    actorLabel: "Owner",
    actor: owner,
    chips: compactRegulatoryChips([
      permitType ? { label: permitType, tone: "rose" as const } : null,
      conceptType ? { label: formatSnakeCaseLabel(conceptType) ?? conceptType, tone: "slate" as const } : null,
      permit.gate_prior_tenant_closed === true
        ? { label: "Prior tenant closed", tone: "green" as const }
        : null,
      permit.gate_online_evidence_found === true
        ? { label: "Online evidence found", tone: "blue" as const }
        : null,
    ]),
    missingFields: missingFieldLabels([
      ["record id", identifier],
      ["status", status],
      ["date", date],
      ["address", address],
    ]),
    links: gateUrl ? [{ label: "Web evidence", url: gateUrl }] : [],
  };
}

function normalizePlanningCaseRecord(
  planningCase: Record<string, unknown>,
  idx: number
): NormalizedRegulatoryEvidence | null {
  const identifier = firstDisplayValue(planningCase.case_number, planningCase.project_number);
  const caseType = firstDisplayValue(planningCase.case_subtype, planningCase.case_type, planningCase.type);
  const caseTypeLabel = caseType ? getCaseTypeLabel(caseType) || caseType : null;
  const summary = firstDisplayValue(planningCase.request_summary, planningCase.project_name);
  const description = firstDisplayValue(planningCase.description, planningCase.scope, planningCase.notes);
  const date = firstDisplayValue(
    planningCase.signal_date,
    planningCase.application_date,
    planningCase.biweekly_report_date,
    planningCase.filing_date,
    planningCase.date
  );
  const status = firstDisplayValue(
    planningCase.status,
    planningCase.case_status,
    planningCase.case_determination,
    planningCase.determination
  );
  const address = addressFromRecord(planningCase, [
    "facility_address",
    "project_address",
    "address",
  ]);
  const owner = firstDisplayValue(planningCase.owner_name, planningCase.applicant_name);
  const conceptHint = firstDisplayValue(planningCase.concept_hint);
  const confidence = firstDisplayValue(planningCase.relevance_confidence);

  return {
    type: "la_city_planning_case",
    source: "la_city_planning_case",
    key: `la-planning-${idx}`,
    title: "Planning Case",
    icon: Gavel,
    date,
    record: planningCase,
    identifier,
    status,
    statusPositiveValues: ["approved", "determined", "issued", "complete"],
    statusWarningValues: ["pending", "review", "hearing", "filed"],
    summary,
    description,
    address,
    actorLabel: "Owner",
    actor: owner,
    chips: compactRegulatoryChips([
      caseTypeLabel ? { label: caseTypeLabel, tone: "violet" as const } : null,
      planningCase.has_alcohol === true ? { label: "Alcohol", tone: "amber" as const } : null,
      planningCase.is_change_of_use === true ? { label: "Change of use", tone: "sky" as const } : null,
      planningCase.is_new_construction === true ? { label: "New construction", tone: "green" as const } : null,
    ]),
    secondaryMeta: [
      conceptHint ?? undefined,
      confidence ? `${confidence} confidence` : undefined,
    ].filter((value): value is string => Boolean(value)),
    missingFields: missingFieldLabels([
      ["case number", identifier],
      ["date", date],
      ["request", summary ?? description],
    ]),
  };
}

function normalizeBusinessLicenseRecord(
  license: Record<string, unknown>
): NormalizedRegulatoryEvidence | null {
  const laCityData = toRecordValue(license.la_city_data) ?? {};
  const firstNestedLic = Array.isArray(license.licenses) && license.licenses.length > 0
    ? toRecordValue(license.licenses[0]) ?? {}
    : {};
  const licenseType = firstDisplayValue(
    license.license_type,
    license.business_type,
    license.naics_description,
    laCityData.naics_description,
    laCityData.naics_code_description,
    firstNestedLic.description
  );
  const owner = firstDisplayValue(
    license.owner,
    license.owner_name,
    license.company_name,
    laCityData.owner_name,
    laCityData.business_owner
  );
  const headline = firstDisplayValue(
    license.business_name,
    license.dba,
    license.dba_name,
    laCityData.business_name,
    laCityData.dba_name
  );
  const actualDate = firstDisplayValue(
    license.application_date,
    license.issue_date,
    laCityData.location_start_date,
    license.location_start_date,
    firstNestedLic.issue_date,
    license.application_submitted_at
  );
  const queryFromDate = firstDisplayValue(license.source_query_from_date, license.query_from_date);
  const queryToDate = firstDisplayValue(license.source_query_to_date, license.query_to_date);
  const date = actualDate ?? queryToDate ?? queryFromDate;
  const expirationDate = firstDisplayValue(
    license.expiration_date,
    license.expiry_date,
    firstNestedLic.expiration_date
  );
  const address = addressFromRecord(
    { ...laCityData, ...firstNestedLic, ...license },
    ["address", "street_address", "business_address"]
  );
  const portalLabel = formatPortalLabel(license.source_portal ?? laCityData.source_portal);
  const councilDistrict = firstDisplayValue(laCityData.council_district, license.council_district);
  const status = firstDisplayValue(
    license.status,
    license.license_status,
    firstNestedLic.status,
    queryToDate || queryFromDate ? "recently listed" : undefined
  );
  const identifier = firstDisplayValue(
    license.license_number,
    license.account_num,
    firstNestedLic.license_number
  );
  const queryWindow =
    queryFromDate && queryToDate
      ? `${formatDate(queryFromDate)}-${formatDate(queryToDate)}`
      : queryToDate
        ? `through ${formatDate(queryToDate)}`
        : queryFromDate
          ? `since ${formatDate(queryFromDate)}`
          : null;
  const portalDoesNotExposeLicenseNumber =
    String(license.source_portal ?? "").toLowerCase().endsWith("_hdl");

  return {
    type: "business_license",
    source: "business_license",
    key: "biz-lic",
    title: "Business License",
    icon: Building2,
    date,
    record: license,
    identifier,
    status,
    statusPositiveValues: ["active", "issued", "approved"],
    statusWarningValues: ["intake", "pending", "review"],
    headline,
    summary: licenseType,
    address,
    actorLabel: "Owner",
    actor: owner,
    chips: compactRegulatoryChips([
      portalLabel ? { label: portalLabel, tone: "teal" as const } : null,
      typeof license.has_alcohol === "boolean"
        ? { label: `Alcohol: ${license.has_alcohol ? "Yes" : "No"}`, tone: license.has_alcohol ? "violet" as const : "slate" as const }
        : null,
    ]),
    secondaryMeta: [
      actualDate ? `Issued ${formatDate(actualDate)}` : undefined,
      !actualDate && queryWindow ? `Observed ${queryWindow}` : undefined,
      expirationDate ? `Expires ${formatDate(expirationDate)}` : undefined,
      councilDistrict ? `Council District ${councilDistrict}` : undefined,
    ].filter((value): value is string => Boolean(value)),
    missingFields: missingFieldLabels([
      ["license number", portalDoesNotExposeLicenseNumber ? "not_applicable" : identifier],
      ["status", status],
      ["business name", headline],
      ["date", date],
    ]),
  };
}

function normalizePlanCheckRecord(
  planCheck: Record<string, unknown>
): NormalizedRegulatoryEvidence | null {
  const reviews = Array.isArray(planCheck.plan_reviews)
    ? asRecordArray(planCheck.plan_reviews)
    : [];
  const firstReviewDate = reviews.length > 0
    ? firstDisplayValue(reviews[0].date, reviews[0].review_date)
    : null;
  const date = firstDisplayValue(planCheck.approved_date, planCheck.date, firstReviewDate);
  const status = firstDisplayValue(planCheck.status, planCheck.result);
  const identifier = firstDisplayValue(planCheck.sr_number, planCheck.record_number, planCheck.id);
  const stage = firstDisplayValue(planCheck.current_stage, planCheck.stage);
  const program = firstDisplayValue(planCheck.program_element, planCheck.program, planCheck.description);
  const reviewMeta = reviews.slice(0, 3).map((review) => {
    const reviewType = firstDisplayValue(review.review_type, review.type);
    const reviewDate = firstDisplayValue(review.date, review.review_date);
    const reviewStatus = firstDisplayValue(review.status, review.result);
    return [
      reviewType ? formatSnakeCaseLabel(reviewType) ?? reviewType : null,
      reviewDate ? formatDate(reviewDate) : null,
      reviewStatus,
    ].filter(Boolean).join(" · ");
  }).filter(Boolean);

  return {
    type: "plan_check",
    source: "plan_check",
    key: "plan-check",
    title: "Health Plan Check",
    icon: ClipboardCheck,
    date,
    record: planCheck,
    identifier,
    status,
    statusPositiveValues: ["approved", "complete", "issued"],
    statusWarningValues: ["pending", "corrections", "review"],
    summary: program,
    chips: stage ? [{ label: formatSnakeCaseLabel(stage) ?? stage, tone: "green" }] : [],
    secondaryMeta: reviewMeta,
    missingFields: missingFieldLabels([
      ["record number", identifier],
      ["status", status],
      ["date", date],
      ["program", program],
    ]),
  };
}

const SHARED_HANDLE_PLATFORMS = ["instagram", "facebook", "tiktok", "twitter", "yelp"] as const;

function sharedPlatformFor(
  platformKey: string
): (typeof SHARED_HANDLE_PLATFORMS)[number] | undefined {
  return (
    SHARED_HANDLE_PLATFORMS.find((p) => platformKey.includes(p)) ??
    (platformKey === "x" || platformKey.includes("x.com") ? "twitter" : undefined)
  );
}

function extractSocialHandle(platform: string, rawUrl: string): string | undefined {
  const platformKey = platform.toLowerCase();
  const sharedPlatform = sharedPlatformFor(platformKey);
  if (sharedPlatform) {
    // Guarded: post/reel/story/system URLs yield no handle (a shortcode is
    // not a username), and the host must belong to the platform.
    return extractGuardedSocialHandle(sharedPlatform, rawUrl);
  }

  try {
    const parsed = new URL(rawUrl);
    const firstSegment = parsed.pathname
      .split("/")
      .map((segment) => segment.trim())
      .filter(Boolean)
      .map((segment) => segment.replace(/^@/, ""))[0];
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

type SocialDestinationKind = "profile" | "post" | "reel" | "story" | "video";

function getSocialDestinationKind(
  platform: string,
  rawUrl: string
): SocialDestinationKind {
  const normalizedPlatform = platform.toLowerCase();
  try {
    const parsed = new URL(rawUrl);
    const path = parsed.pathname.toLowerCase();

    if (normalizedPlatform.includes("instagram")) {
      if (/^\/(reel|reels)\//.test(path)) return "reel";
      if (/^\/p\//.test(path)) return "post";
      if (/^\/stories\//.test(path)) return "story";
    }
    if (normalizedPlatform.includes("tiktok") && /\/video\//.test(path)) {
      return "video";
    }
    if (normalizedPlatform.includes("facebook")) {
      if (/\/(reel|videos?|watch)\//.test(path)) return "video";
      if (/\/(posts?|permalink)\//.test(path)) return "post";
    }
    if (
      (normalizedPlatform === "x" || normalizedPlatform.includes("twitter")) &&
      /\/status\//.test(path)
    ) {
      return "post";
    }
    if (normalizedPlatform.includes("linkedin") && /\/posts?\//.test(path)) {
      return "post";
    }
  } catch {
    return "profile";
  }

  return "profile";
}

function formatSocialLabel(
  platform: string,
  handle: string | undefined,
  url: string
): string {
  const normalized = platform.toLowerCase();
  const platformLabel = normalizeSourceDisplay(platform);
  const destination = getSocialDestinationKind(platform, url);

  if (destination !== "profile") {
    return `${platformLabel} ${destination}`;
  }

  if (!handle) return `${platformLabel} profile`;

  if (normalized.includes("instagram")) {
    return `Instagram profile · @${handle}`;
  }

  if (normalized.includes("facebook")) {
    return `Facebook page · ${handle}`;
  }

  return `${platformLabel} profile · @${handle}`;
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

type WebSourceBrand = {
  label: string;
  iconSrc?: string;
  iconAlt?: string;
  chipClassName: string;
  countClassName: string;
};

const SOURCE_BRAND_STYLES = {
  instagram: {
    chipClassName:
      "border-pink-100 bg-pink-50 text-pink-700 hover:border-pink-200 hover:bg-pink-100/80",
    countClassName: "text-pink-500",
  },
  facebook: {
    chipClassName:
      "border-blue-100 bg-blue-50 text-blue-700 hover:border-blue-200 hover:bg-blue-100/80",
    countClassName: "text-blue-500",
  },
  whatnow: {
    chipClassName:
      "border-amber-100 bg-amber-50 text-amber-800 hover:border-amber-200 hover:bg-amber-100/80",
    countClassName: "text-amber-600",
  },
  eater: {
    chipClassName:
      "border-red-100 bg-red-50 text-red-700 hover:border-red-200 hover:bg-red-100/80",
    countClassName: "text-red-500",
  },
  infatuation: {
    chipClassName:
      "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50",
    countClassName: "text-slate-500",
  },
  tiktok: {
    chipClassName:
      "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50",
    countClassName: "text-slate-500",
  },
  yelp: {
    chipClassName:
      "border-rose-100 bg-rose-50 text-rose-700 hover:border-rose-200 hover:bg-rose-100/80",
    countClassName: "text-rose-500",
  },
  doordash: {
    chipClassName:
      "border-red-100 bg-red-50 text-red-700 hover:border-red-200 hover:bg-red-100/80",
    countClassName: "text-red-500",
  },
  ubereats: {
    chipClassName:
      "border-emerald-100 bg-emerald-50 text-emerald-700 hover:border-emerald-200 hover:bg-emerald-100/80",
    countClassName: "text-emerald-500",
  },
  seamless: {
    chipClassName:
      "border-red-100 bg-red-50 text-red-700 hover:border-red-200 hover:bg-red-100/80",
    countClassName: "text-red-500",
  },
  postmates: {
    chipClassName:
      "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100",
    countClassName: "text-slate-500",
  },
  tripadvisor: {
    chipClassName:
      "border-green-100 bg-green-50 text-green-800 hover:border-green-200 hover:bg-green-100/80",
    countClassName: "text-green-600",
  },
  caviar: {
    chipClassName:
      "border-orange-100 bg-orange-50 text-orange-700 hover:border-orange-200 hover:bg-orange-100/80",
    countClassName: "text-orange-500",
  },
  google: {
    chipClassName:
      "border-emerald-100 bg-emerald-50 text-emerald-700 hover:border-emerald-200 hover:bg-emerald-100/80",
    countClassName: "text-emerald-500",
  },
  grubhub: {
    chipClassName:
      "border-orange-100 bg-orange-50 text-orange-700 hover:border-orange-200 hover:bg-orange-100/80",
    countClassName: "text-orange-500",
  },
  partner: {
    chipClassName:
      "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50",
    countClassName: "text-slate-500",
  },
  fallback: {
    chipClassName:
      "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
    countClassName: "text-slate-400",
  },
} as const;

interface WebSourceBrandDef {
  style: keyof typeof SOURCE_BRAND_STYLES;
  label: string;
  iconSrc?: string;
  iconAlt?: string;
  /** Matched against the group's domain / sample URL. */
  domains: string[];
  /** Matched against outlet + sourceType only — never titles/captions,
   *  so common words ("toast", "square", "tock") can't mislabel a source. */
  outletTokens?: string[];
}

const WEB_SOURCE_BRAND_DEFS: WebSourceBrandDef[] = [
  { style: "instagram", label: "Instagram", iconSrc: "/icons/Instagram_icon.webp", iconAlt: "Instagram", domains: ["instagram.com"], outletTokens: ["instagram"] },
  { style: "facebook", label: "Facebook", iconSrc: "/icons/facebook-official.svg", iconAlt: "Facebook", domains: ["facebook.com", "fb.com"], outletTokens: ["facebook"] },
  { style: "whatnow", label: "WhatNow", iconSrc: "/icons/whatnow.png", iconAlt: "WhatNow", domains: ["whatnow"], outletTokens: ["whatnow", "what now"] },
  { style: "eater", label: "Eater", iconSrc: "/icons/eater.svg", iconAlt: "Eater", domains: ["eater.com"], outletTokens: ["eater"] },
  { style: "infatuation", label: "Infatuation", iconSrc: "/icons/infatuation.png", iconAlt: "Infatuation", domains: ["theinfatuation.com"], outletTokens: ["infatuation"] },
  { style: "tiktok", label: "TikTok", iconSrc: "/icons/tiktok-official.svg", iconAlt: "TikTok", domains: ["tiktok.com"], outletTokens: ["tiktok"] },
  { style: "yelp", label: "Yelp", iconSrc: "/icons/yelp_icon.svg", iconAlt: "Yelp", domains: ["yelp.com"], outletTokens: ["yelp"] },
  { style: "doordash", label: "DoorDash", iconSrc: "/icons/doordash.png", iconAlt: "DoorDash", domains: ["doordash.com"], outletTokens: ["doordash", "door dash"] },
  { style: "ubereats", label: "Uber Eats", iconSrc: "/icons/ubereats.png", iconAlt: "Uber Eats", domains: ["ubereats.com", "uber.com/store", "uber.com/eats"], outletTokens: ["uber eats", "ubereats"] },
  { style: "seamless", label: "Seamless", iconSrc: "/icons/seamless.png", iconAlt: "Seamless", domains: ["seamless.com"] },
  { style: "postmates", label: "Postmates", iconSrc: "/icons/postmates.png", iconAlt: "Postmates", domains: ["postmates.com"], outletTokens: ["postmates"] },
  { style: "tripadvisor", label: "Tripadvisor", iconSrc: "/icons/tripadvisor.png", iconAlt: "Tripadvisor", domains: ["tripadvisor.com"], outletTokens: ["tripadvisor", "trip advisor"] },
  { style: "caviar", label: "Caviar", iconSrc: "/icons/caviar.png", iconAlt: "Caviar", domains: ["trycaviar.com", "caviar.com"] },
  { style: "grubhub", label: "Grubhub", iconSrc: "/icons/grubhub.png", iconAlt: "Grubhub", domains: ["grubhub.com"], outletTokens: ["grubhub", "grub hub"] },
  { style: "partner", label: "OpenTable", iconSrc: "/logos/opentable.png", iconAlt: "OpenTable", domains: ["opentable.com"], outletTokens: ["opentable", "open table"] },
  { style: "partner", label: "Resy", iconSrc: "/logos/resy.png", iconAlt: "Resy", domains: ["resy.com"] },
  { style: "partner", label: "Tock", iconSrc: "/logos/tock.png", iconAlt: "Tock", domains: ["exploretock.com"] },
  { style: "partner", label: "ChowNow", iconSrc: "/logos/chownow.png", iconAlt: "ChowNow", domains: ["chownow.com"], outletTokens: ["chownow", "chow now"] },
  { style: "partner", label: "Toast", iconSrc: "/logos/toast.png", iconAlt: "Toast", domains: ["toasttab.com"] },
  { style: "partner", label: "SevenRooms", iconSrc: "/logos/sevenrooms.png", iconAlt: "SevenRooms", domains: ["sevenrooms.com"], outletTokens: ["sevenrooms", "seven rooms"] },
  { style: "partner", label: "Clover", iconSrc: "/logos/clover.png", iconAlt: "Clover", domains: ["clover.com"] },
  { style: "partner", label: "Square", iconSrc: "/logos/square.png", iconAlt: "Square", domains: ["squareup.com", "square.site"] },
  { style: "google", label: "Google", iconSrc: "/icons/google-official.svg", iconAlt: "Google", domains: ["google.com", "maps.app.goo.gl"], outletTokens: ["google maps"] },
];

function brandFromDef(def: WebSourceBrandDef): WebSourceBrand {
  return {
    label: def.label,
    iconSrc: def.iconSrc,
    iconAlt: def.iconAlt,
    ...SOURCE_BRAND_STYLES[def.style],
  };
}

function getWebSourceBrand(group: SourceDomainGroup): WebSourceBrand {
  const sample = group.sources[0];
  // Domain identifies the brand; free text is only trusted for the outlet
  // and sourceType fields (titles/captions routinely contain brand words).
  const domainHaystack = [group.domain, sample?.url]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const outletHaystack = [sample?.outlet, sample?.sourceType]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  for (const def of WEB_SOURCE_BRAND_DEFS) {
    if (def.domains.some((domain) => domainHaystack.includes(domain))) {
      return brandFromDef(def);
    }
  }
  if (outletHaystack) {
    for (const def of WEB_SOURCE_BRAND_DEFS) {
      if (def.outletTokens?.some((token) => outletHaystack.includes(token))) {
        return brandFromDef(def);
      }
    }
  }

  const host = articleHostFromUrl(sample?.url) || group.domain;
  return {
    label: host,
    iconSrc: faviconUrlForHost(host) ?? undefined,
    iconAlt: host,
    ...SOURCE_BRAND_STYLES.fallback,
  };
}

function trimTextAtWord(value: string, maxLength: number): string {
  const compact = value.replace(/\s+/g, " ").trim();
  if (compact.length <= maxLength) return compact;
  const sliced = compact.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(" ");
  return `${sliced.slice(0, lastSpace > 80 ? lastSpace : maxLength).trim()}...`;
}

function isLowValueSocialSentence(value: string): boolean {
  const lower = value.toLowerCase();
  if (/\b(follow|save this|tag someone|link in bio|comment|share|sign up|log in|see more)\b/.test(lower)) {
    return true;
  }
  if (/\byour first taste\b|\bfavorite froyo\b|\bfoodie\b|\bdelicious\b/.test(lower)) {
    return true;
  }
  const words = lower.split(/\s+/).filter(Boolean);
  return words.length <= 2 && !/\d/.test(lower);
}

function formatWebResearchSummaryForDisplay(value: string): string {
  const cleaned = value
    .replace(/\s+/g, " ")
    .replace(/\s*[·•]\s*/g, ". ")
    .replace(/\bRight now\s+\.{2,}\s*/gi, "")
    .replace(/\s*,?\s+and\s+I\s+(?:ended up|was|am|have|had|went|stopped|visited)[^.?!]*[.?!]/gi, ".")
    .replace(/\b(?:Follow for more|Follow us|Save this one|Tag someone|Link in bio)\b.*$/i, "")
    .replace(/#[A-Za-z0-9_]+/g, "")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/\.{3,}/g, ".")
    .replace(/\.\s*\./g, ".")
    .trim();

  const sentences = (cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [cleaned])
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .filter((sentence) => !isLowValueSocialSentence(sentence));

  if (sentences.length === 0) {
    return trimTextAtWord(cleaned || value, 260);
  }

  const selected: string[] = [];
  for (const sentence of sentences) {
    if (selected.length === 0) {
      selected.push(sentence);
      continue;
    }

    const isAddressLike = /\b\d{1,6}\s+[A-Za-z0-9]/.test(sentence);
    const hasTimingSignal = /\b(open|opened|opening|coming soon|grand opening|soft opening|available)\b/i.test(sentence);
    if (isAddressLike || hasTimingSignal || selected.length < 2) {
      selected.push(sentence);
    }

    if (selected.length >= 2) break;
  }

  return trimTextAtWord(selected.join(" "), 280);
}

function formatSourceDetailText(value: string | undefined, maxLength = 220): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/\s+/g, " ")
    .replace(/\bRight now\s+\.{2,}\s*/gi, "")
    .replace(/\s*,?\s+and\s+I\s+(?:ended up|was|am|have|had|went|stopped|visited)[^.?!]*[.?!]/gi, ".")
    .replace(
      /\b(Log In|Sign Up|Forgot Account|See more|View more comments|Save this one|Follow for more|Follow us|Tag someone|Link in bio)\b.*$/i,
      ""
    )
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
  return cleaned ? trimTextAtWord(cleaned, maxLength) : null;
}

function firstUrlFromValue(value: unknown): string | undefined {
  const direct = normalizeUrl(value);
  if (direct) return direct;
  if (!Array.isArray(value)) return undefined;
  for (const entry of value) {
    const url = normalizeUrl(entry);
    if (url) return url;
    if (entry && typeof entry === "object") {
      const record = entry as Record<string, unknown>;
      const nestedUrl = normalizeUrl(
        record.src ??
          record.url ??
          record.image_url ??
          record.thumbnail ??
          record.display_url
      );
      if (nestedUrl) return nestedUrl;
    }
  }
  return undefined;
}

function extractWebSourceImageUrl(entry: Record<string, unknown>): string | undefined {
  return firstUrlFromValue(
    entry.image_url ??
      entry.imageUrl ??
      entry.thumbnail ??
      entry.thumbnail_url ??
      entry.thumbnailUrl ??
      entry.display_url ??
      entry.media_url ??
      entry.photo_url ??
      entry.image_urls ??
      entry.images
  );
}

function extractWebSourceUrl(entry: Record<string, unknown>): string | undefined {
  return firstUrlFromValue(
    entry.url ??
      entry.link ??
      entry.href ??
      entry.permalink ??
      entry.post_url ??
      entry.postUrl ??
      entry.source_url ??
      entry.sourceUrl ??
      entry.canonical_url ??
      entry.canonicalUrl ??
      entry.page_url ??
      entry.pageUrl ??
      entry.profile_url ??
      entry.profileUrl ??
      entry.facebook_url ??
      entry.instagram_url ??
      entry.tiktok_url
  );
}

function extractHandleFromText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const match = value.match(/@([A-Za-z0-9_.]{2,30})/);
  return match ? `@${match[1]}` : undefined;
}

function formatWebSourcePoster(source: NormalizedWebResearchSignal, brand: WebSourceBrand): string | null {
  // The URL is the only trustworthy poster signal — captions/snippets are
  // full of @mentions of *other* accounts, so never mine them for a poster.
  const brandPlatform =
    brand.label === "Instagram"
      ? ("instagram" as const)
      : brand.label === "Facebook"
        ? ("facebook" as const)
        : brand.label === "TikTok"
          ? ("tiktok" as const)
          : undefined;
  const urlHandle =
    brandPlatform && source.url
      ? extractGuardedSocialHandle(brandPlatform, source.url)
      : undefined;
  const poster = (
    (urlHandle ? `@${urlHandle}` : null) ||
    source.author ||
    extractHandleFromText(source.title) ||
    (source.outlet ? normalizeSourceDisplay(source.outlet) : null)
  );
  if (!poster || poster.toLowerCase() === brand.label.toLowerCase()) return null;
  if (
    brand.label === "Instagram" &&
    !poster.startsWith("@") &&
    poster !== brand.label
  ) {
    return `@${poster.replace(/^@/, "")}`;
  }
  return poster;
}

function formatWebSourcePostTitle(source: NormalizedWebResearchSignal, brand: WebSourceBrand): string | null {
  const cleaned = source.title
    .replace(/\s*[-–|]\s*Instagram\b.*$/i, "")
    .replace(/\s*[-–|]\s*Facebook\b.*$/i, "")
    .replace(/\s*[-–|]\s*TikTok\b.*$/i, "")
    .replace(/\s+on\s+Instagram\b:?/i, "")
    .replace(/\s+on\s+Facebook\b:?/i, "")
    .replace(/\s+on\s+TikTok\b:?/i, "")
    .replace(/\s*·\s*(Instagram|Facebook|TikTok)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.toLowerCase() === brand.label.toLowerCase()) return null;
  return cleaned;
}

function formatWebSourceContents(source: NormalizedWebResearchSignal): string | null {
  return formatSourceDetailText(source.snippet, 120);
}

function formatWebSourceChipLabel(
  source: NormalizedWebResearchSignal,
  brand: WebSourceBrand
): string {
  const url = source.url;
  const domain = url ? canonicalDomainFromValue(url) : null;
  const poster = formatWebSourcePoster(source, brand);

  if (url && domain && /(^|\.)(instagram|facebook|tiktok|x|twitter)\.com$/.test(domain)) {
    const destination = getSocialDestinationKind(brand.label, url);
    const destinationLabel = `${brand.label} ${destination}`;
    return poster ? `${destinationLabel} · ${poster}` : destinationLabel;
  }

  if (
    /\b(news|press|article|publication)\b/i.test(source.sourceType ?? "") ||
    Boolean(source.outlet) ||
    isGenericArticleSourceLabel(source.sourceType) ||
    ["WhatNow", "Eater", "Infatuation"].includes(brand.label)
  ) {
    const host = url ? articleHostFromUrl(url) : "";
    const knownBrand = WEB_SOURCE_BRAND_DEFS.some((def) => def.label === brand.label);
    if (host && !knownBrand) return host;
    if (host && isGenericArticleSourceLabel(brand.label)) return host;
    if (knownBrand) return `${brand.label} article`;
    return host || brand.label;
  }

  if (url) {
    const destinationLabel = websiteLinkLabel(url, "community");
    if (!destinationLabel.endsWith(" source")) return destinationLabel;
  }

  return `${brand.label} source`;
}

function WebResearchSourceChip({ group }: { group: SourceDomainGroup }) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const brand = getWebSourceBrand(group);
  const primarySource = group.sources.find((source) => source.url);
  const chipLabel = group.sources[0]
    ? formatWebSourceChipLabel(group.sources[0], brand)
    : `${brand.label} source`;
  const triggerLabel = primarySource?.url
    ? `Open ${chipLabel} in a new tab`
    : `Show ${chipLabel} details`;
  const triggerClassName = cn(
    EVIDENCE_CHIP_LG,
    "border-amber-200 bg-amber-50/70 text-amber-900 hover:border-amber-300 hover:bg-amber-100/80"
  );
  const triggerContent = (
    <>
      <span className={EVIDENCE_CHIP_ICON_TILE}>
        {brand.iconSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brand.iconSrc}
            alt={brand.iconAlt ?? ""}
            className="h-3.5 w-3.5 object-contain"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Globe2 className="h-3 w-3 text-slate-500" />
        )}
      </span>
      <span className="truncate">{chipLabel}</span>
      {primarySource?.url && (
        <ExternalLink className="h-2.5 w-2.5 flex-shrink-0 opacity-60" />
      )}
    </>
  );

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setOpen(true);
  };

  const queueClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 140);
  };

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger asChild>
        {primarySource?.url ? (
          <a
            href={primarySource.url}
            target="_blank"
            rel="noopener noreferrer"
            onMouseEnter={cancelClose}
            onMouseLeave={queueClose}
            onFocus={cancelClose}
            onBlur={queueClose}
            className={triggerClassName}
            aria-label={triggerLabel}
            title={triggerLabel}
          >
            {triggerContent}
          </a>
        ) : (
          <button
            type="button"
            onMouseEnter={cancelClose}
            onMouseLeave={queueClose}
            onFocus={cancelClose}
            onBlur={queueClose}
            className={triggerClassName}
            aria-label={triggerLabel}
            title={triggerLabel}
          >
            {triggerContent}
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        collisionPadding={12}
        onMouseEnter={cancelClose}
        onMouseLeave={queueClose}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        className="z-[100] w-[min(17rem,calc(100vw-2rem))] overflow-hidden rounded-lg border-slate-200 bg-white p-0 text-slate-900 shadow-xl"
      >
        <div className="max-h-48 overflow-y-auto p-1">
          {group.sources.map((source, index) => {
            const poster = formatWebSourcePoster(source, brand);
            const detail = formatWebSourceContents(source);
            const title = formatSourceDetailText(source.title, 140) ?? source.title;
            const postTitle = formatWebSourcePostTitle(source, brand);
            const inlineTitle = postTitle ?? (!poster ? "Source post" : null);
            const row = (
              <>
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-white">
                  {source.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={source.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  ) : brand.iconSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={brand.iconSrc}
                      alt=""
                      className="h-5 w-5 object-contain"
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <Globe2 className="h-4 w-4 text-slate-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1">
                    <p className="min-w-0 truncate text-[11px] leading-4 text-slate-800">
                      {poster && (
                        <span className="font-semibold text-slate-950">
                          {poster}
                        </span>
                      )}
                      {poster && postTitle && " "}
                      {inlineTitle && (
                        <span className="font-medium text-slate-700">
                          {inlineTitle}
                        </span>
                      )}
                    </p>
                    {source.url && <ExternalLink className="h-2.5 w-2.5 flex-shrink-0 text-slate-400" />}
                  </div>
                  {detail && (
                    <p className="truncate text-[10px] leading-4 text-slate-500">
                      {detail}
                    </p>
                  )}
                </div>
              </>
            );

            return source.url ? (
              <a
                key={source.url ?? `${source.title}-${index}`}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-slate-50"
                title={title}
              >
                {row}
              </a>
            ) : (
              <div
                key={`${source.title}-${index}`}
                className="flex items-center gap-2 rounded-lg px-1.5 py-1 text-left"
                title={title}
              >
                {row}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

type OnlineEvidenceLink = {
  key: string;
  label: string;
  url: string;
  iconSrc?: string;
  kind: "official" | "community" | "press" | "ordering";
};

function websiteDisplayLabel(url: string): string {
  return canonicalDomainFromValue(url) ?? url;
}

const THIRD_PARTY_WEBSITE_LABELS: Record<string, string> = {
  "redfin.com": "Redfin property listing",
  "homes.com": "Homes.com property listing",
  "zillow.com": "Zillow property listing",
  "realtor.com": "Realtor.com property listing",
  "trulia.com": "Trulia property listing",
  "pmz.com": "PMZ property listing",
  "yelp.com": "Yelp business listing",
  "tripadvisor.com": "Tripadvisor listing",
  "google.com": "Google listing",
  "maps.google.com": "Google Maps listing",
};

function websiteLinkKind(url: string): OnlineEvidenceLink["kind"] {
  const domain = canonicalDomainFromValue(url);
  if (!domain) return "community";

  const normalizedDomain = domain.replace(/^www\./, "");
  const isKnownThirdParty = Object.keys(THIRD_PARTY_WEBSITE_LABELS).some(
    (candidate) =>
      normalizedDomain === candidate || normalizedDomain.endsWith(`.${candidate}`)
  );
  const isSocial = /(^|\.)(instagram|facebook|tiktok|x|twitter|linkedin)\.com$/.test(
    normalizedDomain
  );
  const isPublisher = /(^|\.)(eater|whatnow|theinfatuation|expressnews|culturemap|sacurrent|ksat|ajc|chron|houstonchronicle|dallasnews|austinchronicle|roughdraftatlanta|atlantamagazine|businessdebut|decaturish)\.com$/.test(
    normalizedDomain
  );

  if (isPublisher) return "press";
  if (isSocial) {
    const platform = normalizedDomain.split(".").at(-2) ?? normalizedDomain;
    return getSocialDestinationKind(platform, url) === "profile"
      ? "official"
      : "community";
  }
  return isKnownThirdParty ? "community" : "official";
}

function websiteLinkLabel(url: string, kind: OnlineEvidenceLink["kind"]): string {
  const domain = canonicalDomainFromValue(url)?.replace(/^www\./, "");
  if (!domain) return "Website";

  const socialPlatform = domain === "x.com" || domain.endsWith(".x.com")
    ? "x"
    : ["instagram", "facebook", "tiktok", "twitter", "linkedin"].find(
        (platform) =>
          domain === `${platform}.com` || domain.endsWith(`.${platform}.com`)
      );
  if (socialPlatform) {
    return formatSocialLabel(
      socialPlatform,
      extractSocialHandle(socialPlatform, url),
      url
    );
  }

  const thirdPartyLabel = Object.entries(THIRD_PARTY_WEBSITE_LABELS).find(
    ([candidate]) => domain === candidate || domain.endsWith(`.${candidate}`)
  )?.[1];
  if (thirdPartyLabel) return thirdPartyLabel;
  if (kind === "press") return websiteDisplayLabel(url);
  return kind === "official" ? "Official website" : `${websiteDisplayLabel(url)} source`;
}

function addWebsiteLink(
  links: Map<string, OnlineEvidenceLink>,
  value: unknown
) {
  const url = normalizeUrl(value);
  if (!url) return;
  const domain = canonicalDomainFromValue(url);
  if (!domain) return;
  const kind = websiteLinkKind(url);
  const key = kind === "official" ? domain : url.replace(/[?#].*$/, "").replace(/\/$/, "");
  if (links.has(key)) return;
  const { icon } = getSourceIconAndDomain(url);
  links.set(key, {
    key,
    label: websiteLinkLabel(url, kind),
    url,
    iconSrc: icon ?? undefined,
    kind,
  });
}

function addSocialLink(
  links: Map<string, OnlineEvidenceLink>,
  platform: string,
  urlValue: unknown,
  handleValue?: unknown
) {
  const normalizedPlatform = normalizePlatform(platform);
  const rawUrl = toStringValue(urlValue)?.trim();
  let handle = toStringValue(handleValue)?.replace(/^@/, "").trim();
  const looksLikeHandle = rawUrl && !rawUrl.includes(".") && !/^https?:\/\//i.test(rawUrl);
  let url = looksLikeHandle ? null : normalizeUrl(rawUrl);

  if (!handle && looksLikeHandle) {
    handle = rawUrl.replace(/^@/, "");
  }

  if (!url && handle) {
    if (normalizedPlatform.includes("instagram")) {
      url = `https://www.instagram.com/${handle}/`;
    } else if (normalizedPlatform.includes("facebook")) {
      url = `https://www.facebook.com/${handle}/`;
    } else if (normalizedPlatform.includes("tiktok")) {
      url = `https://www.tiktok.com/@${handle}/`;
    }
  }
  if (!url) return;

  const key = canonicalSocialKey(normalizedPlatform, url) ??
    (handle ? `${normalizedPlatform}:${handle.toLowerCase()}` : null);
  if (!key || links.has(key)) return;

  const displayHandle = handle || extractSocialHandle(normalizedPlatform, url);
  const destination = getSocialDestinationKind(normalizedPlatform, url);
  const { icon } = getSourceIconAndDomain(url);
  links.set(key, {
    key,
    label: formatSocialLabel(normalizedPlatform, displayHandle, url),
    url,
    iconSrc: icon ?? undefined,
    kind: destination === "profile" ? "official" : "community",
  });
}

function collectOnlineWebsiteLinks(
  evidence: Record<string, unknown>,
  webResearch: NormalizedWebResearch
): OnlineEvidenceLink[] {
  const links = new Map<string, OnlineEvidenceLink>();
  addWebsiteLink(links, webResearch.website);

  const websiteEvidence = toRecordValue(evidence.website);
  addWebsiteLink(links, websiteEvidence?.url);

  const webPresence = toRecordValue(evidence.web_presence);
  const officialWebsite = toRecordValue(webPresence?.official_website);
  addWebsiteLink(links, officialWebsite?.url);
  addWebsiteLink(links, webPresence?.website_url);
  addWebsiteLink(links, webPresence?.website);

  const googleMaps = toRecordValue(evidence.google_maps);
  if (googleMaps) {
    addWebsiteLink(links, firstPartyWebsiteFromMapsRecord(googleMaps));
  }

  return Array.from(links.values());
}

function collectOnlineSocialLinks(
  evidence: Record<string, unknown>,
  webResearch: NormalizedWebResearch
): OnlineEvidenceLink[] {
  const links = new Map<string, OnlineEvidenceLink>();

  for (const social of webResearch.socialMediaPages) {
    addSocialLink(links, social.platform, social.url, social.handle);
  }

  const instagramEvidence = toRecordValue(evidence.instagram);
  addSocialLink(links, "instagram", instagramEvidence?.url);

  const webPresence = toRecordValue(evidence.web_presence);
  const socialMedia = toRecordValue(webPresence?.social_media);
  if (socialMedia) {
    const claudeAnalysis = toRecordValue(socialMedia.claude_analysis);
    const accountsFound = claudeAnalysis?.accounts_found;
    if (Array.isArray(accountsFound)) {
      for (const account of accountsFound) {
        const record = toRecordValue(account);
        if (!record) continue;
        addSocialLink(links, toStringValue(record.platform) ?? "source", record.url, record.handle);
      }
    }

    for (const [platform, value] of Object.entries(socialMedia)) {
      if (platform === "claude_analysis") continue;
      const record = toRecordValue(value);
      if (record) {
        addSocialLink(links, platform, record.url, record.handle);
      } else {
        addSocialLink(links, platform, value);
      }
    }
  }

  return Array.from(links.values());
}

function OnlineEvidenceChip({ link }: { link: OnlineEvidenceLink }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      title={link.url}
      aria-label={`Open ${link.label} in a new tab`}
      className={cn(
        EVIDENCE_CHIP_LG,
        link.kind === "official" &&
          "border-sky-200 bg-sky-50 text-sky-800 hover:border-sky-300 hover:bg-sky-100/80",
        (link.kind === "community" || link.kind === "press") &&
          "border-amber-200 bg-amber-50/70 text-amber-900 hover:border-amber-300 hover:bg-amber-100/80",
        link.kind === "ordering" &&
          "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
      )}
    >
      <span className={EVIDENCE_CHIP_ICON_TILE}>
        {link.iconSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={link.iconSrc}
            alt=""
            className="h-3.5 w-3.5 object-contain"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <Globe2 className="h-3 w-3 text-slate-500" />
        )}
      </span>
      <span className="truncate">{link.label}</span>
      <ExternalLink className="h-2.5 w-2.5 flex-shrink-0 opacity-60" />
    </a>
  );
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

  // Summary fallback chain (extended 2026-05-06):
  //   1. payload.summary (canonical)
  //   2. payload.ai_summary (sd_enrich agent + new web_intel writes)
  //   3. payload.answer / payload.results_summary (older shapes)
  //   4. snippet aggregation from payload.results — used when the LLM
  //      classifier silently failed (`classifier_failed: true`) and we'd
  //      otherwise render a card with no summary even though Serper found
  //      results. See feedback_evidence_pipeline_gaps_2026_05_06.
  let summary =
    toStringValue(payload.summary) ||
    toStringValue(payload.ai_summary) ||
    toStringValue(payload.answer) ||
    toStringValue(payload.results_summary);
  if (!summary && Array.isArray(payload.results)) {
    const snippets: string[] = [];
    for (const r of (payload.results as unknown[]).slice(0, 3)) {
      if (!r || typeof r !== "object") continue;
      const snip =
        toStringValue((r as Record<string, unknown>).snippet) ||
        toStringValue((r as Record<string, unknown>).title);
      if (snip) snippets.push(snip.length > 160 ? snip.slice(0, 160) + "…" : snip);
    }
    if (snippets.length > 0) summary = snippets.join(" · ");
  }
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
      : Array.isArray(payload.results)
        ? (payload.results as unknown[])
        : [];

  const newsArticles: Array<NormalizedWebResearchSignal> = [];
  if (Array.isArray(payload.news_articles)) {
    for (const entry of payload.news_articles as unknown[]) {
      if (!entry || typeof entry !== "object") continue;
      const title =
        toStringValue((entry as Record<string, unknown>).title) ||
        toStringValue((entry as Record<string, unknown>).headline);
      if (!title) continue;
      const entryRecord = entry as Record<string, unknown>;
      const url = extractWebSourceUrl(entryRecord);
      newsArticles.push({
        title,
        url: url ?? undefined,
        outlet: toStringValue(entryRecord.outlet) ?? undefined,
        snippet: toStringValue(entryRecord.snippet) ?? undefined,
        imageUrl: extractWebSourceImageUrl(entryRecord),
        author:
          toStringValue(entryRecord.author) ??
          toStringValue(entryRecord.source_handle) ??
          undefined,
        // The pipeline's news classifier sometimes buckets social posts and
        // platform-hosted business blogs as news — a social-host URL is a
        // social source to the reader, not press.
        sourceType: url && socialPlatformForUrl(url) ? "Social" : "News",
      });
    }
  }

  const mappedSources = (Array.isArray(sourceRows) ? sourceRows : [])
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const entryRecord = entry as Record<string, unknown>;
      const title =
        toStringValue(entryRecord.title) ||
        toStringValue(entryRecord.headline) ||
        toStringValue(entryRecord.name) ||
        toStringValue(entryRecord.details);
      if (!title) return null;
      const url = extractWebSourceUrl(entryRecord);
      const sourceType =
        normalizeSourceType(
          entryRecord.source_type ??
            entryRecord.sourceType
        ) ?? "Signal";
      const relevance = normalizeNumber(
        entryRecord.relevance_score ??
          entryRecord.relevanceScore
      );
      return {
        title,
        url: url ?? undefined,
        sourceType,
        relevanceScore: relevance,
        outlet: toStringValue(entryRecord.outlet),
        snippet: toStringValue(entryRecord.snippet),
        imageUrl: extractWebSourceImageUrl(entryRecord),
        author:
          toStringValue(entryRecord.author) ??
          toStringValue(entryRecord.source_handle) ??
          toStringValue(entryRecord.username) ??
          undefined,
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
    sources: [...mappedSources, ...newsArticles].filter(
      (source) =>
        !isWhatsOpeningUrl(source.url) &&
        !isWhatsOpeningSourceValue(source.outlet) &&
        !isWhatsOpeningSourceValue(source.sourceType)
    ),
  };
}

type EvidenceHeaderLink = {
  url: string;
  label: string;
};

function HeaderIconLink({
  icon: Icon,
  iconSrc,
  iconAlt = "",
  link,
  className,
  iconClassName,
  imageClassName = "h-4 w-4 object-contain",
}: {
  icon?: React.ComponentType<{ className?: string }>;
  iconSrc?: string;
  iconAlt?: string;
  link?: EvidenceHeaderLink | null;
  className: string;
  iconClassName: string;
  imageClassName?: string;
}) {
  const content = (
    <>
      {iconSrc ? (
        <Image
          src={iconSrc}
          alt={iconAlt}
          width={16}
          height={16}
          unoptimized
          className={imageClassName}
        />
      ) : Icon ? (
        <Icon className={iconClassName} />
      ) : null}
      {link && (
        <ExternalLink className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-white p-[1px] text-slate-500 shadow-sm" />
      )}
    </>
  );

  if (!link) {
    return <span className={className}>{content}</span>;
  }

  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={link.label}
      title={link.label}
      className={cn(className, "relative transition hover:scale-105 hover:ring-black/15")}
    >
      {content}
    </a>
  );
}

function sourceHeaderLink(
  source: string,
  record: Record<string, unknown> | null | undefined,
  label?: string,
): EvidenceHeaderLink | null {
  const url = sourceRecordUrl(source, record ?? null);
  if (!url) return null;
  // The link's own host is the best answer to "where does this record live":
  // a Serper-fetched row pointing at yelp.com is Yelp, not "serper name web".
  const txt = label ?? sourceLabel(source, record, url);
  return {
    url,
    label: `View on ${txt}`,
  };
}

function CardHeader({
  icon,
  iconSrc,
  iconAlt = "",
  title,
  date,
  dateText,
  action,
  link,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  iconSrc?: string;
  iconAlt?: string;
  title: string;
  date?: string | null;
  dateText?: string | null;
  action?: React.ReactNode;
  link?: EvidenceHeaderLink | null;
}) {
  return (
    <div className="mb-1.5 flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <HeaderIconLink
          icon={icon}
          iconSrc={iconSrc}
          iconAlt={iconAlt}
          link={link}
          className="relative inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-[var(--evidence-icon-bg)] text-[var(--evidence-icon-color)] ring-1 ring-inset ring-black/5"
          iconClassName="h-3.5 w-3.5"
          imageClassName="h-4 w-4 object-contain"
        />
        <span className="min-w-0 truncate text-xs font-semibold text-slate-900" title={title}>
          {title}
        </span>
      </div>
      {(dateText || date || action) && (
        <div className="flex flex-shrink-0 items-center gap-1.5">
          {(dateText || date) && (
            <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white/75 px-2 py-0.5 text-[10px] font-medium text-slate-500">
              <Calendar className="h-3 w-3" />
              {dateText ?? formatDate(date)}
            </span>
          )}
          {action}
        </div>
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
  // Whole-word match: a substring test scores "Inactive" as positive because
  // it contains "active", which tells the customer a dead record is good.
  const isPositive = positiveValues.some((v) => matchesStatusWord(lower, v));
  const isWarning = warningValues.some((v) => matchesStatusWord(lower, v));
  const StatusIcon = isPositive ? CheckCircle : isWarning ? AlertTriangle : Eye;
  return (
    <span
      title={status}
      className={cn(
        EVIDENCE_CHIP_SM,
        isPositive
          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
          : isWarning
            ? "bg-amber-50 text-amber-700 border-amber-200"
            : "bg-gray-100 text-gray-700 border-gray-200"
      )}
    >
      <StatusIcon className="h-2.5 w-2.5" />
      {status}
    </span>
  );
}

function ExpandableCaption({ text, lines = 3 }: { text: string; lines?: 2 | 3 | 4 }) {
  const compactText = text.replace(/\s+/g, " ").trim();
  const lineClampClass = lines === 2 ? "line-clamp-2" : lines === 4 ? "line-clamp-4" : "line-clamp-3";
  return (
    <p className={cn("break-words text-[10px] leading-[1.45] text-slate-700", lineClampClass)}>
      {compactText}
    </p>
  );
}

interface InstagramPostImageCandidate {
  id: string;
  src: string;
  alt: string;
  width?: number | null;
  height?: number | null;
}

function InstagramPostImage({
  images,
  postUrl,
  fallbackCaption,
  compact = false,
  featured = false,
  overlayLabel = null,
}: {
  images: InstagramPostImageCandidate[];
  postUrl: string | null;
  fallbackCaption: string | null;
  compact?: boolean;
  featured?: boolean;
  overlayLabel?: string | null;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});
  const [errored, setErrored] = useState<Record<string, boolean>>({});
  const available = images.filter((image) => !errored[image.id]);
  const active = available[Math.min(activeIdx, Math.max(available.length - 1, 0))];
  const mediaAspectClass = featured
    ? "aspect-square"
      : compact
        ? "aspect-square"
        : "aspect-[4/3]";

  if (!active) {
    // Legacy Instagram CDN URLs are signed and expire after ~24-48h. Supabase
    // storage photos should keep loading; if every source fails, keep the media
    // slot visual so the caption remains the only narrative copy on the card.
    const content = (
      <div
        className={cn(
          "relative flex items-center justify-center rounded-lg border border-pink-100 bg-pink-50/70 text-pink-700",
          featured ? "aspect-[4/3]" : compact ? "aspect-square" : "aspect-[4/3]"
        )}
        aria-label={fallbackCaption || "Instagram media unavailable"}
      >
        {overlayLabel && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-pink-700 shadow-sm ring-1 ring-pink-100">
            {overlayLabel}
          </span>
        )}
        <Instagram className={compact ? "h-5 w-5" : "h-6 w-6"} />
      </div>
    );
    if (postUrl) {
      return (
        <a href={postUrl} target="_blank" rel="noopener noreferrer" className="block">
          {content}
        </a>
      );
    }
    return content;
  }

  const mainImage = (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-pink-100 bg-pink-50/50",
        mediaAspectClass
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={active.src}
        alt={active.alt}
        onError={() => setErrored((prev) => ({ ...prev, [active.id]: true }))}
        onLoad={() => setLoaded((prev) => ({ ...prev, [active.id]: true }))}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={cn(
          "block h-full w-full object-cover transition-opacity duration-200",
          "opacity-100"
        )}
      />
      {overlayLabel && (
        <span className="absolute left-1.5 top-1.5 max-w-[calc(100%-0.75rem)] rounded-full bg-white/90 px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-pink-700 shadow-sm ring-1 ring-pink-100">
          <span className="block truncate">{overlayLabel}</span>
        </span>
      )}
    </div>
  );

  const linkedMainImage = postUrl ? (
    <a href={postUrl} target="_blank" rel="noopener noreferrer" className="block">
      {mainImage}
    </a>
  ) : (
    mainImage
  );

  return (
    <div className="space-y-1.5">
      {linkedMainImage}

      {!featured && available.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {available.slice(0, 5).map((imageCandidate, idx) => (
            <button
              key={imageCandidate.id}
              type="button"
              onClick={() => {
                const nextIdx = available.findIndex((image) => image.id === imageCandidate.id);
                if (nextIdx >= 0) setActiveIdx(nextIdx);
              }}
              aria-label={`Show Instagram image ${idx + 1}`}
              className={cn(
                "relative flex-shrink-0 overflow-hidden rounded-md border bg-pink-50 transition",
                compact ? "h-7 w-9" : "h-9 w-12",
                imageCandidate.id === active.id
                  ? "border-pink-500 opacity-100"
                  : "border-pink-100 opacity-70 hover:opacity-100"
              )}
            >
              {!loaded[imageCandidate.id] && (
                <span className="absolute inset-0 bg-gradient-to-br from-pink-50 via-white to-rose-50" />
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageCandidate.src}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setErrored((prev) => ({ ...prev, [imageCandidate.id]: true }))}
                onLoad={() => setLoaded((prev) => ({ ...prev, [imageCandidate.id]: true }))}
                className={cn(
                  "relative h-full w-full object-cover transition-opacity duration-200",
                  "opacity-100"
                )}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Theme tokens for the unified social-post header used across IG, press,
// and RSS sources. Each kind paints the linked header icon in a matching
// palette so the sources share visual rhythm without losing their identity.
// Keep these in sync with `evidenceThemes` above.
const SOCIAL_POST_KIND_THEME = {
  instagram: {
    icon: Instagram,
    chipBg: "bg-pink-50",
    chipText: "text-pink-600",
    chipRing: "ring-pink-100",
    pillBorder: "border-pink-100",
    pillText: "text-pink-700",
    pillHoverBg: "hover:bg-pink-50",
    pillHoverBorder: "hover:border-pink-200",
  },
  press: {
    icon: Newspaper,
    chipBg: "bg-emerald-50",
    chipText: "text-emerald-700",
    chipRing: "ring-emerald-100",
    pillBorder: "border-emerald-100",
    pillText: "text-emerald-700",
    pillHoverBg: "hover:bg-emerald-50",
    pillHoverBorder: "hover:border-emerald-200",
  },
  rss: {
    icon: Rss,
    chipBg: "bg-rose-50",
    chipText: "text-rose-700",
    chipRing: "ring-rose-100",
    pillBorder: "border-rose-100",
    pillText: "text-rose-700",
    pillHoverBg: "hover:bg-rose-50",
    pillHoverBorder: "hover:border-rose-200",
  },
} as const;

type SocialPostKind = keyof typeof SOCIAL_POST_KIND_THEME;

// Shared header for IG, press, and RSS source cards. Identical layout +
// typography across the three so the EvidenceFeed reads as one cohesive
// stream. Replaces the bespoke headers each source had grown over time.
function SocialPostHeader({
  kind,
  title,
  source,
  date,
  actionUrl,
  actionLabel,
}: {
  kind: SocialPostKind;
  title: string;
  // Subhead context: @handle for IG, publication name for press, feed source
  // for RSS. Rendered next to the date in the meta row.
  source?: string | null;
  date?: string | null;
  actionUrl?: string | null;
  actionLabel?: string;
}) {
  // Runtime payloads can carry kinds this build has never heard of; a missing
  // theme must degrade to the press styling, not throw `undefined.icon` and
  // trip the page error boundary.
  const theme = SOCIAL_POST_KIND_THEME[kind] ?? SOCIAL_POST_KIND_THEME.press;
  const Icon = theme.icon;
  // Press and RSS cards carry the publication's own mark when we ship one —
  // "WhatNow" with its tile reads as a source; a generic RSS glyph does not.
  // Referred-url / web_article rows fall back to the site favicon + hostname.
  const resolvedSource =
    kind === "instagram"
      ? source
      : articleSourceLabel({
          url: actionUrl,
          publication: source,
          feedSource: source,
          outlet: source,
        }) || source;
  const urlBrand = kind === "instagram" ? null : brandForUrl(actionUrl);
  const brand = isSquareBrand(urlBrand) ? urlBrand : null;
  const hostFavicon = kind === "instagram" ? null : faviconUrlForArticle(actionUrl);
  const iconSrc =
    kind === "instagram"
      ? "/icons/Instagram_icon.webp"
      : brand?.iconSrc ?? hostFavicon ?? undefined;
  const iconAlt = kind === "instagram" ? "Instagram" : brand?.label ?? resolvedSource ?? "";
  const defaultActionLabel =
    kind === "instagram" ? "Open post" : kind === "press" ? "Read article" : "Open article";
  const meta = [resolvedSource, date ? formatDate(date) : null].filter(Boolean);
  const headerLink = actionUrl
    ? {
        url: actionUrl,
        label: actionLabel ?? defaultActionLabel,
      }
    : null;

  return (
    <div className="flex items-start justify-between gap-2">
      <div className="flex min-w-0 items-start gap-1.5">
        <HeaderIconLink
          icon={Icon}
          iconSrc={iconSrc}
          iconAlt={iconAlt}
          link={headerLink}
          className={cn(
            "relative mt-0.5 inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md ring-1",
            theme.chipBg,
            theme.chipText,
            theme.chipRing,
          )}
          iconClassName="h-3 w-3"
          imageClassName="h-3.5 w-3.5 object-contain"
        />
        <div className="min-w-0">
          <div className="truncate text-[11px] font-semibold text-slate-900">
            {title}
          </div>
          {meta.length > 0 && (
            <div className="truncate text-[10px] text-slate-500">
              {meta.join(" · ")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Backward-compatible alias used by the IG branches. Keeping the name lets
// the existing instagram_community_feed and instagram_analysis branches stay
// untouched while press_coverage and media_feed migrate to SocialPostHeader.
function InstagramEvidenceHeader({
  title,
  handle,
  date,
  actionUrl,
  actionLabel = "Open post",
}: {
  title: string;
  handle?: string | null;
  date?: string | null;
  actionUrl?: string | null;
  actionLabel?: string;
}) {
  const normalizedHandle = handle ? handle.replace(/^@/, "") : null;
  return (
    <SocialPostHeader
      kind="instagram"
      title={title}
      source={normalizedHandle ? `@${normalizedHandle}` : null}
      date={date}
      actionUrl={actionUrl}
      actionLabel={actionLabel}
    />
  );
}

// ---------------------------------------------------------------------------
// Unified social-post card — reads the normalized contract written by
// `scripts/utils/social_post_normalize` (Python). Every IG / press / RSS
// evidence row carries `raw_data.normalized.cards[]` and this component
// renders one card. Single visual rhythm across all four sources.
// ---------------------------------------------------------------------------

type SocialPostCardKind =
  | "ig_official"
  | "ig_community"
  | "ig_third_party"
  | "press_article"
  | "rss_article";

type SocialPostCardSource = {
  handle?: string | null;
  publication?: string | null;
  publisher?: string | null;
  feed_source?: string | null;
  profile_url?: string | null;
  post_url?: string | null;
};

type SocialPostCardImage = {
  src: string;
  alt?: string | null;
  photo_id?: string | null;
  is_primary?: boolean;
  date?: string | null;
};

type SocialPostCardSignal = {
  type: string;
  label: string;
  confidence?: number | null;
};

type SocialPostCardChip = { kind: string; label: string };

type SocialPostCardData = {
  kind: SocialPostCardKind;
  source: SocialPostCardSource;
  posted_at: string | null;
  post_url: string | null;
  title: string | null;
  caption: string | null;
  summary: string | null;
  quote: string | null;
  images: SocialPostCardImage[];
  signal: SocialPostCardSignal | null;
  meta: {
    followers?: number | null;
    posts_count?: number | null;
    verified?: boolean | null;
    bio?: string | null;
    category?: string | null;
  };
  chips: SocialPostCardChip[];
  pre_open_signal?: { is_pre_open?: boolean; phrases?: string[] } | null;
  notable_details?: string[];
};

const KIND_TO_THEME: Record<SocialPostCardKind, "instagram" | "press" | "rss"> = {
  ig_official: "instagram",
  ig_community: "instagram",
  ig_third_party: "instagram",
  press_article: "press",
  rss_article: "rss",
};

function readNormalizedCards(rawData: unknown): SocialPostCardData[] {
  if (!rawData || typeof rawData !== "object") return [];
  const obj = rawData as Record<string, unknown>;
  const block = obj.normalized;
  if (!block || typeof block !== "object") return [];
  const cards = (block as Record<string, unknown>).cards;
  if (!Array.isArray(cards)) return [];
  // Only accept kinds this build knows how to theme. A card written by a
  // newer normalizer (or a corrupted row) must not reach SocialPostCardRender,
  // where an unknown kind resolves to `undefined` in KIND_TO_THEME /
  // SOCIAL_POST_KIND_THEME and crashes the whole panel on `.icon`. Dropping it
  // here also lets the legacy per-source render paths take over.
  return cards.filter(
    (c): c is SocialPostCardData =>
      Boolean(c) &&
      typeof c === "object" &&
      typeof (c as { kind?: unknown }).kind === "string" &&
      (c as { kind: string }).kind in KIND_TO_THEME &&
      !isWhatsOpeningPayload({
        ...(c as SocialPostCardData).source,
        url: (c as SocialPostCardData).post_url,
        post_url: (c as SocialPostCardData).post_url,
      }),
  );
}

function fmtCardCount(n: number | null | undefined): string {
  if (n == null) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function SocialPostChips({
  chips,
  themeKind,
}: {
  chips: SocialPostCardChip[];
  themeKind: "instagram" | "press" | "rss";
}) {
  if (!chips || chips.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {chips.slice(0, 6).map((chip, idx) => {
        const chipBase =
          "inline-flex items-center gap-1 rounded-full px-1.5 py-[1px] text-[9px] max-w-[150px]";
        const cls =
          chip.kind === "opening_date"
            ? `${chipBase} bg-indigo-50 text-indigo-700 border border-indigo-100`
            : chip.kind === "investment"
              ? `${chipBase} bg-amber-50 text-amber-700 border border-amber-100`
              : chip.kind === "menu"
                ? `${chipBase} ${themeKind === "press" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : "bg-pink-50 text-pink-700 border border-pink-100"}`
                : chip.kind === "signal"
                  ? `${chipBase} ${themeKind === "press" ? "bg-emerald-50 text-emerald-700 border border-emerald-100" : themeKind === "rss" ? "bg-rose-50 text-rose-700 border border-rose-100" : "bg-pink-50 text-pink-700 border border-pink-100"}`
                  : `${chipBase} bg-slate-100 text-slate-700`;
        return (
          <span key={`${chip.kind}-${idx}`} className={cls} title={chip.label}>
            <span className="truncate">{chip.label}</span>
          </span>
        );
      })}
    </div>
  );
}

function SocialPostCardRender({
  card,
  photos,
  cardIndex = 0,
}: {
  card: SocialPostCardData;
  photos?: LeadPhoto[] | null;
  cardIndex?: number;
}) {
  // readNormalizedCards filters unknown kinds, but a card that slips through
  // (e.g. handed in by a future call site) must not crash the panel — skip it.
  const themeKind = KIND_TO_THEME[card.kind];
  if (!themeKind) return null;
  const handle = card.source?.handle ?? null;
  const publication = articlePublicationName(
    card.source?.publication,
    card.source?.publisher
  ) ?? null;
  const feedSource = card.source?.feed_source ?? null;
  // Subhead context line under the title.
  const sourceLabel =
    handle ||
    articleSourceLabel({
      url: card.post_url,
      publication,
      publisher: card.source?.publisher,
      feedSource,
    }) ||
    null;

  const storedPhotos =
    themeKind === "instagram"
      ? getStoredInstagramPhotos(
          photos,
          [card.post_url, card.source?.post_url].filter((url): url is string => Boolean(url)),
          cardIndex
        )
      : [];

  // Prefer cached Supabase images over raw IG CDN URLs; the latter are signed
  // and routinely expire while the cached lead-photos URLs keep rendering.
  const imageCandidates: InstagramPostImageCandidate[] = [
    ...storedPhotos.map((photo, idx) => ({
      id: `stored-${photo.id || `${card.kind}-${cardIndex}-${idx}`}`,
      src: photo.public_url,
      alt: photo.caption || (handle ? `${handle} post` : "Instagram post image"),
      width: photo.width,
      height: photo.height,
    })),
    ...(card.images ?? [])
    .filter((img) => Boolean(img?.src))
    .map((img, idx) => ({
      id: img.photo_id || `${card.kind}-${idx}-${img.src}`,
      src: img.src,
      alt: img.alt || (handle ? `${handle} post` : "Image"),
      width: null,
      height: null,
    })),
  ].filter(
    (image, idx, allImages) =>
      image.src && allImages.findIndex((candidate) => candidate.src === image.src) === idx
  );

  const captionText = card.caption ?? card.summary ?? null;
  const showQuote = Boolean(card.quote);
  const hasImages = imageCandidates.length > 0;
  const signalLabel = card.signal?.label ?? null;

  return (
    <div className="space-y-2">
      <SocialPostHeader
        kind={themeKind}
        title={card.title || sourceLabel || "Mention"}
        source={sourceLabel}
        date={card.posted_at}
        actionUrl={card.post_url || card.source?.profile_url || null}
      />

      {(card.meta?.followers != null || card.meta?.posts_count != null || card.meta?.verified) && (
        <p className="truncate text-[10px] text-slate-500">
          {[
            card.meta?.followers != null ? `${fmtCardCount(card.meta.followers)} followers` : null,
            card.meta?.posts_count != null ? `${fmtCardCount(card.meta.posts_count)} posts` : null,
            card.meta?.verified ? "verified" : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}

      <div className="space-y-1.5">
        <div
          className={cn(
            "gap-2.5",
            hasImages
              ? "grid grid-cols-[94px_minmax(0,1fr)] items-stretch"
              : "block",
          )}
        >
          {hasImages && (
            <InstagramPostImage
              images={imageCandidates}
              postUrl={null}
              fallbackCaption={null}
              compact
              featured
              overlayLabel={signalLabel}
            />
          )}

          <div className={cn("min-w-0", hasImages ? "flex h-full flex-col justify-between gap-1" : "space-y-1")}>
            <div className="space-y-1">
              {!hasImages && signalLabel && (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    themeKind === "instagram"
                      ? "bg-pink-50 text-pink-700 ring-1 ring-pink-100"
                      : themeKind === "press"
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"
                        : "bg-rose-50 text-rose-700 ring-1 ring-rose-100",
                  )}
                >
                  {signalLabel}
                </span>
              )}
              {captionText && <ExpandableCaption text={captionText} lines={hasImages ? 4 : 3} />}
              {showQuote && (
                <blockquote
                  className={cn(
                    "border-l-2 pl-2 text-[11px] italic text-slate-600 line-clamp-2",
                    themeKind === "press" ? "border-emerald-300" : "border-pink-300",
                  )}
                >
                  &ldquo;{card.quote}&rdquo;
                </blockquote>
              )}
              {card.notable_details && card.notable_details.length > 0 && (
                <p className="line-clamp-2 text-[10px] leading-relaxed text-slate-500">
                  {card.notable_details.slice(0, 2).join(" · ")}
                </p>
              )}
            </div>
            {hasImages && <SocialPostChips chips={card.chips} themeKind={themeKind} />}
          </div>
        </div>
      </div>

      {!hasImages && <SocialPostChips chips={card.chips} themeKind={themeKind} />}
    </div>
  );
}

function ExpandableDescription({ text }: { text: string }) {
  return (
    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-600">
      {text}
    </p>
  );
}

export function buildEvidenceFeed(restaurant: Restaurant): EvidenceCard[] {
  // UI backstop: the API already filters soft-revoked evidence
  // (raw_data.revoked_at, hide-don't-delete), but never render a revoked
  // payload that slips through another fetch path.
  const evidence = stripRevokedEvidence(restaurant.evidence) as any;
  const cards: EvidenceCard[] = [];

  // --- Business entity filing (CA SOS / business license / FBN) ---
  // A lead's entity name can come from several registries: an actual CA SOS
  // filing, a city business-license record (owner/company on the license),
  // or an FBN registration. Only label the card "CA SOS Filing" when SOS
  // evidence actually exists — otherwise build the card from the evidence
  // that produced the name, so a business-license-sourced entity is not
  // presented as a Secretary of State filing.
  const evidenceSos = evidence?.ca_sos;
  const sosFilingDate = firstDisplayValue(
    evidenceSos?.initial_filing_date,
    evidenceSos?.filing_date,
    // Backfilled annotation — the filing date recovered from the row's own
    // documents[] when the top-level fields are empty.
    evidenceSos?.source_event_date
  );
  const sosStatus = firstDisplayValue(evidenceSos?.status);
  const sosEntityName = firstDisplayValue(evidenceSos?.entity_name);
  const sosEntityNumber = firstDisplayValue(
    evidenceSos?.entity_number,
    evidenceSos?.entity_num,
    evidenceSos?.record_num
  );
  // A failed lookup still writes a `ca_sos` row, and its `status` field carries
  // the probe's outcome rather than the entity's. 164 of 1,805 prod rows are
  // failed lookups; 11 of those carried enough fields to draw a filing card,
  // telling the reader "Active / Good Standing" about a company we never found.
  const sosLookupFailed =
    evidenceSos?.success === false ||
    Boolean(firstDisplayValue(evidenceSos?.error));
  const hasSosRecord =
    !sosLookupFailed &&
    Boolean(sosFilingDate || sosStatus || sosEntityName || sosEntityNumber);
  const entityName =
    restaurant.business_entity_name ?? restaurant.llc_name ?? sosEntityName;

  if (hasSosRecord) {
    const sosEntityType = firstDisplayValue(evidenceSos?.entity_type);
    const sosStanding = firstDisplayValue(evidenceSos?.standing);
    const sosDba = firstDisplayValue(evidenceSos?.dba_name);
    const sosPurpose = firstDisplayValue(
      evidenceSos?.purpose,
      restaurant.business_description
    );
    const sosLatestSoi = firstDisplayValue(evidenceSos?.latest_soi_date);
    const sosPrincipalAddress = firstDisplayValue(evidenceSos?.principal_address);
    const sosFilingAgent = firstDisplayValue(evidenceSos?.filing_agent);
    // Dedupe by name: SOI parses often repeat the same person per document.
    const sosPeople = Array.from(
      asRecordArray(evidenceSos?.people_from_documents)
        .map((person) => ({
          name: firstDisplayValue(person.name),
          role: firstDisplayValue(person.role),
        }))
        .filter((person): person is { name: string; role: string | null } =>
          Boolean(person.name)
        )
        .reduce(
          (byName, person) =>
            byName.has(person.name.toLowerCase())
              ? byName
              : byName.set(person.name.toLowerCase(), person),
          new Map<string, { name: string; role: string | null }>()
        )
        .values()
    ).slice(0, 3);
    // "Good"/"Not Good Standing" defeats word-boundary badge matching
    // ("not good standing" still contains "good standing"), so decide the
    // tone here and hand StatusBadge an exact match.
    const standingIsGood = sosStanding
      ? /^good\b/i.test(sosStanding.trim())
      : false;

    cards.push({
      type: "ca_sos",
      date: sosFilingDate || null,
      sortOrder: 0,
      render: () => (
        <div key="ca_sos">
          <CardHeader
            iconSrc="/icons/california-sos-seal.png"
            iconAlt="California Secretary of State"
            title="CA SOS Filing"
            date={sosFilingDate}
            link={sourceHeaderLink("ca_sos", evidenceSos)}
          />
          {entityName && (
            <p className="text-sm font-medium text-gray-900 mb-1">
              {entityName}
            </p>
          )}
          {sosDba && sosDba.toLowerCase() !== entityName?.toLowerCase() && (
            <p className="text-[11px] text-gray-500 mb-1">DBA: {sosDba}</p>
          )}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {sosStatus && (
              <StatusBadge
                status={sosStatus}
                positiveValues={["active"]}
                warningValues={["suspended", "dissolved"]}
              />
            )}
            {sosStanding &&
              sosStanding.toLowerCase() !== sosStatus?.toLowerCase() && (
                <StatusBadge
                  status={sosStanding}
                  positiveValues={standingIsGood ? [sosStanding] : []}
                  warningValues={standingIsGood ? [] : [sosStanding]}
                />
              )}
            {sosEntityNumber && (
              <span className="text-gray-900 font-medium font-mono">
                {sosEntityNumber}
              </span>
            )}
            {sosEntityType && (
              <span className="inline-flex items-center rounded-full border border-blue-100 bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">
                {sosEntityType}
              </span>
            )}
          </div>
          {sosPurpose && (
            <p className="text-xs text-gray-600 mt-1 line-clamp-2">{sosPurpose}</p>
          )}
          {sosPrincipalAddress && (
            <p className="text-[11px] text-gray-500 mt-1">
              {sosPrincipalAddress}
            </p>
          )}
          {sosPeople.length > 0 && (
            <p className="text-[11px] text-gray-500 mt-0.5">
              {sosPeople
                .map((person) =>
                  person.role ? `${person.name} (${person.role})` : person.name
                )
                .join(" · ")}
            </p>
          )}
          {/* "Good" guards a legacy data bug where standing leaked into filing_agent. */}
          {sosFilingAgent &&
            sosFilingAgent !== "Good" &&
            !sosPeople.some(
              (person) =>
                person.name.toLowerCase() === sosFilingAgent.toLowerCase()
            ) && (
              <p className="text-[11px] text-gray-500 mt-0.5">
                Filing Agent: {sosFilingAgent}
              </p>
            )}
          {sosLatestSoi && (
            <p className="text-[11px] text-gray-500 mt-0.5">
              Latest Statement of Info: {formatDate(sosLatestSoi)}
            </p>
          )}
        </div>
      ),
    });
  } else if (entityName) {
    // collectBucketRecords flattens the payload's shape variants (array of
    // records, single record, portal rows nested under `record`) into plain
    // records; the lowercase field index then absorbs portal casing
    // differences (`Business_Name` vs `business_name`).
    const licenseRecord =
      collectBucketRecords(evidence?.business_license).find(
        // A negative probe ("we looked, found nothing") is not a filing.
        (record) => record.found !== false && record.found !== "false"
      ) ?? null;
    const fbnRaw = toRecordValue(evidence?.fbn_filing);
    const fbnRecord = fbnRaw
      ? toRecordValue(fbnRaw.la_county_fbn) ?? fbnRaw
      : null;

    if (licenseRecord) {
      const laCityData = toRecordValue(licenseRecord.la_city_data) ?? {};
      const nestedLicense = asRecordArray(licenseRecord.licenses)[0] ?? {};
      const mergedLicense = { ...laCityData, ...nestedLicense, ...licenseRecord };
      const licenseFields = lowercaseFieldIndex(mergedLicense);
      const licenseNumber = lookupAlias(licenseFields, [
        "license_number",
        "account_number",
        "account_num",
      ]);
      const licenseType = lookupAlias(licenseFields, [
        "license_type",
        "business_type",
        "naics_description",
        "naics_code_description",
        "business_description",
        "description",
      ]);
      const licenseStatus = lookupAlias(licenseFields, [
        "status",
        "license_status",
        "current_license_status",
      ]);
      const licenseDate = coerceEvidenceDate(
        lookupAliasRaw(licenseFields, [
          "application_date",
          "issue_date",
          "business_start_date",
          "location_start_date",
          "start_date",
          "application_submitted_at",
        ])
      );
      const licenseExpiration = coerceEvidenceDate(
        lookupAliasRaw(licenseFields, [
          "expiration_date",
          "current_expire_date",
          "expiry_date",
        ])
      );
      const licenseBusinessName = lookupAlias(licenseFields, [
        "business_name",
        "dba",
        "dba_name",
      ]);
      const ownerFirstName = lookupAlias(licenseFields, [
        "principal_owner_first_name",
      ]);
      const ownerLastName = lookupAlias(licenseFields, [
        "principal_owner_last_name",
      ]);
      const licenseOwner =
        lookupAlias(licenseFields, [
          "owner",
          "owner_name",
          "company_name",
          "business_owner",
          "principal_owner",
        ]) ??
        ([ownerFirstName, ownerLastName].filter(Boolean).join(" ") || null);
      const composedStreet = [
        lookupAlias(licenseFields, ["location_street_number"]),
        lookupAlias(licenseFields, ["location_direction"]),
        lookupAlias(licenseFields, ["location_street_name"]),
        lookupAlias(licenseFields, ["location_street_type"]),
      ]
        .filter(Boolean)
        .join(" ");
      const licenseAddress =
        addressFromRecord(mergedLicense, [
          "address",
          "street_address",
          "business_address",
        ]) ??
        (composedStreet
          ? [
              composedStreet,
              lookupAlias(licenseFields, ["location_city", "city"]),
              lookupAlias(licenseFields, ["location_state", "state"]),
              lookupAlias(licenseFields, ["location_zip_code", "zip_code", "zip"]),
            ]
              .filter(Boolean)
              .join(", ")
          : null);
      const licensePortal = formatPortalLabel(
        licenseRecord.source_portal ?? laCityData.source_portal
      );

      cards.push({
        type: "business_entity",
        date: licenseDate || null,
        sortOrder: 0,
        render: () => (
          <div key="business-entity-license">
            <CardHeader
              icon={Store}
              title="Business License Filing"
              date={licenseDate}
              link={sourceHeaderLink("business_license", licenseRecord)}
            />
            <p className="text-sm font-medium text-gray-900 mb-1">
              {entityName}
            </p>
            {licenseBusinessName &&
              licenseBusinessName.toLowerCase() !== entityName.toLowerCase() && (
                <p className="text-[11px] text-gray-500 mb-1">
                  Business name: {licenseBusinessName}
                </p>
              )}
            <div className="flex items-center gap-2 flex-wrap text-xs">
              {licenseStatus && (
                <StatusBadge
                  status={licenseStatus}
                  positiveValues={["active", "issued", "approved"]}
                  warningValues={["intake", "pending", "review", "expired"]}
                />
              )}
              {licenseNumber && (
                <span className="text-gray-900 font-medium font-mono">
                  {licenseNumber}
                </span>
              )}
              {licenseType && (
                <span className="inline-flex items-center rounded-full border border-teal-100 bg-teal-50 px-1.5 py-0.5 text-[10px] text-teal-700">
                  {licenseType}
                </span>
              )}
              {licensePortal && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {licensePortal}
                </span>
              )}
            </div>
            {licenseOwner &&
              licenseOwner.toLowerCase() !== entityName.toLowerCase() && (
                <p className="text-[11px] text-gray-500 mt-1">
                  Owner: {licenseOwner}
                </p>
              )}
            {licenseAddress && (
              <p className="text-[11px] text-gray-500 mt-1">{licenseAddress}</p>
            )}
            {licenseExpiration && (
              <p className="text-[11px] text-gray-500 mt-0.5">
                Expires: {formatDate(licenseExpiration)}
              </p>
            )}
          </div>
        ),
      });
    } else {
      // No registry record explains the name — render a generic registration
      // card, borrowing FBN detail when that's what produced it.
      const fbnBusinessName = fbnRecord
        ? firstDisplayValue(fbnRecord.business_name)
        : null;
      const fbnOwner = fbnRecord
        ? firstDisplayValue(fbnRecord.registered_owner, fbnRecord.owner_name)
        : null;
      const fbnNumber = fbnRecord
        ? firstDisplayValue(fbnRecord.filing_number, fbnRecord.fbn_number)
        : null;
      const fbnStatus = fbnRecord ? firstDisplayValue(fbnRecord.status) : null;
      const fbnFiledDate = fbnRecord
        ? firstDisplayValue(fbnRecord.filed_date, fbnRecord.filing_date)
        : null;
      const registrationDba =
        fbnBusinessName ?? firstDisplayValue(restaurant.dba_name);
      // `business_description` is written by whichever source resolved the
      // entity. On SOS-sourced leads it is the filing purpose; on permit-
      // sourced leads it is the permit's scope of work, which read as though
      // the registry had said it. Only show it when a registry record is what
      // produced this card.
      const registrationPurpose = fbnRecord
        ? firstDisplayValue(restaurant.business_description)
        : null;

      cards.push({
        type: "business_entity",
        date: fbnFiledDate || null,
        sortOrder: 0,
        render: () => (
          <div key="business-entity-generic">
            {/* Only an actual county FBN record earns the registry seal and
                the "Registration" wording. Without one this card is just the
                entity name the pipeline resolved, so it says that instead of
                implying a filing nobody fetched. */}
            <CardHeader
              icon={fbnRecord ? undefined : Building2}
              iconSrc={fbnRecord ? "/icons/california-sos-seal.png" : undefined}
              iconAlt={fbnRecord ? "County registry filing" : undefined}
              title={fbnRecord ? "Business Registration" : "Registered Entity"}
              date={fbnFiledDate}
              link={fbnRecord ? sourceHeaderLink("fbn_filing", fbnRecord) : null}
            />
            <p className="text-sm font-medium text-gray-900 mb-1">
              {entityName}
            </p>
            {registrationDba &&
              registrationDba.toLowerCase() !== entityName.toLowerCase() && (
                <p className="text-[11px] text-gray-500 mb-1">
                  DBA: {registrationDba}
                </p>
              )}
            <div className="flex items-center gap-2 flex-wrap text-xs">
              {fbnStatus && (
                <StatusBadge
                  status={fbnStatus}
                  positiveValues={["active", "filed"]}
                  warningValues={["expired", "abandoned"]}
                />
              )}
              {fbnNumber && (
                <span className="text-gray-900 font-medium font-mono">
                  {fbnNumber}
                </span>
              )}
            </div>
            {fbnOwner &&
              fbnOwner.toLowerCase() !== entityName.toLowerCase() && (
                <p className="text-[11px] text-gray-500 mt-1">
                  Owner: {fbnOwner}
                </p>
              )}
            {registrationPurpose && (
              <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                {registrationPurpose}
              </p>
            )}
          </div>
        ),
      });
    }
  }

  // --- Press Coverage ---
  // press_coverage evidence is keyed by `articles[]` and contains rich, hand-
  // structured fields (concept_summary, key_quotes, anticipated_opening,
  // operator_name, design_details). These are the strongest qualitative signals
  // for a lead — render them prominently with their headline image when present.
  const pressCoverage = evidence?.press_coverage;

  // Prefer the normalized contract — one card per article, written by
  // press_extraction.py via attach_normalized.
  const pressCoverageNormalized = readNormalizedCards(pressCoverage);
  if (pressCoverageNormalized.length > 0) {
    cards.push({
      type: "press_coverage",
      date: pressCoverageNormalized[0]?.posted_at ?? null,
      sortOrder: 0,
      render: () => (
        <div key="press-coverage-norm" className="space-y-2.5">
          {pressCoverageNormalized.length > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                Press coverage
              </span>
              <span className="text-[10px] text-slate-500">
                {pressCoverageNormalized.length} articles
              </span>
            </div>
          )}
          <div className="space-y-2.5">
            {pressCoverageNormalized.map((card, idx) => (
              <div
                key={`press-norm-${idx}`}
                className="rounded-md border border-emerald-100 bg-white/70 p-2.5"
              >
                <SocialPostCardRender card={card} />
              </div>
            ))}
          </div>
        </div>
      ),
    });
  }

  const pressCoverageArticles: any[] = pressCoverageNormalized.length > 0
    ? []
    : rejectWhatsOpeningItems(
        Array.isArray(pressCoverage?.articles) ? pressCoverage.articles : []
      );
  if (pressCoverageArticles.length > 0) {
    const sortedArticles = [...pressCoverageArticles].sort((a, b) => {
      const ta = a?.published_date ? new Date(a.published_date).getTime() : 0;
      const tb = b?.published_date ? new Date(b.published_date).getTime() : 0;
      return tb - ta;
    });
    const latestDate = sortedArticles[0]?.published_date ?? null;
    cards.push({
      type: "press_coverage",
      date: latestDate,
      sortOrder: 0,
      render: () => (
        <div key="press-coverage" className="space-y-2.5">
          {sortedArticles.length > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                Press coverage
              </span>
              <span className="text-[10px] text-slate-500">
                {sortedArticles.length} articles
              </span>
            </div>
          )}
          <div className="space-y-2.5">
            {sortedArticles.map((article: any, idx: number) => {
              const url = typeof article.url === "string" ? article.url : null;
              const title = typeof article.title === "string" ? article.title : null;
              const publication =
                articlePublicationName(article.publication, article.publisher) ??
                null;
              const summary = typeof article.concept_summary === "string"
                ? article.concept_summary
                : null;
              const operator = typeof article.operator_name === "string"
                ? article.operator_name
                : null;
              const anticipatedOpening = typeof article.anticipated_opening === "string"
                ? article.anticipated_opening
                : null;
              const designDetails = typeof article.design_details === "string"
                ? article.design_details
                : null;
              const investmentIndicators: string[] = Array.isArray(article.investment_indicators)
                ? article.investment_indicators
                    .filter((s: unknown) => typeof s === "string" && (s as string).trim().length > 0)
                    .slice(0, 1)
                : [];
              const menuThemes: string[] = Array.isArray(article.menu_themes)
                ? article.menu_themes
                    .filter((s: unknown) => typeof s === "string" && (s as string).trim().length > 0)
                    .slice(0, 3)
                : [];
              const keyQuotes: string[] = Array.isArray(article.key_quotes)
                ? article.key_quotes.filter((s: unknown) => typeof s === "string").slice(0, 1)
                : [];
              const heroImage =
                Array.isArray(article.ingested_images)
                  ? (article.ingested_images.find((img: any) => img?.is_hero) ??
                     article.ingested_images.find((img: any) => img?.public_url))
                  : null;

              return (
                <div
                  key={`press-article-${idx}`}
                  className="space-y-2 rounded-md border border-emerald-100 bg-white/70 p-2.5"
                >
                  <SocialPostHeader
                    kind="press"
                    title={title ?? publication ?? "Press article"}
                    source={publication}
                    date={article.published_date}
                    actionUrl={url}
                  />

                  <div
                    className={cn(
                      "gap-2",
                      heroImage?.public_url
                        ? "grid grid-cols-[88px_minmax(0,1fr)] items-start"
                        : "block",
                    )}
                  >
                    {heroImage?.public_url && (
                      <a
                        href={url ?? heroImage.public_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block aspect-square overflow-hidden rounded-lg border border-emerald-100 bg-emerald-50"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={heroImage.public_url}
                          alt={typeof heroImage.alt === "string" ? heroImage.alt : title ?? "Press image"}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      </a>
                    )}

                    <div className="min-w-0 space-y-1">
                      {summary && (
                        <p className="text-[11px] leading-relaxed text-slate-700 line-clamp-2">
                          {summary}
                        </p>
                      )}
                      {keyQuotes.length > 0 && (
                        <blockquote className="border-l-2 border-emerald-300 pl-2 text-[11px] italic text-slate-600 line-clamp-2">
                          &ldquo;{keyQuotes[0]}&rdquo;
                        </blockquote>
                      )}
                    </div>
                  </div>

                  {(operator || anticipatedOpening || menuThemes.length > 0 || investmentIndicators.length > 0) && (
                    <div className="flex flex-wrap gap-1">
                      {operator && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 max-w-[160px]">
                          <User className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">{operator}</span>
                        </span>
                      )}
                      {anticipatedOpening && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] text-indigo-700 border border-indigo-100">
                          <Calendar className="h-2.5 w-2.5" />
                          Opens {anticipatedOpening}
                        </span>
                      )}
                      {menuThemes.map((theme) => (
                        <span
                          key={`menu-${theme}`}
                          className="inline-flex items-center rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700 border border-emerald-100"
                        >
                          {theme}
                        </span>
                      ))}
                      {investmentIndicators.map((ind) => (
                        <span
                          key={`inv-${ind}`}
                          className="inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700 border border-amber-100 max-w-[160px]"
                          title={ind}
                        >
                          <span className="truncate">{ind}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {designDetails && (
                    <p className="text-[10px] text-slate-500 leading-relaxed line-clamp-2">
                      {designDetails}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ),
    });
  }

  // --- ABC Licenses ---
  const abcRawArray: any[] = Array.isArray(evidence?.abc_licenses)
    ? evidence.abc_licenses
    : Array.isArray(restaurant.alcohol_license_details)
      ? restaurant.alcohol_license_details
      : [];
  // Keep any row the agency actually returned. A row is dropped only when the
  // probe found nothing — never for lacking a *license* number, because the
  // pending application that has not been granted one yet is the earliest and
  // most valuable pre-open signal we hold.
  const abcLicenses = abcRawArray.filter(
    (lic: any) =>
      lic &&
      typeof lic === "object" &&
      Boolean(alcoholRecordIdentifier(lic)) &&
      String(lic.status ?? lic.license_status ?? "").toLowerCase() !==
        "not_found" &&
      lic.found !== false
  );
  // Extract contextual note from the raw evidence (e.g., "All licenses are PRIOR TENANTS")
  const abcNote: string | null = (() => {
    const raw = evidence?.abc_licenses;
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (item?.note && typeof item.note === "string") return item.note;
      }
    }
    return null;
  })();

  if (abcNote && abcLicenses.length > 0) {
    cards.push({
      type: "abc_license",
      date: null,
      sortOrder: -1,
      render: () => (
        <div key="abc-note">
          <CardHeader icon={Wine} title="ABC License Note" />
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded px-2 py-1">
            {abcNote}
          </p>
        </div>
      ),
    });
  }

  abcLicenses.slice(0, 3).forEach((lic: any, idx: number) => {
    const indiana = isIndianaAtcRecord(lic);
    const official = officialAbcFields(lic);
    const myLicenseSearch = indianaMyLicenseSearchHref(official.sourceUrl);
    // license # is permit_code | license_number | file_number — never a GUID.
    const recordNum = official.licenseNumber;
    const isGranted = isGrantedLicenseRecord(lic);
    const licenseType = official.licenseType;
    const licenseStatus = official.status;
    const isPending =
      licenseStatus === "Pending" || isPendingApplicationRecord(lic);
    const {
      bestDate,
      dateLabel,
      labeledDate,
      dateGrain,
    } = abcLicenseDates(lic, isPending);
    const entityName = official.entity;
    const dbaName = official.dba;
    const showDba =
      Boolean(dbaName) &&
      dbaName!.toLowerCase() !== (entityName ?? "").toLowerCase();
    const officialAddress = officialAbcAddressLine(official);
    const licenseAddress = officialAddress
      ?? (indiana ? indianaAtcAddress(lic, restaurant.address) : null);
    const hearingDisplay =
      dateGrain === "month"
        ? formatHearingPeriod(labeledDate ?? bestDate)
        : null;
    // Agency/jurisdiction from the row. Never stamp Indiana as California ABC.
    const agency = firstStringValue(
      official.agency,
      indiana ? sourceLabel("abc_licenses", lic) : null,
      !indiana && lic.source_portal === "ny_state_sla_pending_licenses"
        ? "NY State Liquor Authority"
        : null,
      !indiana && lic.state_name && lic.state_name !== "California"
        ? `${lic.state_name} Alcohol Authority`
        : null
    );
    const cardTitle = indiana
      ? "Alcohol License"
      : isPending
        ? isGranted
          ? "Alcohol License (pending action)"
          : "Alcohol License Application"
        : "Alcohol License";
    const alcoholProgram = indiana
      ? null
      : alcoholProgramLabel(licenseType, lic.license_type_label);

    cards.push({
      type: "abc_license",
      date: bestDate || null,
      sortOrder: idx,
      render: () => (
        <div key={`abc-${idx}`}>
          <CardHeader
            iconSrc={indiana ? undefined : "/icons/caabc.png"}
            icon={indiana ? Wine : undefined}
            iconAlt={indiana ? (official.agency ?? "Indiana ATC") : "California ABC"}
            title={cardTitle}
            date={hearingDisplay ? null : bestDate}
            dateText={hearingDisplay}
            link={sourceHeaderLink("abc_licenses", lic)}
          />
          {/* Number and state share one line — "is this real, and where is it
              up to". The number is copyable text, not a fake MyLicense deep
              link. Search.aspx is a form; Details.aspx?result= GUIDs expire. */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            {recordNum && (
              <CopyablePermitChip code={recordNum} label="license #" />
            )}
            {licenseStatus ? (
              <StatusPill label={String(licenseStatus)} />
            ) : (
              isPending && <StatusPill label="Pending" />
            )}
            {myLicenseSearch && (
              <a
                href={myLicenseSearch}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10.5px] text-slate-400 underline decoration-slate-200 underline-offset-2 transition-colors hover:text-slate-600"
              >
                search on MyLicense
              </a>
            )}
          </div>
          {(entityName || showDba) && (
            <div className="mt-1 space-y-0.5">
              {entityName && (
                <p className="truncate text-[12px] leading-[1.35] text-slate-800">
                  {entityName}
                </p>
              )}
              {showDba && (
                <p className="truncate text-[11px] leading-[1.35] text-slate-500">
                  DBA {dbaName}
                </p>
              )}
            </div>
          )}
          {/* What the licence means for the room. A rep pitching a full bar and
              a rep pitching beer and wine are having different conversations,
              and the agency only ever writes the code — "47". This is a direct
              reading of the ABC type table, so an unknown code shows the type
              instead of a guess. */}
          {(alcoholProgram || licenseType) && (
            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="inline-flex items-baseline gap-1">
                <span className="text-[12px] font-semibold leading-none text-slate-800">
                  {alcoholProgram ??
                    (/^\d+$/.test(String(licenseType))
                      ? `Type ${licenseType}`
                      : String(licenseType))}
                </span>
                <span className="text-[9.5px] uppercase leading-none tracking-[0.05em] text-slate-400">
                  {alcoholProgram ? "planned" : "licence"}
                </span>
              </span>
              {alcoholProgram && /^\d+$/.test(String(licenseType)) && (
                <span className="text-[10.5px] leading-none text-slate-400">
                  Type {licenseType}
                </span>
              )}
            </div>
          )}
          {/* Who filed it, and when — the applicant is the actionable name on
              an early filing, so it is a chip rather than the tail of a run-on. */}
          {(agency ||
            official.issued ||
            labeledDate ||
            official.expiration ||
            official.renewed ||
            official.dateThisStatus ||
            licenseAddress ||
            official.jurisdiction) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] leading-[1.55] text-slate-500">
              {official.issued && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-2.5 w-2.5 flex-none text-slate-300" />
                  <span className="tabular-nums">
                    issued {formatDate(official.issued)}
                  </span>
                </span>
              )}
              {!official.issued && dateLabel && labeledDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-2.5 w-2.5 flex-none text-slate-300" />
                  <span className="tabular-nums">
                    {dateGrain === "month"
                      ? `${dateLabel} ${formatHearingPeriod(labeledDate) ?? labeledDate}`
                      : `${dateLabel} ${formatDate(labeledDate)}`}
                  </span>
                </span>
              )}
              {official.expiration && !isPending && (
                <span className="tabular-nums">
                  expiration {formatDate(official.expiration)}
                </span>
              )}
              {official.renewed && (
                <span className="tabular-nums">
                  renewed {formatDate(official.renewed)}
                </span>
              )}
              {official.dateThisStatus &&
                official.dateThisStatus !== official.renewed && (
                <span className="tabular-nums">
                  status {formatDate(official.dateThisStatus)}
                </span>
              )}
              {licenseAddress && <span className="truncate">{licenseAddress}</span>}
              {official.jurisdiction && (
                <span className="truncate">{official.jurisdiction}</span>
              )}
              {agency && <span className="truncate text-slate-400">{agency}</span>}
            </div>
          )}
          {official.personnel.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
              {official.personnel.map((person) => (
                <span
                  key={`${person.name}-${person.position ?? ""}`}
                  className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-slate-600"
                  title={[person.name, person.position, person.startDate]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <User className="h-2.5 w-2.5 flex-none text-slate-400" />
                  <span className="truncate">
                    {[
                      person.name,
                      person.position,
                      person.startDate ? formatDate(person.startDate) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              ))}
            </div>
          )}
          {official.relatedPermits.length > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] leading-[1.5] text-slate-500">
              {official.relatedPermits.map((permit) => (
                <span key={permit.permitCode} className="truncate">
                  <span className="font-mono tabular-nums text-slate-600">
                    {permit.permitCode}
                  </span>
                  {permit.permitType ? ` · ${permit.permitType}` : ""}
                  {permit.status ? ` · ${permit.status}` : ""}
                </span>
              ))}
            </div>
          )}
          {(official.boardHearings.length > 0 || official.escrowYears.length > 0) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] leading-[1.5] text-slate-500">
              {official.boardHearings.map((hearing, hearingIdx) => (
                <span key={`hearing-${hearing.eventDate ?? hearingIdx}`}>
                  {[
                    hearing.eventDate ? formatDate(hearing.eventDate) : null,
                    hearing.result,
                    hearing.description,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              ))}
              {official.escrowYears.map((escrow) => (
                <span key={`escrow-${escrow.year ?? escrow.start}`}>
                  escrow
                  {escrow.year ? ` ${escrow.year}` : ""}
                  {escrow.start && escrow.end
                    ? ` ${escrow.start}–${escrow.end}`
                    : ""}
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    });
  });

  // --- Building Permits ---
  recordArrayFromRaw(evidence?.building_permits, [
    "permits",
    "records",
    "results",
    "items",
  ])
    .slice(0, 5)
    .forEach((permit, idx) => {
      pushRegulatoryCard(cards, normalizeBuildingPermitRecord(permit, idx), idx);
    });

  // --- Health Inspection ---
  const healthEvidence = toRecordValue(evidence?.health_inspection);
  const healthRelevant = healthEvidence?.relevant !== false;
  const healthNote: string | null = typeof healthEvidence?.note === "string" ? healthEvidence.note : null;
  const healthFacilityName: string | null = typeof healthEvidence?.facility_name === "string" ? healthEvidence.facility_name : null;
  const healthFacilityAddr: string | null = typeof healthEvidence?.facility_address === "string" ? healthEvidence.facility_address : null;
  const health = healthEvidence?.inspections;
  const healthLastScore = healthEvidence?.last_score;
  const healthFacilities = Array.isArray(healthEvidence?.facilities)
    ? asRecordArray(healthEvidence.facilities)
    : [];

  // Show note/warning card when data may be irrelevant or needs context
  if (healthNote) {
    pushRegulatoryCard(cards, {
      type: "health_inspection",
      source: "health_inspection",
      key: "health-note",
      date: null,
      title: healthRelevant ? "Health Inspection Note" : "Health Inspection Flag",
      icon: HeartPulse,
      record: healthEvidence ?? {},
      headline: healthFacilityName,
      summary: healthNote,
      address: healthFacilityAddr,
      chips: healthRelevant ? [] : [{ label: "Needs review", tone: "amber" }],
    }, -1);
  }

  if (healthRelevant && healthEvidence?.found === true && healthFacilities.length > 0) {
    const sortedFacilities = [...healthFacilities].sort((a, b) => {
      const dateA = firstStringValue(a.last_inspection_date, a.inspection_date, a.date);
      const dateB = firstStringValue(b.last_inspection_date, b.inspection_date, b.date);
      return new Date(dateB || 0).getTime() - new Date(dateA || 0).getTime();
    });

    sortedFacilities.slice(0, 3).forEach((facility, idx) => {
      pushRegulatoryCard(cards, normalizeHealthFacilityRecord(facility, idx), idx);
    });
  }

  if (health && Array.isArray(health) && health.length > 0) {
    const sortedHealth = asRecordArray(health).sort((a, b) => {
      const dateA = new Date(firstDisplayValue(a.inspection_date, a.date) || 0).getTime();
      const dateB = new Date(firstDisplayValue(b.inspection_date, b.date) || 0).getTime();
      return dateB - dateA; // newest first
    });

    sortedHealth.slice(0, 3).forEach((inspection, idx: number) => {
      pushRegulatoryCard(
        cards,
        normalizeHealthInspectionRecord(inspection, idx, healthLastScore),
        idx
      );
    });
  }

  // --- San Diego DEH food permit ---
  const sdDehPermits = recordArrayFromRaw(evidence?.sd_deh_permit, [
    "permits",
    "records",
    "results",
  ]);
  sdDehPermits.slice(0, 3).forEach((permit, idx) => {
    pushRegulatoryCard(cards, normalizeSdDehPermitRecord(permit, idx), idx);
  });

  // --- CUB/Zoning Entitlement ---
  const cubEntitlement = evidence?.cub_entitlement;
  if (cubEntitlement) {
    const cubDetermination = cubEntitlement.case_determination || cubEntitlement.status;
    const cubDescription = cubEntitlement.short_description || cubEntitlement.description;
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
            link={sourceHeaderLink("cub_entitlement", cubEntitlement)}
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
            {cubDetermination ? (
              <span
                className={cn(
                  "inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border",
                  getCaseDeterminationStyle(cubDetermination).bg,
                  getCaseDeterminationStyle(cubDetermination).text,
                  getCaseDeterminationStyle(cubDetermination).border
                )}
              >
                {cubDetermination}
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
          {cubDescription && (
            <ExpandableDescription text={cubDescription} />
          )}
        </div>
      ),
    });
  }

  // --- LA City Planning Hearing (ENS notice PDFs) ---
  const laPlanningHearing = toRecordValue(evidence?.la_city_planning_hearing);
  if (laPlanningHearing && normalizeHearingEvidence(laPlanningHearing)) {
    const hearingDate = firstDisplayValue(
      laPlanningHearing.hearing_date,
      toRecordValue(laPlanningHearing.primary_document)?.hearing_date,
      laPlanningHearing.signal_date
    );
    cards.push({
      type: "la_city_planning_hearing",
      date: hearingDate,
      sortOrder: -5,
      render: () => <LaCityPlanningHearingCard raw={laPlanningHearing} />,
    });
  }

  // --- LA City Planning Case (bi-weekly planning reports) ---
  const laPlanningCases = recordArrayFromRaw(evidence?.la_city_planning_case, [
    "cases",
    "records",
    "results",
  ]);
  laPlanningCases.slice(0, 3).forEach((planningCase, idx) => {
    pushRegulatoryCard(cards, normalizePlanningCaseRecord(planningCase, idx), idx);
  });

  // --- Business License ---
  // Canonical shape (post 2026-04-25 normalization): business_name, owner,
  // license_number, license_type, status, address, source_portal,
  // application_date, issue_date, expiration_date.
  // Legacy fields (la_city_data, licenses[], naics_description) are still
  // supported as fallbacks for any unmigrated rows.
  if (evidence?.business_license) {
    asRecordArray(evidence.business_license)
      .slice(0, 2)
      .forEach((license, idx) => {
        pushRegulatoryCard(cards, normalizeBusinessLicenseRecord(license), idx);
      });
  }

  // --- Plan Check (Health Dept) ---
  recordArrayFromRaw(evidence?.plan_check, ["plan_checks", "records", "results"])
    .slice(0, 2)
    .forEach((planCheck, idx) => {
      pushRegulatoryCard(cards, normalizePlanCheckRecord(planCheck), idx);
    });

  // --- Google Maps ---
  const gmaps = evidence?.google_maps;
  const gmapsHasPlace = hasVerifiedGoogleMapsPlace(gmaps);
  if (gmapsHasPlace) {
    const rawGmapsPhone = gmaps.phone_number ?? gmaps.formatted_phone_number ?? gmaps.phone;
    const gmapsPhone = typeof rawGmapsPhone === "string"
      ? rawGmapsPhone
      : rawGmapsPhone && typeof rawGmapsPhone === "object" && rawGmapsPhone.number
        ? String(rawGmapsPhone.number)
        : null;
    const gmapsWebsite = typeof (gmaps.website ?? gmaps.website_url) === "string" ? (gmaps.website ?? gmaps.website_url) : null;
    const gmapsUrl = sourceRecordUrl("google_maps", gmaps);
    const rawGmapsAddress = gmaps.address ?? gmaps.formatted_address;
    const gmapsAddress = typeof rawGmapsAddress === "string" ? rawGmapsAddress : null;
    const rawGmapsName = typeof gmaps.name === "string" ? gmaps.name : null;
    const gmapsCategory = typeof gmaps.category === "string" ? gmaps.category : null;
    const gmapsMatchType = typeof gmaps.match_type === "string" ? gmaps.match_type : null;
    const gmapsAddressMatched =
      typeof gmaps.address_matched === "boolean" ? gmaps.address_matched : null;

    // This card renders directly beneath the lead's own name and address, so
    // repeating either adds a line without adding information. Show them only
    // when Maps disagrees with the lead — the disagreement is the signal.
    const loose = (value: string | null | undefined) =>
      (value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const gmapsName =
      rawGmapsName && loose(rawGmapsName) !== loose(restaurant.restaurant_name)
        ? rawGmapsName
        : null;
    // "United States" appears on every domestic listing and never tells one
    // apart from another.
    const trimmedGmapsAddress = gmapsAddress
      ? gmapsAddress.replace(/,\s*(United States|USA)\.?\s*$/i, "").trim()
      : null;
    const leadAddressKey = loose(restaurant.address);
    const showGmapsAddress = Boolean(
      trimmedGmapsAddress &&
        leadAddressKey &&
        !loose(trimmedGmapsAddress).startsWith(leadAddressKey)
    );
    // "Exact" on its own reads as unexplained jargon. It only earns space when
    // the match is imperfect, where it warns the reader.
    const showMatchType = Boolean(gmapsMatchType && gmapsAddressMatched === false);
    const closedBizRaw = gmaps.closed_businesses_at_address;
    const closedBusinesses: any[] = Array.isArray(closedBizRaw)
      ? closedBizRaw
      : Array.isArray(closedBizRaw?.businesses)
        ? closedBizRaw.businesses
        : [];

    cards.push({
      type: "google_maps",
      date: null,
      sortOrder: 0,
      render: () => (
        <div key="gmaps">
          <CardHeader
            iconSrc="/icons/google-maps.png"
            iconAlt="Google Maps"
            title="Google Maps"
            link={gmapsUrl ? { url: gmapsUrl, label: "View on Google Maps" } : null}
          />
          {/* Only shown when Maps names the place differently than the lead. */}
          {gmapsName && (
            <p className="mt-1 text-sm font-medium text-gray-900">
              {gmapsName}
              <span className="ml-1.5 text-[10px] font-normal text-gray-400">
                per Google
              </span>
            </p>
          )}

          {/* Row 1 — what Google knows about the place. */}
          <div className="mt-2 flex items-center gap-x-2.5 gap-y-1.5 flex-wrap text-xs">
            {/* Serper-sourced rows carry a literal "UNKNOWN" placeholder —
                that endpoint has no business_status field. A badge saying
                UNKNOWN tells the reader nothing; skip it. */}
            {typeof gmaps.business_status === "string" &&
              gmaps.business_status &&
              gmaps.business_status.toUpperCase() !== "UNKNOWN" && (
              <StatusBadge
                status={gmaps.business_status.toUpperCase() === "OPERATIONAL" ? "Active Google listing" : gmaps.business_status}
                warningValues={["closed"]}
              />
            )}
            {typeof gmaps.business_status === "string" && gmaps.business_status.toUpperCase() === "OPERATIONAL" && (
              <span className="text-gray-500">Listing status does not confirm an opening date.</span>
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
            {gmapsCategory && (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600">
                {gmapsCategory}
              </span>
            )}
            {showMatchType && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700">
                {formatSnakeCaseLabel(gmapsMatchType)} match — address differs
              </span>
            )}
          </div>

          {/* Row 2 — actions, kept together on one line. */}
          {(gmapsPhone || gmapsWebsite) && (
            <div className="mt-2 flex items-center gap-x-3 gap-y-1 flex-wrap">
              {gmapsPhone && (
                <a
                  href={`tel:${String(gmapsPhone).replace(/\D/g, "")}`}
                  className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                >
                  <Phone className="w-3 h-3" />
                  {gmapsPhone}
                </a>
              )}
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
            </div>
          )}

          {/* Only shown when Maps places it somewhere other than the lead. */}
          {showGmapsAddress && trimmedGmapsAddress && (
            <p className="mt-2 text-[11px] text-gray-500">
              <span className="text-gray-400">Listed at </span>
              {trimmedGmapsAddress}
            </p>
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

  // --- Yelp Listing ---
  // Populated by backfill_yelp_listing.py + shepherd. Parses yelp.com/biz/{slug}
  // via BrightData Web Unlocker and classifies the listing against the lead:
  //   verdict:
  //     - predecessor_closed  → DIFFERENT-named business at the lead's address
  //                             is permanently closed = POSITIVE turnover signal
  //                             (the space is vacating — our lead is likely the
  //                             incoming tenant).
  //     - match_open          → lead's own listing is live; oldest_review_date
  //                             tells us how long they've been on Yelp.
  //     - match_closed        → lead's own listing is closed (dead lead).
  //     - predecessor_active  → a different currently-operating tenant at the
  //                             address — kill-review candidate.
  //     - no_match            → address on Yelp doesn't align with the lead.
  const yelp = evidence?.yelp_listing;
  const yelpHasData = yelp && (yelp.slug || yelp.url);
  // Suppress purely-noisy verdicts. `no_match` means the Yelp listing we
  // found is at a different address (e.g. a hair salon at the same street
  // number) — surfacing it just confuses the user. The other "weak" verdicts
  // (suite_mismatch / host_venue / predecessor_dormant / predecessor_unknown)
  // tell us *something* about the address, so we keep them.
  const yelpVerdictRaw = typeof yelp?.verdict === "string" ? yelp.verdict : null;
  const yelpAddressesMatch = typeof yelp?.addresses_match === "boolean" ? yelp.addresses_match : null;
  const yelpAddressOnYelp = typeof yelp?.address_on_yelp === "string" ? yelp.address_on_yelp : null;
  const isYelpNoise = yelpVerdictRaw === "no_match"
    || (yelpAddressesMatch === false && !yelpAddressOnYelp && !yelpVerdictRaw);
  if (yelpHasData && !isYelpNoise) {
    const yelpVerdict = typeof yelp.verdict === "string" ? yelp.verdict : null;
    const yelpClosed = typeof yelp.closed_status === "string" ? yelp.closed_status : null;
    const yelpAddr = typeof yelp.address_on_yelp === "string" ? yelp.address_on_yelp : null;
    const yelpName = typeof yelp.name === "string" ? yelp.name : null;
    const yelpUrl = typeof yelp.url === "string" ? yelp.url : (yelp.slug ? `https://www.yelp.com/biz/${yelp.slug}` : null);
    const yelpOldest = typeof yelp.oldest_review_date === "string" ? yelp.oldest_review_date : null;
    const yelpNewest = typeof yelp.newest_review_date === "string" ? yelp.newest_review_date : null;
    const yelpRating = typeof yelp.rating === "number" || typeof yelp.rating === "string" ? yelp.rating : null;
    const yelpReviewCount = typeof yelp.review_count === "number" || typeof yelp.review_count === "string" ? yelp.review_count : null;
    const yelpCategories: string[] = Array.isArray(yelp.categories)
      ? yelp.categories.filter((c: unknown) => typeof c === "string") as string[]
      : [];
    const yelpVerdictReasons: string[] = Array.isArray(yelp.verdict_reasons)
      ? yelp.verdict_reasons.filter((r: unknown) => typeof r === "string") as string[]
      : [];

    // Days-since-oldest-review = lower bound on how long this listing has been
    // on Yelp. A business first reviewed >18mo ago is NOT newly_operational
    // (R17) even if its verdict is match_open.
    let yelpAgeDays: number | null = null;
    if (yelpOldest) {
      const parsed = Date.parse(yelpOldest);
      if (!isNaN(parsed)) {
        yelpAgeDays = Math.round((Date.now() - parsed) / 86400000);
      }
    }
    const yelpEstablished = yelpAgeDays !== null && yelpAgeDays > 365;
    const yelpVeryEstablished = yelpAgeDays !== null && yelpAgeDays > 1825;

    const isPositive = yelpVerdict === "predecessor_closed"; // green: turnover signal
    const isKillReview = yelpVerdict === "predecessor_active" || yelpVerdict === "match_closed";
    const isOpenMatch = yelpVerdict === "match_open";
    // Weak/host signals — not actionable, shouldn't be rendered as kill-review
    const isWeakSignal = yelpVerdict === "predecessor_dormant"
      || yelpVerdict === "predecessor_unknown"
      || yelpVerdict === "host_venue"
      || yelpVerdict === "suite_mismatch";

    const verdictLabel: Record<string, string> = {
      predecessor_closed: "Predecessor closed — positive turnover signal",
      match_open: "Match (open)",
      match_closed: "Lead listing closed",
      predecessor_active: "Different tenant active at address",
      predecessor_dormant: "Yelp listing at address is dormant (no recent reviews)",
      predecessor_unknown: "Yelp listing at address has no review history",
      host_venue: "Yelp listing is the host venue (food hall / commissary / airport)",
      suite_mismatch: "Street number matches but suites differ",
      no_match: "Address mismatch",
    };

    const bannerClass = isPositive
      ? "bg-green-50 border-green-300 text-green-800"
      : isKillReview
        ? "bg-rose-50 border-rose-300 text-rose-800"
        : isOpenMatch && yelpEstablished
          ? "bg-amber-50 border-amber-300 text-amber-800"
          : isWeakSignal
            ? "bg-slate-50 border-slate-200 text-slate-600"
            : "bg-slate-50 border-slate-200 text-slate-700";

    cards.push({
      type: "yelp_listing",
      date: yelpNewest ?? null,
      sortOrder: isPositive ? -1 : 0, // show predecessor_closed before match_open cards
      render: () => (
        <div key="yelp_listing">
          <CardHeader
            iconSrc="/icons/yelp_icon.svg"
            iconAlt="Yelp"
            title="Yelp"
            link={yelpUrl ? { url: yelpUrl, label: "View on Yelp" } : null}
          />
          {/* Verdict banner — color-coded for turnover / kill-review signals */}
          {yelpVerdict && (
            <div className={cn("mt-1 flex items-start gap-1.5 rounded border px-2 py-1 text-[11px]", bannerClass)}>
              {isPositive ? (
                <RefreshCw className="w-3 h-3 mt-0.5 flex-shrink-0" />
              ) : isKillReview ? (
                <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
              ) : (
                <Eye className="w-3 h-3 mt-0.5 flex-shrink-0" />
              )}
              <div>
                <span className="font-medium">{verdictLabel[yelpVerdict] ?? yelpVerdict}</span>
                {isPositive && (
                  <span className="block mt-0.5 opacity-80">
                    A different business previously at this address has closed — this address is turning over.
                  </span>
                )}
                {yelpVerdictReasons.length > 0 && (
                  <span className="block mt-0.5 opacity-75">{yelpVerdictReasons[0]}</span>
                )}
              </div>
            </div>
          )}

          {/* Business identity line */}
          <div className="mt-1.5 flex items-center gap-2 flex-wrap text-xs">
            {yelpName && (
              <span className="font-medium text-gray-800">{yelpName}</span>
            )}
            {yelpClosed && yelpClosed !== "open" && (
              <StatusBadge
                status={yelpClosed}
                positiveValues={isPositive ? ["permanently_closed", "yelpers_report_closed"] : []}
                warningValues={!isPositive ? ["permanently_closed", "yelpers_report_closed", "temporarily_closed"] : []}
              />
            )}
            {yelpRating !== null && (
              <span className="text-gray-700">
                ★ {yelpRating}
                {yelpReviewCount !== null && (
                  <span className="text-gray-500"> ({yelpReviewCount} reviews)</span>
                )}
              </span>
            )}
          </div>

          {yelpCategories.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {yelpCategories.slice(0, 4).map((c, i) => (
                <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-gray-100 text-gray-600 border border-gray-200">
                  {c}
                </span>
              ))}
            </div>
          )}

          {yelpAddr && (
            <p className="text-[11px] text-gray-500 mt-1">{yelpAddr}</p>
          )}

          {/* Review-age belongs to the lead only when Yelp classified the
              listing as the open business itself. For predecessor/host/mismatch
              verdicts, old review history is not part of this rollout. */}
          {isOpenMatch && yelpOldest && (
            <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px]">
              <span className="text-gray-500">Reviews:</span>
              <span className="text-gray-700">
                {formatDate(yelpOldest)}
                {yelpNewest && yelpNewest !== yelpOldest && (
                  <> &rarr; {formatDate(yelpNewest)}</>
                )}
              </span>
              {yelpAgeDays !== null && (
                <span className="text-gray-400">
                  ({(yelpAgeDays / 365).toFixed(1)} yr
                  {yelpVeryEstablished ? ", established 5yr+" : yelpEstablished ? ", established 1yr+" : " — fresh"})
                </span>
              )}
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
        const onlineWebsiteLinks = collectOnlineWebsiteLinks(evidence, normalizedWebResearch);
        const onlineSocialLinks = collectOnlineSocialLinks(evidence, normalizedWebResearch);
        const pageLinks = [...onlineWebsiteLinks, ...onlineSocialLinks].filter(
          (link, index, all) =>
            index ===
            all.findIndex(
              (other) =>
                other.url.replace(/[?#].*$/, "").replace(/\/$/, "") ===
                link.url.replace(/[?#].*$/, "").replace(/\/$/, "")
            )
        );
        const officialLinks = pageLinks.filter((link) => link.kind === "official");
        const communityLinks = pageLinks.filter((link) => link.kind !== "official");
        const pageLinkUrls = new Set(
          pageLinks.map((link) => link.url.replace(/[?#].*$/, "").replace(/\/$/, ""))
        );
        const sourceGroups = normalizedWebResearch.sources
          .filter((source, index, all) => {
            if (!source.url) return true;
            const key = source.url.replace(/[?#].*$/, "").replace(/\/$/, "");
            return (
              !pageLinkUrls.has(key) &&
              index ===
                all.findIndex(
                  (other) =>
                    other.url?.replace(/[?#].*$/, "").replace(/\/$/, "") === key
                )
            );
          })
          .map((source, index): SourceDomainGroup => ({
            domain: source.url
              ? domainFromUrl(source.url) || source.sourceType || "web source"
              : source.sourceType || `web source ${index + 1}`,
            sources: [source],
          }));
        const sourceDomains = new Set(
          sourceGroups.map((group) => group.domain.toLowerCase())
        );
        const orderingLinks = normalizedWebResearch.deliveryApps
          .map((app, idx): OnlineEvidenceLink | null => {
            const url = normalizeUrl(app.url);
            if (!url) return null;
            const domain = canonicalDomainFromValue(url);
            if (domain && sourceDomains.has(domain)) return null;
            const brand = getWebSourceBrand({
              domain: domain ?? app.platform,
              sources: [{ title: app.platform, url, sourceType: "Delivery" }],
            });
            return {
              key: `ordering:${domain ?? idx}`,
              label: brand.label || normalizeSourceDisplay(app.platform),
              url,
              iconSrc: brand.iconSrc,
              kind: "ordering",
            };
          })
          .filter((link): link is OnlineEvidenceLink => Boolean(link))
          .filter((link, index, all) => index === all.findIndex((other) => other.key === link.key));
        const visibleCommunityLinks = communityLinks.slice(0, 8);
        const visibleSourceGroups = sourceGroups.slice(
          0,
          Math.max(0, 8 - visibleCommunityLinks.length)
        );
        const communityAndPressCount = communityLinks.length + sourceGroups.length;
        const visibleCommunityAndPressCount =
          visibleCommunityLinks.length + visibleSourceGroups.length;
        const displayedSummary = normalizedWebResearch.summary
          ? formatWebResearchSummaryForDisplay(normalizedWebResearch.summary)
          : null;

        return (
          <div key="web-research" className="space-y-2">
            <CardHeader icon={Search} title="Web Research" />

            {(displayedSummary || officialLinks.length > 0 || communityAndPressCount > 0 || orderingLinks.length > 0) && (
              <div className="space-y-2">
                {displayedSummary && (
                  <p className="text-[12px] leading-5 text-slate-700 line-clamp-3">
                    {displayedSummary}
                  </p>
                )}

                {officialLinks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-7 items-center text-[11px] font-medium leading-none text-slate-500">
                      Official
                    </span>
                    {officialLinks.slice(0, 8).map((link) => (
                      <OnlineEvidenceChip key={link.key} link={link} />
                    ))}
                    {officialLinks.length > 8 && (
                      <span className="inline-flex h-7 items-center rounded-full border border-slate-200 bg-white px-2 text-[10px] font-medium text-slate-500">
                        +{officialLinks.length - 8} more
                      </span>
                    )}
                  </div>
                )}

                {communityAndPressCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-7 items-center text-[11px] font-medium leading-none text-slate-500">
                      Community &amp; press
                    </span>
                    {visibleCommunityLinks.map((link) => (
                      <OnlineEvidenceChip key={link.key} link={link} />
                    ))}
                    {visibleSourceGroups.map((group, index) => (
                      <WebResearchSourceChip
                        key={group.sources[0]?.url ?? `${group.domain}-${index}`}
                        group={group}
                      />
                    ))}
                    {communityAndPressCount > visibleCommunityAndPressCount && (
                      <span className="inline-flex h-7 items-center rounded-full border border-slate-200 bg-white px-2 text-[10px] font-medium text-slate-500">
                        +{communityAndPressCount - visibleCommunityAndPressCount} more
                      </span>
                    )}
                  </div>
                )}

                {orderingLinks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex h-7 items-center text-[11px] font-medium leading-none text-slate-500">
                      Ordering
                    </span>
                    {orderingLinks.slice(0, 6).map((link) => (
                      <OnlineEvidenceChip key={link.key} link={link} />
                    ))}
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
          <CardHeader
            icon={ScrollText}
            title="FBN Filing"
            date={filedDate}
            link={sourceHeaderLink("fbn_filing", fbn)}
          />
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

  // --- Instagram Community Feed (3rd-party aggregator post that mentions this lead) ---
  // The post was scraped from accounts like @whatsnewsfv / @sethonthescene that
  // aggregate restaurant news for a region. raw_data carries the caption,
  // posted_at, source_handle, signal_type, and (when available) image_urls.
  const igCommunityRaw = (evidence?.instagram_community_feed ?? null) as unknown;

  // Prefer the normalized contract written by the backend
  // `social_post_normalize` helper. Falls back to legacy parsing below if a
  // row predates the normalized backfill.
  const igCommunityNormalized = readNormalizedCards(igCommunityRaw);
  if (igCommunityNormalized.length > 0) {
    igCommunityNormalized.slice(0, 3).forEach((card, idx) => {
      cards.push({
        type: "instagram_community_feed",
        date: card.posted_at,
        sortOrder: idx,
        render: () => (
          <div key={`ig-community-norm-${idx}`}>
            <SocialPostCardRender card={card} photos={restaurant.photos} cardIndex={idx} />
          </div>
        ),
      });
    });
  }

  const igCommunityEntries: Record<string, unknown>[] = igCommunityNormalized.length > 0
    ? []
    : Array.isArray(igCommunityRaw)
    ? igCommunityRaw.filter(
        (entry): entry is Record<string, unknown> =>
          Boolean(entry) && typeof entry === "object" && !Array.isArray(entry)
      )
    : igCommunityRaw && typeof igCommunityRaw === "object"
      ? [igCommunityRaw as Record<string, unknown>]
      : [];

  igCommunityEntries.slice(0, 3).forEach((ig, idx) => {
    const sourceHandleRaw = toStringValue(ig.source_handle);
    const sourceHandle = sourceHandleRaw ? sourceHandleRaw.replace(/^@/, "") : null;
    const postUrl = toStringValue(ig.post_url);
    const postedAt = toStringValue(ig.posted_at);
    const captionRaw = toStringValue(ig.caption);
    const summary = toStringValue(ig.summary);
    const signalTypeRaw = normalizeMediaFeedSignalType(ig.signal_type);
    const signalCfg = signalTypeRaw ? MEDIA_FEED_SIGNAL_TYPE_CONFIG[signalTypeRaw] : null;
    const postImageUrls = collectPostImageUrls(ig);
    const storedPhotos = getStoredInstagramPhotos(
      restaurant.photos,
      collectInstagramPostUrls(ig),
      idx
    );
    const imageCandidates: InstagramPostImageCandidate[] = [
      ...storedPhotos.map((photo, photoIdx) => ({
        id: `stored-${photo.id || `${idx}-${photoIdx}`}`,
        src: photo.public_url,
        alt: photo.caption || `${sourceHandle ? `@${sourceHandle}` : "Instagram"} post image`,
        width: photo.width,
        height: photo.height,
      })),
      ...postImageUrls.map((src, imageIdx) => ({
        id: `post-url-${idx}-${imageIdx}-${src}`,
        src,
        alt: `${sourceHandle ? `@${sourceHandle}` : "Instagram"} post image`,
        width: null,
        height: null,
      })),
    ].filter(
      (image, imageIdx, allImages) =>
        image.src && allImages.findIndex((candidate) => candidate.src === image.src) === imageIdx
    );
    const hasImages = imageCandidates.length > 0;
    const signalLabel = signalCfg?.label ?? null;

    if (!postUrl && !captionRaw && !summary && !sourceHandle) return;

    cards.push({
      type: "instagram_community_feed",
      date: postedAt,
      sortOrder: idx,
      render: () => (
        <div key={`ig-community-${idx}`} className="space-y-2">
          <InstagramEvidenceHeader
            title="Community Instagram mention"
            handle={sourceHandle}
            date={postedAt}
            actionUrl={postUrl}
          />

          <div className="space-y-1.5">
            <div
              className={cn(
                "gap-2.5",
                hasImages
                  ? "grid grid-cols-[94px_minmax(0,1fr)] items-stretch"
                  : "block"
              )}
            >
              {hasImages && (
                <InstagramPostImage
                  images={imageCandidates}
                  postUrl={null}
                  fallbackCaption={null}
                  compact
                  featured
                  overlayLabel={signalLabel}
                />
              )}

              <div className={cn("min-w-0", hasImages ? "flex h-full flex-col justify-between gap-1" : "space-y-1")}>
                <div className="space-y-1">
                  {!hasImages && signalLabel && (
                    <span className="inline-flex items-center rounded-full bg-pink-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-pink-700 ring-1 ring-pink-100">
                      {signalLabel}
                    </span>
                  )}
                  {captionRaw ? (
                    <ExpandableCaption text={captionRaw} lines={hasImages ? 4 : 3} />
                  ) : summary ? (
                    <ExpandableCaption text={summary} lines={hasImages ? 4 : 3} />
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ),
    });
  });

  // --- Instagram ---
  const instagramEvidence = evidence?.instagram;
  if (instagramEvidence) {
    const igUrl = instagramEvidence.url;
    const igNote = instagramEvidence.note;
    const igUrlNormalized = igUrl
      ? String(igUrl).startsWith("http")
        ? String(igUrl)
        : `https://${igUrl}`
      : null;

    if (igNote || (igUrl && !hasWebResearchContent)) {
      cards.push({
        type: "instagram",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="instagram" className="space-y-1.5">
            <InstagramEvidenceHeader
              title="Official Instagram account"
              handle={igUrl ? extractSocialHandle("instagram", String(igUrl)) : null}
              actionUrl={igUrlNormalized}
              actionLabel="Open profile"
            />
            {igNote && (
              <p className="text-[11px] leading-relaxed text-slate-700">{igNote}</p>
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

    if (siteUrl && !hasWebResearchContent) {
      const siteHref = String(siteUrl).startsWith("http") ? String(siteUrl) : `https://${siteUrl}`;
      const siteDisplay = String(siteUrl).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
      cards.push({
        type: "website",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="website">
            <CardHeader
              icon={Globe2}
              title="Website"
              link={{ url: siteHref, label: "Open website" }}
            />
            <p className="truncate text-[11px] font-medium text-cyan-800">
              {siteDisplay}
            </p>
          </div>
        ),
      });
    }
  }

  // --- Delivery Menu ---
  // A live ordering menu on a pre-open lead is one of the strongest "opening
  // is imminent" signals we hold, and it carried no card at all: the payload
  // is `{found, menu_live, pages:[{url, platform, menu_live}]}`, which the
  // generic fallback could not title.
  const deliveryMenu = toRecordValue(evidence?.delivery_menu);
  if (deliveryMenu) {
    const menuPages = asRecordArray(deliveryMenu.pages).filter((page) =>
      typeof page.url === "string" && page.url.trim()
    );
    const candidateUrls = Array.isArray(deliveryMenu.candidate_urls)
      ? deliveryMenu.candidate_urls.filter(
          (value: unknown): value is string => typeof value === "string"
        )
      : [];
    const livePage = menuPages.find((page) => page.menu_live === true);
    const menuUrl =
      (livePage?.url as string | undefined) ??
      (menuPages[0]?.url as string | undefined) ??
      candidateUrls[0] ??
      null;
    const menuLive = deliveryMenu.menu_live === true || Boolean(livePage);
    const platform =
      toStringValue(livePage?.platform) ??
      toStringValue(menuPages[0]?.platform) ??
      (menuUrl ? domainFromUrl(menuUrl) : null);
    const checkedAt = normalizeEvidenceDate(deliveryMenu.checked_at);

    if (menuUrl) {
      const menuBrand = brandForUrl(menuUrl);
      cards.push({
        type: "delivery_menu",
        date: checkedAt,
        sortOrder: 4,
        render: () => (
          <div key="delivery-menu">
            <CardHeader
              icon={menuBrand ? undefined : Globe2}
              iconSrc={menuBrand?.iconSrc}
              iconAlt={menuBrand?.label ?? ""}
              title={menuBrand?.label ?? formatPortalLabel(platform) ?? "Delivery menu"}
              date={checkedAt}
              link={{ url: menuUrl, label: "Open menu" }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={menuLive ? "Menu live" : "Menu not live yet"}
                positiveValues={["menu live"]}
              />
              {menuPages.length > 1 && (
                <span className="text-[11px] text-slate-500">
                  {menuPages.length} ordering pages
                </span>
              )}
            </div>
          </div>
        ),
      });
    }
  }

  // --- Web Presence ---
  const webPresence = evidence?.web_presence;
  if (webPresence) {
    // The attribution pass writes its resolved pick to `best_website_url`;
    // earlier revisions wrote `official_website.url` / `website_url` /
    // `website`. Reading only the older spellings left the card empty on
    // ~2,100 rows, and an empty hand-written card hands the key to the generic
    // fallback, which rendered each raw search hit — scraped page markdown and
    // all — as its own "Web presence" card.
    // `has_website` reads like a boolean but the recon pipeline writes the
    // resolved URL into it, so it is the website on ~2,100 rows where every
    // other spelling is absent.
    const wpHasWebsite =
      typeof webPresence.has_website === "string" ? webPresence.has_website : null;
    const mapsWebsite = firstPartyWebsiteFromMapsRecord(
      toRecordValue(evidence.google_maps) ?? {}
    );
    const wpWebsiteRaw =
      webPresence.official_website?.url ??
      webPresence.website_url ??
      webPresence.website ??
      webPresence.best_website_url ??
      wpHasWebsite ??
      // Search-lane fields (`best_website_url` re-checked plus
      // `website_candidates`) — the card must not stay silent while the
      // payload holds an already-resolved website.
      resolvedWebsiteUrl(webPresence) ??
      mapsWebsite;
    const wpWebsite = typeof wpWebsiteRaw === "string" && wpWebsiteRaw.includes(".") ? wpWebsiteRaw : null;
    // `social_urls_found` (a flat URL list) is the newer shape; `social_media`
    // (a keyed map) is the older one. Normalize the list into the map the card
    // already knows how to render.
    const wpSocialFromUrls = (() => {
      // Two shapes reach us as flat URL lists: `social_urls_found` (newer) and
      // `social_media` when the recon pass wrote an array rather than the
      // keyed map the card was built for.
      const rawUrlLists = [webPresence.social_urls_found, webPresence.social_media];
      const urls = rawUrlLists
        .filter((value: unknown): value is unknown[] => Array.isArray(value))
        .flat()
        .filter((value: unknown): value is string => typeof value === "string");
      if (urls.length === 0) return null;
      const map: Record<string, { url: string }> = {};
      for (const url of urls) {
        const platform = /instagram\.com/i.test(url)
          ? "instagram"
          : /facebook\.com/i.test(url)
            ? "facebook"
            : /tiktok\.com/i.test(url)
              ? "tiktok"
              : /(?:twitter|x)\.com/i.test(url)
                ? "twitter"
                : /yelp\.com/i.test(url)
                  ? "yelp"
                  : null;
        if (platform && !map[platform]) map[platform] = { url };
      }
      return Object.keys(map).length > 0 ? map : null;
    })();
    const wpSocialMediaRaw =
      webPresence.social_media &&
      typeof webPresence.social_media === "object" &&
      !Array.isArray(webPresence.social_media)
        ? webPresence.social_media
        : wpSocialFromUrls;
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
    // The IG resolver writes its pick to `best_instagram_url` (+ handle) and
    // the search lane keeps scored `instagram_candidates` /
    // `social_urls_found`. Hundreds of visible leads held a resolved profile
    // in these fields while the card rendered nothing, so they backstop the
    // older `social_media` spellings. An explicit `social_media.instagram`
    // entry still wins.
    const wpResolvedInstagram = resolvedInstagramProfile(webPresence);
    const wpSocial: Record<string, { url?: string; handle?: string }> | null =
      !wpResolvedInstagram || wpSocialMedia?.instagram
        ? wpSocialMedia
        : { ...(wpSocialMedia ?? {}), instagram: wpResolvedInstagram };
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
    const KNOWN_SOCIAL_PLATFORMS = new Set([
      "instagram", "facebook", "twitter", "x", "tiktok", "yelp",
      "linkedin", "youtube", "pinterest", "snapchat", "threads",
    ]);
    const wpSocialPlatforms: string[] = Array.isArray(webPresence.social_platforms)
      ? webPresence.social_platforms
          .filter((p: unknown) => typeof p === "string")
          .filter((p: string) => KNOWN_SOCIAL_PLATFORMS.has(p.toLowerCase()))
      : [];

    const hasSocialEntries = wpSocial && Object.keys(wpSocial).length > 0;
    const wpTechnologies = Array.isArray((webPresence as any).technologies)
      ? ((webPresence as any).technologies as unknown[])
      : [];
    const showWebPresenceBasics = !hasWebResearchContent;
    const hasWebPresenceDetails =
      wpVerifiedSources.length > 0 ||
      wpEmails.length > 0 ||
      wpTechnologies.length > 0;
    // The analysis card lifts the best pages to the top of the panel, so a
    // web-presence card whose only content is one of those links renders the
    // same fact twice, a screen apart.
    const liftedDomains = new Set(
      getLeadTopLinks(restaurant).map((link) => link.domain.replace(/^www\./, ""))
    );
    const wpWebsiteAlreadyLifted = (() => {
      if (!wpWebsite) return false;
      try {
        const host = new URL(
          String(wpWebsite).startsWith("http") ? String(wpWebsite) : `https://${wpWebsite}`
        ).hostname.toLowerCase().replace(/^www\./, "");
        return liftedDomains.has(host);
      } catch {
        return false;
      }
    })();
    const websiteWorthShowing = Boolean(wpWebsite) && !wpWebsiteAlreadyLifted;
    const hasContent =
      hasWebPresenceDetails ||
      (showWebPresenceBasics &&
        (websiteWorthShowing || hasSocialEntries || wpSocialPlatforms.length > 0));
    const wpWebsiteHref = wpWebsite
      ? String(wpWebsite).startsWith("http")
        ? String(wpWebsite)
        : `https://${wpWebsite}`
      : null;
    const wpWebsiteDisplay = wpWebsite
      ? String(wpWebsite).replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")
      : null;

    if (hasContent) {
      cards.push({
        type: "web_presence",
        date: null,
        sortOrder: 0,
        render: () => (
          <div key="web-presence" className="space-y-1.5">
            <CardHeader
              icon={Globe}
              title="Web Presence"
              link={wpWebsiteHref ? { url: wpWebsiteHref, label: "Open website" } : null}
            />
            {showWebPresenceBasics && websiteWorthShowing && (
              <p className="truncate text-[11px] font-medium text-emerald-800">
                {wpWebsiteDisplay}
              </p>
            )}
            {showWebPresenceBasics && hasSocialEntries && (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(wpSocial!).map(([platform, data]) => {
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
            {showWebPresenceBasics && !hasSocialEntries && wpSocialPlatforms.length > 0 && (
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
            {wpTechnologies.length > 0 && (() => {
              type LocMatch = { status: "own" | "other_location" | "ambiguous"; reason?: string; other_slugs?: string[] };
              type VT = { provider: string; display_name?: string; service_categories?: string[]; confidence?: string; evidence?: Array<{ snippet?: string; source_url?: string }>; detected_urls?: string[]; location_match?: LocMatch };
              const techs = wpTechnologies as VT[];
              const groups: Array<{ key: string; label: string; cats: string[]; dot: string }> = [
                { key: "ordering", label: "POS & Ordering", cats: ["pos", "online_ordering"], dot: "bg-emerald-500" },
                { key: "reservations", label: "Reservations", cats: ["reservations"], dot: "bg-indigo-500" },
                { key: "delivery", label: "Delivery", cats: ["delivery"], dot: "bg-orange-500" },
                { key: "marketing", label: "Marketing", cats: ["marketing_automation", "email_marketing", "social_media_marketing"], dot: "bg-violet-500" },
                { key: "payments", label: "Payments", cats: ["gift_cards", "payments"], dot: "bg-amber-500" },
                { key: "website", label: "Website", cats: ["website_creation", "cms"], dot: "bg-slate-400" },
              ];
              const placed = new Set<string>();
              const rows = groups
                .map((g) => {
                  const vendors = techs.filter(
                    (t) => !placed.has(t.provider) && (t.service_categories ?? []).some((c) => g.cats.includes(c))
                  );
                  vendors.forEach((t) => placed.add(t.provider));
                  return { group: g, vendors };
                })
                .filter((r) => r.vendors.length > 0);
              if (rows.length === 0) return null;
              return (
                <div className="pt-1.5 space-y-1">
                  <p className="text-[10px] text-gray-500">Technology Stack</p>
                  {rows.map(({ group, vendors }) => {
                    const vendorEl = vendors.map((v, i) => {
                      const firstUrl = v.detected_urls?.[0];
                      const otherLoc = v.location_match?.status === "other_location";
                      const tooltipParts = [
                        (v.service_categories ?? []).map((c) => c.replace(/_/g, " ")).join(", "),
                        v.confidence ? `Confidence: ${v.confidence}` : "",
                      ];
                      if (otherLoc && v.location_match?.other_slugs?.length) {
                        tooltipParts.push(`Links reference: ${v.location_match.other_slugs.join(", ")}`);
                      }
                      const tooltip = tooltipParts.filter(Boolean).join(" · ");
                      const name = v.display_name || v.provider;
                      return (
                        <span key={v.provider}>
                          {i > 0 && <span className="text-gray-300"> · </span>}
                          {firstUrl ? (
                            <a
                              href={firstUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={tooltip}
                              className={otherLoc
                                ? "text-gray-600 font-medium hover:underline decoration-dotted underline-offset-2"
                                : "text-gray-900 font-medium hover:underline decoration-dotted underline-offset-2"}
                            >
                              {name}
                            </a>
                          ) : (
                            <span title={tooltip} className={otherLoc ? "text-gray-600 font-medium" : "text-gray-900 font-medium"}>{name}</span>
                          )}
                          {otherLoc && <span className="text-gray-400 italic ml-1"> (other location)</span>}
                        </span>
                      );
                    });
                    return (
                      <div key={group.key} className="flex items-baseline gap-2 text-[11px] leading-tight">
                        <span className="flex items-center gap-1.5 text-gray-500 w-[104px] flex-shrink-0">
                          <span className={`w-1.5 h-1.5 rounded-full ${group.dot}`} />
                          {group.label}
                        </span>
                        <span>{vendorEl}</span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        ),
      });
    }
  }

  // --- Instagram Analysis ---
  const rawIgAnalysis = evidence?.instagram_analysis;

  // Prefer the normalized contract — applies to both official IG accounts and
  // third-party news mentions (the normalizer emits ig_official / ig_third_party
  // cards depending on raw shape).
  const igAnalysisNormalized = readNormalizedCards(rawIgAnalysis);
  if (igAnalysisNormalized.length > 0) {
    igAnalysisNormalized.slice(0, 5).forEach((card, idx) => {
      cards.push({
        type: "instagram_analysis",
        date: card.posted_at,
        sortOrder: 5 + idx,
        render: () => (
          <div key={`ig-analysis-norm-${idx}`}>
            <SocialPostCardRender card={card} />
          </div>
        ),
      });
    });
  }

  const igEntriesRaw: Record<string, unknown>[] = igAnalysisNormalized.length > 0
    ? []
    : Array.isArray(rawIgAnalysis)
    ? rawIgAnalysis.filter(
        (entry): entry is Record<string, unknown> => Boolean(toRecordValue(entry))
      )
    : toRecordValue(rawIgAnalysis)
      ? [rawIgAnalysis as Record<string, unknown>]
      : [];
  // Filter out entries with no useful data (e.g., status: "no_handle_found")
  const igEntries = igEntriesRaw.filter((ig) => {
    const account = toRecordValue(ig.account);
    return (
      toStringValue(ig.status) !== "no_handle_found" &&
      Boolean(ig.handle || account?.handle || ig.coverage || ig.summary)
    );
  });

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

  igEntries.slice(0, 5).forEach((ig, idx: number) => {
    // Two coverage shapes share the `coverage.source_posts` schema:
    // - third_party_news: a publication/aggregator IG account mentioning the lead.
    // - operator_account: the operator's personal/brand IG account announcing
    //   the spot. Treated as a stronger signal — labeled "Operator post" with
    //   a larger image, since it's the owner's own visual reveal.
    const sourceType = toStringValue(ig.source_type);
    const isOperatorAccount = sourceType === "operator_account";
    const usesCoverageShape =
      sourceType === "third_party_news" || isOperatorAccount;

    if (usesCoverageShape) {
      const cov = toRecordValue(ig.coverage) ?? {};
      const covDetails = toRecordValue(cov.details) ?? {};
      const sourcePosts: Record<string, unknown>[] = Array.isArray(cov.source_posts)
        ? cov.source_posts.filter(
            (post: unknown): post is Record<string, unknown> =>
              Boolean(post) && typeof post === "object" && !Array.isArray(post)
          )
        : [];
      const signalType = toStringValue(cov.signal_type) || "other";
      const signalConfig = igSignalTypeConfig[signalType] || igSignalTypeConfig.other;
      const accountRecord = toRecordValue(ig.account);
      const handle = (
        toStringValue(accountRecord?.handle) ||
        toStringValue(ig.handle) ||
        ""
      ).replace(/^@/, "");
      const profileUrl =
        toStringValue(accountRecord?.profile_url) ||
        toStringValue(ig.profile_url) ||
        (handle ? `https://instagram.com/${handle}` : null);
      const summaryRecord = toRecordValue(ig.summary);
      const openingSummary = toStringValue(summaryRecord?.opening_summary);
      const notableDetails = Array.isArray(summaryRecord?.notable_details)
        ? (summaryRecord.notable_details as unknown[])
            .map(toStringValue)
            .filter((item): item is string => Boolean(item))
        : [];
      const followers = normalizeNumber(accountRecord?.followers);
      const verified = Boolean(accountRecord?.verified);
      const sourcePostUrls = sourcePosts
        .map((post) => toStringValue(post.post_url))
        .filter((url): url is string => Boolean(url));
      const firstSourcePostDate = toStringValue(sourcePosts[0]?.date_posted);
      const fetchedAt = toStringValue(ig.fetched_at);
      const otherNotes = toStringValue(covDetails.other_notes);
      const storedPhotos = getStoredInstagramPhotos(restaurant.photos, sourcePostUrls, idx);
      const imageCandidates: InstagramPostImageCandidate[] = [
        ...storedPhotos.map((photo, photoIdx) => ({
          id: `analysis-stored-${photo.id || `${idx}-${photoIdx}`}`,
          src: photo.public_url,
          alt: photo.caption || `${handle ? `@${handle}` : "Instagram"} post image`,
        })),
        ...sourcePosts.flatMap((post, postIdx) =>
          collectPostImageUrls(post).map((src, imageIdx) => ({
            id: `analysis-post-url-${idx}-${postIdx}-${imageIdx}-${src}`,
            src,
            alt: `${handle ? `@${handle}` : "Instagram"} post image`,
          }))
        ),
      ].filter(
        (image, imageIdx, allImages) =>
          image.src && allImages.findIndex((candidate) => candidate.src === image.src) === imageIdx
      );

      const headerTitle = isOperatorAccount
        ? "Operator's Instagram post"
        : "Community Instagram mention";

      const accountMeta = [
        followers != null ? `${fmtCount(followers)} followers` : null,
        verified ? "verified" : null,
      ].filter(Boolean);

      cards.push({
        type: "instagram_analysis",
        date: firstSourcePostDate || fetchedAt || null,
        sortOrder: 5 + idx,
        render: () => (
          <div
            key={`ig-${isOperatorAccount ? "operator" : "third-party"}-${idx}`}
            className="space-y-2"
          >
            <InstagramEvidenceHeader
              title={headerTitle}
              handle={handle}
              date={firstSourcePostDate || fetchedAt || null}
              actionUrl={sourcePostUrls[0] ?? profileUrl}
              actionLabel={sourcePostUrls[0] ? "Open post" : "Open profile"}
            />

            {isOperatorAccount && accountMeta.length > 0 && (
              <p className="truncate text-[10px] text-slate-500">
                {accountMeta.join(" · ")}
              </p>
            )}

            {/* Operator-account posts get a stacked layout with a larger image
                (the visual reveal IS the signal). Third-party mentions stay
                compact since they're secondary corroboration. */}
            {isOperatorAccount ? (
              <div className="space-y-2">
                {imageCandidates.length > 0 && (
                  <InstagramPostImage
                    images={imageCandidates}
                    postUrl={sourcePostUrls[0] ?? null}
                    fallbackCaption={openingSummary || otherNotes || null}
                  />
                )}
                <div className="min-w-0 space-y-1">
                  {signalConfig?.label && signalConfig.label !== "Mentioned" && (
                    <p className="text-[10px] font-medium uppercase text-pink-700">
                      {signalConfig.label}
                    </p>
                  )}
                  {openingSummary ? (
                    <ExpandableCaption text={openingSummary} />
                  ) : otherNotes ? (
                    <ExpandableCaption text={otherNotes} />
                  ) : null}
                  {notableDetails.length > 0 && (
                    <p className="line-clamp-2 text-[10px] leading-relaxed text-slate-500">
                      {notableDetails.slice(0, 3).join(" · ")}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  "gap-2",
                  imageCandidates.length > 0
                    ? "grid grid-cols-[88px_minmax(0,1fr)] items-start"
                    : "block"
                )}
              >
                {imageCandidates.length > 0 && (
                  <InstagramPostImage
                    images={imageCandidates}
                    postUrl={null}
                    fallbackCaption={openingSummary || otherNotes || null}
                    compact
                  />
                )}

                <div className="min-w-0 space-y-1">
                  {signalConfig?.label && signalConfig.label !== "Mentioned" && (
                    <p className="text-[10px] font-medium uppercase text-pink-700">
                      {signalConfig.label}
                    </p>
                  )}
                  {openingSummary ? (
                    <ExpandableCaption text={openingSummary} />
                  ) : otherNotes ? (
                    <ExpandableCaption text={otherNotes} />
                  ) : null}
                </div>
              </div>
            )}
          </div>
        ),
      });
    } else {
      // Official restaurant Instagram account analysis
      const igAccount = toRecordValue(ig.account) ?? {};
      const igSummary = toRecordValue(ig.summary) ?? {};
      const igHandle = toStringValue(igAccount.handle) || toStringValue(ig.handle);
      const igProfileUrl =
        toStringValue(igAccount.profile_url) || toStringValue(ig.profile_url);
      const igFollowers = normalizeNumber(igAccount.followers);
      const postCount = normalizeNumber(igAccount.posts_count);
      const igGrandRaw = igSummary.grand_opening_post;
      let grandPost = igGrandRaw && typeof igGrandRaw === "object"
        ? (igGrandRaw as Record<string, unknown>)
        : null;
      // Chain-geo guard (David, 2026-08-08 — The Melt): a brand account posts
      // openings for MANY locations. If the opening post's caption/summary
      // names a city and it is not the lead's city, this is another
      // location's opening — render nothing that frames it as this lead's.
      let grandPostOtherCity: string | null = null;
      if (grandPost) {
        const postText = [grandPost.caption, grandPost.summary, grandPost.title]
          .map(toStringValue)
          .filter(Boolean)
          .join(" ");
        const leadCity = toStringValue(restaurant.city)?.toLowerCase() ?? "";
        const cityMention = postText.match(
          /\b(?:in|at|to)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+)?),?\s+(?:CA|California)\b/
        );
        const mentioned = cityMention?.[1]?.toLowerCase() ?? null;
        if (
          mentioned &&
          leadCity &&
          mentioned !== leadCity &&
          !postText.toLowerCase().includes(leadCity)
        ) {
          grandPostOtherCity = cityMention![1];
          grandPost = null;
        }
      }
      const grandPostUrl = toStringValue(grandPost?.post_url);
      const profileUrl =
        igProfileUrl ||
        (igHandle ? `https://instagram.com/${String(igHandle).replace(/^@/, "")}` : null);
      const officialDate =
        toStringValue(grandPost?.source_event_date) ||
        toStringValue(grandPost?.posted_at) ||
        toStringValue(grandPost?.date_posted) ||
        null;
      const openingSummary = grandPostOtherCity
        ? `Brand account announced an opening in ${grandPostOtherCity} — a different location, not this lead.`
        : toStringValue(igSummary.opening_summary);
      const earliestVisiblePostDate = toStringValue(igSummary.earliest_visible_post_date);
      const notableDetails = Array.isArray(igSummary.notable_details)
        ? igSummary.notable_details
            .map(toStringValue)
            .filter((item): item is string => Boolean(item))
        : [];
      const accountMeta = [
        igFollowers != null ? `${fmtCount(igFollowers)} followers` : null,
        postCount != null ? `${fmtCount(postCount)} posts` : null,
        igAccount.verified ? "verified" : null,
      ].filter(Boolean);
      const grandImageCandidates: InstagramPostImageCandidate[] = grandPost
        ? [
            ...getStoredInstagramPhotos(
              restaurant.photos,
              grandPostUrl ? [grandPostUrl] : [],
              idx
            ).map((photo, photoIdx) => ({
              id: `official-stored-${photo.id || `${idx}-${photoIdx}`}`,
              src: photo.public_url,
              alt: photo.caption || `${igHandle ? `@${String(igHandle).replace(/^@/, "")}` : "Instagram"} post image`,
            })),
            ...collectPostImageUrls(grandPost).map((src, imageIdx) => ({
              id: `official-post-url-${idx}-${imageIdx}-${src}`,
              src,
              alt: `${igHandle ? `@${String(igHandle).replace(/^@/, "")}` : "Instagram"} post image`,
            })),
          ].filter(
            (image, imageIdx, allImages) =>
              image.src && allImages.findIndex((candidate) => candidate.src === image.src) === imageIdx
          )
        : [];

      cards.push({
        type: "instagram_analysis",
        date: officialDate || earliestVisiblePostDate,
        sortOrder: 5 + idx,
        render: () => (
          <div key={`ig-official-${idx}`} className="space-y-2">
            <InstagramEvidenceHeader
              title={grandPostUrl ? "Official opening post" : "Official Instagram account"}
              handle={igHandle}
              date={officialDate}
              actionUrl={grandPostUrl || profileUrl}
              actionLabel={grandPostUrl ? "Open post" : "Open profile"}
            />

            {accountMeta.length > 0 && (
              <p className="truncate text-[10px] text-slate-500">
                {accountMeta.join(" · ")}
              </p>
            )}

            <div
              className={cn(
                "gap-2",
                grandImageCandidates.length > 0
                  ? "grid grid-cols-[88px_minmax(0,1fr)] items-start"
                  : "block"
              )}
            >
              {grandImageCandidates.length > 0 && (
                <InstagramPostImage
                  images={grandImageCandidates}
                  postUrl={null}
                  fallbackCaption={openingSummary}
                  compact
                />
              )}

              <div className="min-w-0 space-y-1">
                {openingSummary ? (
                  <ExpandableCaption text={openingSummary} />
                ) : earliestVisiblePostDate ? (
                  <p className="text-[11px] leading-relaxed text-slate-700">
                    Earliest visible post: {formatDate(earliestVisiblePostDate)}
                  </p>
                ) : null}
                {notableDetails.length > 0 && (
                  <p className="line-clamp-2 text-[10px] leading-relaxed text-slate-500">
                    {notableDetails.slice(0, 2).join(" · ")}
                  </p>
                )}
              </div>
            </div>
          </div>
        ),
      });
    }
  });

  // --- Opening Analysis ---
  const openingAnalysis = evidence?.opening_analysis;
  if (openingAnalysis && typeof openingAnalysis === "object" && openingAnalysis.status) {
    const oaStatus = openingAnalysis.status;
    // Analyst reasoning is LLM scratch: it is where "no positive evidence" /
    // "assessed as non-viable" / rule-code phrasing lives. Show it only when it
    // survives the customer-text sanitizer; otherwise omit the paragraph and
    // let the status badge and key signals speak for themselves.
    const oaReasoning = sanitizeCustomerAnalysisText(openingAnalysis.reasoning);
    const oaConfidence = openingAnalysis.confidence;
    const oaKeySignals: string[] = Array.isArray(openingAnalysis.key_signals) ? openingAnalysis.key_signals : [];
    const oaAnalyzedAt = openingAnalysis.analyzed_at;

    cards.push({
      type: "opening_analysis",
      date: oaAnalyzedAt || null,
      sortOrder: 0,
      render: () => (
        <div key="opening-analysis">
          <CardHeader icon={Eye} title="Opening Analysis" date={oaAnalyzedAt} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            <StatusBadge
              status={oaStatus}
              positiveValues={["RECENTLY_OPENED", "NOW_OPEN"]}
              warningValues={["COMING_SOON", "PRE_OPEN"]}
            />
            {oaConfidence && (
              <span className="text-gray-500">{oaConfidence} confidence</span>
            )}
          </div>
          {oaReasoning && (
            <ExpandableDescription text={oaReasoning} />
          )}
          {oaKeySignals.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {oaKeySignals.slice(0, 4).map((signal, i) => (
                <span key={i} className="text-[10px] text-gray-500 bg-gray-50 border border-gray-100 rounded px-1.5 py-0.5">
                  {signal.length > 80 ? signal.slice(0, 80) + "..." : signal}
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    });
  }

  // --- Manual Audit ---
  const manualAudit = evidence?.manual_audit;
  // Manual-audit notes are written by internal reviewers and routinely carry
  // workflow ids, rule codes and kill-guard language ("FALSE KILL REVERSED",
  // "absence-of-evidence sweep"). Sanitize before deciding whether the card has
  // anything to say, so suppressed notes don't leave an empty card behind.
  const maNotes = manualAudit && typeof manualAudit === "object"
    ? sanitizeCustomerAnalysisText(manualAudit.notes)
    : null;
  if (manualAudit && typeof manualAudit === "object" && (maNotes || manualAudit.status)) {
    const maStatus = manualAudit.status;
    const maDate = manualAudit.date;
    const maVerifiedBy = manualAudit.verified_by;

    cards.push({
      type: "manual_audit",
      date: maDate || null,
      sortOrder: 0,
      render: () => (
        <div key="manual-audit">
          <CardHeader icon={AlertTriangle} title="Manual Audit" date={maDate} />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {maStatus && (
              <StatusBadge
                status={maStatus}
                positiveValues={["OPEN", "VERIFIED"]}
                warningValues={["PRE-OPEN", "UNDER_REVIEW"]}
              />
            )}
            {maVerifiedBy && (
              <span className="text-gray-500">Verified by: {maVerifiedBy}</span>
            )}
          </div>
          {maNotes && (
            <p className="text-[11px] text-gray-600 mt-1">{maNotes}</p>
          )}
        </div>
      ),
    });
  }

  // --- Media Feed ---
  const mediaFeedRaw = dropPrivatePressPayload(evidence?.media_feed);
  const substackRaw = dropPrivatePressPayload(evidence?.substack);
  const mediaFeedForCards = mediaFeedRaw ?? substackRaw;

  // Prefer the normalized contract written by mcp_server/media_feeds/storage.
  const mediaFeedNormalized = readNormalizedCards(mediaFeedForCards);
  if (mediaFeedNormalized.length > 0) {
    mediaFeedNormalized.slice(0, 5).forEach((card, idx) => {
      cards.push({
        type: "media_feed",
        date: card.posted_at,
        sortOrder: idx,
        render: () => (
          <div key={`media-feed-norm-${idx}`}>
            <SocialPostCardRender card={card} />
          </div>
        ),
      });
    });
  }

  const mediaFeedEntries = mediaFeedNormalized.length > 0 ? [] : normalizeMediaFeedPayload(mediaFeedForCards);
  mediaFeedEntries.slice(0, 5).forEach((entry, idx) => {
    const signalConfig = entry.extraction.signalType
      ? MEDIA_FEED_SIGNAL_TYPE_CONFIG[entry.extraction.signalType]
      : null;
    const sourceLabel =
      formatMediaFeedSourceLabel(entry.feedSource, entry.articleUrl, {
        publication: entry.publication,
        publisher: entry.publisher,
        outlet: entry.outlet,
      }) ??
      (entry.articleUrl ? domainFromUrl(entry.articleUrl) : null) ??
      "Media Feed";
    const feedTypeLabel = entry.feedType
      ? entry.feedType.length <= 4
        ? entry.feedType.toUpperCase()
        : formatSnakeCaseLabel(entry.feedType)
      : null;
    const confidenceLabel = formatConfidencePercent(entry.extraction.confidence);
    const detailChips = [
      entry.extraction.neighborhood,
      entry.extraction.city,
      entry.extraction.cuisineType,
      entry.extraction.openingDateEstimate,
    ].filter((value): value is string => Boolean(value));
    const locationLine = [
      entry.extraction.address,
      entry.extraction.zipCode,
    ].filter((value): value is string => Boolean(value)).join(" • ");
    const articleLabel =
      entry.articleTitle ??
      (entry.articleUrl ? domainFromUrl(entry.articleUrl) : null) ??
      "View article";

    cards.push({
      type: "media_feed",
      date: entry.articlePublishedAt ?? entry.fetchedAt ?? null,
      sortOrder: idx,
      render: () => (
        <div key={`media-feed-${idx}`} className="space-y-2">
          <SocialPostHeader
            kind="rss"
            title={articleLabel ?? "Media Feed"}
            source={sourceLabel}
            date={entry.articlePublishedAt ?? entry.fetchedAt}
            actionUrl={entry.articleUrl}
          />

          {(signalConfig || feedTypeLabel || confidenceLabel) && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {signalConfig && (
                <span
                  className={cn(
                    "inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border",
                    signalConfig.className,
                  )}
                >
                  {signalConfig.label}
                </span>
              )}
              {feedTypeLabel && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-50 text-slate-700 border border-slate-200">
                  {feedTypeLabel}
                </span>
              )}
              {confidenceLabel && (
                <span className="text-[10px] text-slate-500">{confidenceLabel}</span>
              )}
            </div>
          )}

          {entry.extraction.keyExcerpt && (
            <div className="rounded-md border border-rose-100 bg-rose-50/60 px-2 py-1.5">
              <p className="text-[11px] leading-relaxed text-rose-900 line-clamp-3">
                {entry.extraction.keyExcerpt}
              </p>
            </div>
          )}

          {(entry.extraction.restaurantName || entry.extraction.chefOrOwner || detailChips.length > 0) && (
            <div className="flex flex-wrap gap-1">
              {entry.extraction.restaurantName && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 max-w-[200px]">
                  <Store className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{entry.extraction.restaurantName}</span>
                </span>
              )}
              {entry.extraction.chefOrOwner && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 max-w-[160px]">
                  <User className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{entry.extraction.chefOrOwner}</span>
                </span>
              )}
              {detailChips.map((chip) => (
                <Badge
                  key={chip}
                  variant="outline"
                  className="text-[10px] bg-slate-50 text-slate-700 border-slate-200"
                >
                  {chip}
                </Badge>
              ))}
            </div>
          )}

          {locationLine && (
            <p className="text-[10px] text-slate-500 leading-relaxed">
              <MapPin className="inline h-2.5 w-2.5 mr-0.5 -mt-0.5" />
              {locationLine}
            </p>
          )}
        </div>
      ),
    });
  });

  // "Business Details" card removed 2026-08-08 (David): lead-row fields are
  // not evidence, so the feed no longer synthesizes a card from them. Emails
  // render in DetailPanelEmails beside the phone list; the concept label and
  // business description render in AiAnalysisSection with the rest of the
  // analysis-derived fields. The evidence feed renders evidence rows only.

  // --- Job Postings ---
  const evidenceJobPostings = asRecordArray(evidence?.job_postings)[0];
  if (
    evidenceJobPostings &&
    (
      Array.isArray(evidenceJobPostings.jobs) ||
      evidenceJobPostings.entity_status ||
      evidenceJobPostings.entity_name ||
      evidenceJobPostings.url
    )
  ) {
    const jobs = Array.isArray(evidenceJobPostings.jobs)
      ? evidenceJobPostings.jobs as Array<{
      title: string;
      employment_type: string;
      posted_days_ago: number;
    }>
      : [];
    const jobCount = normalizeNumber(evidenceJobPostings.job_count) ?? jobs.length;
    const entityStatus = firstStringValue(evidenceJobPostings.entity_status) ?? undefined;
    const parentGroup = firstStringValue(evidenceJobPostings.parent_group);
    const mostRecentDay = Math.min(...jobs.map((j) => j.posted_days_ago));
    const collectedAt = firstStringValue(evidenceJobPostings.collected_at);
    const sortDate = jobs.length > 0 && mostRecentDay >= 0
      ? new Date(Date.now() - mostRecentDay * 86400000).toISOString()
      : collectedAt;

    const entityName = firstStringValue(evidenceJobPostings.entity_name) ?? undefined;
    const segment = firstStringValue(evidenceJobPostings.segment) ?? undefined;
    const platform = firstStringValue(evidenceJobPostings.platform) ?? undefined;
    const sourceName = platform
      ? platform.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())
      : "Culinary Agents";
    const sourceUrl = firstStringValue(evidenceJobPostings.url);
    const instagramUrl = firstStringValue(evidenceJobPostings.instagram_url);
    const facebookUrl = firstStringValue(evidenceJobPostings.facebook_url);
    const entityStatusLabel = entityStatus
      ? formatSnakeCaseLabel(entityStatus) ?? entityStatus
      : null;

    cards.push({
      type: "job_postings",
      date: sortDate,
      sortOrder: 0,
      render: () => (
        <div key="job_postings">
          <CardHeader icon={Briefcase} title="Job Postings" date={sortDate} />

          <div className="mb-1.5 flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center rounded-full border border-purple-200 bg-purple-50 px-1.5 py-0.5 text-[10px] font-medium text-purple-700">
              {jobCount} {jobCount === 1 ? "job" : "jobs"}
            </span>
            <span className="text-[11px] text-gray-500">via {sourceName}</span>
          </div>

          {/* Entity info */}
          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
            {entityStatusLabel && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                {entityStatusLabel}
              </span>
            )}
            {segment && (
              <span className="text-[11px] text-gray-400">{segment}</span>
            )}
          </div>

          {/* Business entities */}
          {(entityName || parentGroup) && (
            <div className="mb-2 space-y-0.5">
              {parentGroup && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <Building2 className="w-3 h-3 text-gray-400" />
                  <span className="text-gray-500">Parent group:</span>
                  <span className="font-medium text-gray-700">{parentGroup}</span>
                </div>
              )}
              {entityName && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <Store className="w-3 h-3 text-gray-400" />
                  <span className="text-gray-500">{parentGroup ? "Hiring as:" : "Entity:"}</span>
                  <span className="font-medium text-gray-700">{entityName}</span>
                </div>
              )}
            </div>
          )}

          {/* Job pills */}
          {jobs.length > 0 ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {jobs.map((job, idx) => (
              <span
                key={idx}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium shadow-sm",
                  job.employment_type === "part_time"
                    ? "bg-gray-50 text-gray-400 border border-dashed border-gray-300"
                    : "bg-purple-50 text-purple-700 border border-purple-200"
                )}
              >
                {job.title}
                <span className={cn(
                  "text-[10px] font-normal",
                  job.employment_type === "part_time" ? "text-gray-400" : "text-purple-400"
                )}>
                  {job.posted_days_ago}d ago
                </span>
              </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-gray-600">
              Listed as {entityStatusLabel?.toLowerCase() || "active"} on {sourceName}.
            </p>
          )}

          {(sourceUrl || instagramUrl || facebookUrl) && (
            <div className="mt-1.5 flex flex-wrap gap-2">
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                >
                  <Briefcase className="h-3 w-3" />
                  Open listing
                  <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                </a>
              )}
              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-pink-700 hover:underline"
                >
                  <Instagram className="h-3 w-3" />
                  Instagram
                  <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                </a>
              )}
              {facebookUrl && (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-blue-700 hover:underline"
                >
                  Facebook
                  <ExternalLink className="h-2.5 w-2.5 opacity-75" />
                </a>
              )}
            </div>
          )}
        </div>
      ),
    });
  }

  // --- CEQA CUP (CEQAnet filings — earliest pre-opening signal) ---
  const ceqa = evidence?.ceqa_cup;
  if (ceqa && (ceqa.case_numbers || ceqa.entitlements || ceqa.project_description)) {
    const caseNumbers: string[] = Array.isArray(ceqa.case_numbers) ? ceqa.case_numbers : [];
    const entitlements: string[] = Array.isArray(ceqa.entitlements) ? ceqa.entitlements : [];
    const submittedDate: string | null = typeof ceqa.submitted_date === "string" ? ceqa.submitted_date : null;
    const projectDesc: string | null = typeof ceqa.project_description === "string" ? ceqa.project_description : null;
    const leadAgency: string | null = typeof ceqa.lead_agency === "string" ? ceqa.lead_agency : null;
    const docType: string | null = typeof ceqa.document_type === "string" ? ceqa.document_type : null;
    const sqft: number | string | null = (ceqa.square_footage ?? null) as any;

    cards.push({
      type: "ceqa_cup",
      date: submittedDate,
      sortOrder: 0,
      render: () => (
        <div key="ceqa-cup">
          <CardHeader
            icon={Gavel}
            title="CEQA Filing"
            date={submittedDate}
            link={sourceHeaderLink("ceqa_cup", ceqa)}
          />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {docType && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-50 text-violet-700 border border-violet-200">
                {docType}
              </span>
            )}
            {entitlements.slice(0, 3).map((ent, i) => (
              <span key={i} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                {ent}
              </span>
            ))}
            {sqft && (
              <span className="text-[10px] text-gray-500">{sqft} sq ft</span>
            )}
          </div>
          {caseNumbers.length > 0 && (
            <p className="text-[11px] text-gray-500 mt-1 font-mono">
              {caseNumbers.slice(0, 3).join(" · ")}
            </p>
          )}
          {leadAgency && (
            <p className="text-[11px] text-gray-500 mt-0.5">Lead agency: {leadAgency}</p>
          )}
          {projectDesc && <ExpandableDescription text={projectDesc} />}
        </div>
      ),
    });
  }

  // --- Planning Entitlement (Burbank caselog objects OR Glendale string cases) ---
  const planning = evidence?.planning_entitlement;
  if (planning && (planning.cases?.length > 0 || planning.case_number || planning.description)) {
    const casesRaw = Array.isArray(planning.cases) ? planning.cases : [];
    const caseObjects = casesRaw.filter(
      (c: unknown): c is Record<string, unknown> => Boolean(c && typeof c === "object")
    );
    const caseStrings = casesRaw.filter((c: unknown): c is string => typeof c === "string");
    const top = caseObjects[0] || {};
    const status =
      firstDisplayValue(top.status, planning.status) || null;
    const description =
      firstDisplayValue(top.description, planning.description) || null;
    const planner =
      firstDisplayValue(top.planner, planning.planner, planning.planner_name) || null;
    const caseLabel =
      firstDisplayValue(
        top.project_number,
        top.app_type,
        planning.case_number,
        caseStrings[0]
      ) || null;
    const date =
      firstDateValue(
        top.application_date,
        planning.source_event_date,
        planning.decision_date,
        planning.approval_date,
        planning.hearing_date,
        planning.application_date
      ) || null;
    cards.push({
      type: "planning_entitlement",
      date,
      sortOrder: 0,
      render: () => (
        <div key="planning-entitlement">
          <CardHeader
            icon={Gavel}
            title="Planning Entitlement"
            date={date}
            link={sourceHeaderLink("planning_entitlement", planning)}
          />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {top.app_type && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-50 text-violet-700 border border-violet-200">
                {String(top.app_type)}
              </span>
            )}
            {status && (
              <StatusBadge
                status={String(status)}
                positiveValues={["approved", "in process", "decision_letter", "approved with conditions"]}
                warningValues={["submitted", "under review", "on hold"]}
              />
            )}
            {caseLabel && (
              <span className="text-[10px] text-gray-500 font-mono">{caseLabel}</span>
            )}
            {caseStrings.length > 1 && (
              <span className="text-[10px] text-gray-500 font-mono">
                {caseStrings.slice(1, 3).join(" · ")}
              </span>
            )}
          </div>
          {description && <ExpandableDescription text={String(description)} />}
          {planner && (
            <p className="text-[11px] text-gray-500 mt-0.5">Planner: {planner}</p>
          )}
          {caseObjects.length > 1 && (
            <p className="text-[11px] text-gray-500 mt-0.5">
              + {caseObjects.length - 1} more case{caseObjects.length > 2 ? "s" : ""} at this address
            </p>
          )}
        </div>
      ),
    });
  }

  // --- Government decision letters / municipal planning PDFs ---
  const govLetter =
    evidence?.gov_decision_letter ||
    evidence?.glendale_decision_letter ||
    evidence?.gov_record;
  if (
    govLetter &&
    (govLetter.cases?.length ||
      govLetter.case_number ||
      govLetter.decision_date ||
      govLetter.hearing_date ||
      govLetter.description ||
      govLetter.applicant)
  ) {
    const cases = Array.isArray(govLetter.cases)
      ? govLetter.cases.map((c: unknown) =>
          typeof c === "string" ? c : firstDisplayValue((c as any)?.case_number, (c as any)?.project_number)
        ).filter(Boolean)
      : [];
    const date =
      firstDateValue(
        govLetter.source_event_date,
        govLetter.decision_date,
        govLetter.approval_date,
        govLetter.hearing_date
      ) || null;
    const jurisdiction =
      firstDisplayValue(govLetter.jurisdiction, govLetter.city) || "Municipal";
    const concept = firstDisplayValue(govLetter.concept_name, govLetter.concept);
    cards.push({
      type: "gov_decision_letter",
      date,
      sortOrder: 0,
      render: () => (
        <div key="gov-decision-letter">
          <CardHeader
            icon={Gavel}
            title={`${jurisdiction} Decision Letter`}
            date={date}
            link={sourceHeaderLink(
              "gov_decision_letter",
              govLetter
            )}
          />
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {govLetter.status && (
              <StatusBadge
                status={String(govLetter.status)}
                positiveValues={["approved", "decision_letter", "approved with conditions"]}
                warningValues={["pending", "under review"]}
              />
            )}
            {concept && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-50 text-violet-700 border border-violet-200">
                {concept}
              </span>
            )}
            {govLetter.sqft && (
              <span className="text-[10px] text-gray-500">{govLetter.sqft} sq ft</span>
            )}
            {govLetter.zone && (
              <span className="text-[10px] text-gray-500">{govLetter.zone}</span>
            )}
          </div>
          {cases.length > 0 && (
            <p className="text-[11px] text-gray-500 mt-1 font-mono">
              {cases.slice(0, 4).join(" · ")}
            </p>
          )}
          {govLetter.description && (
            <ExpandableDescription text={String(govLetter.description)} />
          )}
          <div className="mt-1 grid gap-0.5 text-[11px] text-gray-500">
            {govLetter.hearing_date && (
              <p>Hearing: {formatDate(String(govLetter.hearing_date))}</p>
            )}
            {govLetter.decision_date && (
              <p>Decision: {formatDate(String(govLetter.decision_date))}</p>
            )}
            {govLetter.appeal_deadline && (
              <p>Appeal deadline: {formatDate(String(govLetter.appeal_deadline))}</p>
            )}
            {govLetter.validity_through && (
              <p>Valid through: {formatDate(String(govLetter.validity_through))}</p>
            )}
            {govLetter.applicant && (
              <p>
                Applicant: {govLetter.applicant}
                {govLetter.applicant_company ? ` · ${govLetter.applicant_company}` : ""}
              </p>
            )}
            {govLetter.planner_name && (
              <p>
                Planner: {govLetter.planner_name}
                {govLetter.planner_phone ? ` · ${govLetter.planner_phone}` : ""}
              </p>
            )}
          </div>
        </div>
      ),
    });
  }

  // --- Press / overlay sources (whatnow_press, ceqanet_pdf, press_article, instagram_press_post, yelp_predecessor) ---
  // These come from manual rescues + the lead-resolver pipeline. They share a
  // generic shape: { url, title, summary, signal_date, ... }. Render with the
  // most appropriate icon based on the source name.
  type PressLike = {
    url?: unknown;
    title?: unknown;
    summary?: unknown;
    publication?: unknown;
    publisher?: unknown;
    publisher_host?: unknown;
    publisher_handle?: unknown;
    operator_name?: unknown;
    operator_handle?: unknown;
    address_disclosed?: unknown;
    address_confirmed?: unknown;
    opening_window?: unknown;
    concept?: unknown;
    project_summary?: unknown;
    applicant_name?: unknown;
    applicant_phone?: unknown;
    applicant_email?: unknown;
    ceqa_id?: unknown;
    signal_date?: unknown;
    extracted?: unknown;
  };
  type PressKey =
    | "press_article"
    | "whatnow_press"
    | "instagram_press_post"
    | "ceqanet_pdf"
    | "yelp_predecessor"
    | "manual_context";
  const PRESS_META: Record<PressKey, { icon: typeof Newspaper; title: string; tone: string }> = {
    press_article:        { icon: Newspaper,  title: "Press article",        tone: "border-l-emerald-400" },
    whatnow_press:        { icon: Newspaper,  title: "WhatNow article",      tone: "border-l-emerald-500" },
    instagram_press_post: { icon: Instagram,  title: "Instagram mention",    tone: "border-l-pink-500" },
    ceqanet_pdf:          { icon: FileText,   title: "CEQA filing",          tone: "border-l-purple-500" },
    yelp_predecessor:     { icon: Globe2,     title: "Yelp predecessor",     tone: "border-l-rose-400" },
    manual_context:       { icon: FileText,   title: "Manual context",       tone: "border-l-slate-400" },
  };
  for (const key of Object.keys(PRESS_META) as PressKey[]) {
    const raw = evidence?.[key];
    if (!raw) continue;
    const items: PressLike[] = Array.isArray(raw) ? (raw as PressLike[]) : [raw as PressLike];
    items.forEach((item, i) => {
      if (!item || typeof item !== "object") return;
      if (isWhatsOpeningPayload(item)) return;
      const { icon: Icon, title } = PRESS_META[key];
      const url = toStringValue(item.url);
      const itemTitle = toStringValue(item.title);
      const summary =
        toStringValue(item.summary) ||
        toStringValue(item.project_summary) ||
        toStringValue(item.concept);
      const operator =
        toStringValue(item.operator_name) ||
        toStringValue(item.applicant_name) ||
        (typeof item.extracted === "object" && item.extracted !== null
          ? toStringValue((item.extracted as Record<string, unknown>).operator_name)
          : null);
      const operatorHandle = toStringValue(item.operator_handle);
      const publisher =
        toStringValue(item.publisher) ||
        toStringValue(item.publisher_host) ||
        toStringValue(item.publisher_handle);
      const address =
        toStringValue(item.address_disclosed) || toStringValue(item.address_confirmed);
      const openingWindow = toStringValue(item.opening_window);
      const date = toStringValue(item.signal_date);
      const ceqaId = toStringValue(item.ceqa_id);
      const phone = toStringValue(item.applicant_phone);
      const email = toStringValue(item.applicant_email);
      const href = url
        ? String(url).startsWith("http")
          ? String(url)
          : `https://${url}`
        : null;
      const isInstagramPressPost = key === "instagram_press_post";
      const article = articleSourcePresentation({
        url: href,
        publication: toStringValue(item.publication) ?? undefined,
        publisher,
        fallback: title,
      });
      const headerTitle = itemTitle || article.label || title;

      cards.push({
        type: key,
        date,
        sortOrder: 0,
        render: () => (
          <div key={`${key}-${i}`}>
            <CardHeader
              icon={Icon}
              iconSrc={
                isInstagramPressPost
                  ? "/icons/Instagram_icon.webp"
                  : article.faviconSrc ?? undefined
              }
              iconAlt={isInstagramPressPost ? "Instagram" : article.label}
              title={headerTitle}
              date={date}
              link={href ? { url: href, label: `Open ${headerTitle}` } : null}
            />
            {publisher &&
              !isGenericArticleSourceLabel(publisher) &&
              publisher !== headerTitle && (
              <p className="text-[11px] text-gray-500 mb-1">
                <span className="font-medium">{article.label || publisher}</span>
                {ceqaId && <span className="ml-1.5 font-mono text-gray-400">#{ceqaId}</span>}
              </p>
            )}
            {address && (
              <div className="flex items-center gap-1 text-[11px] text-gray-700 mb-0.5">
                <MapPin className="w-3 h-3 shrink-0 text-gray-400" />
                <span className="truncate">{address}</span>
              </div>
            )}
            {operator && (
              <div className="flex items-center gap-1 text-[11px] text-gray-700 mb-0.5">
                <User className="w-3 h-3 shrink-0 text-gray-400" />
                <span className="truncate">
                  {operator}
                  {operatorHandle && <span className="text-pink-600 ml-1">{operatorHandle}</span>}
                </span>
              </div>
            )}
            {openingWindow && (
              <div className="flex items-center gap-1 text-[11px] text-gray-700 mb-0.5">
                <Calendar className="w-3 h-3 shrink-0 text-gray-400" />
                <span>Opens {openingWindow}</span>
              </div>
            )}
            {(phone || email) && (
              <div className="flex items-center gap-1.5 text-[11px] text-gray-600 mb-0.5">
                {phone && <span className="font-mono">{phone}</span>}
                {phone && email && <span className="text-gray-300">·</span>}
                {email && <span className="font-mono truncate">{email}</span>}
              </div>
            )}
            {summary && (
              <p className="text-[11px] text-gray-700 leading-relaxed mt-1 line-clamp-3">{summary}</p>
            )}
            {href && !isInstagramPressPost && (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-1.5 text-[11px] text-blue-700 hover:underline"
              >
                <ExternalLink className="w-3 h-3" />
                <span className="truncate max-w-[260px]">{String(url).replace(/^https?:\/\/(www\.)?/i, "")}</span>
              </a>
            )}
          </div>
        ),
      });
    });
  }

  // --- Local blog / chamber listings ---
  const pvBlogs = asRecordArray(evidence?.pv_blogs);
  pvBlogs.slice(0, 2).forEach((entry, idx) => {
    const businessName = firstDisplayValue(entry.business_name, entry.name, entry.title);
    const blogSource = firstDisplayValue(entry.blog_source, entry.source, entry.publication);
    const date = firstDisplayValue(
      entry.source_event_date,
      entry.published_at,
      entry.published_date,
      entry.date
    );
    const address = addressFromRecord(entry);
    const summary = firstDisplayValue(entry.description, entry.summary, entry.notes);

    if (!businessName && !blogSource && !summary && !entry.source_url) return;

    cards.push({
      type: "pv_blogs",
      date,
      sortOrder: idx,
      render: () => (
        <div key={`pv-blog-${idx}`}>
          <CardHeader
            icon={Rss}
            title="Local Web Mention"
            date={date}
            link={sourceHeaderLink("pv_blogs", entry)}
          />
          {businessName && (
            <p className="mb-1 text-sm font-medium text-slate-950">
              {businessName}
            </p>
          )}
          {blogSource && (
            <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
              {blogSource}
            </span>
          )}
          {summary && <ExpandableDescription text={summary} />}
          {address && (
            <p className="mt-1.5 flex min-w-0 items-center gap-1 text-[11px] text-slate-500">
              <MapPin className="h-3 w-3 flex-shrink-0 text-slate-400" />
              <span className="truncate">{address}</span>
            </p>
          )}
        </div>
      ),
    });
  });

  // --- Burbank EconDev (city press-release biz signal) ---
  const econdev = evidence?.burbank_econdev;
  if (econdev?.name || econdev?.source_event_date || econdev?.published_at || econdev?.published_date) {
    const econdevDate = firstDisplayValue(
      econdev.source_event_date,
      econdev.published_at,
      econdev.published_date,
      econdev.event_date
    );
    cards.push({
      type: "burbank_econdev",
      date: econdevDate,
      sortOrder: 0,
      render: () => (
        <div key="burbank-econdev">
          <CardHeader
            icon={Rss}
            title="Burbank EconDev"
            date={econdevDate}
            link={sourceHeaderLink("burbank_econdev", econdev)}
          />
          {econdev.name && (
            <p className="text-sm font-medium text-gray-900 mb-1">{econdev.name}</p>
          )}
          {econdev.section && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-teal-50 text-teal-700 border border-teal-200">
              {econdev.section}
            </span>
          )}
          {econdev.address && (
            <p className="text-[11px] text-gray-500 mt-1">{econdev.address}</p>
          )}
        </div>
      ),
    });
  }

  // --- SD County DEH (live ACA portal) ---
  // Socrata sd_deh_permit rows render through the normalized regulatory card above.
  const sdDehAca: any = (evidence as any)?.sd_county_deh_aca;
  if (sdDehAca?.record_number) {
    const dehDate =
      sdDehAca.signal_date ||
      sdDehAca.application_date ||
      sdDehAca.last_updated ||
      sdDehAca.issue_date;
    const recordId = sdDehAca.record_number;
    const status = sdDehAca.permit_status || sdDehAca.status;
    cards.push({
      type: "sd_county_deh_aca",
      date: dehDate || null,
      sortOrder: 1,
      render: () => (
        <div key="sd_deh">
          <CardHeader
            icon={ClipboardCheck}
            title="SD County DEH Permit"
            date={dehDate}
            link={sourceHeaderLink("sd_county_deh_aca", sdDehAca)}
          />
          <p className="text-sm font-medium text-slate-900 mb-1">{recordId}</p>
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            {status && (
              <StatusBadge
                status={String(status)}
                positiveValues={["issued", "active"]}
                warningValues={["plan in-review", "application in-review", "pending consult"]}
              />
            )}
            {sdDehAca.business_type && (
              <span className="text-slate-600">{String(sdDehAca.business_type)}</span>
            )}
            {sdDehAca.permit_owner_full && (
              <span className="text-slate-500">
                owner: {String(sdDehAca.permit_owner_full)}
              </span>
            )}
          </div>
        </div>
      ),
    });
  }

  // --- SB County DPH official portal ---
  const sbOfficial: any = (evidence as any)?.sb_county_official;
  if (sbOfficial?.facility_id) {
    const inspDate =
      sbOfficial.earliest_inspection_date ||
      sbOfficial.signal_date ||
      sbOfficial.latest_inspection_date;
    const insps = Array.isArray(sbOfficial.inspections) ? sbOfficial.inspections : [];
    cards.push({
      type: "sb_county_official",
      date: inspDate || null,
      sortOrder: 2,
      render: () => (
        <div key="sb_official">
          <CardHeader
            icon={HeartPulse}
            title="SB County Health Permit"
            date={inspDate}
            link={sourceHeaderLink("sb_county_official", sbOfficial)}
          />
          <p className="text-sm font-medium text-slate-900 mb-1">
            {sbOfficial.facility_name || `Facility ${sbOfficial.facility_id}`}
          </p>
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            {sbOfficial.pe_description && (
              <span className="text-slate-600">{String(sbOfficial.pe_description)}</span>
            )}
            {insps.length > 0 && (
              <span className="text-slate-500">{insps.length} inspections</span>
            )}
          </div>
        </div>
      ),
    });
  }

  // --- SD City development permits ---
  const sdCity: any = (evidence as any)?.sd_city_dev_permit;
  if (sdCity?.approval_id || sdCity?.permit_number) {
    const permitDate =
      sdCity.issue_date || sdCity.application_date || sdCity.signal_date;
    cards.push({
      type: "sd_city_dev_permit",
      date: permitDate || null,
      sortOrder: 1,
      render: () => (
        <div key="sd_city_permit">
          <CardHeader
            icon={HardHat}
            title="SD City Building Permit"
            date={permitDate}
            link={sourceHeaderLink("sd_city_dev_permit", sdCity)}
          />
          <p className="text-sm font-medium text-slate-900 mb-1">
            {sdCity.approval_id || sdCity.permit_number}
          </p>
          {(sdCity.scope || sdCity.description || sdCity.project_scope) && (
            <p className="text-xs text-slate-700 mb-1.5 leading-snug">
              {String(sdCity.scope || sdCity.description || sdCity.project_scope).slice(0, 200)}
            </p>
          )}
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            {(sdCity.permit_status || sdCity.approval_status) && (
              <StatusBadge
                status={String(sdCity.permit_status || sdCity.approval_status)}
                positiveValues={["issued", "active"]}
                warningValues={["plan check", "in-review", "submitted"]}
              />
            )}
            {sdCity.permit_holder && (
              <span className="text-slate-500">holder: {String(sdCity.permit_holder)}</span>
            )}
          </div>
        </div>
      ),
    });
  }

  // --- Chula Vista + Anaheim Accela cases (generic Accela renderer) ---
  for (const src of ["chula_vista_building", "chula_vista_planning", "anaheim_planning"] as const) {
    const ev: any = (evidence as any)?.[src];
    if (!ev?.record_number) continue;
    const evDate = ev.signal_date || ev.application_date || ev.date;
    const labelMap: Record<string, string> = {
      chula_vista_building: "Chula Vista Building",
      chula_vista_planning: "Chula Vista Planning",
      anaheim_planning: "Anaheim Planning",
    };
    const Icon = src.includes("building") ? HardHat : Gavel;
    const sourceCopy: string = src;
    const evCopy = ev;
    cards.push({
      type: src,
      date: evDate || null,
      sortOrder: 2,
      render: () => (
        <div key={sourceCopy}>
          <CardHeader
            icon={Icon}
            title={labelMap[sourceCopy]}
            date={evDate}
            link={sourceHeaderLink(sourceCopy, evCopy)}
          />
          <p className="text-sm font-medium text-slate-900 mb-1">
            {evCopy.record_number}
          </p>
          {(evCopy.description || evCopy.project_description) && (
            <p className="text-xs text-slate-700 mb-1.5 leading-snug">
              {String(evCopy.description || evCopy.project_description).slice(0, 200)}
            </p>
          )}
          {evCopy.status && (
            <div className="text-[11px]">
              <StatusBadge
                status={String(evCopy.status)}
                positiveValues={["issued", "active"]}
                warningValues={["in review", "submitted", "pending"]}
              />
            </div>
          )}
        </div>
      ),
    });
  }

  // Fail open: anything the branches above didn't claim still gets a card,
  // built from its source bucket. Runs last so a hand-written card always
  // wins for the keys it owns.
  pushBucketedCards(cards, evidence, restaurant.restaurant_name, restaurant.address);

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
  // Dated regulatory filings render on RestaurantTimeline. This feed is the
  // remaining content: press, social, listings, and undated official records.
  const cards = buildEvidenceFeed(restaurant).filter(
    (card) =>
      !isTimelineEventCard(card) &&
      !isWhatsOpeningSourceValue(card.type) &&
      !isWhatsOpeningSourceValue(card.evidenceKey)
  );

  if (cards.length === 0) {
    return null;
  }

  return (
    <div className="px-3.5 md:px-5">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
          Evidence
        </h3>
        <span className="text-[10px] tabular-nums text-slate-400">
          {cards.length}
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {cards.map((card, idx) => {
          const theme = getEvidenceTheme(card.type);
          return (
            <div
              key={idx}
              className="py-2.5 first:pt-1"
              style={
                {
                  "--evidence-icon-bg": theme.iconBg,
                  "--evidence-icon-color": theme.iconColor,
                } as React.CSSProperties
              }
            >
              {card.render()}
            </div>
          );
        })}
      </div>
    </div>
  );
}
// 1783004241
