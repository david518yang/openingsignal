"use client";

import { Restaurant } from "@/lib/api";
import { cn } from "@/lib/utils";
import { getRestaurantOpeningPill } from "@/lib/opening-estimate";
import { Badge } from "../ui/badge";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Sparkles,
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

interface MissingItem {
  label: string;
  detail: string;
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
  const yelpVerdict = toCleanString(yelp.verdict)?.toLowerCase() || "";

  if (yelpName && (yelpVerdict.includes("match") || yelpVerdict.includes("open"))) {
    return yelpName;
  }

  const googleMaps = asRecord(evidence.google_maps);
  const mapsName = toCleanString(googleMaps.name);
  const mapsFound = googleMaps.found === true || Boolean(googleMaps.place_id || googleMaps.cid);
  if (mapsName && mapsFound && googleMaps.city_mismatch !== true) {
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

function hasContactInfo(restaurant: Restaurant): boolean {
  if (Array.isArray(restaurant.phone_numbers) && restaurant.phone_numbers.length > 0) {
    return true;
  }
  if (Array.isArray(restaurant.emails) && restaurant.emails.length > 0) {
    return true;
  }
  return asArray(restaurant.people).some((person) => {
    if (!person || typeof person !== "object") return false;
    const row = asRecord(person);
    return Boolean(row.phone || row.email);
  });
}

function hasNamedOperator(restaurant: Restaurant): boolean {
  return asArray(restaurant.people).some((person) => {
    const name = toCleanString(asRecord(person).name);
    return Boolean(name && !PLACEHOLDER_NAME_RE.test(name));
  });
}

function hasWebPresence(restaurant: Restaurant): boolean {
  const evidence = asRecord(restaurant.evidence);
  return Boolean(
    restaurant.signal_web_presence ||
      restaurant.signal_website ||
      restaurant.signal_instagram ||
      restaurant.signal_yelp ||
      asRecord(evidence.web_presence).found ||
      asRecord(evidence.web_research).found ||
      asRecord(evidence.google_maps).found ||
      asRecord(evidence.yelp_listing).url
  );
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
    "Health",
    Boolean(restaurant.signal_health_inspection || evidence.health_inspection)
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
    "Maps/Yelp",
    Boolean(
      asRecord(evidence.google_maps).found ||
        asRecord(evidence.yelp_listing).url ||
        restaurant.signal_yelp
    )
  );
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

function buildSummary(restaurant: Restaurant, evidenceSignals: string[]): string {
  const leadAnalysis = asRecord(restaurant.lead_analysis_json);
  const firstSentence = getFirstUsefulSentence(leadAnalysis.brief);
  if (firstSentence) return firstSentence;

  const status = getStatusLabel(restaurant).toLowerCase();
  const type =
    toCleanString(leadAnalysis.establishment_type_label) ||
    (restaurant.restaurant_type && restaurant.restaurant_type !== "unknown"
      ? restaurant.restaurant_type
      : "restaurant");
  const city = restaurant.city ? ` in ${restaurant.city}` : "";
  const basis =
    evidenceSignals.length > 0
      ? ` Evidence: ${evidenceSignals.join(", ")}.`
      : "";

  return `${titleize(status) || "Lead"} ${type.toLowerCase()} lead${city}.${basis}`;
}

function getMissingItems(
  restaurant: Restaurant,
  identityState: ReturnType<typeof getIdentityState>
): MissingItem[] {
  const items: MissingItem[] = [];
  const evidenceSignals = getEvidenceSignals(restaurant);
  const hasLeadEvidence = evidenceSignals.length > 0;

  if (identityState.missing) {
    items.push({
      label: identityState.label || "DBA pending",
      detail: hasLeadEvidence
        ? `Still worth tracking: ${evidenceSignals.slice(0, 2).join(" and ")} evidence supports the lead.`
        : "Use the address or entity name until a public DBA is confirmed.",
    });
  }

  if (!restaurant.address) {
    items.push({
      label: "Address pending",
      detail: "Confirm the site before assigning outreach.",
    });
  }

  if (!hasContactInfo(restaurant)) {
    items.push({
      label: "No phone/email yet",
      detail: hasNamedOperator(restaurant)
        ? "Owner/operator names are present; enrich contact before calling."
        : "Find the operator or owner contact before outreach.",
    });
  }

  if (!hasWebPresence(restaurant)) {
    items.push({
      label: "No web footprint",
      detail: "Likely early-stage or unresolved; monitor for DBA and launch pages.",
    });
  }

  return items.slice(0, 3);
}

function getNextStep(
  restaurant: Restaurant,
  missingItems: MissingItem[],
  identityState: ReturnType<typeof getIdentityState>
): string {
  if (identityState.missing) {
    return "Resolve the public DBA, then enrich contacts.";
  }
  if (missingItems.some((item) => item.label === "No phone/email yet")) {
    return "Enrich owner/operator contact before outreach.";
  }

  const status = getStatusLabel(restaurant).toLowerCase();
  if (status.includes("newly operational")) {
    return "Use the recent opening or license activity as the outreach hook.";
  }
  if (status.includes("soon") || status.includes("imminent")) {
    return "Prioritize setup vendors now; timing is close.";
  }
  if (status.includes("pre")) {
    return "Track construction and reach out before vendor decisions lock in.";
  }
  return "Review evidence, then assign the next sales action.";
}

function getOpportunityTags(restaurant: Restaurant): SnapshotTag[] {
  const opportunities = asArray(asRecord(restaurant.industry_opportunities_json).opportunities);
  return opportunities
    .slice(0, 3)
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
  const missingItems = getMissingItems(restaurant, identityState);
  const summary = buildSummary(restaurant, evidenceSignals);
  const nextStep = getNextStep(restaurant, missingItems, identityState);
  const confidence = titleize(toCleanString(openingEstimate.confidence));
  const basis = titleize(toCleanString(openingEstimate.primary_basis));
  const opportunityTags = getOpportunityTags(restaurant);

  const tags: SnapshotTag[] = [
    { label: statusLabel, tone: getStatusTone(statusLabel) },
    ...(identityState.label
      ? [
          {
            label: identityState.label,
            tone: identityState.missing ? "amber" : "green",
          } satisfies SnapshotTag,
        ]
      : []),
    ...(basis ? [{ label: basis, tone: "gray" } satisfies SnapshotTag] : []),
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
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
            <span className="text-xs font-semibold text-slate-800">
              Lead Snapshot
            </span>
          </div>
          {missingItems.length === 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              Ready to review
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
              <AlertTriangle className="h-3 w-3" />
              Missing info
            </span>
          )}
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

        <p className="text-xs leading-relaxed text-slate-700">{summary}</p>

        {missingItems.length > 0 && (
          <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-amber-900">
              <AlertTriangle className="h-3.5 w-3.5" />
              Missing: {missingItems.map((item) => item.label).join(", ")}
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800">
              {missingItems[0].detail}
            </p>
          </div>
        )}

        <div className="mt-2 flex items-start gap-2 rounded-md bg-slate-50 px-2.5 py-2">
          <ClipboardList className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-slate-500" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-700">Next step</p>
            <p className="text-[11px] leading-relaxed text-slate-600">
              {nextStep}
            </p>
          </div>
        </div>

        {opportunityTags.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">
              Best pitch:
            </span>
            {opportunityTags.map((tag, index) => (
              <Badge
                key={`${tag.label}-${index}`}
                variant="outline"
                className={cn(
                  "h-auto max-w-full whitespace-normal px-1.5 py-0.5 text-[10px] font-medium leading-tight",
                  TAG_CLASS[tag.tone]
                )}
              >
                {tag.label}
              </Badge>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
