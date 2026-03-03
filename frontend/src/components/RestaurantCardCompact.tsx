"use client";

import { Restaurant, RestaurantAPI } from "@/lib/api";
import { normalizeEmails } from "@/lib/restaurant-contacts";
import { getSupabaseClient } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";
import { calculateSignalStrength } from "@/lib/signal-strength";
import { PipelineStage } from "@/types/pipeline";
import { PipelineStageBadge } from "./PipelineStageBadge";
import { Badge } from "./ui/badge";
import {
  MapPin,
  Phone,
  Building2,
  Wine,
  ClipboardCheck,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  Clock,
  Gavel,
  Bookmark,
  BookmarkCheck,
  Mail,
  Loader2,
} from "lucide-react";
import Image from "next/image";
import { useState, useMemo, useEffect, type MouseEvent } from "react";

interface RestaurantCardCompactProps {
  restaurant: Restaurant;
  isSelected?: boolean;
  isSaved?: boolean;
  isSavePending?: boolean;
  onClick?: () => void;
  onToggleSaved?: (restaurant: Restaurant) => void;
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
  className?: string;
}

function formatOpeningRange(restaurant: Restaurant): {
  text: string;
  tooltip: string | null;
  hasDate: boolean;
  isPast: boolean;
} {
  const formatOptions: Intl.DateTimeFormatOptions = {
    month: "short",
    year: "numeric",
  };
  const now = new Date();

  // Helper to check if a date is in the past
  const isPastDate = (dateStr: string): boolean => {
    try {
      return new Date(dateStr) < now;
    } catch {
      return false;
    }
  };

  // Prefer estimated opening range if available
  if (restaurant.estimated_opening_start || restaurant.estimated_opening_end) {
    try {
      const startDateStr = restaurant.estimated_opening_start;
      const endDateStr = restaurant.estimated_opening_end;

      const start = startDateStr
        ? new Date(startDateStr).toLocaleDateString("en-US", formatOptions)
        : null;
      const end = endDateStr
        ? new Date(endDateStr).toLocaleDateString("en-US", formatOptions)
        : null;

      // Check if the latest date is in the past
      const latestDate = endDateStr || startDateStr;
      const isPast = latestDate ? isPastDate(latestDate) : false;

      let text = "";
      if (start && end && start !== end) {
        text = `${start} – ${end}`;
      } else if (start) {
        text = start;
      } else if (end) {
        text = end;
      }

      const methodLabels: Record<string, string> = {
        weak_signals: "Based on weak signals",
        review_based: "Based on review activity",
        permit_based: "Based on permit dates",
        filing_based: "Based on business filing",
        direct_source: "From direct source",
      };
      const tooltip = restaurant.opening_estimate_method
        ? methodLabels[restaurant.opening_estimate_method] ||
          restaurant.opening_estimate_method.replace(/_/g, " ")
        : null;

      return { text: text || "TBD", tooltip, hasDate: !!text, isPast };
    } catch {
      return { text: "TBD", tooltip: null, hasDate: false, isPast: false };
    }
  }

  // Fallback to location_start_date or start_date
  const startDate = restaurant.location_start_date || restaurant.start_date;
  if (!startDate) return { text: "TBD", tooltip: null, hasDate: false, isPast: false };

  try {
    const start = new Date(startDate);
    const isPast = isPastDate(startDate);
    return {
      text: start.toLocaleDateString("en-US", formatOptions),
      tooltip: "From business registration",
      hasDate: true,
      isPast,
    };
  } catch {
    return { text: "TBD", tooltip: null, hasDate: false, isPast: false };
  }
}

function isHomeBased(restaurant: Restaurant): boolean {
  return (restaurant.zip_code || "").includes(",");
}

function truncateAddress(address: string | undefined, restaurant?: Restaurant): string {
  // Home-based businesses may not have a street address
  if (restaurant && isHomeBased(restaurant)) {
    if (!address || address.trim() === "") return "Mobile / Home-Based";
    // If address is just city/state/zip with no street, show home-based label
    const parts = address.split(",").map(p => p.trim()).filter(Boolean);
    if (parts.length <= 2) return "Mobile / Home-Based";
  }
  if (!address) return "Address pending";
  const streetOnly = address.split(",")[0].trim();
  if (streetOnly.length > 40) {
    return streetOnly.slice(0, 40) + "...";
  }
  return streetOnly;
}

function extractPhoneNumber(phone: any): string | null {
  if (!phone) return null;
  if (typeof phone === 'string') return phone;
  // Handle object format with {notes, number, source, person_name}
  if (typeof phone === 'object' && phone.number) {
    return String(phone.number);
  }
  return null;
}

function formatPhoneForDisplay(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return phone;
}

function toArray(value: unknown): any[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function extractPersonConfidence(person: any): number | null {
  const scoredPhones = Array.isArray(person?.scored_phones) ? person.scored_phones : [];
  for (const scored of scoredPhones) {
    const c = Number(scored?.confidence);
    if (Number.isFinite(c)) {
      return Math.max(0, Math.min(1, c));
    }
  }
  const enrichmentConfidence = Number(person?.pdl_enrichment?.confidence);
  if (Number.isFinite(enrichmentConfidence)) {
    return Math.max(0, Math.min(1, enrichmentConfidence));
  }
  return null;
}

function extractPersonPhone(person: any): string | null {
  const direct = extractPhoneNumber(person?.phone_number);
  if (direct) return direct;
  if (typeof person?.contact_info?.phone === "string" && person.contact_info.phone.trim()) {
    return person.contact_info.phone.trim();
  }
  if (Array.isArray(person?.pdl_phones) && person.pdl_phones.length > 0) {
    const pdlPhone = extractPhoneNumber(person.pdl_phones[0]?.number);
    if (pdlPhone) return pdlPhone;
  }
  return null;
}

function getBestPhoneSnapshot(
  restaurant: Restaurant
): { phone: string | null; confidence: number | null } {
  const candidates: Array<{ phone: string; confidence: number | null }> = [];

  for (const person of toArray(restaurant.people)) {
    const phone = extractPersonPhone(person);
    if (!phone) continue;
    candidates.push({ phone, confidence: extractPersonConfidence(person) });
  }

  for (const organizer of toArray(restaurant.sos_organizers)) {
    const phone = extractPersonPhone(organizer);
    if (!phone) continue;
    candidates.push({ phone, confidence: extractPersonConfidence(organizer) });
  }

  for (const employee of toArray(restaurant.authorized_employees)) {
    const phone = extractPersonPhone(employee);
    if (!phone) continue;
    candidates.push({ phone, confidence: extractPersonConfidence(employee) });
  }

  if (Array.isArray(restaurant.phone_numbers) && restaurant.phone_numbers.length > 0) {
    const fallback = extractPhoneNumber(restaurant.phone_numbers[0]);
    if (fallback) {
      candidates.push({ phone: fallback, confidence: null });
    }
  }

  if (candidates.length === 0) return { phone: null, confidence: null };

  let best = candidates[0];
  for (const candidate of candidates.slice(1)) {
    const bestConfidence = best.confidence ?? -1;
    const candidateConfidence = candidate.confidence ?? -1;
    if (candidateConfidence > bestConfidence) {
      best = candidate;
    }
  }

  return best;
}

function getDisplayName(restaurant: Restaurant): string {
  return (
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    "Unknown Restaurant"
  );
}

function formatSnakeCaseLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  const text = value.replace(/_/g, " ").trim();
  if (!text) return null;
  return text.replace(/\b\w/g, (m) => m.toUpperCase());
}

function shortenLabel(value: string | null | undefined, maxLength = 28): string | null {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized) return null;
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1)}…`;
}

function getStageBadgeClass(stage: string | null | undefined): string {
  const stageKey = (stage || "").toLowerCase();
  if (stageKey === "open") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (stageKey === "near_opening") return "bg-blue-50 text-blue-700 border-blue-200";
  if (stageKey === "active_development") return "bg-amber-50 text-amber-700 border-amber-200";
  if (stageKey === "stalled") return "bg-rose-50 text-rose-700 border-rose-200";
  return "bg-slate-50 text-slate-700 border-slate-200";
}

// Check if restaurant is operational based on Google Maps data
function isRestaurantOperational(restaurant: Restaurant): boolean {
  const gmaps = (restaurant.evidence as any)?.google_maps;
  return gmaps?.business_status?.toUpperCase() === "OPERATIONAL";
}

// Compact signal icons using gmaps.png and other icons
// Ordered from earliest to latest signal: SOS → Permits → ABC → Health → Social → Google Maps
function SignalIconsCompact({
  signals,
  restaurant,
}: {
  signals: any[];
  restaurant: Restaurant;
}) {
  const gmaps = (restaurant.evidence as any)?.google_maps;
  const hasGmaps = gmaps?.found || !!gmaps?.rating;

  // Define signal order from earliest to latest in the restaurant opening lifecycle
  // Core business signals first, then web presence signals
  const signalOrder = ['caSos', 'buildingPermit', 'cubEntitlement', 'abcLicense', 'healthInspection', 'instagram', 'yelp', 'website', 'facebook', 'phone'];

  // Signal configuration matching landing page MapSignalCard
  // For image icons, we use CSS filter to apply amber tint when present
  const signalIconConfig: Record<string, { icon?: React.ComponentType<{ className?: string }>; iconSrc?: string; amberFilter?: boolean; emoji?: string }> = {
    caSos: { icon: Building2 },
    abcLicense: { icon: Wine },
    healthInspection: { icon: ClipboardCheck },
    buildingPermit: { iconSrc: "/icons/tools-icon.png", amberFilter: true },
    cubEntitlement: { icon: Gavel },
    instagram: { iconSrc: "/icons/Instagram_icon.png" },
    yelp: { iconSrc: "/icons/yelp_icon.svg" },
    website: { emoji: "🌐" },
    facebook: { emoji: "f" },
    phone: { icon: Phone },
  };

  // Sort signals by chronological order, only include present signals
  const orderedSignals = signalOrder
    .map(id => signals.find(s => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s) && s.present);

  return (
    <div className="flex items-center gap-1.5">
      {/* Signal icons in chronological order: SOS → Permits → ABC → Health → Instagram → Yelp → Website → Facebook → Phone */}
      {orderedSignals.map((signal) => {
        const config = signalIconConfig[signal.id];
        if (!config) return null;

        // Since we only show present signals, determine color based on score
        const statusColor =
          signal.score >= 70
            ? "text-emerald-600"
            : signal.score >= 40
            ? "text-amber-600"
            : "text-rose-600";

        return (
          <div
            key={signal.id}
            title={`${signal.name}: ${signal.status || "N/A"}${
              signal.details ? ` | ${signal.details}` : ""
            }`}
          >
            {config.emoji ? (
              <span className={cn("text-xs", signal.id === 'facebook' && "text-blue-600 font-bold")}>
                {config.emoji}
              </span>
            ) : config.iconSrc ? (
              <img
                src={config.iconSrc}
                alt=""
                className="w-3.5 h-3.5"
                style={{
                  filter: config.amberFilter
                    ? "invert(55%) sepia(98%) saturate(456%) hue-rotate(360deg) brightness(103%) contrast(101%)"
                    : undefined
                }}
              />
            ) : config.icon ? (
              <config.icon className={cn("w-3.5 h-3.5", statusColor)} />
            ) : null}
          </div>
        );
      })}

      {/* Google Maps last - only show if present */}
      {hasGmaps && (
        <div
          className="relative flex h-3.5 w-3.5 items-center justify-center flex-shrink-0 mr-0.5"
          title={`Google Maps: ${gmaps.business_status || "Found"}${
            gmaps.rating ? ` | ★${gmaps.rating}` : ""
          }${
            gmaps.user_rating_count
              ? ` (${gmaps.user_rating_count} reviews)`
              : ""
          }`}
        >
          <Image
            src="/gmaps.png"
            alt="Google Maps"
            width={14}
            height={14}
            className="h-3.5 w-3.5 object-contain"
          />
        </div>
      )}
    </div>
  );
}

// Signal strength badge with icon and label
function SignalStrengthBadge({
  strength,
  score,
}: {
  strength: "strong" | "moderate" | "early";
  score: number;
}) {
  const config = {
    strong: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-300",
      icon: TrendingUp,
      label: "Strong",
    },
    moderate: {
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-300",
      icon: Minus,
      label: "Medium",
    },
    early: {
      bg: "bg-slate-50",
      text: "text-slate-600",
      border: "border-slate-300",
      icon: TrendingDown,
      label: "Early Signal",
    },
  };

  const c = config[strength];
  const Icon = c.icon;

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium border",
        c.bg,
        c.text,
        c.border
      )}
      title={`Signal strength: ${score}%`}
    >
      <Icon className="w-3 h-3" />
      <span>{c.label}</span>
      <span className="text-[9px] opacity-70">{score}%</span>
    </div>
  );
}

export function RestaurantCardCompact({
  restaurant,
  isSelected = false,
  isSaved = false,
  isSavePending = false,
  onClick,
  onToggleSaved,
  onPipelineChange,
  className,
}: RestaurantCardCompactProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [localStage, setLocalStage] = useState(restaurant.pipeline_stage);

  // Sync localStage when the prop changes (e.g., from detail panel update)
  useEffect(() => {
    setLocalStage(restaurant.pipeline_stage);
  }, [restaurant.pipeline_stage]);

  const signalBreakdown = useMemo(
    () => calculateSignalStrength(restaurant),
    [restaurant]
  );

  const phoneSnapshot = getBestPhoneSnapshot(restaurant);
  const phone = phoneSnapshot.phone;
  const phoneDisplay = formatPhoneForDisplay(phone) || phone;
  const restaurantEmails = normalizeEmails(restaurant.emails);
  const fallbackEmail = restaurantEmails.find((email) => email.address?.trim())
    ?.address?.trim() ?? null;
  const phoneConfidence =
    typeof phoneSnapshot.confidence === "number"
      ? Math.round(phoneSnapshot.confidence * 100)
      : null;
  const displayName = getDisplayName(restaurant);
  const {
    text: openingText,
    tooltip: openingTooltip,
    hasDate,
    isPast,
  } = formatOpeningRange(restaurant);
  const truncatedAddress = truncateAddress(restaurant.address, restaurant);
  const homeBasedBusiness = isHomeBased(restaurant);
  const isOperational = isRestaurantOperational(restaurant);
  const showEstimatedOpening = !isOperational && hasDate;
  const hasStaleEstimate = showEstimatedOpening && isPast;
  const openingBadgeText = showEstimatedOpening ? openingText : "Unsure";
  const openingBadgeTooltip = showEstimatedOpening
    ? hasStaleEstimate
      ? openingTooltip
        ? `${openingTooltip} · Estimated opening window has passed`
        : "Estimated opening window has passed"
      : openingTooltip
    : "Opening date is unconfirmed";
  const leadAnalysis = restaurant.lead_analysis_json ?? null;
  const opportunities = restaurant.industry_opportunities_json ?? null;
  const developmentStageLabel = formatSnakeCaseLabel(leadAnalysis?.development_stage);
  const establishmentShortLabel = shortenLabel(leadAnalysis?.establishment_type_label);
  const strongOpportunityCount = Number(opportunities?.total_strong ?? 0);
  const moderateOpportunityCount = Number(opportunities?.total_moderate ?? 0);
  const hasOpportunitySummary =
    Number.isFinite(strongOpportunityCount) &&
    Number.isFinite(moderateOpportunityCount) &&
    (strongOpportunityCount > 0 || moderateOpportunityCount > 0);

  const handlePipelineChange = async (newStage: PipelineStage) => {
    if (isUpdating) return;
    setIsUpdating(true);
    const previousStage = localStage;
    setLocalStage(newStage);

    try {
      // Get session token for authenticated API call
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };

      const api = new RestaurantAPI();
      await api.updatePipelineStage(restaurant.id, newStage, session?.access_token);
      onPipelineChange?.(restaurant, newStage);
    } catch (error) {
      console.error("Failed to update pipeline stage:", error);
      setLocalStage(previousStage);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCardClick = () => onClick?.();
  const handleToggleSaved = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (isSavePending) return;
    onToggleSaved?.(restaurant);
  };
  const saveButtonLabel = isSaved ? "Saved" : "Save";

  return (
    <div
      onClick={handleCardClick}
      className={cn(
        "group relative rounded-xl border-2 transition-all duration-200 cursor-pointer bg-white shadow-sm hover:shadow-lg",
        isSelected
          ? "border-blue-500 bg-blue-50/30 shadow-md ring-2 ring-blue-200"
          : "border-gray-200 hover:border-gray-300",
        className
      )}
    >
      {/* Selection indicator */}
      {isSelected && (
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-blue-500 rounded-l-lg" />
      )}

      <div className="p-3">
        {/* Header Section - Name + Status Badges */}
        <div className="mb-1">
          {/* Row 1: Name */}
          <div className="flex items-start justify-between gap-2 mb-0.5">
            <h3
              className="font-semibold text-gray-900 text-sm leading-tight line-clamp-1 flex-1"
              title={displayName}
            >
              {displayName}
            </h3>

            <div className="flex items-start flex-shrink-0">
              {/* Now Open / Opening Date Badge */}
              {isOperational ? (
                <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200 flex-shrink-0">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  Open
                </div>
              ) : (
                <div className="relative group/date flex-shrink-0">
                  <div
                    className={cn(
                      "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium",
                      showEstimatedOpening
                        ? hasStaleEstimate
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-blue-50 text-blue-700 border border-blue-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    )}
                  >
                    <Clock className="w-2.5 h-2.5" />
                    <span>{openingBadgeText}</span>
                  </div>
                  {openingBadgeTooltip && (
                    <div className="absolute bottom-full right-0 mb-1 px-2 py-1 bg-gray-900 text-white text-[10px] rounded whitespace-nowrap opacity-0 group-hover/date:opacity-100 transition-opacity pointer-events-none z-10">
                      {openingBadgeTooltip}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: Address */}
          <div className="flex items-center justify-between gap-1.5 w-full">
            <div
              className="flex items-center gap-1 text-xs text-gray-600 min-w-0 flex-1"
              title={restaurant.address || "Address pending"}
            >
              <MapPin className="w-3 h-3 flex-shrink-0 text-gray-400" />
              <span className="truncate">{truncatedAddress}</span>
            </div>
            <button
              type="button"
              onMouseDown={(event) => event.stopPropagation()}
              onClick={handleToggleSaved}
              disabled={!onToggleSaved || isSavePending}
              title={isSaved ? "Unsave location" : "Save location"}
              className={cn(
                "inline-flex items-center gap-1 h-[22px] px-2 rounded-md text-[10px] font-medium leading-none transition-colors flex-shrink-0",
                isSaved
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                  : "bg-transparent text-slate-500 border border-transparent hover:bg-slate-100 hover:text-slate-700",
                (!onToggleSaved || isSavePending) && "cursor-not-allowed opacity-70"
              )}
              aria-label={isSaved ? "Unsave location" : "Save location"}
            >
              {isSavePending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isSaved ? (
                <BookmarkCheck className="h-3.5 w-3.5" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" />
              )}
              <span>{saveButtonLabel}</span>
            </button>
          </div>
        </div>

        {/* Signal Strength Section */}
        <div className="pb-2 mb-2">
          <div className="flex items-center justify-between gap-2">
            <SignalStrengthBadge
              strength={signalBreakdown.overall}
              score={signalBreakdown.score}
            />
            <SignalIconsCompact
              signals={signalBreakdown.signals}
              restaurant={restaurant}
            />
          </div>
        </div>

        {(developmentStageLabel || establishmentShortLabel || hasOpportunitySummary) && (
          <div className="pb-2 mb-2">
            <div className="flex items-center gap-1 flex-wrap">
              {developmentStageLabel && (
                <Badge
                  variant="outline"
                  className={cn(
                    "text-[10px] px-1.5 py-0 h-[18px] font-normal",
                    getStageBadgeClass(leadAnalysis?.development_stage)
                  )}
                >
                  {developmentStageLabel}
                </Badge>
              )}
              {establishmentShortLabel && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-slate-50 text-slate-700 border-slate-200"
                  title={leadAnalysis?.establishment_type_label || undefined}
                >
                  {establishmentShortLabel}
                </Badge>
              )}
              {hasOpportunitySummary && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-emerald-50 text-emerald-700 border-emerald-200"
                >
                  {`${strongOpportunityCount} strong / ${moderateOpportunityCount} moderate`}
                </Badge>
              )}
            </div>
          </div>
        )}

        {/* Details Section - Phone, Tags, Pipeline */}
        <div className="space-y-1.5">
          {/* Phone */}
          <div className="flex items-center gap-2 py-1.5 px-2 bg-blue-50 rounded-md border border-blue-100">
            {phoneDisplay ? (
              <>
                <Phone className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span className="text-sm font-medium text-blue-900 truncate">
                  {phoneDisplay}
                </span>
                <span
                  className={cn(
                    "ml-auto inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold",
                    phoneConfidence !== null
                      ? phoneConfidence >= 75
                        ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                        : phoneConfidence >= 55
                        ? "border-blue-200 bg-blue-100 text-blue-700"
                        : phoneConfidence >= 35
                        ? "border-amber-200 bg-amber-100 text-amber-700"
                        : "border-rose-200 bg-rose-100 text-rose-700"
                      : "border-gray-200 bg-white text-gray-500"
                  )}
                  title={
                    phoneConfidence !== null
                      ? `Phone confidence ${phoneConfidence}%`
                      : "Phone confidence pending"
                  }
                >
                  {phoneConfidence !== null ? `${phoneConfidence}%` : "Pending"}
                </span>
              </>
            ) : fallbackEmail ? (
              <>
                <Mail className="w-4 h-4 text-blue-600 flex-shrink-0" />
                <span className="text-sm font-medium text-blue-900 truncate">
                  {fallbackEmail}
                </span>
                <span
                  className="ml-auto inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold border-gray-200 bg-white text-gray-500"
                >
                  Email
                </span>
              </>
            ) : (
              <span className="text-sm text-gray-500">Phone pending</span>
            )}
          </div>

          {/* Tags from DB */}
          {Array.isArray(restaurant.tags) && restaurant.tags.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              {restaurant.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Type + Status + View Row */}
          <div className="flex items-center justify-between gap-1.5 pt-1.5 mt-1.5">
            <div className="flex items-center gap-1 flex-wrap flex-1 min-w-0">
              {homeBasedBusiness && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-orange-50 text-orange-700 border-orange-200"
                >
                  Mobile / Home-Based
                </Badge>
              )}
              {(restaurant.evidence as any)?.cub_entitlement && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-violet-50 text-violet-700 border-violet-200"
                >
                  {(restaurant.evidence as any).cub_entitlement.case_type || "Zoning"} Filing
                </Badge>
              )}
              {restaurant.restaurant_type && restaurant.restaurant_type !== "unknown" && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-gray-50"
                >
                  {restaurant.restaurant_type}
                </Badge>
              )}
              {restaurant.concept_type &&
                restaurant.concept_type !== restaurant.restaurant_type && (
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-gray-50"
                  >
                    {restaurant.concept_type}
                  </Badge>
                )}
              {restaurant.city && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-gray-50"
                >
                  {restaurant.city}
                </Badge>
              )}
              {restaurant.has_alcohol_license && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-purple-50 text-purple-700 border-purple-200"
                >
                  Serves Alcohol
                </Badge>
              )}
              {restaurant.sos_status && restaurant.sos_status.toLowerCase() === 'active' && (
                <Badge
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-[18px] font-normal bg-emerald-50 text-emerald-700 border-emerald-200"
                >
                  SOS Active
                </Badge>
              )}
            </div>
            <div className="flex items-center flex-shrink-0">
              <PipelineStageBadge
                stage={localStage}
                onChange={handlePipelineChange}
                disabled={isUpdating}
                size="sm"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
