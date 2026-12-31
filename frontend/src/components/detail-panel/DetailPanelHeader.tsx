"use client";

import { openingWindowLabel } from "@/lib/opening-window-label";
import { timingPresentation } from "@/lib/timing-presentation";
import { memo, useState, type ReactNode } from "react";
import { Restaurant, RestaurantAPI } from "@/lib/api";
import { homeLead } from "@/lib/home-based-lead";
import { leadFreshness } from "@/lib/lead-freshness";
import { isRetailDisplay } from "@/lib/lead-kind";
import { getSupabaseClient } from "@/lib/supabase-client";
import { PipelineStage } from "@/types/pipeline";
import { cn } from "@/lib/utils";
import {
  extractStreetAddress,
  getGoogleMapsUrl,
  hasStreetAddress,
} from "@/lib/location-quality";
import {
  getRestaurantOperationalStatusPill,
  OPENING_PILL_STYLES,
} from "@/lib/opening-estimate";
import { PipelineStageBadge } from "../PipelineStageBadge";
import { Badge } from "../ui/badge";
import { Tooltip, TooltipTrigger, TooltipContent } from "../ui/tooltip";
import { formatDate, getDisplayName } from "./helpers";
import { retailCategoryOf } from "./retailCategory";
import { operatorLabel, retailSubcategory, retailSubcategoryLabel } from "@/lib/retail-subcategory";
import {
  MapPin,
  Copy,
  Check,
  X,
  Landmark,
  Loader2,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Store,
} from "lucide-react";

interface DetailPanelHeaderProps {
  restaurant: Restaurant;
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
  isSaved: boolean;
  isSavePending: boolean;
  onToggleSaved?: (restaurant: Restaurant) => void;
  isHydrating: boolean;
  hydrationError: string | null;
  onRetryHydration?: () => void;
  hasPhotoHero?: boolean;
  extraAction?: ReactNode;
}

function getZoningMeta(restaurant: Restaurant): {
  label: string;
  tone: string;
  title?: string;
} | null {
  // land_use v2 (unified verdict from building footprint + assessor +
  // parcel zoning + general plan) wins over the legacy GPLU-only shape.
  const landUse = restaurant.address_details?.land_use;

  if (landUse?.verdict && landUse.verdict.site_kind !== "unknown") {
    const v = landUse.verdict;
    const sig = landUse.signals ?? {};
    const parts: string[] = [];

    if (sig.structure?.occ_cls) parts.push(`Building: ${sig.structure.prim_occ || sig.structure.occ_cls}`);

    if (sig.assessor?.use_description) parts.push(`Assessor: ${sig.assessor.use_description}`);

    if (sig.parcel_zoning?.zone_code) parts.push(`Zoned ${sig.parcel_zoning.zone_code}${sig.parcel_zoning.zone_description ? ` (${sig.parcel_zoning.zone_description})` : ""}`);

    if (sig.general_plan?.ucd_description) parts.push(`Plan: ${sig.general_plan.ucd_description}`);
    const title = parts.join(" · ") || undefined;

    if (v.residential_conflict) {
      return {
        label: "Residential address — venue TBD",
        title,
        tone: "border-amber-200 bg-amber-50 text-amber-700",
      };
    }

    const kindLabel: Record<string, string> = {
      commercial: "Commercial site",
      mixed: "Mixed-use site",
      industrial: "Industrial site",
      other: "Non-commercial site",
    };

    const label = kindLabel[v.site_kind];

    if (!label) return null;

    return {
      label,
      title,
      tone:
        v.site_kind === "commercial"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : v.site_kind === "mixed"
            ? "border-slate-200 bg-slate-50 text-slate-600"
            : "border-amber-200 bg-amber-50 text-amber-700",
    };
  }

  const zoning = restaurant.address_details?.zoning;

  if (!zoning || zoning.error) return null;

  const rawClass = (zoning.classification || "").toLowerCase();
  const baseClass = rawClass.split(":")[0];
  const isResidential = zoning.is_residential === true || baseClass === "residential";
  const nonCommercial = new Set(["manufacturing", "industrial", "agriculture"]);

  // Plain-English labels keyed off the canonical classification values
  // observed in the DB. Skip the chip entirely for unknown/other since
  // those carry no useful signal.
  const labelMap: Record<string, string> = {
    commercial: "Commercial zoning",
    residential: "Residential zoning",
    mixed_use: "Mixed-use zoning",
    industrial: "Industrial zoning",
    manufacturing: "Manufacturing zoning",
    agriculture: "Agricultural zoning",
    non_commercial: "Non-commercial zoning",
  };

  const label = isResidential ? labelMap.residential : labelMap[baseClass];

  if (!label) return null;

  return {
    label,
    tone:
      isResidential || nonCommercial.has(baseClass)
        ? "border-amber-200 bg-amber-50 text-amber-700"
        : baseClass === "mixed_use"
          ? "border-slate-200 bg-slate-50 text-slate-600"
          : "border-emerald-200 bg-emerald-50 text-emerald-700",
  };
}

export const DetailPanelHeader = memo(function DetailPanelHeader({
  restaurant,
  onPipelineChange,
  isSaved,
  isSavePending,
  onToggleSaved,
  isHydrating,
  hydrationError,
  onRetryHydration,
  hasPhotoHero = false,
  extraAction,
}: DetailPanelHeaderProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);

  const displayName = getDisplayName(restaurant);

  const isPermanentlyClosed =
    restaurant.estimated_opening_start === "PERMANENTLY_CLOSED" ||
    restaurant.opening_estimate_method === "permanently_closed";

  const evidence = restaurant.evidence as any;
  const gmaps = evidence?.google_maps;

  const mapsUrl = getGoogleMapsUrl(
    gmaps,
    gmaps?.name || restaurant.restaurant_name || ""
  );

  const hasMappableAddress = hasStreetAddress(
    restaurant.address,
    restaurant.city,
    restaurant.state,
    restaurant.zip_code
  );

  const home = homeLead(restaurant);

  const addressSearchUrl = hasMappableAddress && restaurant.address
    ? `https://maps.google.com/?q=${encodeURIComponent(restaurant.address)}`
    : null;

  const mapsLink = mapsUrl ?? addressSearchUrl;
  const homeBasedBusiness = !home && (restaurant.zip_code || "").includes(",");

  const streetAddress = hasMappableAddress
    ? extractStreetAddress(
        restaurant.address,
        restaurant.city,
        restaurant.state,
        restaurant.zip_code
      )
    : null;

  const cityLine = [restaurant.city, restaurant.state].filter(Boolean).join(", ");
  const locationLine = [cityLine, restaurant.zip_code].filter(Boolean).join(" ");
  const zoningMeta = getZoningMeta(restaurant);

  const timing = timingPresentation(restaurant);
  const freshAt = leadFreshness(restaurant);

  const openingTimingText = (() => {
    if (isPermanentlyClosed) return null;

    if (timing.openDay) return `${timing.openDay.label} ${timing.openDay.date}`;

    const window = openingWindowLabel(timing.start, timing.end);

    return window ? `${timing.label}: ${window}` : null;
  })();

  const openingPill = getRestaurantOperationalStatusPill(restaurant);
  const showOpeningPill = !isPermanentlyClosed && openingPill.status !== "other";

  const OpeningPillIcon =
    openingPill.status === "operational" ||
    openingPill.status === "confirmed_open" ||
    openingPill.status === "established"
      ? CheckCircle2
      : Clock;

  const handlePipelineChange = async (newStage: PipelineStage) => {
    if (isUpdating) return;

    if (onPipelineChange) {
      onPipelineChange(restaurant, newStage);

      return;
    }

    setIsUpdating(true);

    try {
      const supabase = getSupabaseClient();

      const {
        data: { session },
      } = (await supabase?.auth.getSession()) ?? {
        data: { session: null },
      };

      const api = new RestaurantAPI();
      await api.updatePipelineStage(
        restaurant.id,
        newStage,
        session?.access_token
      );
    } catch (error) {
      console.error("Failed to update pipeline stage:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyAddress = async () => {
    if (!restaurant.address) return;

    try {
      await navigator.clipboard.writeText(restaurant.address);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    } catch (error) {
      console.error("Failed to copy address:", error);
    }
  };

  const saveButtonLabel = isSaved ? "Saved" : "Save";
  const RetailIcon = (isRetailDisplay(restaurant) ? retailCategoryOf(restaurant)?.icon : null) ?? Store;

  // One retail chip: the Toast subcategory (else the coarse category) and the operator scale.
  const retailChipText = isRetailDisplay(restaurant)
    ? [retailSubcategoryLabel(retailSubcategory(restaurant)), operatorLabel(restaurant)]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <div
      className={cn(
        "z-10 border-b border-gray-100 bg-white px-3.5 md:px-5",
        !hasPhotoHero && "pt-3.5 pb-1.5 pr-10 md:pr-10"
      )}
    >
      {/* Row 1: Name left, last-updated right. The opening estimate moved into
          the status pill below so the window reads next to the stage that
          produced it instead of as a second, competing pill up here. */}
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <h2
            className="line-clamp-2 min-w-0 break-words text-base font-semibold leading-tight text-gray-900 md:text-[16px]"
            title={displayName}
          >
            {displayName}
          </h2>
          {isRetailDisplay(restaurant) && (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-violet-700"
              title={`Retail · ${retailChipText}`}
            >
              <RetailIcon className="h-3 w-3" aria-hidden />
              {retailChipText}
            </span>
          )}
          {home?.labels.map((label) => (
            <span
              key={label}
              className="inline-flex shrink-0 items-center rounded-full border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-medium leading-none text-gray-600"
            >
              {label}
            </span>
          ))}
        </div>
        {freshAt && (
          <span className="flex-shrink-0 whitespace-nowrap text-right text-[10px] font-medium leading-none text-gray-400">
            Updated {formatDate(freshAt)}
          </span>
        )}
      </div>

      {/* Permanently closed banner */}
      {isPermanentlyClosed && (
        <div className="mb-1.5 flex items-center gap-1.5">
          <Badge variant="destructive" className="gap-1 rounded-full bg-red-100 text-red-700 border-red-200 hover:bg-red-100">
            <X className="w-3 h-3" />
            Permanently Closed
          </Badge>
        </div>
      )}

      {/* Row 2: Address */}
      {home ? (
        <div className="mb-1.5 flex items-center gap-1.5 text-xs leading-tight">
          <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-gray-400" />
          <span className="font-semibold text-gray-900">{home.locationLine}</span>
        </div>
      ) : homeBasedBusiness ? (
        <div className="mb-1.5 flex items-center gap-1.5 text-xs leading-tight text-orange-700">
          <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="font-medium">Mobile / Home-Based</span>
          {restaurant.city && (
            <span className="text-orange-600">
              &middot; Serves {restaurant.city} area
            </span>
          )}
        </div>
      ) : restaurant.address ? (
        <div className="mb-1.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyAddress}
            aria-label={copiedAddress ? "Address copied" : "Copy address"}
            title={copiedAddress ? "Copied" : "Click to copy address"}
            className="group flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-transparent px-1.5 py-1 -mx-1.5 -my-1 text-left transition-colors hover:border-gray-200 hover:bg-gray-50"
          >
            <MapPin className="h-3.5 w-3.5 flex-shrink-0 text-gray-400" />
            <span
              className="min-w-0 flex-1 truncate text-xs font-semibold leading-tight text-gray-900"
              title={restaurant.address}
            >
              {streetAddress}
              {locationLine && (
                <span className="ml-1.5 font-normal text-gray-500">
                  {locationLine}
                </span>
              )}
            </span>
            {copiedAddress ? (
              <span className="inline-flex flex-shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                <Check className="h-2.5 w-2.5" />
                Copied
              </span>
            ) : (
              <Copy className="h-3 w-3 flex-shrink-0 text-gray-300 opacity-0 transition-opacity group-hover:opacity-100" />
            )}
          </button>
          {zoningMeta && (
            <span
              title={zoningMeta.title}
              className={cn(
                "inline-flex flex-shrink-0 items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-none",
                zoningMeta.tone
              )}
            >
              <Landmark className="h-2.5 w-2.5 flex-shrink-0" />
              {zoningMeta.label}
            </span>
          )}
          {mapsLink && (
            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-shrink-0 rounded p-1 transition-colors hover:bg-gray-100"
              aria-label="Open in Google Maps"
            >
              <img
                src="/google-maps-icon.png"
                alt="Google Maps"
                width={16}
                height={16}
                loading="lazy"
                decoding="async"
                className="w-4 h-4 object-contain"
              />
            </a>
          )}
        </div>
      ) : (
        <p className="text-xs text-gray-400 mb-1.5">Address pending</p>
      )}

      {/* Row 4: Status left, actions right */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex min-w-0 flex-1 basis-28 items-center gap-1.5">
          {showOpeningPill && (
            <Tooltip>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "inline-flex h-6 min-w-0 cursor-default items-center gap-1 rounded-md border border-transparent px-2 text-[11px] font-medium",
                    OPENING_PILL_STYLES[openingPill.status]
                  )}
                >
                  <OpeningPillIcon className="h-3 w-3 flex-shrink-0" />
                  <span className="truncate">
                    {openingPill.label}
                    {openingTimingText && (
                      <span className="font-normal opacity-80">
                        {" · "}
                        {openingTimingText}
                      </span>
                    )}
                  </span>
                </div>
              </TooltipTrigger>
              {openingPill.tooltip && (
                <TooltipContent side="bottom" className="text-xs max-w-xs">
                  {openingPill.tooltip}
                </TooltipContent>
              )}
            </Tooltip>
          )}
        </div>

        <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (isSavePending) return;
              onToggleSaved?.(restaurant);
            }}
            disabled={!onToggleSaved || isSavePending}
            aria-label={isSaved ? "Unsave location" : "Save location"}
            aria-pressed={isSaved}
            className={cn(
              "inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-[11px] font-medium transition-colors duration-200",
              isSaved
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50",
              (!onToggleSaved || isSavePending) &&
                "cursor-not-allowed opacity-70",
              "active:scale-95"
            )}
          >
            {isSavePending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isSaved ? (
              <BookmarkCheck className="h-3.5 w-3.5 text-emerald-600 transition-transform duration-200" />
            ) : (
              <Bookmark className="h-3.5 w-3.5 transition-transform duration-200 group-hover:scale-110" />
            )}
            <span>{saveButtonLabel}</span>
          </button>

          {extraAction}

          <PipelineStageBadge
            stage={restaurant.pipeline_stage}
            onChange={handlePipelineChange}
            disabled={isUpdating}
            size="sm"
            controlClassName="h-6 border px-2 py-0 text-[11px] shadow-none"
          />
        </div>
      </div>

      {/* Hydration indicator */}
      {isHydrating && (
        <div className="mt-2 inline-flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading latest evidence...
        </div>
      )}

      {!isHydrating && hydrationError && (
        <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
          <p>{hydrationError}</p>
          {onRetryHydration && (
            <button
              type="button"
              onClick={onRetryHydration}
              className="mt-1 font-semibold text-amber-900 underline underline-offset-2"
            >
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
});
