"use client";

import { useState } from "react";
import { Restaurant, RestaurantAPI } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import { PipelineStage } from "@/types/pipeline";
import { cn } from "@/lib/utils";
import {
  getRestaurantOpeningPill,
  OPENING_PILL_STYLES,
} from "@/lib/opening-estimate";
import { SignalStrengthIndicator } from "../SignalStrengthIndicator";
import { PipelineStageBadge } from "../PipelineStageBadge";
import { Badge } from "../ui/badge";
import { Tooltip, TooltipTrigger, TooltipContent } from "../ui/tooltip";
import { formatDate, formatMonthYear, getDisplayName } from "./helpers";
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
} from "lucide-react";

interface DetailPanelHeaderProps {
  restaurant: Restaurant;
  signalBreakdown: {
    overall: any;
    score: number;
    signals: any[];
  };
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
  isSaved: boolean;
  isSavePending: boolean;
  onToggleSaved?: (restaurant: Restaurant) => void;
  isHydrating: boolean;
  hydrationError: string | null;
  onRetryHydration?: () => void;
  hasPhotoHero?: boolean;
}

export function DetailPanelHeader({
  restaurant,
  signalBreakdown,
  onPipelineChange,
  isSaved,
  isSavePending,
  onToggleSaved,
  isHydrating,
  hydrationError,
  onRetryHydration,
  hasPhotoHero = false,
}: DetailPanelHeaderProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);

  const displayName = getDisplayName(restaurant);
  const isPermanentlyClosed =
    restaurant.estimated_opening_start === "PERMANENTLY_CLOSED" ||
    restaurant.opening_estimate_method === "permanently_closed";

  const evidence = restaurant.evidence as any;
  const gmaps = evidence?.google_maps;
  const placeId = gmaps?.place_id;
  const mapsUrl =
    gmaps?.google_maps_url ??
    (placeId
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(gmaps?.name || restaurant.restaurant_name || '')}&query_place_id=${placeId}`
      : null);
  const addressSearchUrl = restaurant.address
    ? `https://maps.google.com/?q=${encodeURIComponent(restaurant.address)}`
    : null;
  const mapsLink = mapsUrl ?? addressSearchUrl;
  const homeBasedBusiness = (restaurant.zip_code || "").includes(",");

  const openingEstimateDisplay = (() => {
    if (isPermanentlyClosed) return null;
    const start = formatMonthYear(restaurant.estimated_opening_start);
    const end = formatMonthYear(restaurant.estimated_opening_end);
    if (start && end && start !== end) return `${start} - ${end}`;
    return start || end || null;
  })();

  const openingPill = getRestaurantOpeningPill(restaurant);
  const showOpeningPill = !isPermanentlyClosed && openingPill.status !== "other";
  const OpeningPillIcon =
    openingPill.status === "operational" || openingPill.status === "confirmed_open"
      ? CheckCircle2
      : Clock;

  const handlePipelineChange = async (newStage: PipelineStage) => {
    if (isUpdating) return;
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
      onPipelineChange?.(restaurant, newStage);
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

  return (
    <div
      className={cn(
        "z-10 border-b border-gray-100 bg-white px-3 pb-2 pt-2.5 md:px-4",
        !hasPhotoHero && "pr-12 md:pr-12"
      )}
    >
      {/* Row 1: Name + Opening Estimate */}
      <div className="mb-1 flex items-start justify-between gap-2">
        <h2 className="min-w-0 flex-1 text-base font-semibold leading-tight text-gray-900 md:text-[17px]">
          {displayName}
        </h2>
        {openingEstimateDisplay && (
          <span className="mt-0.5 flex-shrink-0 whitespace-nowrap rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-[10px] font-medium text-gray-600">
            Est. {openingEstimateDisplay}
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

      {/* Row 2: Updated date */}
      {restaurant.updated_at && (
        <p className="mb-1 text-[10px] text-gray-400">
          Updated {formatDate(restaurant.updated_at)}
        </p>
      )}

      {/* Row 3: Address */}
      {homeBasedBusiness ? (
        <div className="mb-1.5 flex items-center gap-1.5 text-xs text-orange-700">
          <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
          <span className="font-medium">Mobile / Home-Based</span>
          {restaurant.city && (
            <span className="text-orange-600">
              &middot; Serves {restaurant.city} area
            </span>
          )}
        </div>
      ) : restaurant.address ? (
        <div className="mb-1.5 space-y-1">
          <div className="flex items-start gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-900">
                {(() => {
                  // Strip city/state/zip from address if they appear as a suffix
                  // to avoid duplicating them with the line below
                  const addr = restaurant.address;
                  const parts: string[] = [];
                  if (restaurant.city) parts.push(restaurant.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
                  if (restaurant.state) parts.push(restaurant.state.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
                  if (restaurant.zip_code) parts.push(restaurant.zip_code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
                  if (parts.length === 0) return addr;
                  const suffixPattern = new RegExp("[,\\s]+" + parts.join("[,\\s]+") + "\\s*$", "i");
                  const stripped = addr.replace(suffixPattern, "").trim();
                  return stripped || addr;
                })()}
              </p>
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <span>
                  {[restaurant.city, restaurant.state]
                    .filter(Boolean)
                    .join(", ")}
                  {restaurant.zip_code && ` ${restaurant.zip_code}`}
                </span>
                {/* Zoning badge inline */}
                {restaurant.address_details?.zoning &&
                  !restaurant.address_details.zoning.error && (() => {
                    const zoning = restaurant.address_details!.zoning!;
                    const rawClass = (zoning.classification || "").toLowerCase();
                    const baseClass = rawClass.split(":")[0];
                    const isResidential = zoning.is_residential === true || baseClass === "residential";
                    const nonCommercial = new Set([
                      "manufacturing",
                      "industrial",
                      "agriculture",
                      "non_commercial",
                    ]);
                    const ambiguous = new Set(["unknown", "other", "mixed_use"]);
                    const tone = isResidential || nonCommercial.has(baseClass)
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : ambiguous.has(baseClass)
                        ? "bg-gray-50 text-gray-600 border-gray-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200";
                    const labelMap: Record<string, string> = {
                      residential: "Residential",
                      commercial: "Commercial",
                      mixed_use: "Mixed Use",
                      industrial: "Industrial",
                      manufacturing: "Manufacturing",
                      agriculture: "Agriculture",
                      non_commercial: "Non-Commercial",
                      other: "Other",
                      unknown: "Unknown",
                    };
                    const label = isResidential
                      ? "Residential"
                      : labelMap[baseClass] ?? (baseClass
                          ? baseClass.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                          : "Unknown");
                    return (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium border",
                          tone
                        )}
                      >
                        <Landmark className="w-3 h-3 flex-shrink-0" />
                        {zoning.details?.code && (
                          <>{zoning.details.code} &middot;{" "}</>
                        )}
                        {label}
                      </span>
                    );
                  })()}
              </div>
            </div>
            {/* Compact icon buttons */}
            <div className="flex items-center gap-1 flex-shrink-0">
              {mapsLink && (
                <a
                  href={mapsLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 rounded hover:bg-gray-100 transition-colors"
                  aria-label="Open in Google Maps"
                >
                  <img
                    src="/google-maps-icon.png"
                    alt="Google Maps"
                    className="w-4 h-4 object-contain"
                  />
                </a>
              )}
              <button
                onClick={handleCopyAddress}
                className="p-1 rounded hover:bg-gray-100 transition-colors"
                aria-label={copiedAddress ? "Address copied" : "Copy address"}
              >
                {copiedAddress ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-gray-400" />
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-gray-400 mb-1.5">Address pending</p>
      )}

      {/* Row 4: Action bar */}
      <div className="-mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5">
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
            "inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border text-xs font-semibold transition-all duration-200",
            "flex-shrink-0",
            isSaved
              ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
              : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100",
            (!onToggleSaved || isSavePending) &&
              "cursor-not-allowed opacity-70",
            "active:scale-95"
          )}
        >
          {isSavePending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : isSaved ? (
            <BookmarkCheck className="w-3.5 h-3.5 text-emerald-600 transition-transform duration-200" />
          ) : (
            <Bookmark className="w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110" />
          )}
          <span>{saveButtonLabel}</span>
        </button>

        <div className="flex-shrink-0">
          <PipelineStageBadge
            stage={restaurant.pipeline_stage}
            onChange={handlePipelineChange}
            disabled={isUpdating}
            size="sm"
          />
        </div>

        <div className="flex-shrink-0">
          <SignalStrengthIndicator
            strength={signalBreakdown.overall}
            showLabel
            size="sm"
          />
        </div>

        {showOpeningPill && (
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  "inline-flex flex-shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium cursor-default",
                  OPENING_PILL_STYLES[openingPill.status]
                )}
              >
                <OpeningPillIcon className="w-2.5 h-2.5" />
                <span>{openingPill.label}</span>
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
}
