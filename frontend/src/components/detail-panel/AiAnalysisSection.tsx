"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { getRestaurantOpeningPill } from "@/lib/opening-estimate";
import { Badge } from "../ui/badge";
import { Sparkles } from "lucide-react";

interface AiAnalysisSectionProps {
  restaurant: Restaurant;
}

type Tone = "green" | "blue" | "amber" | "gray";

interface SnapshotTag {
  label: string;
  tone: Tone;
  title?: string;
}

const LEGAL_SUFFIX_RE =
  /\b(llc|l\.l\.c\.|inc|inc\.|corp|corp\.|corporation|co\.|company|ltd|lp|llp)\b\.?$/i;

const PLACEHOLDER_NAME_RE =
  /^(unknown|tbd|pending|restaurant|new restaurant|new food tenant|food tenant|tenant|business name pending|name pending|new (coffee shop|cafe|bakery|bar|restaurant|commercial))/i;

const TAG_CLASS: Record<Tone, string> = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  gray: "border-slate-200 bg-slate-50 text-slate-700",
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function toCleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeToken(value: unknown): string {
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

function isOfficialGoogleMapsRecord(record: Record<string, unknown>): boolean {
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

function isOfficialYelpRecord(record: Record<string, unknown>): boolean {
  if (normalizeToken(record.verdict) !== "match_open") return false;
  if (record.addresses_match === false || record.name_matches === false) return false;
  const closedStatus = normalizeToken(record.closed_status);
  return !closedStatus || closedStatus === "open";
}

function titleize(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return null;
  return normalized.replace(/\b\w/g, (char) => char.toUpperCase());
}

function normalizeNameForCompare(value: string | null | undefined): string {
  return (value || "")
    .toLowerCase()
    .replace(LEGAL_SUFFIX_RE, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function getStoredName(restaurant: Restaurant): string {
  return (
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    "Unknown Restaurant"
  );
}

function getExternalPublicName(restaurant: Restaurant): string | null {
  const evidence = asRecord(restaurant.evidence);
  const yelp = asRecord(evidence.yelp_listing);
  const yelpName = toCleanString(yelp.name);

  if (yelpName && isOfficialYelpRecord(yelp)) {
    return yelpName;
  }

  const googleMaps = asRecord(evidence.google_maps);
  const mapsName = toCleanString(googleMaps.name);
  if (mapsName && isOfficialGoogleMapsRecord(googleMaps)) {
    return mapsName;
  }

  return null;
}

function getIdentityState(restaurant: Restaurant): {
  label: string | null;
  missing: boolean;
  resolvedName: string | null;
} {
  const storedName = getStoredName(restaurant);
  const entityName = restaurant.business_entity_name || restaurant.llc_name || null;
  const externalName = getExternalPublicName(restaurant);
  const normalizedStored = normalizeNameForCompare(storedName);
  const normalizedEntity = normalizeNameForCompare(entityName);

  const genericName = PLACEHOLDER_NAME_RE.test(storedName);
  const entityOnly =
    Boolean(entityName) &&
    normalizedStored.length > 0 &&
    normalizedStored === normalizedEntity &&
    LEGAL_SUFFIX_RE.test(storedName);
  const legalNameOnly = LEGAL_SUFFIX_RE.test(storedName) && !externalName;

  if (externalName && (genericName || entityOnly || legalNameOnly)) {
    return {
      label: `DBA resolved as ${externalName}`,
      missing: false,
      resolvedName: externalName,
    };
  }

  if (genericName) {
    return {
      label: "DBA pending",
      missing: true,
      resolvedName: null,
    };
  }

  if (entityOnly || legalNameOnly) {
    return {
      label: "Public DBA may be missing",
      missing: true,
      resolvedName: null,
    };
  }

  return { label: null, missing: false, resolvedName: externalName };
}

function getStatusLabel(restaurant: Restaurant): string {
  const opStatus = toCleanString(restaurant.operational_status)?.toLowerCase();
  if (opStatus === "newly_operational") return "Newly operational";
  if (opStatus === "opening_soon") return "Opening soon";
  if (opStatus === "imminent") return "Imminent";
  if (opStatus === "pre_open") return "Pre-open";

  const openingPill = getRestaurantOpeningPill(restaurant);
  if (openingPill.status !== "other") return openingPill.label;

  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const stage = titleize(toCleanString(leadAnalysis.development_stage));
  if (stage) return stage;

  return "Lead";
}

function getStatusTone(statusLabel: string): Tone {
  const lower = statusLabel.toLowerCase();
  if (lower.includes("pre")) return "amber";
  if (lower.includes("soon") || lower.includes("imminent")) return "blue";
  if (lower.includes("operational") || lower === "open" || lower.includes("now open")) {
    return "green";
  }
  return "gray";
}

function getEvidenceSignals(restaurant: Restaurant): string[] {
  const evidence = asRecord(restaurant.evidence);
  const openingEstimate = asRecord(restaurant.opening_estimate_json);
  const tags = asArray(restaurant.tags)
    .filter((tag): tag is string => typeof tag === "string")
    .map((tag) => tag.toLowerCase());
  const signals: string[] = [];
  const add = (label: string, present: boolean) => {
    if (present && !signals.includes(label)) signals.push(label);
  };

  add(
    "Permit",
    Boolean(
      restaurant.signal_building_permit ||
        asArray(evidence.building_permits).length > 0 ||
        toCleanString(openingEstimate.primary_basis)?.toLowerCase().includes("permit") ||
        tags.some((tag) => tag.includes("permit"))
    )
  );
  add("SOS", Boolean(restaurant.signal_sos || evidence.ca_sos));
  add(
    "Health inspection",
    Boolean(
      restaurant.signal_health_inspection ||
        evidence.health_inspection ||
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
        asArray(restaurant.alcohol_license_details).length > 0
    )
  );
  add(
    "Business license",
    Boolean(restaurant.signal_business_license || evidence.business_license)
  );
  add("Google listing", isOfficialGoogleMapsRecord(asRecord(evidence.google_maps)));
  add("Yelp open match", isOfficialYelpRecord(asRecord(evidence.yelp_listing)));
  add(
    "Web/media",
    Boolean(
      restaurant.signal_web_presence ||
        restaurant.signal_website ||
        evidence.web_research ||
        evidence.media_feed
    )
  );

  return signals.slice(0, 4);
}

function getFirstUsefulSentence(text: unknown): string | null {
  const clean = toCleanString(text);
  if (!clean) return null;

  const sentence =
    clean.match(/^.{40,220}?[.!?](?=\s|$)/)?.[0] ??
    clean.slice(0, 180).trim();

  if (sentence.length < clean.length && !/[.!?]$/.test(sentence)) {
    return `${sentence.replace(/[,\s]+$/, "")}.`;
  }
  return sentence;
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
    .filter((license) => Boolean(license.license_number || license.file_number));
}

function getPendingAbcLicense(restaurant: Restaurant): Record<string, unknown> | null {
  return (
    getAbcLicenses(restaurant).find((license) => {
      const status = normalizeToken(license.status ?? license.license_status);
      return (
        status.includes("pending") ||
        normalizeToken(license.type_status) === "pend" ||
        normalizeToken(license.lic_or_app) === "app"
      );
    }) ?? null
  );
}

function formatBriefDate(value: unknown): string | null {
  const raw = toCleanString(value);
  if (!raw) return null;
  const abc = raw.match(/^(\d{1,2})-([A-Za-z]{3,4})-(\d{4})$/);
  const normalized = abc
    ? `${abc[2]} ${Number(abc[1])}, ${abc[3]}`
    : raw;
  const parsed = new Date(normalized);
  if (!Number.isFinite(parsed.getTime())) return raw;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isThinGenericBrief(text: string): boolean {
  const normalized = text.toLowerCase();
  return (
    text.length < 95 ||
    /\bunknown lead\b/.test(normalized) ||
    /\bbacked by [a-z, ]+\.\s*$/.test(normalized)
  );
}

// Phrases in the server-generated `brief` field that read as failure messages
// to end users. ~21% of briefs contain one of these patterns. When we detect
// them, fall through to the computed positive summary instead.
const NEGATIVE_BRIEF_PATTERNS = [
  /\bfailed to (return|find|locate|retrieve)\b/i,
  /\bsearch results? (failed|returned no|did not return)\b/i,
  /\binsufficient (data|information|evidence)\b/i,
  /\bunable to (find|determine|verify|locate)\b/i,
  /\bcould not (find|determine|verify|locate)\b/i,
  /\bno (data|information|evidence) (was )?(returned|found|available)\b/i,
  /\b(status|details?) (remains?|is) unclear\b/i,
  /\bmissing (key |critical )?(data|information|details?)\b/i,
];

function isNegativeBrief(text: string): boolean {
  return NEGATIVE_BRIEF_PATTERNS.some((re) => re.test(text));
}

function buildEvidenceBackedSummary(
  restaurant: Restaurant,
  evidenceSignals: string[]
): string | null {
  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const evidence = asRecord(restaurant.evidence);
  const abcLicense = getPendingAbcLicense(restaurant);
  const name = getStoredName(restaurant);
  const city = restaurant.city ? ` in ${restaurant.city}` : "";
  const type =
    toCleanString(leadAnalysis.establishment_type_label) ||
    toCleanString(restaurant.restaurant_type) ||
    "restaurant";
  const businessLicense = asRecord(evidence.business_license);

  if (abcLicense) {
    const licenseType = toCleanString(
      abcLicense.license_type_description ?? abcLicense.license_type
    );
    const statusDate = formatBriefDate(
      abcLicense.applied_date ??
        abcLicense.application_date ??
        abcLicense.application_status_date ??
        abcLicense.status_date ??
        abcLicense.report_date ??
        abcLicense.abc_export_report_date ??
        abcLicense.collected_at
    );
    const dateClause = statusDate ? ` dated ${statusDate}` : "";
    const typeClause = licenseType ? ` for a ${licenseType}` : "";
    const extraSignals = evidenceSignals
      .filter((signal) => signal !== "ABC")
      .slice(0, 2);
    const corroboration =
      extraSignals.length > 0
        ? ` Additional support comes from ${extraSignals.join(" and ").toLowerCase()}.`
        : "";
    return `${name} is a strong pre-open lead${city}: the operator has a pending California ABC application${typeClause}${dateClause}, which is a concrete near-term opening signal. This looks actionable for outreach while licensing is still in process.${corroboration}`;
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
    return `${name} looks like a useful ${type.toLowerCase()} lead${city}: public business-license evidence is present${dateClause}, giving sales a concrete paper trail to reference. The next best step is to pair this with contact and web evidence before outreach.`;
  }

  if (evidenceSignals.length > 0) {
    return `${name} is an active OpeningSignal lead${city} with ${evidenceSignals
      .slice(0, 3)
      .join(", ")
      .toLowerCase()} evidence. The signal mix is enough to prioritize a closer review rather than treating it as a generic prospect.`;
  }

  return null;
}

function buildSummary(restaurant: Restaurant, evidenceSignals: string[]): string {
  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const brief = toCleanString(leadAnalysis.brief);

  // Briefs from the 2026-04-28 sweep onward are 4-6 sentences (~70-140 words)
  // with optional inline markdown citations. Render them in full. Fall back to
  // the legacy first-sentence path only when the stored brief is empty,
  // unusably short, or trips the negative-phrasing detector (legacy data).
  if (brief && brief.length >= 220 && !isNegativeBrief(brief)) {
    return brief;
  }

  // Fallback to opening_estimate_json.reasoning — shepherd populates this
  // for every analyzed lead even when the brief field is sparse. Surfaced
  // 2026-05-01 after the LA Planning cohort showed reasoning paragraphs but
  // empty briefs.
  const openingEstimate = asRecord(restaurant.opening_estimate_json);
  const reasoning = toCleanString(openingEstimate.reasoning);
  if (reasoning && reasoning.length >= 120 && !isNegativeBrief(reasoning)) {
    return reasoning;
  }

  const firstSentence =
    getFirstUsefulSentence(brief) || getFirstUsefulSentence(reasoning);
  if (
    firstSentence &&
    !isNegativeBrief(firstSentence) &&
    !isThinGenericBrief(firstSentence)
  ) {
    return firstSentence;
  }

  const evidenceBackedSummary = buildEvidenceBackedSummary(
    restaurant,
    evidenceSignals
  );
  if (evidenceBackedSummary) return evidenceBackedSummary;

  const status = getStatusLabel(restaurant);
  const type =
    toCleanString(leadAnalysis.establishment_type_label) ||
    (restaurant.restaurant_type && restaurant.restaurant_type !== "unknown"
      ? restaurant.restaurant_type
      : "restaurant");
  const city = restaurant.city ? ` in ${restaurant.city}` : "";
  const evidence =
    evidenceSignals.length > 0
      ? ` Backed by ${evidenceSignals.slice(0, 3).join(", ").toLowerCase()}.`
      : "";
  const statusPhrase = status && status !== "Lead" ? `${status} ` : "";

  return `${statusPhrase}${type.toLowerCase()} lead${city}.${evidence}`.replace(/^\s+/, "").replace(/^\w/, (m) => m.toUpperCase());
}

function getOpportunityTags(restaurant: Restaurant): SnapshotTag[] {
  const opportunities = asArray(asRecord(restaurant.industry_opportunities_json).opportunities);
  return opportunities
    .slice(0, 8)
    .flatMap((opportunity): SnapshotTag[] => {
      const label =
        toCleanString(asRecord(opportunity).industry_label) ||
        titleize(toCleanString(asRecord(opportunity).industry)) ||
        null;
      if (!label) return [];
      const strength = toCleanString(
        asRecord(opportunity).signal_strength
      )?.toLowerCase();
      return [
        {
          label,
          tone: strength === "strong" ? "green" : "blue",
        },
      ];
    });
}

// Renders a string that may contain inline markdown links of the form
// [anchor text](https://...). Anything that doesn't match the link pattern
// is rendered as plain text. No other markdown is parsed — this is a tight
// allowlist to keep the surface area small and avoid pulling in a markdown
// dependency. URLs are validated to start with http(s):// before linking.
const INLINE_LINK_RE = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

// Renders the brief clamped to 3 lines with a "Read more" toggle when the
// content actually overflows. Uses scrollHeight vs clientHeight on the
// clamped element so the toggle only appears when needed (no false positives
// on short briefs). Re-measures when the text changes.
function TruncatedBrief({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const ref = useRef<HTMLSpanElement | null>(null);

  useLayoutEffect(() => {
    setExpanded(false);
    const el = ref.current;
    if (!el) return;
    const check = () => {
      if (el.scrollHeight - el.clientHeight > 1) setOverflowing(true);
      else setOverflowing(false);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text]);

  return (
    <>
      <span
        ref={ref}
        className={cn(
          "block text-xs leading-relaxed text-slate-700",
          !expanded && "line-clamp-3"
        )}
      >
        <InlineMarkdown text={text} />
      </span>
      {overflowing && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-[11px] font-medium text-slate-500 hover:text-slate-700"
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}

function InlineMarkdown({ text }: { text: string }) {
  if (!text) return null;
  const parts: (string | { anchor: string; href: string })[] = [];
  let cursor = 0;
  const regex = new RegExp(INLINE_LINK_RE.source, INLINE_LINK_RE.flags);
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const start = match.index ?? 0;
    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push({ anchor: match[1], href: match[2] });
    cursor = start + match[0].length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));

  return (
    <>
      {parts.map((part, i) =>
        typeof part === "string" ? (
          <span key={i}>{part}</span>
        ) : (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 underline decoration-dotted underline-offset-2 hover:text-blue-800"
          >
            {part.anchor}
          </a>
        )
      )}
    </>
  );
}

export function AiAnalysisSection({ restaurant }: AiAnalysisSectionProps) {
  const openingEstimate = asRecord(restaurant.opening_estimate_json);
  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const industryOpportunities = asRecord(restaurant.industry_opportunities_json);
  const hasAnyAnalysis =
    Object.keys(openingEstimate).length > 0 ||
    Object.keys(leadAnalysis).length > 0 ||
    Object.keys(industryOpportunities).length > 0 ||
    Boolean(restaurant.operational_status);

  if (!hasAnyAnalysis) return null;

  const statusLabel = getStatusLabel(restaurant);
  const identityState = getIdentityState(restaurant);
  const evidenceSignals = getEvidenceSignals(restaurant);
  const summary = buildSummary(restaurant, evidenceSignals);
  const confidenceRaw = toCleanString(openingEstimate.confidence)?.toLowerCase();
  // Only surface confidence when it's an actual quality signal — hide
  // "low" / "insufficient_data" since those read as weakness to users.
  const confidence =
    confidenceRaw === "high" || confidenceRaw === "moderate" || confidenceRaw === "medium"
      ? titleize(confidenceRaw)
      : null;
  const opportunityTags = getOpportunityTags(restaurant);

  const tags: SnapshotTag[] = [
    { label: statusLabel, tone: getStatusTone(statusLabel) },
    ...(identityState.label && !identityState.missing
      ? [
          {
            label: identityState.label,
            tone: "green",
          } satisfies SnapshotTag,
        ]
      : []),
    ...(confidence
      ? [{ label: `${confidence} confidence`, tone: "blue" } satisfies SnapshotTag]
      : []),
    ...evidenceSignals.map(
      (signal) => ({ label: signal, tone: "gray" } satisfies SnapshotTag)
    ),
  ].slice(0, 7);

  return (
    <div className="px-3 md:px-4">
      <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="mb-2 flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
          <span className="text-xs font-semibold text-slate-800">
            AI Analysis
          </span>
        </div>

        {tags.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {tags.map((tag, index) => (
              <Badge
                key={`${tag.label}-${index}`}
                variant="outline"
                className={cn(
                  "h-auto max-w-full whitespace-normal px-1.5 py-0.5 text-[10px] font-medium leading-tight",
                  TAG_CLASS[tag.tone]
                )}
                title={tag.title}
              >
                {tag.label}
              </Badge>
            ))}
          </div>
        )}

        <div className="text-xs">
          <TruncatedBrief text={summary} />
        </div>

        {opportunityTags.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5 min-w-0">
            <span className="flex-shrink-0 whitespace-nowrap text-[11px] font-semibold text-slate-500">
              Industry opportunities:
            </span>
            <div
              className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-md border border-slate-200 bg-slate-50/40 px-1.5 py-1"
              style={{ scrollbarWidth: "thin" }}
            >
              {opportunityTags.map((tag, index) => (
                <Badge
                  key={`${tag.label}-${index}`}
                  variant="outline"
                  className={cn(
                    "h-auto flex-shrink-0 px-1.5 py-0.5 text-[10px] font-medium leading-tight whitespace-nowrap",
                    TAG_CLASS[tag.tone]
                  )}
                >
                  {tag.label}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
