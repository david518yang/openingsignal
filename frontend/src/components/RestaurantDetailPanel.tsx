"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Restaurant } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import { calculateSignalStrength } from "@/lib/signal-strength";
import { PipelineStage } from "@/types/pipeline";
import { cn } from "@/lib/utils";
import { collectAllPeople } from "./detail-panel/helpers";
import { DetailPanelHeader } from "./detail-panel/DetailPanelHeader";
import { AiAnalysisSection } from "./detail-panel/AiAnalysisSection";
import { RestaurantTimeline } from "./RestaurantTimeline";
import { DetailPanelContacts } from "./detail-panel/DetailPanelContacts";
import { EvidenceFeed } from "./detail-panel/EvidenceFeed";

interface RestaurantDetailPanelProps {
  restaurant: Restaurant | null;
  isOpen: boolean;
  onClose: () => void;
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
  isSaved?: boolean;
  isSavePending?: boolean;
  onToggleSaved?: (restaurant: Restaurant) => void;
  isHydrating?: boolean;
  hydrationError?: string | null;
  onRetryHydration?: () => void;
  lookupLimitReached?: boolean;
  onLookupComplete?: (lookupCount: number) => void;
}

export function RestaurantDetailPanel({
  restaurant,
  isOpen,
  onClose,
  onPipelineChange,
  isSaved = false,
  isSavePending = false,
  onToggleSaved,
  isHydrating = false,
  hydrationError = null,
  onRetryHydration,
  lookupLimitReached,
  onLookupComplete,
}: RestaurantDetailPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [userEnrichedNames, setUserEnrichedNames] = useState<Set<string>>(new Set());

  // Fetch which contacts this user has enriched for this restaurant
  useEffect(() => {
    if (!restaurant) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    supabase
      .from("user_contact_enrichments")
      .select("person_name")
      .eq("restaurant_id", String(restaurant.id))
      .then(({ data }) => {
        setUserEnrichedNames(new Set((data || []).map((r: { person_name: string }) => r.person_name)));
      });
  }, [restaurant?.id]);

  const signalBreakdown = useMemo(
    () => (restaurant ? calculateSignalStrength(restaurant) : null),
    [restaurant]
  );

  const allPeople = useMemo(
    () => (restaurant ? collectAllPeople(restaurant) : []),
    [restaurant]
  );

  // Reset scroll position when restaurant changes
  useEffect(() => {
    if (restaurant && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [restaurant?.id]);

  // Close on escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!restaurant || !signalBreakdown) return null;

  return (
    <div
      className={cn(
        "fixed z-50 flex flex-col border border-gray-200 bg-white shadow-2xl transition-all duration-300 ease-out",
        "left-2 right-2 top-2 bottom-2 rounded-xl md:left-auto md:right-4 md:top-4 md:bottom-4 md:w-full md:max-w-md md:rounded-2xl",
        isOpen
          ? "translate-x-0 opacity-100"
          : "translate-x-full opacity-0 pointer-events-none"
      )}
    >
      {/* 1. Header (fixed, non-scrolling) */}
      <DetailPanelHeader
        restaurant={restaurant}
        signalBreakdown={signalBreakdown}
        onClose={onClose}
        onPipelineChange={onPipelineChange}
        isSaved={isSaved}
        isSavePending={isSavePending}
        onToggleSaved={onToggleSaved}
        isHydrating={isHydrating}
        hydrationError={hydrationError}
        onRetryHydration={onRetryHydration}
      />

      {/* Scrollable Content */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-hidden pb-3 space-y-4 pt-3"
      >
        {/* 2. AI Analysis */}
        <AiAnalysisSection restaurant={restaurant} />

        {/* 3. Timeline (always visible, prominent) */}
        <div className="px-3 md:px-4">
          <RestaurantTimeline restaurant={restaurant} />
        </div>

        {/* 4. Contacts (always visible if contacts exist) */}
        <DetailPanelContacts
          restaurant={restaurant}
          allPeople={allPeople}
          lookupLimitReached={lookupLimitReached}
          onLookupComplete={onLookupComplete}
          userEnrichedNames={userEnrichedNames}
        />

        {/* 5. Evidence Feed */}
        <EvidenceFeed restaurant={restaurant} />
      </div>
    </div>
  );
}
