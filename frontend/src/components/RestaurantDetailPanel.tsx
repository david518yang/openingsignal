"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { ContactEnrichmentResult, Restaurant } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  contactEnrichmentFromResult,
  normalizeEnrichmentName,
  type UserContactEnrichment,
} from "@/lib/contact-enrichment-access";
import { PipelineStage } from "@/types/pipeline";
import { collectAllPeople } from "./detail-panel/helpers";
import { DetailPanelHeader } from "./detail-panel/DetailPanelHeader";
import { AiAnalysisSection } from "./detail-panel/AiAnalysisSection";
import { RestaurantTimeline } from "./RestaurantTimeline";
import { DetailPanelContacts } from "./detail-panel/DetailPanelContacts";
import { EvidenceFeed } from "./detail-panel/EvidenceFeed";
import { LeadPhotoHero } from "./detail-panel/LeadPhotoHero";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { X } from "lucide-react";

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
  contactEnrichmentTier?: "basic" | "pro" | "team" | "trial" | "free" | null;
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
  contactEnrichmentTier,
}: RestaurantDetailPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [userEnrichedContacts, setUserEnrichedContacts] = useState<
    Map<string, UserContactEnrichment>
  >(new Map());

  // Fetch which contacts this user has enriched for this restaurant
  useEffect(() => {
    if (!restaurant || !isOpen) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    let cancelled = false;
    const buildMap = (rows: UserContactEnrichment[]) => {
      const next = new Map<string, UserContactEnrichment>();
      for (const row of rows || []) {
        const key = normalizeEnrichmentName(row.person_name);
        if (key) next.set(key, row);
      }
      return next;
    };

    supabase
      .from("user_contact_enrichments")
      .select(
        "person_name, phone, email, phone_type, carrier, carrier_type, sources, confidence, retrieved_at, verification_grade, provider_agreement, has_direct_contact"
      )
      .eq("restaurant_id", String(restaurant.id))
      .then(async ({ data, error }) => {
        if (cancelled) return;
        if (error) {
          // Older databases may not have the saved payload columns yet. The
          // name-only fallback still preserves legacy access when the lead row
          // already contains enriched contact data.
          const fallback = await supabase
            .from("user_contact_enrichments")
            .select("person_name")
            .eq("restaurant_id", String(restaurant.id));
          if (!cancelled) {
            setUserEnrichedContacts(buildMap((fallback.data || []) as UserContactEnrichment[]));
          }
          return;
        }
        setUserEnrichedContacts(buildMap((data || []) as UserContactEnrichment[]));
      });

    return () => {
      cancelled = true;
    };
  }, [restaurant?.id, isOpen]);

  const handleContactUnlocked = useCallback(
    (personName: string, result: ContactEnrichmentResult) => {
      const snapshot = contactEnrichmentFromResult(personName, result);
      const key = normalizeEnrichmentName(personName);
      if (!key || !snapshot.has_direct_contact) return;
      setUserEnrichedContacts((prev) => {
        const next = new Map(prev);
        next.set(key, snapshot);
        return next;
      });
    },
    []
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
  }, [restaurant]);

  if (!restaurant) return null;

  const hasPhotoHero = Boolean(
    restaurant.photos?.some((photo) => photo?.public_url)
  );

  return (
    // modal={false} keeps the rest of the page (map + lead list) interactive
    // while the panel is open — Radix's default modal behavior otherwise
    // applies pointer-events:none to all siblings and locks body scroll.
    <Sheet modal={false} open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        showOverlay={false}
        // Don't auto-close when the user clicks the map or lead list behind
        // the panel — those clicks are meant to interact with the map, not
        // dismiss the panel. The X button is still wired up to onClose.
        onInteractOutside={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        className="left-2 right-2 top-2 bottom-2 flex w-auto max-w-none flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-0 shadow-2xl md:left-auto md:right-4 md:top-4 md:bottom-4 md:w-full md:max-w-md md:rounded-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close detail panel"
          className="absolute right-2 top-2 z-30 inline-flex h-7 w-7 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
        >
          <X className="h-5 w-5" />
        </button>

        <LeadPhotoHero photos={restaurant.photos} />

        <DetailPanelHeader
          restaurant={restaurant}
          onPipelineChange={onPipelineChange}
          isSaved={isSaved}
          isSavePending={isSavePending}
          onToggleSaved={onToggleSaved}
          isHydrating={isHydrating}
          hydrationError={hydrationError}
          onRetryHydration={onRetryHydration}
          hasPhotoHero={hasPhotoHero}
        />

        <ScrollArea
          ref={scrollRef}
          className="flex-1 overflow-x-hidden pb-3"
        >
          <div className="space-y-3">
            <AiAnalysisSection restaurant={restaurant} />

            <DetailPanelContacts
              restaurant={restaurant}
              allPeople={allPeople}
              lookupLimitReached={lookupLimitReached}
              onLookupComplete={onLookupComplete}
              userEnrichedContacts={userEnrichedContacts}
              onContactUnlocked={handleContactUnlocked}
              contactEnrichmentTier={contactEnrichmentTier}
            />

            <div className="px-3 md:px-4">
              <RestaurantTimeline restaurant={restaurant} />
            </div>

            <EvidenceFeed restaurant={restaurant} />
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
