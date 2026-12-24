"use client";

import { contactRolePresentation } from "@/lib/contact-presentation";
import { selectLeadPhone } from "@/lib/lead-phone-selection";

import { Restaurant, RestaurantAPI } from "@/lib/api";
import { homeLead } from "@/lib/home-based-lead";
import { isRetailDisplay } from "@/lib/lead-kind";
import { operatorLabel, retailSubcategory, retailSubcategoryLabel } from "@/lib/retail-subcategory";
import {
  normalizeOutreachEmails,
  normalizePhoneNumberText,
} from "@/lib/restaurant-contacts";
import {
  collectNormalizedPersonContacts,
  type NormalizedPersonContact,
} from "@/lib/person-contacts";
import { getSupabaseClient } from "@/lib/supabase-client";
import { cn } from "@/lib/utils";
import { officialFilingLabel } from "@/lib/official-filing-sort";
import { calculateSignalStrength, type SignalSource } from "@/lib/signal-strength";
import {
  getRestaurantOperationalStatusPill,
} from "@/lib/opening-estimate";
import {
  getLeadStatusTone,
  LEAD_STATUS_CARD_ACCENTS,
} from "@/lib/lead-status-style";
import { PipelineStage } from "@/types/pipeline";
import { PipelineStageBadge } from "./PipelineStageBadge";
import { hasVisibleLeadStageBadges, LeadStageBadgeRow } from "./LeadStageBadge";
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
import { memo, useState, useMemo, useEffect, type MouseEvent } from "react";

interface RestaurantCardCompactProps {
  restaurant: Restaurant;
  showFilingDate?: boolean;
  isSelected?: boolean;
  isSaved?: boolean;
  isSavePending?: boolean;
  onClick?: () => void;
  onSelect?: (restaurant: Restaurant) => void;
  onToggleSaved?: (restaurant: Restaurant) => void;
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
  className?: string;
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
    emails: restaurant.emails,
    phone_numbers: restaurant.phone_numbers,
    evidence: restaurant.evidence,
  });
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

    if (
      !key ||
      GENERIC_PERSON_ROLE_LABELS.has(key) ||
      seen.has(key) ||
      /^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(trimmed)
    ) {
      continue;
    }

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
  // Core business signals first, then web presence signals. The contact row
  // already shows the phone, so it gets no icon here.
  const signalOrder = ['caSos', 'buildingPermit', 'cubEntitlement', 'abcLicense', 'healthInspection', 'instagram', 'yelp', 'website', 'facebook'];

  // Signal configuration matching landing page MapSignalCard
  // For image icons, we use CSS filter to apply amber tint when present
  const signalIconConfig: Record<string, { icon?: React.ComponentType<{ className?: string }>; iconSrc?: string; amberFilter?: boolean; emoji?: string }> = {
    caSos: { icon: Building2 },
    abcLicense: { icon: Wine },
    healthInspection: { icon: ClipboardCheck },
    buildingPermit: { iconSrc: "/icons/tools-icon.png", amberFilter: true },
    cubEntitlement: { icon: Gavel },
    instagram: { iconSrc: "/icons/Instagram_icon.webp" },
    yelp: { iconSrc: "/icons/yelp_icon.svg" },
    website: { emoji: "🌐" },
    facebook: { emoji: "f" },
  };

  // Sort signals by chronological order, only include present signals
  const orderedSignals = signalOrder.flatMap((id) => {
    const signal = signals.find(s => s.id === id);

    return signal?.present === true ? [signal] : [];
  });

  if (orderedSignals.length === 0) return null;

  return (
    <span className="flex shrink-0 items-center gap-1">
      {/* Signal icons in chronological order: SOS → Permits → ABC → Health → Instagram → Yelp → Website → Facebook */}
      {orderedSignals.map((signal) => {
        const config = signalIconConfig[signal.id];

        if (!config) return null;

        // Evidence icons stay neutral — card color is reserved for timing.
        const statusColor = "text-gray-500";

        return (
          <span
            key={signal.id}
            role="img"
            aria-label={signal.name}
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
                width={14}
                height={14}
                loading="lazy"
                decoding="async"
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
          </span>
        );
      })}
    </span>
  );
}

export const RestaurantCardCompact = memo(function RestaurantCardCompact({
  restaurant,
  showFilingDate = false,
  isSelected = false,
  isSaved = false,
  isSavePending = false,
  onClick,
  onSelect,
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

  const derived = useMemo(() => {
    const signalBreakdown = calculateSignalStrength(restaurant);
    const peopleContacts = getNormalizedPeople(restaurant);
    const phoneSnapshot = selectLeadPhone(restaurant, peopleContacts);
    const phone = phoneSnapshot.phone;
    const phoneDisplay = formatPhoneForDisplay(phone) || phone;
    const personContact = getPersonContactSnapshot(peopleContacts);
    const restaurantEmails = normalizeOutreachEmails(restaurant.emails);

    const fallbackEmail =
      restaurantEmails.find((email) => email.address?.trim())?.address?.trim() ??
      null;

    const displayName = getDisplayName(restaurant);
    const statusPill = getRestaurantOperationalStatusPill(restaurant);
    const leadStatusTone = getLeadStatusTone(restaurant, statusPill.status);
    const leadStatusAccent = LEAD_STATUS_CARD_ACCENTS[leadStatusTone];
    const home = homeLead(restaurant);
    const truncatedAddress = home?.locationLine ?? truncateAddress(restaurant.address, restaurant);
    const homeBasedBusiness = !home && isHomeBased(restaurant);
    const leadAnalysis = restaurant.lead_analysis_json ?? null;

    const cuisineLabel =
      leadAnalysis?.establishment_type_label?.trim() ||
      (restaurant.restaurant_type && restaurant.restaurant_type !== "unknown"
        ? restaurant.restaurant_type
        : null) ||
      (isRetailDisplay(restaurant) ? "Retail" : null);

    const metaLine = [shortenLabel(cuisineLabel, 24), truncatedAddress]
      .filter(Boolean)
      .join(" · ");

    const metaTitle = [
      cuisineLabel,
      home?.locationLine ||
        restaurant.address ||
        (homeBasedBusiness ? "Mobile / Home-Based" : "Address pending"),
    ]
      .filter(Boolean)
      .join(" · ");

    // Home labels come first: only three tags fit, and these say why there is no street.
    const tags: Array<{ label: string; title: string; tone?: "retail" }> =
      home?.labels.map((label) => ({ label, title: label })) ?? [];

    if (isRetailDisplay(restaurant)) {
      const category = retailSubcategoryLabel(retailSubcategory(restaurant));
      tags.push({
        label: category ?? "Retail",
        title: category ? `Retail · ${category}` : "Retail lead",
        tone: "retail",
      });
      const operator = operatorLabel(restaurant);

      if (operator) tags.push({ label: operator, title: `Operator: ${operator}` });
    }

    if (restaurant.has_alcohol_license) {
      tags.push({ label: "Alcohol", title: "Alcohol" });
    }

    if (homeBasedBusiness) {
      tags.push({ label: "Home-based", title: "Home-based" });
    }

    const fitTags = tags.slice(0, 3).map((tag) => ({
      ...tag,
      label: tag.label.length > 18 ? `${tag.label.slice(0, 17)}…` : tag.label,
    }));

    return {
      phoneDisplay,
      personContact,
      fallbackEmail,
      displayName,
      statusPill,
      leadStatusTone,
      leadStatusAccent,
      metaLine,
      metaTitle,
      fitTags,
      signals: signalBreakdown.signals,
    };
  }, [restaurant]);

  const {
    phoneDisplay,
    personContact,
    fallbackEmail,
    displayName,
    statusPill,
    leadStatusTone,
    leadStatusAccent,
    metaLine,
    metaTitle,
    fitTags,
    signals,
  } = derived;

  const statusBadgeTooltip = statusPill.tooltip;
  const hasChips = fitTags.length > 0 || hasVisibleLeadStageBadges(restaurant.display_badges);

  const StatusBadgeIcon =
    statusPill.status === "operational" ||
    statusPill.status === "confirmed_open" ||
    statusPill.status === "established"
      ? CheckCircle2
      : Clock;

  const handlePipelineChange = async (newStage: PipelineStage) => {
    if (isUpdating) return;
    const previousStage = localStage;
    setLocalStage(newStage);

    // When a parent handler (`onPipelineChange`) owns persistence + optimistic
    // state (e.g. RestaurantLayout), delegate to it so we never fire a duplicate
    // PATCH /api/restaurants/[id]/pipeline request.
    if (onPipelineChange) {
      onPipelineChange(restaurant, newStage);

      return;
    }

    setIsUpdating(true);

    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };

      const api = new RestaurantAPI();
      await api.updatePipelineStage(restaurant.id, newStage, session?.access_token);
    } catch (error) {
      console.error("Failed to update pipeline stage:", error);
      setLocalStage(previousStage);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCardClick = () => {
    if (onSelect) {
      onSelect(restaurant);
    } else {
      onClick?.();
    }
  };

  const handleToggleSaved = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();

    if (isSavePending) return;
    onToggleSaved?.(restaurant);
  };

  const saveButtonLabel = isSaved ? "Saved" : "Save";

  const statusTextClass = {
    detected: "text-amber-700",
    pre_open: "text-emerald-700",
    newly_operational: "text-sky-700",
    established: "text-indigo-700",
    hold: "text-amber-800",
    dead: "text-rose-700",
    not_restaurant: "text-slate-600",
    neutral: "text-slate-500",
  }[leadStatusTone];

  return (
    <div
      onClick={handleCardClick}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); handleCardClick(); } }}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      data-testid="lead-list-item"
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-white shadow-surface transition-[border-color,background-color] duration-fast ease-standard cursor-pointer active:scale-[0.995] motion-reduce:transform-none",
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
      <div className="px-3.5 py-3">
        {/* Row 1: Name + operational status */}
        <div className="flex items-baseline justify-between gap-3">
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
                  statusTextClass
                )}
              >
                <StatusBadgeIcon className="h-3 w-3" />
                {statusPill.label}
              </span>
            </TooltipTrigger>
            {statusBadgeTooltip && (
              <TooltipContent side="bottom" className="text-[10px] max-w-xs">
                {statusBadgeTooltip}
              </TooltipContent>
            )}
          </Tooltip>
        </div>

        {/* Row 2: type · address, then evidence icons (the icons never truncate) */}
        <div className="mt-1 flex min-w-0 items-center gap-2 text-xs text-gray-500">
          <span className="truncate" title={metaTitle}>
            {metaLine}
          </span>
          <SignalIconsCompact signals={signals} />
        </div>

        {showFilingDate && (
          <p className="mt-1 text-[11px] tabular-nums text-gray-600">
            {officialFilingLabel(restaurant.latest_official_filing_date)}
          </p>
        )}

        {/* Row 2b: computed signal chips (coverage + up to 3 signals) and fit tags */}
        {hasChips && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <LeadStageBadgeRow
              badges={restaurant.display_badges}
              maxSignals={3}
              className="contents"
            />
            {fitTags.map((tag) => (
              <Badge
                key={tag.title}
                variant="outline"
                title={tag.title}
                className={cn(
                  "h-[18px] px-1.5 py-0 text-[10px] font-normal",
                  tag.tone === "retail"
                    ? "border-violet-200 bg-violet-50 text-violet-700"
                    : "border-gray-200 bg-gray-50 text-gray-600"
                )}
              >
                {tag.label}
              </Badge>
            ))}
          </div>
        )}

        {/* Row 3: contact (present or honestly absent) + workflow actions */}
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {phoneDisplay ? (
              <>
                <Phone className="h-3.5 w-3.5 shrink-0 text-gray-500" />
                <span
                  className="truncate text-[12.5px] font-medium text-gray-900"
                  title={phoneDisplay}
                >
                  {phoneDisplay}
                </span>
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
                  <span
                    className="max-w-[40%] shrink truncate text-[10.5px] font-medium text-gray-400"
                    title={personContact.roleText}
                  >
                    {personContact.roleText}
                  </span>
                )}
              </>
            ) : fallbackEmail ? (
              <>
                <Mail className="h-3.5 w-3.5 shrink-0 text-gray-500" />
                <span
                  className="truncate text-[12.5px] font-medium text-gray-900"
                  title={fallbackEmail}
                >
                  {fallbackEmail}
                </span>
              </>
            ) : (
              <span className="truncate text-xs text-gray-500">No contact yet</span>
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
                "inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[10px] font-medium leading-none transition-colors",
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
});
