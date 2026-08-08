"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { getRestaurantOpeningPill } from "@/lib/opening-estimate";
import {
  asArray,
  asRecord,
  buildSummary,
  cleanEstablishmentType,
  getEvidenceSignals,
  getStoredName,
  isOfficialGoogleMapsRecord,
  isOfficialYelpRecord,
  toCleanString,
} from "@/lib/lead-summary";
import { getLeadAnalysisFacts } from "@/lib/lead-analysis-facts";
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
      // `timing_label` and `reason` are written on 417 of the 422 opportunity
      // rows on visible prod leads and were being dropped on the floor. The
      // reason is the part a rep can actually use in a call.
      const timing = toCleanString(asRecord(opportunity).timing_label);
      const reason = toCleanString(asRecord(opportunity).reason);
      const title = [timing, reason].filter(Boolean).join(" — ") || undefined;
      return [
        {
          label,
          tone: strength === "strong" ? "green" : "blue",
          title,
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
  // Always non-empty, never an assertion of non-existence. See lead-summary.ts.
  const summary = buildSummary(restaurant, evidenceSignals, statusLabel);
  const confidenceRaw = toCleanString(openingEstimate.confidence)?.toLowerCase();
  // Only surface confidence when it's an actual quality signal — hide
  // "low" / "insufficient_data" since those read as weakness to users.
  const confidence =
    confidenceRaw === "high" || confidenceRaw === "moderate" || confidenceRaw === "medium"
      ? titleize(confidenceRaw)
      : null;
  const opportunityTags = getOpportunityTags(restaurant);
  const analysisFacts = getLeadAnalysisFacts(restaurant);
  // Concept label moved here from the evidence feed's removed "Business
  // Details" card (2026-08-08): the analyst's establishment label is analysis
  // output, so it belongs in the analysis section. Label preference mirrors
  // the lead card — analyst label over the coarse restaurant_type column.
  const conceptLabel = titleize(
    cleanEstablishmentType(leadAnalysis.establishment_type_label) ??
      cleanEstablishmentType(restaurant.restaurant_type)
  );

  const tags: SnapshotTag[] = [
    { label: statusLabel, tone: getStatusTone(statusLabel) },
    ...(conceptLabel
      ? [{ label: conceptLabel, tone: "gray" } satisfies SnapshotTag]
      : []),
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

        {analysisFacts.length > 0 && (
          <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-slate-100 pt-2.5">
            {analysisFacts.map((fact, index) => (
              <div key={`${fact.label}-${fact.value}-${index}`} className="min-w-0">
                <dt className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  {fact.label}
                </dt>
                <dd
                  className="truncate text-[11px] leading-snug text-slate-700"
                  title={fact.detail ?? fact.value}
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        )}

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
