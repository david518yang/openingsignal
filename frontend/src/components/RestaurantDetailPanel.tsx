"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Restaurant } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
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
import { DetailPanelInstagram } from "./detail-panel/DetailPanelInstagram";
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
  contactEnrichmentTier?: "basic" | "pro" | "max" | "team" | "trial" | "admin" | "free" | null;
}

export function RestaurantDetailPanel({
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

  // Fetch which contacts this user has enriched for this restaurant.
  //
  // In production `user_contact_enrichments` is a per-user lookup log: its
  // only columns are id/user_id/restaurant_id/person_name/created_at. The
  // contact payload columns (phone, email, verification_grade, ...) were never
  // migrated, so selecting them 400s on every lead open. Select only what
  // exists and mirror the server's fallback semantics (see
  // getPriorContactAccess in api/pdl/enrich): a row means this user already
  // unlocked that person, so the contact values cached on the restaurant
  // payload may render for them.
  useEffect(() => {
    setUserContactEnrichments(new Map());
    if (!restaurant) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let cancelled = false;

    supabase
      .from("user_contact_enrichments")
      .select("person_name, created_at")
      .eq("restaurant_id", String(restaurant.id))
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          console.warn("Failed to load user contact enrichments:", error.message);
          setUserContactEnrichments(new Map());
          return;
        }

        const next = new Map<string, UserContactEnrichment>();
        for (const row of (data || []) as Array<{ person_name: string }>) {
          const key = normalizeEnrichmentName(row.person_name);
          if (key) {
            next.set(key, {
              person_name: row.person_name,
              has_direct_contact: true,
            });
          }
        }
        setUserContactEnrichments(next);
      });
    return () => {
      cancelled = true;
    };
  }, [restaurant]);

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
        data-analytics-surface="lead_detail"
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
          {[restaurant.address, restaurant.city, restaurant.state]
            .filter(Boolean)
            .join(", ") || "Lead detail panel"}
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
          extraAction={isOpen ? <CrmExportButton eligible={crmEligible} key={String(restaurant.id)} leadId={String(restaurant.id)} inline /> : undefined}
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
              onLookupComplete={onLookupComplete}
              userContactEnrichments={userContactEnrichments}
              contactEnrichmentTier={contactEnrichmentTier}
            />

            <DetailPanelInstagram restaurant={restaurant} />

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
