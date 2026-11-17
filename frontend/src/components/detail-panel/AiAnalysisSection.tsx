"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { getRestaurantOperationalStatusPill } from "@/lib/opening-estimate";
import {
  asRecord,
  buildSummary,
  cleanEstablishmentType,
  getEvidenceSignals,
  getStoredName,
  isOfficialGoogleMapsRecord,
  isOfficialYelpRecord,
  toCleanString,
} from "@/lib/lead-summary";
import { getLeadAnalysisFacts, type LeadAnalysisFact } from "@/lib/lead-analysis-facts";
import { parseInlineLinks } from "@/lib/inline-links";
import { getLeadTopLinks } from "@/lib/lead-links";
import { selectLeadPhone } from "@/lib/lead-phone-selection";
import { normalizeOutreachEmails } from "@/lib/restaurant-contacts";
import { Badge } from "../ui/badge";
import {
  Flag,
  Globe,
  Hammer,
  Layers,
  Mail,
  Phone,
  UserRound,
  Wine,
  type LucideIcon,
} from "lucide-react";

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
      label: null,
      missing: true,
      resolvedName: null,
    };
  }

  return { label: null, missing: false, resolvedName: externalName };
}

function getStatusLabel(restaurant: Restaurant): string {
  const pill = getRestaurantOperationalStatusPill(restaurant);
  if (pill.status !== "other") return pill.label;

  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const stage = titleize(toCleanString(leadAnalysis.development_stage));
  if (stage) return stage;

  return "Lead";
}

/** Loose comparison key for "did we already say this?" checks. */
function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * True when a value is essentially the lead's own name — the analyzer often
 * writes "<Brand> franchise" or "<Brand> expansion" into scale_scope_label.
 */
function repeatsLeadName(value: string, restaurant: Restaurant): boolean {
  const name = normalizeToken(getStoredName(restaurant) ?? "");
  if (!name || name.length < 4) return false;
  return normalizeToken(value).includes(name);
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

/**
 * Facts render as one wrapping chip row rather than a labelled grid: the
 * analyzer writes values that already read as sentences ("Small chain
 * expansion", "Veteran"), so the label was mostly repeating the value with an
 * icon's worth of information.
 */
const FACT_ICONS: Record<string, LucideIcon> = {
  Alcohol: Wine,
  Operator: UserRound,
  Scale: Layers,
  Investment: Hammer,
  Signal: Flag,
};

/**
 * `Previously` (prior_location_use) is dropped: it is set on 28% of visible
 * leads and never changes what a rep does next. `Format` is dropped from the
 * row because the section header already names the concept.
 */
const HIDDEN_FACT_LABELS = new Set(["Previously", "Format"]);

function factIcon(label: string): LucideIcon {
  if (FACT_ICONS[label]) return FACT_ICONS[label];
  if (label.endsWith("case")) return Flag;
  return Flag;
}

function factChipLabel(fact: LeadAnalysisFact): string {
  // "Investment: Significant" reads better as a build-out phrase.
  if (fact.label === "Investment") return `${fact.value} build-out`;
  if (fact.label === "Operator") return `${fact.value} operator`;
  return fact.value;
}

// Link parsing lives in lib/inline-links.ts so it can be unit tested — the
// card renders markdown links and rescues bare URLs, nothing else.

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
  const parts = parseInlineLinks(text);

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
  const evidenceSignalSet = new Set(evidenceSignals.map(normalizeToken));
  // Always non-empty, never an assertion of non-existence. See lead-summary.ts.
  const summary = buildSummary(restaurant, evidenceSignals, statusLabel);
  const confidenceRaw = toCleanString(openingEstimate.confidence)?.toLowerCase();
  // Only surface confidence when it's an actual quality signal — hide
  // "low" / "insufficient_data" since those read as weakness to users.
  const confidence =
    confidenceRaw === "high" || confidenceRaw === "moderate" || confidenceRaw === "medium"
      ? titleize(confidenceRaw)
      : null;
  const analysisFacts = getLeadAnalysisFacts(restaurant)
    .filter((fact) => !HIDDEN_FACT_LABELS.has(fact.label))
    // A chip that only says the lead's own name back ("Krispy Krunchy Chicken
    // franchise") reads as filler directly under the heading that names it.
    .filter((fact) => !repeatsLeadName(fact.value, restaurant))
    // Signals already render as tags above; the same word twice in one card,
    // once as a pill and once as a chip, looks like two findings.
    .filter((fact) => !evidenceSignalSet.has(normalizeToken(fact.value)));
  const topLinks = getLeadTopLinks(restaurant);
  // Concept label moved here from the evidence feed's removed "Business
  // Details" card (2026-08-08): the analyst's establishment label is analysis
  // output, so it belongs in the analysis section. Label preference mirrors
  // the lead card — analyst label over the coarse restaurant_type column.
  const conceptLabel = titleize(
    cleanEstablishmentType(leadAnalysis.establishment_type_label) ??
      cleanEstablishmentType(restaurant.restaurant_type)
  );

  // The header pill already carries the status, so repeating it as the first
  // tag spent the most prominent chip in this card on a word the reader just
  // passed. Status stays in the header; this row carries what the header does
  // not say.
  const tags: SnapshotTag[] = [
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
  // The same phone the list card shows, and the first outreach email.
  const phone = selectLeadPhone(restaurant).phone;
  const email = normalizeOutreachEmails(restaurant.emails)
    .find((entry) => entry.address?.trim())?.address?.trim() ?? null;

  return (
    <div className="px-3.5 md:px-5">
      <section className="rounded-lg border border-slate-200 bg-white p-3">
        {/* Heading and pills share one row. The pills scroll sideways and fade at the right edge. */}
        <div className="mb-1.5 flex min-w-0 items-center gap-2">
          <span className="flex-shrink-0 text-xs font-semibold text-slate-800">
            AI Analysis
          </span>
          {(phone || email || tags.length > 0) && (
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto whitespace-nowrap pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-1rem),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {phone && (
                <a
                  href={`tel:${phone}`}
                  title={`Call ${phone}`}
                  aria-label={`Call ${phone}`}
                  className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                >
                  <Phone className="h-3 w-3" />
                </a>
              )}
              {email && (
                <a
                  href={`mailto:${email}`}
                  title={`Email ${email}`}
                  aria-label={`Email ${email}`}
                  className="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
                >
                  <Mail className="h-3 w-3" />
                </a>
              )}
              {tags.map((tag, index) => (
                <Badge
                  key={`${tag.label}-${index}`}
                  variant="outline"
                  className={cn(
                    "h-auto max-w-[11rem] flex-shrink-0 px-1.5 py-0.5 text-[10px] font-medium leading-tight",
                    TAG_CLASS[tag.tone]
                  )}
                  title={tag.title ?? tag.label}
                >
                  <span className="min-w-0 truncate">{tag.label}</span>
                </Badge>
              ))}
            </div>
          )}
          {conceptLabel && (
            <span className="ml-auto max-w-[35%] flex-shrink-0 truncate text-[11px] text-slate-400" title={conceptLabel}>
              {conceptLabel}
            </span>
          )}
        </div>

        <div className="text-xs">
          <TruncatedBrief text={summary} />
        </div>

        {analysisFacts.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
            {analysisFacts.map((fact, index) => {
              const Icon = factIcon(fact.label);
              return (
                <span
                  key={`${fact.label}-${fact.value}-${index}`}
                  title={fact.detail ?? `${fact.label}: ${fact.value}`}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/60 px-2 py-1 text-[11px] font-medium text-slate-700"
                >
                  <Icon className="h-3 w-3 flex-shrink-0 text-slate-400" />
                  <span className="truncate">{factChipLabel(fact)}</span>
                </span>
              );
            })}
          </div>
        )}

        {topLinks.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
            <Globe className="h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
            {topLinks.map((link) => (
              <a
                key={link.url}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                title={link.detail ? `${link.label} — ${link.detail}` : link.url}
                className="inline-flex max-w-[170px] items-center gap-1.5 rounded-md border border-blue-100 bg-white px-2 py-1 text-[11px] text-blue-700 transition-colors hover:border-blue-200 hover:bg-blue-50"
              >
                {link.icon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={link.icon}
                    alt=""
                    className="h-3 w-3 flex-shrink-0 rounded-[3px] object-contain"
                  />
                ) : (
                  <Globe className="h-3 w-3 flex-shrink-0 text-blue-300" />
                )}
                <span className="truncate">{link.label}</span>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
