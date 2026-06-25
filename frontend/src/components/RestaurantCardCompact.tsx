"use client";

import { Restaurant, RestaurantAPI } from "@/lib/api";
import {
  normalizeEmails,
  normalizePhoneNumberText,
} from "@/lib/restaurant-contacts";
import {
  collectNormalizedPersonContacts,
  type NormalizedPersonContact,
} from "@/lib/person-contacts";
import { getSupabaseClient } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";
import { calculateSignalStrength, type SignalSource } from "@/lib/signal-strength";
import { userFacingTags } from "@/lib/tag-filter";
import {
  getRestaurantOpeningPill,
  getRestaurantOpeningWindow,
} from "@/lib/opening-estimate";
import {
  getLeadStatusTone,
  LEAD_STATUS_CARD_ACCENTS,
} from "@/lib/lead-status-style";
import { PipelineStage } from "@/types/pipeline";
import { PipelineStageBadge } from "./PipelineStageBadge";
import { Badge } from "./ui/badge";
import { Tooltip, TooltipTrigger, TooltipContent } from "./ui/tooltip";
import {
  Phone,
  Building2,
  Wine,
  ClipboardCheck,
  CheckCircle2,
  Clock,
  Gavel,
  Bookmark,
  BookmarkCheck,
  Mail,
  Loader2,
  UserRound,
} from "lucide-react";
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
  text: string | null;
  isPast: boolean;
} {
  const formatOptions: Intl.DateTimeFormatOptions = {
    month: "short",
    year: "numeric",
  };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const window = getRestaurantOpeningWindow(restaurant);

  const parseDate = (value: string | null): Date | null => {
    if (!value) return null;
    const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      const year = Number(iso[1]);
      const month = Number(iso[2]);
      const day = Number(iso[3]);
      if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
        return null;
      }
      return new Date(year, month - 1, day);
    }

    const parsed = new Date(value);
    if (!Number.isFinite(parsed.getTime())) return null;
    return parsed;
  };

  const startDate = parseDate(window.start);
  const endDate = parseDate(window.end);
  if (!startDate && !endDate) return { text: null, isPast: false };

  const sameYear =
    startDate && endDate && startDate.getFullYear() === endDate.getFullYear();
  const startLabel = startDate
    ? startDate.toLocaleDateString(
        "en-US",
        sameYear ? { month: "short" } : formatOptions
      )
    : null;
  const endLabel = endDate
    ? endDate.toLocaleDateString("en-US", formatOptions)
    : null;

  let text = startLabel ?? endLabel;
  if (startLabel && endLabel) {
    text =
      startDate!.getTime() === endDate!.getTime() ||
      startDate!.toLocaleDateString("en-US", formatOptions) === endLabel
        ? endLabel
        : `${startLabel} – ${endLabel}`;
  }

  const latestDate = endDate ?? startDate;
  const isPast = Boolean(latestDate && latestDate < today);

  return { text, isPast };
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

function extractPhoneNumber(phone: unknown): string | null {
  if (!phone) return null;
  if (typeof phone === 'string') return normalizePhoneNumberText(phone);
  // Handle object format with {notes, number, source, person_name}
  if (typeof phone === 'object' && "number" in phone) {
    return normalizePhoneNumberText(phone.number);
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

function getNormalizedPeople(restaurant: Restaurant): NormalizedPersonContact[] {
  return collectNormalizedPersonContacts({
    people: restaurant.people,
    evidence: restaurant.evidence,
  });
}

function extractPersonConfidence(person: NormalizedPersonContact): number | null {
  const c = Number(person?.confidence);
  if (Number.isFinite(c)) {
    return Math.max(0, Math.min(1, c));
  }
  return null;
}

function extractPersonPhone(person: NormalizedPersonContact): string | null {
  return normalizePhoneNumberText(person.phone);
}

function getBestPhoneSnapshot(
  restaurant: Restaurant,
  people: NormalizedPersonContact[] = getNormalizedPeople(restaurant)
): { phone: string | null; confidence: number | null } {
  const candidates: Array<{ phone: string; confidence: number | null }> = [];

  for (const person of people) {
    const phone = extractPersonPhone(person);
    if (!phone) continue;
    candidates.push({ phone, confidence: extractPersonConfidence(person) });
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

const GENERIC_PERSON_ROLE_LABELS = new Set(["contact", "n a", "na", "unknown"]);

function getKnownPersonRoles(person: NormalizedPersonContact): string[] {
  const roles = [
    ...(Array.isArray(person.roles) ? person.roles : []),
    person.role,
  ];
  const seen = new Set<string>();
  const output: string[] = [];

  for (const role of roles) {
    if (typeof role !== "string") continue;
    const trimmed = role.replace(/\s+/g, " ").trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || GENERIC_PERSON_ROLE_LABELS.has(key) || seen.has(key)) continue;
    seen.add(key);
    output.push(trimmed);
  }

  return output;
}

function getPersonContactSnapshot(
  people: NormalizedPersonContact[]
): { name: string; roleText: string | null } | null {
  for (const person of people) {
    const name = person.name.replace(/\s+/g, " ").trim();
    if (!name || person.contact_name_quality === "unknown_person") continue;
    return {
      name,
      roleText: getKnownPersonRoles(person).join(", ") || null,
    };
  }

  return null;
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

// Compact signal icons using gmaps.png and other icons
// Ordered from earliest to latest signal: SOS → Permits → ABC → Health → Social → Google Maps
function SignalIconsCompact({
  signals,
}: {
  signals: SignalSource[];
}) {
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
    .filter((signal): signal is SignalSource => signal?.present === true);

  return (
    <div className="flex items-center gap-1.5">
      {/* Signal icons in chronological order: SOS → Permits → ABC → Health → Instagram → Yelp → Website → Facebook → Phone */}
      {orderedSignals.map((signal) => {
        const config = signalIconConfig[signal.id];
        if (!config) return null;

        // Evidence icons stay neutral — card color is reserved for timing.
        const statusColor = "text-gray-500";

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
                    ? "grayscale(1) opacity(0.65)"
                    : undefined
                }}
              />
            ) : config.icon ? (
              <config.icon className={cn("w-3.5 h-3.5", statusColor)} />
            ) : null}
          </div>
        );
      })}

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

  const peopleContacts = getNormalizedPeople(restaurant);
  const phoneSnapshot = getBestPhoneSnapshot(restaurant, peopleContacts);
  const phone = phoneSnapshot.phone;
  const phoneDisplay = formatPhoneForDisplay(phone) || phone;
  const personContact = getPersonContactSnapshot(peopleContacts);
  const restaurantEmails = normalizeEmails(restaurant.emails);
  const fallbackEmail = restaurantEmails.find((email) => email.address?.trim())
    ?.address?.trim() ?? null;
  const phoneConfidence =
    typeof phoneSnapshot.confidence === "number"
      ? Math.round(phoneSnapshot.confidence * 100)
      : null;
  const displayName = getDisplayName(restaurant);
  const {
    text: openingWindowText,
    isPast: hasPastOpeningWindow,
  } = formatOpeningRange(restaurant);
  const openingPill = getRestaurantOpeningPill(restaurant);
  const leadStatusTone = getLeadStatusTone(restaurant, openingPill.status);
  const leadStatusAccent = LEAD_STATUS_CARD_ACCENTS[leadStatusTone];
  const openingBadgeTooltip = (() => {
    if (openingPill.status === "pre_open" && openingWindowText) {
      return `Estimated opening window: ${openingWindowText}`;
    }
    if (openingPill.status === "other" && hasPastOpeningWindow && openingWindowText) {
      return `Estimated opening window (${openingWindowText}) has passed.`;
    }
    return openingPill.tooltip;
  })();
  const OpeningBadgeIcon =
    openingPill.status === "operational" || openingPill.status === "confirmed_open"
      ? CheckCircle2
      : Clock;
  const truncatedAddress = truncateAddress(restaurant.address, restaurant);
  const homeBasedBusiness = isHomeBased(restaurant);
  const leadAnalysis = restaurant.lead_analysis_json ?? null;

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

  // Timing is the one thing rendered in color. Everything else stays neutral
  // so a rep can rank the list by scanning the right edge of the cards.
  const timingPhrase = (() => {
    if (
      openingPill.status === "operational" ||
      openingPill.status === "confirmed_open"
    ) {
      return openingPill.status === "confirmed_open"
        ? "Confirmed open"
        : "Newly open";
    }
    if (openingWindowText && hasPastOpeningWindow) return "Window passed";
    if (openingWindowText) return `Opens ${openingWindowText}`;
    if (openingPill.status === "unsure" || openingPill.status === "other") {
      return "Timing unknown";
    }
    return openingPill.label;
  })();
  const timingTextClass = {
    detected: "text-amber-700",
    pre_open: "text-emerald-700",
    newly_operational: "text-sky-700",
    neutral: "text-slate-500",
  }[leadStatusTone];

  const metaLine = (() => {
    const type =
      shortenLabel(leadAnalysis?.establishment_type_label, 24) ||
      (restaurant.restaurant_type && restaurant.restaurant_type !== "unknown"
        ? restaurant.restaurant_type
        : null);
    return [type, truncatedAddress].filter(Boolean).join(" · ");
  })();

  const fitTags = (() => {
    const tags: Array<{ label: string }> = [];
    const stageLabel = formatSnakeCaseLabel(leadAnalysis?.development_stage);
    if (stageLabel) tags.push({ label: stageLabel });
    if (restaurant.has_alcohol_license) tags.push({ label: "Alcohol" });
    if (homeBasedBusiness) tags.push({ label: "Home-based" });
    for (const t of userFacingTags(restaurant.tags)) {
      if (tags.length >= 3) break;
      tags.push({ label: t });
    }
    return tags.slice(0, 3).map((tag) => ({
      ...tag,
      label:
        tag.label.length > 18 ? `${tag.label.slice(0, 17)}…` : tag.label,
    }));
  })();

  const presentSignalCount = signalBreakdown.signals.filter(
    (s: { present?: boolean }) => s.present
  ).length;

  return (
    <div
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleCardClick(); } }}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      className={cn(
        "group relative overflow-hidden rounded-lg border transition-all duration-200 cursor-pointer bg-white hover:shadow-md active:scale-[0.995] active:shadow-sm",
        isSelected
          ? cn(
              leadStatusAccent.selectedBorder,
              leadStatusAccent.selectedBg,
              leadStatusAccent.selectedRing,
              "shadow-sm ring-1"
            )
          : cn("border-gray-200", leadStatusAccent.hoverBorder),
        className
      )}
    >
      {/* Timing rail — the card's only persistent color */}
      <span
        className={cn("absolute inset-y-0 left-0 w-[3px]", leadStatusAccent.marker)}
        aria-hidden
      />

      <div className="py-2.5 pl-4 pr-3">
        {/* Row 1: Name + timing phrase */}
        <div className="flex items-baseline justify-between gap-2.5">
          <h3
            className="min-w-0 flex-1 truncate text-[13px] font-semibold leading-snug text-gray-900"
            title={displayName}
          >
            {displayName}
          </h3>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  "inline-flex shrink-0 cursor-default items-center gap-1 text-[11px] font-semibold",
                  timingTextClass
                )}
              >
                <OpeningBadgeIcon className="h-3 w-3" />
                {timingPhrase}
              </span>
            </TooltipTrigger>
            {openingBadgeTooltip && (
              <TooltipContent side="bottom" className="text-[10px] max-w-xs">
                {openingBadgeTooltip}
              </TooltipContent>
            )}
          </Tooltip>
        </div>

        {/* Row 2: type · address */}
        <p
          className="mt-0.5 truncate text-xs text-gray-500"
          title={restaurant.address || "Address pending"}
        >
          {metaLine}
        </p>

        {/* Row 3: contact — present or honestly absent */}
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
          {phoneDisplay ? (
            <>
              <Phone className="h-3.5 w-3.5 shrink-0 text-gray-500" />
              <span className="truncate text-[12.5px] font-medium text-gray-900">
                {phoneDisplay}
              </span>
              {phoneConfidence !== null && (
                <span
                  className="shrink-0 text-[10px] font-medium tabular-nums text-gray-400"
                  title={`Phone confidence ${phoneConfidence}%`}
                >
                  {phoneConfidence}%
                </span>
              )}
            </>
          ) : personContact ? (
            <>
              <UserRound className="h-3.5 w-3.5 shrink-0 text-gray-500" />
              <span
                className="min-w-0 truncate text-[12.5px] font-medium text-gray-900"
                title={
                  personContact.roleText
                    ? `${personContact.name} · ${personContact.roleText}`
                    : personContact.name
                }
              >
                {personContact.name}
              </span>
              {personContact.roleText && (
                <span className="max-w-[40%] shrink truncate text-[10.5px] font-medium text-gray-400">
                  {personContact.roleText}
                </span>
              )}
            </>
          ) : fallbackEmail ? (
            <>
              <Mail className="h-3.5 w-3.5 shrink-0 text-gray-500" />
              <span className="truncate text-[12.5px] font-medium text-gray-900">
                {fallbackEmail}
              </span>
            </>
          ) : null}

          {fitTags.length > 0 && (
            <span className="ml-auto flex shrink-0 items-center gap-1">
              {fitTags.map((tag, idx) => (
                <Badge
                  key={idx}
                  variant="outline"
                  className="h-[18px] border-gray-200 bg-gray-50 px-1.5 py-0 text-[10px] font-normal text-gray-600"
                >
                  {tag.label}
                </Badge>
              ))}
            </span>
          )}
        </div>

        {/* Footer: evidence summary + workflow actions */}
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
          <div className="flex min-w-0 items-center gap-2">
            <SignalIconsCompact signals={signalBreakdown.signals} />
            {presentSignalCount > 0 && (
              <span className="shrink-0 text-[10.5px] text-gray-400">
                {presentSignalCount} signal{presentSignalCount === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onMouseDown={(event) => event.stopPropagation()}
              onClick={handleToggleSaved}
              disabled={!onToggleSaved || isSavePending}
              title={isSaved ? "Unsave location" : "Save location"}
              className={cn(
                "inline-flex h-[22px] items-center gap-1 rounded-md px-1.5 text-[10px] font-medium leading-none transition-colors",
                isSaved
                  ? "text-emerald-700 hover:bg-emerald-50"
                  : "text-slate-400 hover:bg-slate-100 hover:text-slate-600",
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
  );
}
