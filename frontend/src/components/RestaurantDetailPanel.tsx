"use client";

import type { PlanTier } from "@/lib/plan-limits";
import { memo, useCallback, useState, useMemo, useEffect, useRef } from "react";
import { homeLead } from "@/lib/home-based-lead";
import { Restaurant, type ContactEnrichmentResult } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  mergeUserContactEnrichment,
  normalizeEnrichmentName,
  type UserContactEnrichment,
} from "@/lib/contact-enrichment-access";
import { PipelineStage } from "@/types/pipeline";
import { collectAllPeople } from "./detail-panel/helpers";
import CrmExportButton from "@/components/integrations/CrmExportButton";
import { DetailPanelHeader } from "./detail-panel/DetailPanelHeader";
import { AiAnalysisSection } from "./detail-panel/AiAnalysisSection";
import { RestaurantTimeline } from "./RestaurantTimeline";
import { DetailPanelContacts } from "./detail-panel/DetailPanelContacts";
import { EvidenceFeed } from "./detail-panel/EvidenceFeed";
import { LeadPhotoHero } from "./detail-panel/LeadPhotoHero";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { X } from "lucide-react";

interface RestaurantDetailPanelProps {
  restaurant: Restaurant | null;
  salesforceEligible?: boolean;
  crmEligible?: boolean;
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
  contactEnrichmentTier?: PlanTier | null;
}

// Session cache of stored contact enrichments keyed by `${userId}:${restaurantId}`
// so toggling between leads doesn't re-fetch `/api/pdl/enrich/stored`.
const storedEnrichmentsCache = new Map<string, Map<string, UserContactEnrichment>>();

export const RestaurantDetailPanel = memo(function RestaurantDetailPanel({
  restaurant,
  salesforceEligible = false,
  crmEligible = salesforceEligible,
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

  const [userContactEnrichments, setUserContactEnrichments] = useState<
    Map<string, UserContactEnrichment>
  >(new Map());

  const allPeople = useMemo(
    () => (restaurant ? collectAllPeople(restaurant) : []),
    [restaurant]
  );

  // Fetch the contacts this user already unlocked on this restaurant.
  // Skip when the lead has no people (no unlock can exist), and reuse cached
  // results when re-opening a previously viewed lead in the same session.
  const restaurantId = restaurant ? String(restaurant.id) : null;
  const hasPeople = allPeople.length > 0;
  const activeCacheKeyRef = useRef<string | null>(null);
  const activeRestaurantIdRef = useRef<string | null>(restaurantId);
  activeRestaurantIdRef.current = restaurantId;

  useEffect(() => {
    setUserContactEnrichments(new Map());
  }, [restaurantId]);

  useEffect(() => {
    activeCacheKeyRef.current = null;

    if (!restaurantId || !isOpen || !hasPeople) {
      setUserContactEnrichments(new Map());

      return;
    }

    const supabase = getSupabaseClient();

    if (!supabase) {
      setUserContactEnrichments(new Map());

      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const session = (await supabase.auth.getSession()).data.session;
        const token = session?.access_token;
        const userId = session?.user?.id;

        if (!token || !userId || cancelled) return;

        const cacheKey = `${userId}:${restaurantId}`;
        activeCacheKeyRef.current = cacheKey;
        const cached = storedEnrichmentsCache.get(cacheKey);

        if (cached) {
          setUserContactEnrichments(cached);

          return;
        }

        const response = await fetch(
          `/api/pdl/enrich/stored?restaurantId=${encodeURIComponent(restaurantId)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const { enrichments } = (await response.json()) as {
          enrichments?: UserContactEnrichment[];
        };

        if (cancelled) return;

        setUserContactEnrichments((prev) => {
          const next = new Map(prev);

          for (const row of enrichments || []) {
            const key = normalizeEnrichmentName(row.person_name);

            if (key) next.set(key, row);
          }

          storedEnrichmentsCache.set(cacheKey, next);

          return next;
        });
      } catch (error) {
        if (cancelled) return;
        console.warn(
          "Failed to load user contact enrichments:",
          error instanceof Error ? error.message : error
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [restaurantId, isOpen, hasPeople]);

  const handleEnrichmentResult = useCallback(
    (personName: string, result: ContactEnrichmentResult) => {
      if (activeRestaurantIdRef.current !== restaurantId) return;

      setUserContactEnrichments((prev) => {
        const next = mergeUserContactEnrichment(prev, personName, result);

        if (activeCacheKeyRef.current) {
          storedEnrichmentsCache.set(activeCacheKeyRef.current, next);
        }

        return next;
      });
    },
    [restaurantId]
  );

  const handleLookupComplete = useCallback(
    (count: number) => {
      if (activeCacheKeyRef.current) {
        storedEnrichmentsCache.delete(activeCacheKeyRef.current);
      }

      onLookupComplete?.(count);
    },
    [onLookupComplete]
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
        data-analytics-surface="lead_detail"
        data-testid="lead-detail-panel"
        data-analytics-lead-id={String(restaurant.id)}
        // Don't auto-close when the user clicks the map or lead list behind
        // the panel — those clicks are meant to interact with the map, not
        // dismiss the panel. The X button is still wired up to onClose.
        onInteractOutside={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        className="left-2 right-2 top-2 bottom-2 flex w-auto max-w-none flex-col overflow-hidden rounded-xl border border-gray-200 bg-white p-0 shadow-2xl md:left-auto md:right-4 md:top-4 md:bottom-4 md:w-full md:max-w-md md:rounded-2xl"
      >
        {/* Radix requires a DialogTitle and Description for screen readers;
            the visual equivalents live in DetailPanelHeader, so these are
            visually hidden. Also silences the two console warnings that fired
            on every lead open. */}
        <SheetTitle className="sr-only">
          {restaurant.dba_name ||
            restaurant.restaurant_name ||
            restaurant.llc_name ||
            "Lead details"}
        </SheetTitle>
        <SheetDescription className="sr-only">
          {homeLead(restaurant)?.locationLine ||
            [restaurant.address, restaurant.city, restaurant.state]
              .filter(Boolean)
              .join(", ") ||
            "Lead detail panel"}
        </SheetDescription>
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
          extraAction={isOpen ? <CrmExportButton eligible={crmEligible} key={String(restaurant.id)} leadId={String(restaurant.id)} leadKind={restaurant.lead_kind ?? null} inline /> : undefined}
        />

        <ScrollArea
          ref={scrollRef}
          className="flex-1 overflow-x-hidden pb-3"
        >
          <div className="space-y-3">
            <AiAnalysisSection restaurant={restaurant} />

            <DetailPanelContacts
              key={String(restaurant.id)}
              restaurant={restaurant}
              allPeople={allPeople}
              lookupLimitReached={lookupLimitReached}
              onLookupComplete={handleLookupComplete}
              onEnrichmentResult={handleEnrichmentResult}
              userContactEnrichments={userContactEnrichments}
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
});
