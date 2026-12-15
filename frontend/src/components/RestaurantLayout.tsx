"use client";

import { contactQuality } from "@/lib/contact-quality";
import { useSalesforceEligibility } from "@/components/integrations/useSalesforceEligibility";
import { CsvExportButton } from "@/components/integrations/CsvExportButton";
import {
  observeMobileListSentinel,
  resolveScrollObserverRoot,
} from "@/lib/mobile-list-scroll";
import { memo, useState, useEffect, useRef, useCallback, useMemo, useDeferredValue } from "react";
import { Restaurant, RestaurantPin } from "../lib/api";
import { useQueryClient } from "@tanstack/react-query";
import {
  leadListKey,
  leadPinsKey,
  readCached,
  type LeadListSnapshot,
  type LeadPinsSnapshot,
} from "@/lib/lead-query-cache";
import { compareOfficialFilings, isFiledWithinDays, isOfficialFilingSort } from "@/lib/official-filing-sort";
import { isResidentialLead } from "../lib/residential-zoning";
import { RestaurantCardCompact } from "./RestaurantCardCompact";
import { VirtualLeadList, type VirtualLeadListHandle } from "./VirtualLeadList";
import { PipelineStage } from "@/types/pipeline";
import dynamic from "next/dynamic";

const RestaurantMap = dynamic(
  () => import("./RestaurantMapView").then((mod) => mod.RestaurantMapView),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-400">
        Loading map…
      </div>
    ),
  }
);

const RestaurantDetailPanel = dynamic(
  () =>
    import("./RestaurantDetailPanel").then(
      (mod) => mod.RestaurantDetailPanel
    ),
  {
    ssr: false,
    loading: () => null,
  }
);

const JobProgressIndicator = dynamic(
  () =>
    import("./JobProgressIndicator").then((mod) => mod.JobProgressIndicator),
  { ssr: false }
);

import { ControlPanel } from "./ControlPanel";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { api } from "../lib/api";
import { useMobile } from "../hooks/useMobile";
import {
  ChevronDown,
  ChevronUp,
  Map as MapIcon,
  List,
  SlidersHorizontal,
  X,
  Settings,
  LogOut,
  Store,
  RefreshCw,
  Bookmark,
  UserRound,
  DoorOpen,
  Clock,
} from "lucide-react";
import { calculateSignalStrength } from "@/lib/signal-strength";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "../lib/supabase-client";
import { LookupUsageToast } from "./LookupUsageBanner";
import { toast } from "@/components/ui/sonner";
import { InactiveLeadError, inactiveLeadHeadline } from "@/lib/inactive-lead";
import { trackEvent } from "@/lib/mixpanel";
import { setLeadTrackingContext } from "@/lib/analytics";
import { useDebouncedTrack } from "@/hooks/useTrackEvent";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import {
  getRestaurantOpeningDateCandidate,
  isRestaurantOpeningWithinDays,
  isRestaurantNowOpen,
  matchesNotOpenQuickFilter,
} from "@/lib/opening-estimate";
import { SearchBar } from "@/components/shared/SearchBar";
import { FilterChip } from "@/components/shared/FilterChip";
import { UserMenu } from "@/components/shared/UserMenu";
import { matchesCategoryFilters, matchesCategoryKeys } from "@/lib/lead-category-filters";
import { isRetailLead } from "@/lib/lead-kind";
import { matchesRetailFilter } from "@/lib/retail-subcategory";
import { restaurantHasHydratedEvidence, MAX_RESTAURANT_HYDRATE_IDS } from "@/lib/restaurant-hydration";
import { hasAllZipAccess } from "@/lib/zip-limits";

/** CSV export is hidden for now (David, 2026-12-09). Set true to show it again. */
const CSV_EXPORT_VISIBLE = false;

/** Territory fields RestaurantMapGuard already read from `profiles`. */
export type MapProfileFields = {
  zipcodes?: unknown;
  unlimited_zipcodes?: boolean | null;
  total_zips?: unknown;
  /** National covers every ZIP by plan (hasAllZipAccess). */
  tier?: string | null;
};

interface RestaurantLayoutProps {
  jobId?: string;
  deepLinkId?: string;
  initialProfile?: MapProfileFields | null;
}

const LEADS_PER_PAGE = 1000;

// First paint asks for a small page; the rest of page 1 loads behind it.
const FIRST_PAINT_LEADS = 50;
const CARDS_PER_BATCH = 20;
const ZIPCODE_SAVE_DEBOUNCE_MS = 800;

type ProfileLike = {
  user_metadata?: Record<string, unknown>;
  identities?: Array<{
    identity_data?: Record<string, unknown>;
  }>;
} | null | undefined;

function normalizeZipcodes(input: unknown): string[] {
  const raw = Array.isArray(input)
    ? input.map((v) => String(v ?? ""))
    : typeof input === "string"
      ? input.match(/(?<!\d)\d{5}(?!\d)/g) ?? []
      : [];

  const seen = new Set<string>();
  const zips: string[] = [];

  for (const value of raw) {
    const zip = String(value ?? "").trim();

    if (!/^\d{5}$/.test(zip)) continue;

    if (seen.has(zip)) continue;
    seen.add(zip);
    zips.push(zip);
  }

  return zips.sort();
}

const LeadListRow = memo(function LeadListRow({
  restaurant,
  showFilingDate,
  isSelected,
  isSaved,
  isSavePending,
  onSelect,
  onToggleSaved,
  onPipelineChange,
  onHoverStart,
  onHoverCancel,
  registerCardRef,
  wrapperClassName,
}: {
  restaurant: Restaurant;
  showFilingDate: boolean;
  isSelected: boolean;
  isSaved: boolean;
  isSavePending: boolean;
  onSelect: (restaurant: Restaurant) => void;
  onToggleSaved: (restaurant: Restaurant) => void;
  onPipelineChange: (restaurant: Restaurant, stage: PipelineStage) => void;
  onHoverStart?: (id: string) => void;
  onHoverCancel?: () => void;
  registerCardRef?: (id: string, el: HTMLDivElement | null) => void;
  wrapperClassName?: string;
}) {
  const id = String(restaurant.id);

  const handleHoverStart = useCallback(() => {
    onHoverStart?.(id);
  }, [onHoverStart, id]);

  const handleRef = useCallback(
    (el: HTMLDivElement | null) => {
      registerCardRef?.(id, el);
    },
    [registerCardRef, id]
  );

  return (
    <div
      ref={registerCardRef ? handleRef : undefined}
      onMouseEnter={onHoverStart ? handleHoverStart : undefined}
      onFocus={onHoverStart ? handleHoverStart : undefined}
      onMouseLeave={onHoverCancel}
      onBlur={onHoverCancel}
      className={wrapperClassName}
    >
      <RestaurantCardCompact
        restaurant={restaurant}
        showFilingDate={showFilingDate}
        isSaved={isSaved}
        isSavePending={isSavePending}
        onSelect={onSelect}
        onToggleSaved={onToggleSaved}
        onPipelineChange={onPipelineChange}
        isSelected={isSelected}
      />
    </div>
  );
});

const RestaurantLayout = ({ jobId, deepLinkId, initialProfile }: RestaurantLayoutProps = {}) => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  // Lightweight pin data for ALL restaurants (map markers + total count)
  const salesforceEligible = useSalesforceEligibility();
  const [pins, setPins] = useState<RestaurantPin[]>([]);
  // Full restaurant data for left-panel cards (loaded in pages)
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTooLong, setLoadingTooLong] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped by Retry: re-runs the lead fetch in place, keeping search and filters.
  const [reloadKey, setReloadKey] = useState(0);
  const [totalRestaurants, setTotalRestaurants] = useState<number>(0);
  // Server count of the scope minus residential leads (the default filter),
  // so the header is exact before rows 50-999 arrive.
  const [nonResidentialTotal, setNonResidentialTotal] = useState<number | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [visibleCardCount, setVisibleCardCount] = useState(CARDS_PER_BATCH);
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const [sentinelEl, setSentinelEl] = useState<HTMLDivElement | null>(null);
  const [mobileListScrollEl, setMobileListScrollEl] = useState<HTMLDivElement | null>(null);
  // Desktop list: the scroll area and the virtual list inside it.
  const desktopListScrollRef = useRef<HTMLDivElement | null>(null);
  const virtualListRef = useRef<VirtualLeadListHandle | null>(null);

  // Mobile state
  const { isMobile } = useMobile();
  const [showMap, setShowMap] = useState(true); // Show map by default
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showDesktopFilters, setShowDesktopFilters] = useState(false);

  const [isMobileLeadSheetExpanded, setIsMobileLeadSheetExpanded] =
    useState(true);

  // Detail Panel State
  const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(false);
  const [detailPanelRestaurant, setDetailPanelRestaurant] = useState<Restaurant | null>(null);
  const [isDetailHydrating, setIsDetailHydrating] = useState(false);
  const [detailHydrationError, setDetailHydrationError] = useState<string | null>(null);
  const hydratedRestaurantsRef = useRef<Map<string, Restaurant>>(new Map());
  const hydrateInFlightRef = useRef<Set<string>>(new Set());
  const hydratePromiseByIdRef = useRef<Map<string, Promise<void>>>(new Map());
  const detailPanelIdRef = useRef<string | null>(null);
  const [savingRestaurantIds, setSavingRestaurantIds] = useState<Set<string>>(new Set());
  const detailHydrationRequestRef = useRef(0);
  const deepLinkHandledRef = useRef(false);

  const initialProfileZips = useMemo(
    () => normalizeZipcodes(initialProfile?.zipcodes),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const [selectedFilters, setSelectedFilters] = useState<{
    zip_code: string[];
    concept_type: string[];
    cuisine: string[];
    operator: string[];
    retail_subcategory: string[];
  }>(() => ({
    zip_code: initialProfileZips,
    concept_type: [],
    cuisine: [],
    operator: [],
    retail_subcategory: [],
  }));

  const [filterOptions, setFilterOptions] = useState<{
    zip_code_options: string[];
  }>({
    zip_code_options: [],
  });

  // Track if we've loaded initial zip options (don't overwrite with filtered results)
  const [hasLoadedInitialZipOptions, setHasLoadedInitialZipOptions] = useState(false);

  // Admin-only lead type switch. Restaurants are on by default; retail is opt-in.
  const [showRestaurantLeads, setShowRestaurantLeads] = useState(true);
  const [showRetailLeads, setShowRetailLeads] = useState(false);

  // Sort state - default to best leads for sales reps
  const [sortBy, setSortBy] = useState<string>("lead_priority");

  const sortOptions = [
    { value: "lead_priority", label: "Best leads" },
    { value: "added_this_week", label: "Filed this week" },
    { value: "opening_soonest", label: "Opening soonest" },
    { value: "strongest_signal", label: "Strongest signal" },
    { value: "recently_added", label: "Recently added" },
    { value: "recently_updated", label: "Newest filings" },
    { value: "name_asc", label: "Name A-Z" },
    { value: "name_desc", label: "Name Z-A" },
  ];

  const usesOfficialFilingSort =
    isOfficialFilingSort(sortBy);

  // "Filed this week" asks the server for newest-filing-first rows; default
  // "lead_priority" asks the server for display_priority-first rows so wave 1
  // returns the exact top 50 priority leads (no list reshuffle or 2nd hydrate
  // when wave 2 arrives).
  const serverSort: "lead_priority" | "recently_updated" | undefined =
    usesOfficialFilingSort || sortBy === "added_this_week"
      ? "recently_updated"
      : sortBy === "lead_priority"
        ? "lead_priority"
        : undefined;

  const requestGeneration = useRef(0);
  const loadedPinsScope = useRef<string | null>(null);
  const queryClient = useQueryClient();
  // Cache key of the scope whose rows are in `restaurants`; null mid-switch.
  const listCacheKeyRef = useRef<readonly unknown[] | null>(null);
  const listCompleteRef = useRef(false);
  const lastReloadKeyRef = useRef(0);

  const retryLoad = useCallback(() => {
    loadedPinsScope.current = null;
    setReloadKey((key) => key + 1);
  }, []);

  const sortPills = [
    {
      value: "recently_updated",
      label: "Newest filings",
      icon: Clock,
      tooltip: "Sort: newest official filing, application, or permit date first. Same as \"Newest filings\" in the sort menu.",
    },
  ];

  // Quick Filter State for Sales Reps
  const [quickFilters, setQuickFilters] = useState({
    // Primary filters (visible as buttons)
    notOpenYet: false, // Not yet operational - best leads
    openingThisWeek: false,
    openingThisMonth: false,
    openingSoon: false, // 60 days
    hasContact: false,
    strongSignal: false,
    saved: false,
    nowOpen: false,
  });

  // Exclude residential leads by default (mixed-use, industrial, etc. stay visible)
  const [excludeResidential, setExcludeResidential] = useState(true);

  // Filter button configuration with explanations
  const primaryFilters = [
    { key: 'notOpenYet' as const, label: 'Pre Open', icon: Store, tooltip: 'Pre-open: not open yet. Your best leads.' },
    { key: 'nowOpen' as const, label: 'Newly Operational', icon: DoorOpen, tooltip: 'Opened recently. May still need vendors.' },
    { key: 'hasContact' as const, label: 'Has Contact', icon: UserRound, tooltip: 'Has a phone number or email address from any source' },
    { key: 'saved' as const, label: 'Saved', icon: Bookmark, tooltip: 'Locations you saved for follow-up' },
  ];

  // Recently Added Filter State
  const [showRecentlyAdded, setShowRecentlyAdded] = useState(false);

  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Set<string>>(
    new Set()
  );

  const [mostRecentDate, setMostRecentDate] = useState<string | null>(null);

  // User menu (bottom-right)
  const [userAvatarUrl, setUserAvatarUrl] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [isInitialZipcodesResolved, setIsInitialZipcodesResolved] = useState(
    () => Boolean(initialProfile)
  );

  // Store profile zip codes separately so they're always available in filter options
  const [profileZipCodes, setProfileZipCodes] = useState<string[]>(
    () => initialProfileZips
  );

  // Lifetime set of unique ZIPs the user has ever added (profiles.total_zips)
  const [totalZips, setTotalZips] = useState<string[]>(() =>
    normalizeZipcodes(initialProfile?.total_zips)
  );

  // Every ZIP: unlimited_zipcodes or the National plan. With no saved ZIPs
  // the ZIP filter stays empty, and an empty filter loads every lead.
  const [unlimitedZipcodes, setUnlimitedZipcodes] = useState(
    () => hasAllZipAccess(initialProfile)
  );

  const lastSavedZipcodesRef = useRef<string>(
    JSON.stringify(initialProfileZips)
  );

  const zipcodeSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zipcodeSaveRequestVersionRef = useRef(0);

  // Plan/tier info for zip code limits (RestaurantLayout never reads teamInfo)
  const { isPaid, userTier, isAdmin, lookupCount, setLookupCount, lookupLimit, lookupLimitReached } =
    usePaidStatus({ includeTeamInfo: false });

  // Non-admins always get the default food feed.
  const leadVertical: string | undefined =
    isAdmin && showRetailLeads ? (showRestaurantLeads ? "all" : "retail") : undefined;

  const retailMode = leadVertical !== undefined;
  // Each lead type's pills apply only while that type is on (hidden pills never filter).
  const restaurantFiltersOn = !retailMode || showRestaurantLeads;
  const conceptFilter = restaurantFiltersOn ? selectedFilters.concept_type : [];
  const cuisineFilter = restaurantFiltersOn ? selectedFilters.cuisine : [];
  const retailFilter = retailMode ? selectedFilters.retail_subcategory : [];
  const [showLookupBanner, setShowLookupBanner] = useState(false);

  // Analytics refs
  const debouncedTrack = useDebouncedTrack(500);
  const prevQuickFiltersRef = useRef(quickFilters);
  const sortByInitialRender = useRef(true);
  const leadViewStartedAtRef = useRef<{ id: string; at: number } | null>(null);

  const restaurantLabel = (restaurant: {
    dba_name?: string | null;
    llc_name?: string | null;
    restaurant_name?: string | null;
  }) => restaurant.dba_name || restaurant.llc_name || restaurant.restaurant_name || null;

  const endLeadView = () => {
    const current = leadViewStartedAtRef.current;

    if (!current) return;
    trackEvent("Lead View Ended", {
      restaurant_id: current.id,
      dwell_ms: Date.now() - current.at,
      duration_basis: "elapsed_open_time",
    });
    leadViewStartedAtRef.current = null;
    setLeadTrackingContext({});
  };

  const trackLeadView = (
    restaurant: Restaurant | RestaurantPin,
    source: "list" | "map" | "deep_link"
  ) => {
    const restaurantId = String(restaurant.id);

    if (leadViewStartedAtRef.current?.id === restaurantId) return;

    if (leadViewStartedAtRef.current?.id !== restaurantId) {
      endLeadView();
      leadViewStartedAtRef.current = { id: restaurantId, at: Date.now() };
    }

    const name = restaurantLabel(restaurant);
    setLeadTrackingContext({
      restaurant_id: restaurantId,
      restaurant_name: name,
    });
    trackEvent("Lead Viewed", {
      restaurant_id: restaurantId,
      restaurant_name: name,
      source,
    });
  };

  useEffect(() => {
    return () => endLeadView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Filter Applied — compare with previous quickFilters
  useEffect(() => {
    const prev = prevQuickFiltersRef.current;

    for (const key of Object.keys(quickFilters) as (keyof typeof quickFilters)[]) {
      if (quickFilters[key] !== prev[key]) {
        trackEvent("Filter Applied", {
          filter_name: key,
          filter_value: quickFilters[key] ? "on" : "off",
        });
      }
    }

    prevQuickFiltersRef.current = quickFilters;
  }, [quickFilters]);

  // Sort Changed — skip initial render
  useEffect(() => {
    if (sortByInitialRender.current) {
      sortByInitialRender.current = false;

      return;
    }

    trackEvent("Sort Changed", { sort_option: sortBy });
  }, [sortBy]);

  useEffect(() => {
    const resolveAvatarUrl = (user: ProfileLike): string | null => {
      if (!user) return null;

      const meta = user.user_metadata ?? {};

      const identity = Array.isArray(user.identities)
        ? user.identities[0]
        : null;

      const identityData = identity?.identity_data ?? {};

      const candidates = [
        meta.avatar_url,
        meta.picture,
        meta.avatarUrl,
        identityData.avatar_url,
        identityData.picture,
        identityData.avatarUrl,
      ];

      for (const c of candidates) {
        if (typeof c === "string" && c.trim().length > 0) return c.trim();
      }

      return null;
    };

    const syncUser = async () => {
      const supabase = getSupabaseClient();

      if (!supabase) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();

      const user = session?.user;
      setUserEmail(user?.email ?? null);
      setUserAvatarUrl(resolveAvatarUrl(user));
    };

    syncUser();

    const supabase = getSupabaseClient();

    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      syncUser();
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  // Resolve initial zip code filters from the user's profile (profiles.zipcodes).
  // This avoids relying on URL params and ensures we only load restaurants in
  // the user's saved territory on first load.
  useEffect(() => {
    const applyProfile = (profile: MapProfileFields | null) => {
      const zips = normalizeZipcodes(profile?.zipcodes);
      lastSavedZipcodesRef.current = JSON.stringify(zips);
      setProfileZipCodes(zips);
      setTotalZips(normalizeZipcodes(profile?.total_zips));
      setUnlimitedZipcodes(hasAllZipAccess(profile));

      if (zips.length > 0) {
        setSelectedFilters((prev) => ({
          ...prev,
          zip_code: zips,
        }));
      }
    };

    const loadProfileZipcodes = async () => {
      // The guard already read this row and state initialized synchronously above.
      if (initialProfile) {
        return;
      }

      try {
        const supabase = getSupabaseClient();

        if (!supabase) {
          setIsInitialZipcodesResolved(true);

          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        const userId = session?.user?.id;

        if (!userId) {
          setIsInitialZipcodesResolved(true);

          return;
        }

        let { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("zipcodes, unlimited_zipcodes, total_zips, tier")
          .eq("user_id", userId)
          .single();

        // If the total_zips migration hasn't run yet, retry without it so
        // territory loading keeps working.
        if (profileError && /column|total_zips/i.test(profileError.message || "")) {
          const fallback = await supabase
            .from("profiles")
            .select("zipcodes, unlimited_zipcodes, tier")
            .eq("user_id", userId)
            .single();

          profile = fallback.data as typeof profile;
          profileError = fallback.error;
        }

        if (profileError) {
          console.warn(
            "[RestaurantMap] Failed to load profile zipcodes:",
            profileError
          );
          setIsInitialZipcodesResolved(true);

          return;
        }

        applyProfile(profile as MapProfileFields | null);
      } catch (e) {
        console.warn("[RestaurantMap] Failed to resolve initial zipcodes:", e);
      } finally {
        setIsInitialZipcodesResolved(true);
      }
    };

    loadProfileZipcodes();
    // Mount only: initialProfile seeds the first territory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist zip code filter changes back to the user's profile.
  // Debounced to avoid writing on every keystroke and change-checked to avoid no-op writes.
  useEffect(() => {
    if (!isInitialZipcodesResolved) return;

    const normalized = normalizeZipcodes(selectedFilters.zip_code);
    const serialized = JSON.stringify(normalized);

    if (serialized === lastSavedZipcodesRef.current) return;

    if (zipcodeSaveTimeoutRef.current) {
      clearTimeout(zipcodeSaveTimeoutRef.current);
      zipcodeSaveTimeoutRef.current = null;
    }

    const requestVersion = zipcodeSaveRequestVersionRef.current + 1;
    zipcodeSaveRequestVersionRef.current = requestVersion;

    zipcodeSaveTimeoutRef.current = setTimeout(async () => {
      // Keep existing behavior: don't overwrite stored territory with an empty array
      // when users temporarily clear filters.
      if (normalized.length === 0) return;

      try {
        const supabase = getSupabaseClient();

        if (!supabase) return;

        const {
          data: { session },
        } = await supabase.auth.getSession();

        const accessToken = session?.access_token;

        if (!accessToken) return;

        const response = await fetch("/api/users/update-zipcodes", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ zipcodes: normalized }),
        });

        if (!response.ok) {
          const message = await response.text();
          console.warn("[RestaurantMap] Failed to persist profile zipcodes:", message);

          return;
        }

        if (zipcodeSaveRequestVersionRef.current !== requestVersion) return;

        lastSavedZipcodesRef.current = serialized;
        setProfileZipCodes(normalized);

        // Keep the lifetime unique-ZIP list in sync with the server's union.
        try {
          const payload = await response.json();
          const savedTotalZips = payload?.profile?.total_zips;

          if (Array.isArray(savedTotalZips)) {
            setTotalZips(normalizeZipcodes(savedTotalZips));
          }
        } catch {
          // Response body already consumed or invalid — non-fatal.
        }
      } catch (err) {
        console.warn("[RestaurantMap] Failed to persist profile zipcodes:", err);
      }
    }, ZIPCODE_SAVE_DEBOUNCE_MS);

    return () => {
      if (zipcodeSaveTimeoutRef.current) {
        clearTimeout(zipcodeSaveTimeoutRef.current);
        zipcodeSaveTimeoutRef.current = null;
      }
    };
  }, [selectedFilters.zip_code, isInitialZipcodesResolved]);

  // Track when loading takes too long (3+ seconds)
  const loadingStartRef = useRef<number | null>(null);

  useEffect(() => {
    if (loading) {
      // Only set start time if not already set (prevents reset on re-renders)
      if (loadingStartRef.current === null) {
        loadingStartRef.current = Date.now();
      }

      const checkIfTooLong = () => {
        if (loadingStartRef.current && Date.now() - loadingStartRef.current >= 3000) {
          setLoadingTooLong(true);
        }
      };

      // Check immediately in case we're already past 3 seconds
      checkIfTooLong();

      // Set up interval to keep checking
      const interval = setInterval(checkIfTooLong, 500);

      return () => {
        clearInterval(interval);
      };
    } else {
      // Reset when loading ends
      loadingStartRef.current = null;
      setLoadingTooLong(false);
    }
  }, [loading]);

  // Helper to check if any filters are active
  const hasActiveQuickFilters = Object.values(quickFilters).some(Boolean);

  const hasActiveFilters =
    selectedFilters.zip_code.length > 0 ||
    selectedFilters.concept_type.length > 0 ||
    selectedFilters.cuisine.length > 0 ||
    selectedFilters.operator.length > 0 ||
    retailFilter.length > 0 ||
    showRecentlyAdded ||
    retailMode ||
    excludeResidential ||
    hasActiveQuickFilters;

  const hasActiveSort = sortBy !== "lead_priority"; // Default sort doesn't count as "active"

  // Count active quick filters for badge
  const activeQuickFilterCount = Object.values(quickFilters).filter(Boolean).length;

  // A ZIP selection is one filter, however many ZIPs it holds.
  const activeFilterCount =
    (selectedFilters.zip_code.length > 0 ? 1 : 0) +
    selectedFilters.concept_type.length +
    selectedFilters.cuisine.length +
    selectedFilters.operator.length +
    retailFilter.length +
    activeQuickFilterCount +
    (showRecentlyAdded ? 1 : 0) +
    (excludeResidential ? 1 : 0) +
    (retailMode ? 1 : 0);

  useEffect(() => {
    let isCancelled = false;
    requestGeneration.current += 1;
    const pinsScope = JSON.stringify({ zip: selectedFilters.zip_code, vertical: leadVertical ?? "food" });
    const refreshPins = loadedPinsScope.current !== pinsScope;
    const listKey = leadListKey({ zips: selectedFilters.zip_code, vertical: leadVertical, sort: serverSort });
    const pinsKey = leadPinsKey({ zips: selectedFilters.zip_code, vertical: leadVertical });
    // Retry always goes to the network; a scope change may reuse the cache.
    const isRetry = reloadKey !== lastReloadKeyRef.current;
    lastReloadKeyRef.current = reloadKey;
    const cachedList = isRetry ? null : readCached<LeadListSnapshot>(queryClient, listKey);
    const cachedPins = isRetry ? null : readCached<LeadPinsSnapshot>(queryClient, pinsKey);
    // The rows in state belong to the new scope only once they are set below.
    listCacheKeyRef.current = null;
    listCompleteRef.current = false;

    const applyPins = (snapshot: LeadPinsSnapshot) => {
      setPins(snapshot.pins);
      setRecentlyAddedIds(new Set(snapshot.recentlyAddedIds));
      setMostRecentDate(snapshot.mostRecentDate);
      loadedPinsScope.current = pinsScope;

      // Set zip code filter options on initial load
      if (!hasLoadedInitialZipOptions) {
        const combinedZipCodes = Array.from(
          new Set([...snapshot.zipCodeOptions, ...profileZipCodes])
        ).sort();

        setFilterOptions({ zip_code_options: combinedZipCodes });
        setHasLoadedInitialZipOptions(true);
      }
    };

    const fetchData = async () => {
      if (!isInitialZipcodesResolved) return;
      setError(null);
      setVisibleCardCount(CARDS_PER_BATCH);
      setIsLoadingMore(false);

      if (refreshPins) {
        if (cachedPins) {
          applyPins(cachedPins.data);
        } else {
          // Invalidate when clearing: returning to a previous territory while
          // its replacement is loading must fetch the now-absent pins again.
          loadedPinsScope.current = null;
          setPins([]);
        }
      }

      if (cachedList) {
        // A scope seen in the last 10 minutes shows at once; no blank list.
        setRestaurants(cachedList.data.restaurants);
        setTotalRestaurants(cachedList.data.total);
        listCacheKeyRef.current = listKey;
        listCompleteRef.current = cachedList.data.complete;
        setLoading(false);
      } else {
        setLoading(true);
        setRestaurants([]);
        setTotalRestaurants(0);
        setNonResidentialTotal(null);
      }

      if (selectedFilters.zip_code.length === 0) {
        if (!hasLoadedInitialZipOptions) {
          setFilterOptions({ zip_code_options: profileZipCodes });
          setHasLoadedInitialZipOptions(true);
        }

        setLoading(false);

        return;
      }

      const needPins = refreshPins && !cachedPins?.fresh;
      const needList = !(cachedList?.fresh && cachedList.data.complete);

      if (!needPins && !needList) return;

      try {
        const supabase = getSupabaseClient();
        const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
        const accessToken = session?.access_token;
        const zipFilters = selectedFilters.zip_code;
        const vertical = leadVertical;

        // Pins and the first page of cards load in parallel, but neither
        // waits for the other: cards render as soon as they arrive, and the
        // map fills in when its pins land. Both endpoints need the user's JWT
        // now that restaurants_prod is RLS-locked to `authenticated`.
        // fetchQuery stores the result and joins a request already in flight.
        const pinsRequest = needPins
          ? queryClient.fetchQuery({
              queryKey: pinsKey,
              staleTime: 0,
              queryFn: async (): Promise<LeadPinsSnapshot> => {
                const pinsData = await api.getRestaurantPins({ zip_code: zipFilters, vertical }, accessToken);

                return {
                  pins: pinsData.pins,
                  recentlyAddedIds: pinsData.recently_added.restaurant_ids,
                  mostRecentDate: pinsData.recently_added.most_recent_date,
                  zipCodeOptions: pinsData.zip_code_options ?? [],
                };
              },
            })
          : null;

        pinsRequest
          ?.then((snapshot) => {
            if (isCancelled) return;
            applyPins(snapshot);
          })
          .catch((err) => {
            if (isCancelled) return;
            console.error("❌ Error fetching map pins:", err);

            // Cached pins are still on the map: a failed refresh stays quiet.
            if (cachedPins) return;
            // The list can still work without pins: say so, offer a retry.
            toast.error({
              title: "Map pins didn't load",
              description: "The lead list still works.",
              actionLabel: "Retry",
              onAction: retryLoad,
              duration: 8000,
            });
          });

        if (!needList) return;

        // The first 50 cards and rows 50-999 are asked for at the same time.
        // The first answer paints the cards; the second, usually a moment
        // later, fills the rest of the list and the count. An empty second
        // page (a territory under 50 leads) costs one small request.
        const firstRequest = api.getRestaurants(
          { page: 1, per_page: FIRST_PAINT_LEADS, zip_code: zipFilters, vertical, sort_by: serverSort },
          accessToken
        );

        // Wave 1 returns the user's full pipeline/saved maps, so Wave 2 skips
        // those 2 DB reads and merges them client-side once Wave 1 resolves.
        const restRequest = api.getRestaurants(
          {
            offset: FIRST_PAINT_LEADS,
            per_page: LEADS_PER_PAGE - FIRST_PAINT_LEADS,
            zip_code: zipFilters,
            vertical,
            sort_by: serverSort,
            include_user_state: false,
          },
          accessToken
        );

        // Handled below; this stops an unhandled rejection if page 1 fails.
        restRequest.catch(() => undefined);
        const fetchRest = () => restRequest;

        const cardsData = await firstRequest;

        if (isCancelled) return;

        const wave1UserState = cardsData.user_state;

        const applyWave1State = (row: Restaurant): Restaurant => {
          if (!wave1UserState) return row;
          const id = String(row.id);
          const pipe = wave1UserState.pipeline[id];
          const savedAt = wave1UserState.saved[id] ?? null;

          if (!pipe && !savedAt) return row;

          return {
            ...row,
            ...(pipe
              ? {
                  pipeline_stage: pipe.pipeline_stage as Restaurant["pipeline_stage"],
                  pipeline_stage_updated_at: pipe.updated_at,
                }
              : {}),
            ...(savedAt ? { is_saved: true, saved_at: savedAt } : {}),
          };
        };

        const appendRest = (
          first: Restaurant[],
          rest: Restaurant[]
        ): Restaurant[] => {
          const seen = new Set(first.map((r) => String(r.id)));

          const added = rest.flatMap((r) =>
            seen.has(String(r.id)) ? [] : [applyWave1State(r)]
          );

          return added.length ? [...first, ...added] : first;
        };

        if (cachedList) {
          // Background refresh: swap the whole list once, so it never
          // shrinks to 50 rows and grows back while the user reads it.
          let rows = cardsData.restaurants;
          let total = cardsData.total;
          let complete = true;

          if (cardsData.total > FIRST_PAINT_LEADS) {
            try {
              const rest = await fetchRest();
              rows = appendRest(rows, rest.restaurants || []);
              total = rest.total;
            } catch (err) {
              console.warn("Failed to refresh remaining leads:", err);
              complete = false;
            }
          }

          if (isCancelled) return;
          queryClient.setQueryData<LeadListSnapshot>(listKey, { restaurants: rows, total, complete });
          listCompleteRef.current = complete;
          setRestaurants(rows);
          setTotalRestaurants(total);

          return;
        }

        setTotalRestaurants(cardsData.total);
        setNonResidentialTotal(cardsData.non_residential_total ?? null);
        setRestaurants(cardsData.restaurants);
        listCacheKeyRef.current = listKey;
        listCompleteRef.current = cardsData.total <= FIRST_PAINT_LEADS;
        queryClient.setQueryData<LeadListSnapshot>(listKey, {
          restaurants: cardsData.restaurants,
          total: cardsData.total,
          complete: listCompleteRef.current,
        });

        setLoading(false);

        // Rows 50-999: together with the first request, the same rows the
        // single page-1 request returned. isLoadingMore keeps handleLoadMore
        // from asking for them again meanwhile.
        if (cardsData.total <= FIRST_PAINT_LEADS) return;
        setIsLoadingMore(true);
        fetchRest()
          .then((rest) => {
            if (isCancelled) return;
            listCompleteRef.current = true;
            setRestaurants((prev) => appendRest(prev, rest.restaurants || []));
            setTotalRestaurants(rest.total);
          })
          // Not fatal: handleLoadMore fetches page 1 again and dedupes.
          .catch((err) => console.warn("Failed to load remaining leads:", err))
          .finally(() => {
            if (!isCancelled) setIsLoadingMore(false);
          });
      } catch (err) {
        if (isCancelled) return;

        const errorMessage =
          err instanceof Error ? err.message : "Unknown error";

        console.error("❌ Error fetching restaurants:", err);
        console.error("Lead fetch failed:", errorMessage);

        // Cached rows are still on screen: keep them, do not raise the banner.
        if (cachedList) return;
        setError("We couldn't load your leads. Check your connection and try again.");
        setLoading(false);
      }
    };

    fetchData();

    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selectedFilters.zip_code), isInitialZipcodesResolved, leadVertical, serverSort, reloadKey]);

  // Keep the cached copy of this scope in step with local edits (save,
  // pipeline stage, hydrated evidence). The write keeps the original fetch
  // time, so edits never make an old server copy look fresh.
  useEffect(() => {
    const key = listCacheKeyRef.current;

    if (!key || loading || isLoadingMore) return;
    queryClient.setQueryData<LeadListSnapshot>(
      key,
      { restaurants, total: totalRestaurants, complete: listCompleteRef.current },
      { updatedAt: queryClient.getQueryState(key)?.dataUpdatedAt }
    );
  }, [restaurants, totalRestaurants, loading, isLoadingMore, queryClient]);

  // Deep-link: auto-select restaurant from ?id= query param. The detail
  // request starts at mount, in parallel with the list and pins.
  useEffect(() => {
    if (!deepLinkId || deepLinkHandledRef.current) return;
    deepLinkHandledRef.current = true;

    const selectDeepLinkedRestaurant = async () => {
      try {
        const supabase = getSupabaseClient();

        const session = supabase
          ? (await supabase.auth.getSession()).data.session
          : null;

        const accessToken = session?.access_token;

        // vertical=all: food first, then retail_leads_prod. A retail link
        // opens even with the retail toggle off; the map draws the selected
        // lead's pin from the lead itself, not from the loaded pins.
        const hydrated = await api.getRestaurant(deepLinkId, accessToken, "all");

        // The user picked another lead while this loaded: leave it.
        if (detailPanelIdRef.current !== null) return;

        // A merged-away id resolves to its surviving lead server-side; select
        // the survivor (its id matches its pin and saved/pipeline state).
        const restaurant: Restaurant = {
          ...hydrated,
          id: hydrated.id != null ? String(hydrated.id) : deepLinkId,
        };

        setSelectedRestaurant(restaurant);
        trackLeadView(restaurant, "deep_link");
        openDetailPanel(restaurant);
      } catch (err) {
        // A shared link to a retired or hidden lead: say why it is gone.
        if (err instanceof InactiveLeadError) {
          toast({
            title: inactiveLeadHeadline(err.notice),
            description: err.notice.reason_label ?? undefined,
            duration: 0,
          });

          return;
        }

        // Unknown id: just show the normal map.
        console.warn("[DeepLink] Restaurant not found:", deepLinkId, err);
      }
    };

    selectDeepLinkedRestaurant();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deepLinkId]);

  const handleLoadMore = async () => {
    if (loading || isLoadingMore || !hasMoreOnServer) return;

    if (selectedFilters.zip_code.length === 0) return;

    const generation = requestGeneration.current;
    setIsLoadingMore(true);

    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
      const accessToken = session?.access_token;

      const nextServerPage = Math.floor(restaurants.length / LEADS_PER_PAGE) + 1;

      const next = await api.getRestaurants(
        {
          page: nextServerPage,
          per_page: LEADS_PER_PAGE,
          zip_code: selectedFilters.zip_code,
          sort_by: serverSort,
          vertical: leadVertical,
        },
        accessToken
      );

      if (generation !== requestGeneration.current) return;

      setRestaurants((prev) => {
        const map = new Map(prev.map((r) => [String(r.id), r]));

        for (const r of next.restaurants || []) {
          map.set(String(r.id), r);
        }

        return Array.from(map.values());
      });
      setTotalRestaurants(next.total || totalRestaurants);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";

      if (generation === requestGeneration.current) {
        console.error("Load more failed:", errorMessage);
        toast.error({
          title: "Couldn't load more leads",
          actionLabel: "Retry",
          onAction: () => { void handleLoadMore(); },
        });
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleClearAllFilters = () => {
    setSelectedFilters((prev) => ({
      zip_code: prev.zip_code,
      concept_type: [],
      cuisine: [],
      operator: [],
      retail_subcategory: [],
    }));
    setQuickFilters({
      notOpenYet: false,
      openingThisWeek: false,
      openingThisMonth: false,
      openingSoon: false,
      hasContact: false,
      strongSignal: false,
      saved: false,
      nowOpen: false,
    });
    setSortBy("lead_priority");
    setShowRestaurantLeads(true);
    setShowRetailLeads(false);
    setShowRecentlyAdded(false);
    setExcludeResidential(false);
  };

  const rememberHydratedRestaurant = (restaurant: Restaurant) => {
    const id = String(restaurant.id);
    hydratedRestaurantsRef.current.delete(id);
    hydratedRestaurantsRef.current.set(id, restaurant);

    while (hydratedRestaurantsRef.current.size > 80) {
      const oldest = hydratedRestaurantsRef.current.keys().next().value;

      if (oldest === undefined) break;
      hydratedRestaurantsRef.current.delete(oldest);
    }
  };

  const mergeHydratedRestaurant = (
    base: Restaurant,
    hydrated: Restaurant
  ): Restaurant => ({
    ...base,
    ...hydrated,
    pipeline_stage: hydrated.pipeline_stage ?? base.pipeline_stage,
    pipeline_stage_updated_at:
      hydrated.pipeline_stage_updated_at ?? base.pipeline_stage_updated_at,
    is_saved: hydrated.is_saved ?? base.is_saved,
    saved_at: hydrated.saved_at ?? base.saved_at,
  });

  const applyHydratedRestaurant = (
    restaurant: Restaurant,
    hydrated: Restaurant
  ) => {
    const merged = mergeHydratedRestaurant(restaurant, hydrated);
    rememberHydratedRestaurant(merged);
    setRestaurants((prev) =>
      prev.map((row) =>
        String(row.id) === String(restaurant.id)
          ? mergeHydratedRestaurant(row, hydrated)
          : row
      )
    );
    setDetailPanelRestaurant((prev) =>
      prev && String(prev.id) === String(restaurant.id)
        ? mergeHydratedRestaurant(prev, hydrated)
        : prev
    );
    setSelectedRestaurant((prev) =>
      prev && String(prev.id) === String(restaurant.id)
        ? mergeHydratedRestaurant(prev, hydrated)
        : prev
    );

    return merged;
  };

  const applyHydratedRestaurants = useCallback((hydrated: Restaurant[]) => {
    if (hydrated.length === 0) return;

    const byId = new Map(
      hydrated.map((restaurant) => [String(restaurant.id), restaurant])
    );

    for (const restaurant of hydrated) {
      rememberHydratedRestaurant(restaurant);
    }

    setRestaurants((prev) =>
      prev.map((row) => {
        const next = byId.get(String(row.id));

        return next ? mergeHydratedRestaurant(row, next) : row;
      })
    );
    setDetailPanelRestaurant((prev) => {
      if (!prev) return prev;
      const next = byId.get(String(prev.id));

      return next ? mergeHydratedRestaurant(prev, next) : prev;
    });
    setSelectedRestaurant((prev) => {
      if (!prev) return prev;
      const next = byId.get(String(prev.id));

      return next ? mergeHydratedRestaurant(prev, next) : prev;
    });

    if (detailPanelIdRef.current && byId.has(detailPanelIdRef.current)) {
      setIsDetailHydrating(false);
      setDetailHydrationError(null);
    }
  }, []);

  const hydrateDetailPanelRestaurant = async (restaurant: Restaurant) => {
    const id = String(restaurant.id);
    const cached = hydratedRestaurantsRef.current.get(id);

    if (cached && restaurantHasHydratedEvidence(cached)) {
      applyHydratedRestaurant(restaurant, cached);
      setIsDetailHydrating(false);
      setDetailHydrationError(null);

      return;
    }

    const pending = hydratePromiseByIdRef.current.get(id);

    if (pending) {
      await pending;

      if (detailPanelIdRef.current !== id) return;
      const ready = hydratedRestaurantsRef.current.get(id);

      if (ready && restaurantHasHydratedEvidence(ready)) {
        applyHydratedRestaurant(restaurant, ready);
        setIsDetailHydrating(false);
        setDetailHydrationError(null);

        return;
      }
    }

    const requestId = detailHydrationRequestRef.current + 1;
    detailHydrationRequestRef.current = requestId;
    setIsDetailHydrating(true);
    setDetailHydrationError(null);

    try {
      const supabase = getSupabaseClient();

      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;

      const accessToken = session?.access_token;

      const hydrated = await api.getRestaurant(
        restaurant.id,
        accessToken,
        isRetailLead(restaurant) ? "retail" : undefined
      );

      if (detailHydrationRequestRef.current !== requestId) return;

      applyHydratedRestaurant(restaurant, hydrated);
    } catch (err) {
      if (detailHydrationRequestRef.current !== requestId) return;
      console.error("Failed to hydrate restaurant details:", err);
      setDetailHydrationError(
        "Couldn't load the latest evidence. Showing available details."
      );
    } finally {
      if (detailHydrationRequestRef.current === requestId) {
        setIsDetailHydrating(false);
      }
    }
  };

  const prefetchRestaurantEvidence = useCallback(
    async (ids: string[]) => {
      const needed = ids.filter((id) => {
        const cached = hydratedRestaurantsRef.current.get(id);

        return (
          !hydrateInFlightRef.current.has(id) &&
          !restaurantHasHydratedEvidence(cached)
        );
      });

      if (needed.length === 0) return;

      const batch = needed.slice(0, MAX_RESTAURANT_HYDRATE_IDS);
      batch.forEach((id) => hydrateInFlightRef.current.add(id));

      let didFetch = false;

      const work = (async () => {
        const supabase = getSupabaseClient();

        const session = supabase
          ? (await supabase.auth.getSession()).data.session
          : null;

        const { restaurants: hydrated } = await api.hydrateRestaurants(
          batch,
          session?.access_token,
          leadVertical
        );

        didFetch = true;
        applyHydratedRestaurants(hydrated);
      })().catch((err) => {
        console.warn("Failed to prefetch restaurant evidence:", err);
      });

      batch.forEach((id) => hydratePromiseByIdRef.current.set(id, work));

      try {
        await work;

        if (didFetch && needed.length > batch.length) {
          await prefetchRestaurantEvidence(needed.slice(MAX_RESTAURANT_HYDRATE_IDS));
        }
      } finally {
        batch.forEach((id) => {
          hydrateInFlightRef.current.delete(id);
          hydratePromiseByIdRef.current.delete(id);
        });
      }
    },
    [applyHydratedRestaurants, leadVertical]
  );

  // Hover or focus on a card for 150 ms prefetches its detail through the
  // same deduped, cached path as the visible-card prefetch.
  const hoverPrefetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHoverPrefetch = useCallback(() => {
    if (hoverPrefetchTimerRef.current) clearTimeout(hoverPrefetchTimerRef.current);
    hoverPrefetchTimerRef.current = null;
  }, []);

  const startHoverPrefetch = useCallback(
    (id: string) => {
      cancelHoverPrefetch();
      hoverPrefetchTimerRef.current = setTimeout(() => {
        hoverPrefetchTimerRef.current = null;
        void prefetchRestaurantEvidence([id]);
      }, 150);
    },
    [cancelHoverPrefetch, prefetchRestaurantEvidence]
  );

  const hoverPrefetchProps = useCallback(
    (id: string) => {
      const start = () => startHoverPrefetch(id);

      return {
        onMouseEnter: start,
        onFocus: start,
        onMouseLeave: cancelHoverPrefetch,
        onBlur: cancelHoverPrefetch,
      };
    },
    [startHoverPrefetch, cancelHoverPrefetch]
  );

  const registerCardRef = useCallback(
    (id: string, el: HTMLDivElement | null) => {
      if (el) {
        cardRefs.current.set(id, el);
      } else {
        cardRefs.current.delete(id);
      }
    },
    []
  );

  useEffect(() => cancelHoverPrefetch, [cancelHoverPrefetch]);

  const openDetailPanel = (restaurant: Restaurant) => {
    const id = String(restaurant.id);
    const cached = hydratedRestaurantsRef.current.get(id);

    const initial =
      cached && restaurantHasHydratedEvidence(cached)
        ? mergeHydratedRestaurant(restaurant, cached)
        : restaurant;

    detailPanelIdRef.current = id;
    setDetailPanelRestaurant(initial);
    setIsDetailPanelOpen(true);
    setDetailHydrationError(null);

    if (restaurantHasHydratedEvidence(initial)) {
      setIsDetailHydrating(false);

      return;
    }

    const pending = hydratePromiseByIdRef.current.get(id);

    if (pending) {
      setIsDetailHydrating(false);
      void (async () => {
        await pending;

        if (detailPanelIdRef.current !== id) return;
        const ready = hydratedRestaurantsRef.current.get(id);

        if (ready && restaurantHasHydratedEvidence(ready)) {
          applyHydratedRestaurant(restaurant, ready);
          setIsDetailHydrating(false);
          setDetailHydrationError(null);

          return;
        }

        await hydrateDetailPanelRestaurant(restaurant);
      })();

      return;
    }

    void hydrateDetailPanelRestaurant(restaurant);
  };

  const restaurantsRef = useRef(restaurants);
  restaurantsRef.current = restaurants;
  const savingRestaurantIdsRef = useRef(savingRestaurantIds);
  savingRestaurantIdsRef.current = savingRestaurantIds;

  const handleRestaurantSelect = useCallback((
    restaurant: Restaurant | RestaurantPin,
    source: "list" | "map" | "deep_link" = "list"
  ) => {
    trackLeadView(restaurant, source);

    // If we already have full detail data for this restaurant, use it;
    // otherwise use the pin data as a stub (detail panel will hydrate).
    const fullRestaurant =
      restaurantsRef.current.find((r) => String(r.id) === String(restaurant.id)) ||
      (restaurant as Restaurant);

    setSelectedRestaurant(fullRestaurant);
    openDetailPanel(fullRestaurant);

    // Scroll to the selected card in the list (if visible)
    setTimeout(() => {
      if (!isMobile && virtualListRef.current?.scrollToId(String(restaurant.id))) return;
      const cardElement = cardRefs.current.get(String(restaurant.id));

      if (cardElement) {
        cardElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleListRestaurantSelect = useCallback(
    (restaurant: Restaurant) => {
      handleRestaurantSelect(restaurant, "list");
    },
    [handleRestaurantSelect]
  );

  const handleMapRestaurantSelect = useCallback(
    (restaurant: Restaurant | RestaurantPin) => {
      handleRestaurantSelect(restaurant, "map");
    },
    [handleRestaurantSelect]
  );

  const handleMapRestaurantDeselect = useCallback(() => {
    setSelectedRestaurant(null);
  }, []);

  const updateSavedState = useCallback((
    restaurantId: string | number,
    saved: boolean,
    savedAt: string | null
  ) => {
    setRestaurants((prevRestaurants) =>
      prevRestaurants.map((r) =>
        String(r.id) === String(restaurantId)
          ? { ...r, is_saved: saved, saved_at: savedAt }
          : r
      )
    );
    setSelectedRestaurant((prev) =>
      prev && String(prev.id) === String(restaurantId)
        ? { ...prev, is_saved: saved, saved_at: savedAt }
        : prev
    );
    setDetailPanelRestaurant((prev) =>
      prev && String(prev.id) === String(restaurantId)
        ? { ...prev, is_saved: saved, saved_at: savedAt }
        : prev
    );
  }, []);

  const handleToggleSaved = useCallback(async (restaurant: Restaurant) => {
    const restaurantId = String(restaurant.id);

    if (savingRestaurantIdsRef.current.has(restaurantId)) return;

    const currentlySaved = Boolean(restaurant.is_saved);
    const originalSavedAt = restaurant.saved_at ?? null;
    const nextSaved = !currentlySaved;

    const optimisticSavedAt = nextSaved
      ? originalSavedAt ?? new Date().toISOString()
      : null;

    setSavingRestaurantIds((prev) => {
      const next = new Set(prev);
      next.add(restaurantId);

      return next;
    });

    updateSavedState(restaurant.id, nextSaved, optimisticSavedAt);

    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };

      const result = await api.updateSavedStatus(
        restaurant.id,
        nextSaved,
        session?.access_token
      );

      trackEvent(result.saved ? "Lead Saved" : "Lead Unsaved", {
        restaurant_id: restaurantId,
        restaurant_name: restaurantLabel(restaurant),
        outcome: "success",
      });
      updateSavedState(
        restaurant.id,
        result.saved,
        result.saved_at ?? (result.saved ? optimisticSavedAt : null)
      );
    } catch (err) {
      console.error("Failed to update saved location:", err);
      updateSavedState(restaurant.id, currentlySaved, originalSavedAt);
      toast.error({
        title: nextSaved ? "Lead not saved" : "Lead still saved",
        description: "That change didn't go through. Try again.",
      });
    } finally {
      setSavingRestaurantIds((prev) => {
        const next = new Set(prev);
        next.delete(restaurantId);

        return next;
      });
    }
  }, [updateSavedState]);

  const handlePipelineChange = useCallback(async (restaurant: Restaurant, newStage: PipelineStage) => {
    const updatedAt = new Date().toISOString();

    // Optimistically update the restaurant in our local state
    setRestaurants((prevRestaurants) =>
      prevRestaurants.map((r) =>
        r.id === restaurant.id
          ? { ...r, pipeline_stage: newStage, pipeline_stage_updated_at: updatedAt }
          : r
      )
    );

    // Also update the detail panel restaurant if it's the same one
    setDetailPanelRestaurant((prev) =>
      prev && prev.id === restaurant.id
        ? { ...prev, pipeline_stage: newStage, pipeline_stage_updated_at: updatedAt }
        : prev
    );
    // Update selected restaurant if it's the same one
    setSelectedRestaurant((prev) =>
      prev && prev.id === restaurant.id
        ? { ...prev, pipeline_stage: newStage, pipeline_stage_updated_at: updatedAt }
        : prev
    );

    // Persist to API with authentication
    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
      await api.updatePipelineStage(restaurant.id, newStage, session?.access_token);
      trackEvent("Pipeline Stage Changed", {
        restaurant_id: restaurant.id,
        old_stage: restaurant.pipeline_stage,
        new_stage: newStage,
        outcome: "success",
      });
    } catch (err) {
      console.error("Failed to update pipeline stage:", err);
      // Revert the optimistic update everywhere it was applied, and say so.
      const revert = { pipeline_stage: restaurant.pipeline_stage, pipeline_stage_updated_at: restaurant.pipeline_stage_updated_at };
      setRestaurants((prevRestaurants) =>
        prevRestaurants.map((r) => (r.id === restaurant.id ? { ...r, ...revert } : r))
      );
      setDetailPanelRestaurant((prev) => (prev?.id === restaurant.id ? { ...prev, ...revert } : prev));
      setSelectedRestaurant((prev) => (prev?.id === restaurant.id ? { ...prev, ...revert } : prev));
      toast.error({
        title: "Stage not saved",
        description: `${restaurantLabel(restaurant)} is back to its previous stage. Try again.`,
      });
    }
  }, []);

  // Helper function to check if restaurant has a phone number
  const hasPhoneNumber = (restaurant: Restaurant): boolean => {
    if (Array.isArray(restaurant.phone_numbers) && restaurant.phone_numbers.length > 0) return true;

    if (Array.isArray(restaurant.people)) {
      for (const person of restaurant.people) {
        if (person?.phone_number) return true;
      }
    }

    return false;
  };

  const hasContactInfo = (restaurant: Restaurant): boolean => contactQuality(restaurant).hasContact;

  // Helper function to check if opening is within next N days
  const isOpeningWithinDays = (restaurant: Restaurant, days: number): boolean => {
    return isRestaurantOpeningWithinDays(restaurant, days);
  };

  // Check if restaurant is already operational
  const isNowOpen = (restaurant: Restaurant): boolean => {
    return isRestaurantNowOpen(restaurant);
  };

  // Helper to get days until opening (for lead priority scoring)
  const getDaysUntilOpening = (restaurant: Restaurant): number | null => {
    if (isRestaurantNowOpen(restaurant)) return null;

    const openingDate = getRestaurantOpeningDateCandidate(restaurant);

    if (!openingDate) return null;

    try {
      const opening = new Date(openingDate);

      if (!Number.isFinite(opening.getTime())) return null;
      const now = new Date();
      const diffMs = opening.getTime() - now.getTime();

      return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
    } catch {
      return null;
    }
  };

  // Calculate lead priority score - higher = better lead for sales
  const getLeadPriorityScore = (restaurant: Restaurant): number => {
    const isOpen = isNowOpen(restaurant);
    const signal = calculateSignalStrength(restaurant).score;
    const hasPhone = hasPhoneNumber(restaurant);

    // Base score: Not open yet gets huge priority boost (10000 points)
    // Already open restaurants start at 0
    let score = isOpen ? 0 : 10000;

    // Opening date factor (sooner = higher score)
    // Max 1000 points, decreases by 5 points per day into the future
    const daysUntilOpen = getDaysUntilOpening(restaurant);

    if (daysUntilOpen !== null && daysUntilOpen > 0) {
      score += Math.max(0, 1000 - daysUntilOpen * 5);
    } else if (daysUntilOpen !== null && daysUntilOpen <= 0 && !isOpen) {
      // Opening date passed but not operational yet - still a good lead
      score += 500;
    }

    // Signal strength (0-100 scaled to 0-500)
    score += signal * 5;

    // Has phone bonus - can actually contact them
    if (hasPhone) score += 100;
    // Named person or email without a phone is still a researchable contact.
    else if (hasContactInfo(restaurant)) score += 40;

    return score;
  };

  // Helper to get opening date timestamp for sorting
  const getOpeningTimestamp = (restaurant: Restaurant): number => {
    if (isRestaurantNowOpen(restaurant)) return Infinity;

    const openingDate = getRestaurantOpeningDateCandidate(restaurant);

    if (!openingDate) return Infinity; // No date = sort to end

    try {
      const timestamp = new Date(openingDate).getTime();

      if (!Number.isFinite(timestamp)) return Infinity;

      // Past dates are not "soonest upcoming" and should sort to the end.
      if (timestamp < Date.now()) return Infinity;

      return timestamp;
    } catch {
      return Infinity;
    }
  };

  // Helper to get created_at timestamp for sorting
  const getCreatedTimestamp = (restaurant: Restaurant): number => {
    if (!restaurant.created_at) return 0;

    try {
      return new Date(restaurant.created_at).getTime();
    } catch {
      return 0;
    }
  };

  const getUpdatedTimestamp = (restaurant: Restaurant): number => {
    if (!restaurant.updated_at) return 0;

    try {
      return new Date(restaurant.updated_at).getTime();
    } catch {
      return 0;
    }
  };

  // Helper to get display name for sorting
  const getDisplayName = (restaurant: Restaurant): string => {
    return (
      restaurant.restaurant_name ||
      restaurant.dba_name ||
      restaurant.business_entity_name ||
      restaurant.llc_name ||
      ""
    ).toLowerCase();
  };

  // Typing stays responsive: the 1000-row filter runs on the deferred term.
  const deferredSearchTerm = useDeferredValue(searchTerm);

  // The helpers above are pure (imports only), so they are not deps.
  const filteredRestaurants = useMemo(() => restaurants.filter((restaurant) => {
    // Apply search filter
    if (deferredSearchTerm) {
      const searchLower = deferredSearchTerm.toLowerCase();

      const matchesSearch =
        restaurant.restaurant_name?.toLowerCase().includes(searchLower) ||
        restaurant.business_entity_name?.toLowerCase().includes(searchLower) ||
        restaurant.dba_name?.toLowerCase().includes(searchLower) ||
        restaurant.llc_name?.toLowerCase().includes(searchLower) ||
        restaurant.address?.toLowerCase().includes(searchLower);

      if (!matchesSearch) return false;
    }

    if (
      !matchesCategoryFilters(
        restaurant,
        conceptFilter,
        cuisineFilter,
        selectedFilters.operator
      ) ||
      !matchesRetailFilter(restaurant, retailFilter)
    ) {
      return false;
    }

    // Apply recently added filter
    if (showRecentlyAdded && recentlyAddedIds.size > 0) {
      if (!recentlyAddedIds.has(String(restaurant.id))) return false;
    }

    // Apply quick filters - Primary
    if (sortBy === "opening_soonest" && isNowOpen(restaurant)) return false;

    // "Filed this week": latest official filing dated in the last 7 days.
    if (sortBy === "added_this_week" && !isFiledWithinDays(restaurant.latest_official_filing_date, 7)) return false;

    if (quickFilters.notOpenYet) {
      // Same pill as the list card: pre_open, opening_soon, emerging, unsure.
      if (!matchesNotOpenQuickFilter(restaurant)) {
        return false;
      }
    }

    if (quickFilters.openingThisWeek && !isOpeningWithinDays(restaurant, 7)) return false;

    if (quickFilters.openingThisMonth && !isOpeningWithinDays(restaurant, 30)) return false;

    if (quickFilters.openingSoon && !isOpeningWithinDays(restaurant, 60)) return false;

    if (quickFilters.hasContact && !contactQuality(restaurant).hasPhoneEmail) return false;

    if (quickFilters.strongSignal) {
      const signal = calculateSignalStrength(restaurant);

      if (signal.overall !== "ready") return false;
    }

    if (quickFilters.saved && !restaurant.is_saved) return false;

    if (quickFilters.nowOpen && !isNowOpen(restaurant)) return false;

    // Exclude residential leads only (mixed_use, industrial, etc. pass through; NULL passes through).
    // Shared with the map-pin filter below so the list and the map agree.
    if (excludeResidential && isResidentialLead(restaurant)) return false;

    return true;
  }), [restaurants, deferredSearchTerm, selectedFilters, retailMode, showRestaurantLeads, showRecentlyAdded, recentlyAddedIds, sortBy, quickFilters, excludeResidential]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search Performed — debounced on searchTerm changes
  // Placed after filteredRestaurants so result_count is available
  useEffect(() => {
    if (searchTerm.trim().length > 0) {
      debouncedTrack("Search Performed", {
        search_length: searchTerm.trim().length,
        result_count: filteredRestaurants.length,
      });
    }
  }, [searchTerm]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sort restaurants based on selected sort option
  const sortedRestaurants = useMemo(() => {
    const originalOrder = new Map(
      restaurants.map((restaurant, index) => [String(restaurant.id), index])
    );

    return [...filteredRestaurants].sort((a, b) => {
      let comparison = 0;

      switch (sortBy) {
        case "lead_priority":
        case "added_this_week":
          // Prefer the DB-computed display_priority (lower = first); fall back to legacy score
          {
            const aPri = typeof a.display_priority === "number" ? a.display_priority : null;
            const bPri = typeof b.display_priority === "number" ? b.display_priority : null;

            if (aPri !== null && bPri !== null) {
              comparison = aPri - bPri;
            } else if (aPri !== null) {
              comparison = -1;
            } else if (bPri !== null) {
              comparison = 1;
            } else {
              comparison = getLeadPriorityScore(b) - getLeadPriorityScore(a);
            }
          }

          break;
        case "opening_soonest":
          const openingA = getOpeningTimestamp(a);
          const openingB = getOpeningTimestamp(b);

          if (!Number.isFinite(openingA) && !Number.isFinite(openingB)) {
            comparison = 0;
          } else if (!Number.isFinite(openingA)) {
            comparison = 1;
          } else if (!Number.isFinite(openingB)) {
            comparison = -1;
          } else {
            comparison = openingA - openingB;
          }

          break;
        case "strongest_signal":
          comparison =
            calculateSignalStrength(b).score - calculateSignalStrength(a).score;
          break;
        case "recently_added":
          comparison = getCreatedTimestamp(b) - getCreatedTimestamp(a);
          break;
        case "recently_updated":
        case "latest_permit_date":
          // Restaurant leads: newest official filing first, matching
          // restaurants_with_latest_filing. Retail falls back to updated_at.
          comparison = usesOfficialFilingSort
            ? compareOfficialFilings(a, b)
            : getUpdatedTimestamp(b) - getUpdatedTimestamp(a);
          break;
        case "name_asc":
          comparison = getDisplayName(a).localeCompare(getDisplayName(b));
          break;
        case "name_desc":
          comparison = getDisplayName(b).localeCompare(getDisplayName(a));
          break;
        default:
          comparison = 0;
          break;
      }

      if (comparison !== 0) return comparison;

      const originalA = originalOrder.get(String(a.id)) ?? Number.MAX_SAFE_INTEGER;
      const originalB = originalOrder.get(String(b.id)) ?? Number.MAX_SAFE_INTEGER;

      if (originalA !== originalB) return originalA - originalB;

      return String(a.id).localeCompare(String(b.id));
    });
  }, [restaurants, filteredRestaurants, sortBy, usesOfficialFilingSort]); // eslint-disable-line react-hooks/exhaustive-deps

  // excludeResidential belongs here too: it is on by default and it removes
  // cards, so without it the header reported the unfiltered server total while
  // the list showed fewer.
  const hasCategoryFilters =
    conceptFilter.length > 0 ||
    cuisineFilter.length > 0 ||
    selectedFilters.operator.length > 0 ||
    retailFilter.length > 0;

  const hasNonDefaultLeadFilters =
    searchTerm.trim().length > 0 ||
    showRecentlyAdded ||
    sortBy === "added_this_week" ||
    hasActiveQuickFilters ||
    hasCategoryFilters;

  const hasClientSideLeadFilters = hasNonDefaultLeadFilters || excludeResidential;
  // While rows 50-999 load, counting the loaded rows would show "48" before
  // the real number. The default view uses the server's count instead; any
  // other filter shows "Counting..." until the whole list is in.
  const listIsPartial = restaurants.length < totalRestaurants;

  const displayedLeadCount: number | null = !hasClientSideLeadFilters
    ? totalRestaurants
    : !listIsPartial
      ? sortedRestaurants.length
      : !hasNonDefaultLeadFilters && nonResidentialTotal !== null
        ? nonResidentialTotal
        : null;

  const leadCountText =
    displayedLeadCount === null ? "Counting..." : displayedLeadCount.toLocaleString();

  const getLeadId = useCallback((restaurant: Restaurant) => String(restaurant.id), []);

  // Phone list: show cards in batches as the user scrolls.
  const visibleRestaurants = useMemo(
    () =>
      sortedRestaurants.slice(
        0,
        Math.min(visibleCardCount, sortedRestaurants.length)
      ),
    [sortedRestaurants, visibleCardCount]
  );

  const hasMoreCards = visibleCardCount < sortedRestaurants.length;
  const hasMoreOnServer = restaurants.length < totalRestaurants;

  // Phone list: prefetch evidence for the top 10 revealed cards eagerly;
  // desktop list reports visible cards itself via VirtualLeadList.
  const eagerMobilePrefetchIdsKey = visibleRestaurants
    .slice(0, 10)
    .map((restaurant) => String(restaurant.id))
    .join(",");

  useEffect(() => {
    if (!isMobile || loading || !eagerMobilePrefetchIdsKey) return;
    void prefetchRestaurantEvidence(eagerMobilePrefetchIdsKey.split(","));
  }, [isMobile, loading, prefetchRestaurantEvidence, eagerMobilePrefetchIdsKey]);

  const prefetchVisibleDesktopEvidence = useCallback(
    (ids: string[]) => {
      if (!isMobile) void prefetchRestaurantEvidence(ids.slice(0, 10));
    },
    [isMobile, prefetchRestaurantEvidence]
  );

  // handleLoadMore changes every render; the list needs a stable callback.
  const handleLoadMoreRef = useRef(handleLoadMore);
  handleLoadMoreRef.current = handleLoadMore;

  const loadMoreFromDesktopList = useCallback(() => {
    void handleLoadMoreRef.current();
  }, []);

  // The residential filter is applied to pins directly, on the pin's own
  // zoning, rather than by intersecting with the loaded lead list. The list is
  // paginated and the pins are not, so intersecting would collapse the map to
  // whatever page is loaded — and this filter is ON BY DEFAULT, so that would
  // shrink the default map for every user.
  const zoningFilteredPins = useMemo(
    () => (excludeResidential ? pins.filter((pin) => !isResidentialLead(pin)) : pins),
    [excludeResidential, pins]
  );

  // Category pills judge each pin on its own `category_keys` (the list's
  // predicate, computed server-side), like the residential filter above. The
  // list is paginated and the pins are not, so intersecting with the loaded
  // list would drop every matching lead past the first page from the map.
  const pinsJudgedOnOwnCategory = useMemo(
    () =>
      hasCategoryFilters &&
      zoningFilteredPins.every((pin) => Array.isArray(pin.category_keys)),
    [hasCategoryFilters, zoningFilteredPins]
  );

  const categoryFilteredPins = useMemo(
    () =>
      pinsJudgedOnOwnCategory
        ? zoningFilteredPins.filter(
            (pin) =>
              matchesCategoryKeys(
                pin.category_keys ?? [],
                conceptFilter,
                cuisineFilter,
                selectedFilters.operator
              ) && matchesRetailFilter(pin, retailFilter)
          )
        : zoningFilteredPins,
    [
      pinsJudgedOnOwnCategory,
      zoningFilteredPins,
      conceptFilter,
      cuisineFilter,
      selectedFilters.operator,
      retailFilter,
    ]
  );

  // Other client-side filters still sync map pins with the filtered list.
  // Use deferredSearchTerm so typing in the search box never blocks the keystroke frame.
  const hasActiveClientFilters = Boolean(
    deferredSearchTerm ||
      hasActiveQuickFilters ||
      (hasCategoryFilters && !pinsJudgedOnOwnCategory) ||
      showRecentlyAdded ||
      sortBy === "opening_soonest" ||
      sortBy === "added_this_week"
  );

  const mapPins = useMemo(() => {
    if (!hasActiveClientFilters) return categoryFilteredPins;
    const filteredIds = new Set(filteredRestaurants.map((r) => String(r.id)));

    return categoryFilteredPins.filter((p) => filteredIds.has(String(p.id)));
  }, [hasActiveClientFilters, filteredRestaurants, categoryFilteredPins]);

  // Reset visible card count when filters/sort/search change
  useEffect(() => {
    setVisibleCardCount(CARDS_PER_BATCH);
  }, [searchTerm, sortBy, JSON.stringify(selectedFilters), JSON.stringify(quickFilters), showRecentlyAdded, excludeResidential]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch more from server when we've scrolled through all client-side cards
  useEffect(() => {
    if (!hasMoreCards && hasMoreOnServer && !isLoadingMore && !loading) {
      void handleLoadMore();
    }
  }, [hasMoreCards, hasMoreOnServer, isLoadingMore, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // IntersectionObserver to auto-load more cards on scroll
  const loadMoreCards = useCallback(() => {
    setVisibleCardCount((prev) => prev + CARDS_PER_BATCH);
  }, []);

  useEffect(() => {
    return observeMobileListSentinel(sentinelEl, {
      hasMoreCards,
      onLoadMore: loadMoreCards,
      root: resolveScrollObserverRoot(mobileListScrollEl),
    });
  }, [sentinelEl, mobileListScrollEl, hasMoreCards, loadMoreCards]);

  const mobileMapPreviewRestaurants = useMemo(
    () => sortedRestaurants.slice(0, 6),
    [sortedRestaurants]
  );

  const handleCloseDetailPanel = useCallback(() => {
    endLeadView();
    detailHydrationRequestRef.current += 1;
    detailPanelIdRef.current = null;
    setIsDetailHydrating(false);
    setDetailHydrationError(null);
    setIsDetailPanelOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const detailPanelRestaurantRef = useRef(detailPanelRestaurant);
  detailPanelRestaurantRef.current = detailPanelRestaurant;
  const lookupCountRef = useRef(lookupCount);
  lookupCountRef.current = lookupCount;

  const handleRetryDetailHydration = useCallback(() => {
    if (detailPanelRestaurantRef.current) {
      void hydrateDetailPanelRestaurant(detailPanelRestaurantRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDetailLookupComplete = useCallback(
    (count: number) => {
      if (count > lookupCountRef.current) setShowLookupBanner(true);
      setLookupCount(count);
    },
    [setLookupCount]
  );

  // Mount only the active responsive tree so desktop never mounts a hidden
  // second Mapbox WebGL instance or duplicate lead list DOM.
  return (
    <div>
      {/* Job Progress Indicator - Shows when a job is active */}
      {jobId && <JobProgressIndicator jobId={jobId} />}

      {/* Lookup Usage Toast - slides in from top-right after a lookup */}
      <LookupUsageToast
        lookupCount={lookupCount}
        lookupLimit={lookupLimit}
        show={showLookupBanner}
        onDismiss={() => setShowLookupBanner(false)}
      />

      {isMobile ? (
      <div className="flex flex-col h-screen bg-gray-50">
        {/* Mobile Header */}
        <div className="border-b border-gray-200 bg-white px-3 pb-3 pt-2 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <h1 className="text-lg font-bold text-gray-900">OpeningSignal</h1>
            <Button
              variant={showMap ? "default" : "outline"}
              size="sm"
              onClick={() => setShowMap((prev) => !prev)}
              className="h-8 px-2.5 text-xs"
            >
              {showMap ? (
                <>
                  <List className="mr-1 h-4 w-4" />
                  List
                </>
              ) : (
                <>
                  <MapIcon className="mr-1 h-4 w-4" />
                  Map
                </>
              )}
            </Button>
          </div>

          <SearchBar
            value={searchTerm}
            onValueChange={setSearchTerm}
            placeholder="Search by name or address..."
            className="mb-2"
            inputClassName="text-base"
          />

          <div className="flex items-center gap-2">
            <Button
              variant={hasActiveFilters ? "default" : "outline"}
              size="sm"
              onClick={() => setShowMobileFilters(true)}
              title={`${filterOptions.zip_code_options.length} zip codes available`}
              className="h-8 shrink-0 gap-1.5 px-2.5 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
              {activeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/20 px-1 text-[10px] font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </Button>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger
                className={`h-8 w-full text-xs ${
                  hasActiveSort ? "border-blue-500 text-blue-700" : ""
                }`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Control Panel - Unified Sort & Filter */}
        <ControlPanel
          presentation="sheet"
          isOpen={showMobileFilters}
          onToggle={() => setShowMobileFilters((open) => !open)}
          hasActiveFilters={hasActiveFilters}
          activeFilterCount={activeFilterCount}
          zipCode={selectedFilters.zip_code}
          onZipCodeChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, zip_code: values }))
          }
          conceptType={selectedFilters.concept_type}
          onConceptTypeChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, concept_type: values }))
          }
          cuisine={selectedFilters.cuisine}
          onCuisineChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, cuisine: values }))
          }
          retailSubcategory={selectedFilters.retail_subcategory}
          onRetailSubcategoryChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, retail_subcategory: values }))
          }
          operator={selectedFilters.operator}
          onOperatorChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, operator: values }))
          }
          onClearAll={handleClearAllFilters}
          showRecentlyAdded={showRecentlyAdded}
          onRecentlyAddedChange={setShowRecentlyAdded}
          recentlyAddedCount={recentlyAddedIds.size}
          mostRecentDate={mostRecentDate}
          userTier={userTier}
          userEmail={userEmail}
          unlimitedZipcodes={unlimitedZipcodes}
          totalZips={totalZips}
          excludeResidential={excludeResidential}
          onExcludeResidentialChange={setExcludeResidential}
          showLeadTypeToggle={isAdmin}
          showRestaurantLeads={showRestaurantLeads}
          onShowRestaurantLeadsChange={setShowRestaurantLeads}
          showRetailLeads={showRetailLeads}
          onShowRetailLeadsChange={setShowRetailLeads}
          showMobileFloatingTrigger={false}
        />

        {/* Mobile Quick Filters */}
        <div className="px-3 py-2 bg-white border-b border-gray-200">
          <div className="flex flex-wrap gap-1.5">
            {/* Primary Filters */}
            {primaryFilters.map(({ key, label, icon: Icon, tooltip }) => (
              <FilterChip
                key={key}
                label={label}
                icon={Icon}
                active={quickFilters[key]}
                onClick={() => {
                  const next = !quickFilters[key];
                  setQuickFilters(prev => ({ ...prev, [key]: next }));
                }}
                title={tooltip}
              />
            ))}
            {sortPills.map(({ value, label, icon, tooltip }) => (
              <FilterChip
                key={value}
                label={label}
                icon={icon}
                active={sortBy === value}
                onClick={() => setSortBy(sortBy === value ? "lead_priority" : value)}
                title={tooltip}
              />
            ))}
            {hasActiveQuickFilters || hasActiveSort || retailMode ? (
              <FilterChip
                label="Clear"
                icon={X}
                onClick={handleClearAllFilters}
              />
            ) : null}
          </div>
        </div>

        {/* Mobile Content */}
        <div
          className="flex-1 relative bg-gray-50"
          style={{ minHeight: "400px" }}
        >
          {showMap ? (
            <>
              <RestaurantMap
                restaurants={mapPins}
                selectedRestaurant={selectedRestaurant}
                onRestaurantSelect={handleMapRestaurantSelect}
                onRestaurantDeselect={handleMapRestaurantDeselect}
              />

              {/* Mobile Map Lead Sheet */}
              <div className="absolute inset-x-2 bottom-2 z-40">
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white/95 shadow-xl backdrop-blur">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between border-b border-gray-100 px-3 py-2 text-left"
                    onClick={() =>
                      setIsMobileLeadSheetExpanded((prev) => !prev)
                    }
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <div className="h-1.5 w-7 rounded-full bg-gray-300" />
                      <span className="truncate text-sm font-medium text-gray-900">
                        {loading
                          ? "Loading leads..."
                          : `${leadCountText} ${
                              hasClientSideLeadFilters ? "matching " : ""
                            }restaurant${
                              displayedLeadCount !== 1 ? "s" : ""
                            } on map`}
                      </span>
                    </div>
                    {isMobileLeadSheetExpanded ? (
                      <ChevronDown className="h-4 w-4 text-gray-500" />
                    ) : (
                      <ChevronUp className="h-4 w-4 text-gray-500" />
                    )}
                  </button>

                  {isMobileLeadSheetExpanded && (
                    <div className="max-h-[46vh] space-y-2 overflow-y-auto px-2 pb-2 pt-2">
                      {loading ? (
                        <div className="px-2 py-3 text-center text-sm text-gray-600">
                          Loading restaurants...
                        </div>
                      ) : error ? (
                        <div className="px-2 py-3 text-center text-sm text-red-600">
                          <p>{error}</p>
                          <Button onClick={retryLoad} variant="outline" size="sm" className="mt-2">
                            Try again
                          </Button>
                        </div>
                      ) : mobileMapPreviewRestaurants.length === 0 ? (
                        <div className="px-2 py-3 text-center text-sm text-gray-600">
                          No restaurants match your current filters.
                        </div>
                      ) : (
                        <>
                          {mobileMapPreviewRestaurants.map((restaurant) => (
                            <LeadListRow
                              key={restaurant.id}
                              restaurant={restaurant}
                              showFilingDate={usesOfficialFilingSort}
                              isSaved={Boolean(restaurant.is_saved)}
                              isSavePending={savingRestaurantIds.has(String(restaurant.id))}
                              onSelect={handleListRestaurantSelect}
                              onToggleSaved={handleToggleSaved}
                              onPipelineChange={handlePipelineChange}
                              isSelected={selectedRestaurant?.id === restaurant.id}
                              wrapperClassName="lead-card-cv transform transition-transform duration-150 active:scale-[0.99]"
                            />
                          ))}
                          {sortedRestaurants.length >
                            mobileMapPreviewRestaurants.length && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full"
                              onClick={() => setShowMap(false)}
                            >
                              View Full List
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div ref={setMobileListScrollEl} className="h-full overflow-y-auto">
              {/* Results Header */}
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-700">
                    {loading
                      ? "Loading..."
                      : `${leadCountText} ${
                          hasClientSideLeadFilters ? "matching " : ""
                        }restaurants`}
                  </p>
                  <div className="flex items-center gap-2">
                    <CsvExportButton
                      leads={sortedRestaurants}
                      leadVertical={leadVertical}
                      canExport={CSV_EXPORT_VISIBLE && (isPaid || isAdmin)}
                      partial={listIsPartial}
                      disabled={loading}
                    />
                    {selectedRestaurant && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedRestaurant(null)}
                        className="text-xs"
                      >
                        Clear Selection
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Restaurant List */}
              <div className="p-3 space-y-3">
                {loading ? (
                  <div className="flex flex-col items-center justify-center py-8">
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      <span className="ml-3 text-gray-600">
                        Loading restaurants...
                      </span>
                    </div>
                    {loadingTooLong && (
                      <button
                        onClick={retryLoad}
                        className="mt-4 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Taking too long? Try again
                      </button>
                    )}
                  </div>
                ) : error ? (
                  <div className="text-center py-8">
                    <p className="mb-3 text-sm text-red-600">{error}</p>
                    <Button
                      onClick={retryLoad}
                      variant="outline"
                      size="sm"
                    >
                      Try again
                    </Button>
                  </div>
                ) : sortedRestaurants.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500 mb-4">
                      No restaurants found matching your criteria.
                    </p>
                    <Button
                      onClick={handleClearAllFilters}
                      variant="outline"
                      size="sm"
                    >
                      Clear Filters
                    </Button>
                  </div>
                ) : (
                  <>
                    {visibleRestaurants.map((restaurant) => (
                      <LeadListRow
                        key={restaurant.id}
                        restaurant={restaurant}
                        showFilingDate={usesOfficialFilingSort}
                        isSaved={Boolean(restaurant.is_saved)}
                        isSavePending={savingRestaurantIds.has(String(restaurant.id))}
                        onSelect={handleListRestaurantSelect}
                        onToggleSaved={handleToggleSaved}
                        onPipelineChange={handlePipelineChange}
                        onHoverStart={startHoverPrefetch}
                        onHoverCancel={cancelHoverPrefetch}
                        registerCardRef={registerCardRef}
                        isSelected={selectedRestaurant?.id === restaurant.id}
                        wrapperClassName="lead-card-cv transform transition-transform duration-150 active:scale-95"
                      />
                    ))}
                    {/* Infinite scroll sentinel (mobile) */}
                    {(hasMoreCards || (hasMoreOnServer && !isLoadingMore)) && (
                      <div ref={setSentinelEl} className="h-4" />
                    )}
                    {isLoadingMore && (
                      <div className="flex items-center justify-center py-3">
                        <div className="w-5 h-5 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      ) : (
      <div className="flex h-screen bg-gray-50">
        <div className="flex flex-col w-[380px] min-w-[340px] max-w-[420px] bg-white border-r border-gray-200 overflow-y-auto">
          {/* Header Section with App Name, Search, and Controls */}
          <div className="sticky top-0 bg-white z-10 border-b border-gray-200">
            {/* App Name */}
            <div className="px-4 pt-3 pb-2">
              <h1 className="text-xl font-bold" style={{ color: "#0B1215" }}>
                OpeningSignal
              </h1>
            </div>

            {/* Search Bar - Clean with subtle focus */}
            <div className="px-4 pb-3">
              <div className="relative">
                <svg
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  style={{ color: "#020C1A" }}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <SearchBar
                  value={searchTerm}
                  onValueChange={setSearchTerm}
                  placeholder="Search by name or address..."
                  inputClassName="text-gray-900"
                />
              </div>
            </div>

            {/* Filter & Sort Controls - Full Width */}
            <div className="px-4 pb-2 border-t border-gray-200 pt-1 space-y-1.5">
              {/* Sort and Filter on same line - Full Width */}
              <div className="flex items-center gap-2">
                {/* Sort Dropdown */}
                <div className="flex-1">
                  <Select value={sortBy} onValueChange={setSortBy}>
                    <SelectTrigger style={{ color: "#0B1215" }} className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sortOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Filter Popover */}
                <Popover
                  open={showDesktopFilters}
                  onOpenChange={setShowDesktopFilters}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 flex-1 border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 focus:ring-blue-500 justify-start h-9"
                    >
                      <svg
                        className="w-4 h-4 flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        style={{ color: "#0B1215" }}
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                        />
                      </svg>
                      <span style={{ color: "#0B1215" }}>Filters</span>
                      {(selectedFilters.zip_code.length > 0 ||
                        selectedFilters.concept_type.length > 0 ||
                        selectedFilters.cuisine.length > 0 ||
                        selectedFilters.operator.length > 0 ||
                        retailFilter.length > 0 ||
                        showRecentlyAdded) && (
                        <span className="inline-flex items-center justify-center px-1.5 py-0.5 bg-blue-600 text-white text-xs rounded-full font-medium ml-auto">
                          {selectedFilters.zip_code.length +
                            selectedFilters.concept_type.length +
                            selectedFilters.cuisine.length +
                            selectedFilters.operator.length +
                            retailFilter.length +
                            (showRecentlyAdded ? 1 : 0)}
                        </span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[calc(100vw-2rem)] max-w-[28rem] max-h-[min(72vh,40rem)] overflow-y-auto overscroll-contain p-3 bg-white border-gray-300">
                    <ControlPanel
                      presentation="inline"
                      isOpen={true}
                      onToggle={() => setShowDesktopFilters(false)}
                      hasActiveFilters={hasActiveFilters}
                      activeFilterCount={activeFilterCount}
                      zipCode={selectedFilters.zip_code}
                      onZipCodeChange={(values) =>
                        setSelectedFilters((prev) => ({
                          ...prev,
                          zip_code: values,
                        }))
                      }
                      conceptType={selectedFilters.concept_type}
                      onConceptTypeChange={(values) =>
                        setSelectedFilters((prev) => ({
                          ...prev,
                          concept_type: values,
                        }))
                      }
                      cuisine={selectedFilters.cuisine}
                      onCuisineChange={(values) =>
                        setSelectedFilters((prev) => ({ ...prev, cuisine: values }))
                      }
                      retailSubcategory={selectedFilters.retail_subcategory}
                      onRetailSubcategoryChange={(values) =>
                        setSelectedFilters((prev) => ({ ...prev, retail_subcategory: values }))
                      }
                      operator={selectedFilters.operator}
                      onOperatorChange={(values) =>
                        setSelectedFilters((prev) => ({ ...prev, operator: values }))
                      }
                      onClearAll={handleClearAllFilters}
                      showRecentlyAdded={showRecentlyAdded}
                      onRecentlyAddedChange={setShowRecentlyAdded}
                      recentlyAddedCount={recentlyAddedIds.size}
                      mostRecentDate={mostRecentDate}
                      userTier={userTier}
                      userEmail={userEmail}
                      unlimitedZipcodes={unlimitedZipcodes}
                      totalZips={totalZips}
                      excludeResidential={excludeResidential}
                      onExcludeResidentialChange={setExcludeResidential}
                      showLeadTypeToggle={isAdmin}
                      showRestaurantLeads={showRestaurantLeads}
                      onShowRestaurantLeadsChange={setShowRestaurantLeads}
                      showRetailLeads={showRetailLeads}
                      onShowRetailLeadsChange={setShowRetailLeads}
                      showMobileFloatingTrigger={false}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Quick Filter Buttons */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {primaryFilters.map(({ key, label, icon: Icon, tooltip }) => (
                  <FilterChip
                    key={key}
                    label={label}
                    icon={Icon}
                    active={quickFilters[key]}
                    onClick={() => {
                      const next = !quickFilters[key];
                      setQuickFilters(prev => ({ ...prev, [key]: next }));
                    }}
                    title={tooltip}
                  />
                ))}
                {sortPills.map(({ value, label, icon, tooltip }) => (
                  <FilterChip
                    key={value}
                    label={label}
                    icon={icon}
                    active={sortBy === value}
                    onClick={() => setSortBy(sortBy === value ? "lead_priority" : value)}
                    title={tooltip}
                  />
                ))}
                {hasActiveQuickFilters || hasActiveSort || retailMode ? (
                  <FilterChip
                    label="Clear"
                    icon={X}
                    onClick={handleClearAllFilters}
                  />
                ) : null}
              </div>
            </div>
          </div>

          {/* Restaurant List */}
          <div ref={desktopListScrollRef} className="flex-1 overflow-y-auto bg-white">
            <div className="px-3 py-3">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="w-10 h-10 border-2 border-primary/20 border-t-primary rounded-full animate-spin mb-4"></div>
                  <p className="text-muted-foreground text-sm font-medium">
                    Loading...
                  </p>
                  {loadingTooLong && (
                    <button
                      onClick={retryLoad}
                      className="mt-4 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Taking too long? Try again
                    </button>
                  )}
                </div>
              ) : error ? (
                <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                  <p className="text-destructive text-sm font-medium">
                    {error}
                  </p>
                  <Button onClick={retryLoad} variant="outline" size="sm" className="mt-3">
                    Try again
                  </Button>
                </div>
              ) : sortedRestaurants.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground text-sm">
                    No restaurants found matching your criteria.
                  </p>
                </div>
              ) : (
                <div>
                  {/* Results Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-2">
                    <p
                      className="text-lg font-semibold mt-1"
                      style={{ color: "#0B1215" }}
                    >
                      {leadCountText}{" "}
                      <span className="text-blue-600">
                        {hasClientSideLeadFilters ? "matching restaurants" : "restaurants"}
                      </span>
                    </p>
                    <CsvExportButton
                      leads={sortedRestaurants}
                      leadVertical={leadVertical}
                      canExport={CSV_EXPORT_VISIBLE && (isPaid || isAdmin)}
                      partial={listIsPartial}
                      disabled={loading}
                    />
                  </div>

                  {/* Restaurant Cards: only the ones near the screen render. */}
                  <div>
                    <VirtualLeadList
                      ref={virtualListRef}
                      items={sortedRestaurants}
                      getId={getLeadId}
                      scrollRef={desktopListScrollRef}
                      itemProps={hoverPrefetchProps}
                      onVisibleIdsChange={prefetchVisibleDesktopEvidence}
                      onNearEnd={loadMoreFromDesktopList}
                      renderItem={(restaurant) => (
                        <RestaurantCardCompact
                          restaurant={restaurant}
                          showFilingDate={usesOfficialFilingSort}
                          isSaved={Boolean(restaurant.is_saved)}
                          isSavePending={savingRestaurantIds.has(String(restaurant.id))}
                          onSelect={handleListRestaurantSelect}
                          onToggleSaved={handleToggleSaved}
                          onPipelineChange={handlePipelineChange}
                          isSelected={selectedRestaurant?.id === restaurant.id}
                        />
                      )}
                    />
                    {isLoadingMore && (
                      <div className="flex items-center justify-center py-4">
                        <div className="w-5 h-5 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex-1 h-full overflow-hidden relative">
          <RestaurantMap
            restaurants={mapPins}
            selectedRestaurant={selectedRestaurant}
            onRestaurantSelect={handleMapRestaurantSelect}
            onRestaurantDeselect={handleMapRestaurantDeselect}
          />
        </div>
      </div>
      )}

      {/* Restaurant Detail Panel */}
      {detailPanelRestaurant ? (
        <RestaurantDetailPanel
          salesforceEligible={salesforceEligible}
          crmEligible={salesforceEligible}
          restaurant={detailPanelRestaurant}
          isOpen={isDetailPanelOpen}
          onClose={handleCloseDetailPanel}
          isSaved={Boolean(detailPanelRestaurant.is_saved)}
          isSavePending={savingRestaurantIds.has(
            String(detailPanelRestaurant.id)
          )}
          onToggleSaved={handleToggleSaved}
          isHydrating={isDetailHydrating}
          hydrationError={detailHydrationError}
          onRetryHydration={handleRetryDetailHydration}
          onPipelineChange={handlePipelineChange}
          lookupLimitReached={lookupLimitReached}
          onLookupComplete={handleDetailLookupComplete}
          contactEnrichmentTier={userTier}
        />
      ) : null}

      {/* User menu (bottom-right) */}
      <div className={`fixed right-4 z-[60] ${isMobile ? "bottom-24" : "bottom-6"}`}>
        <UserMenu
          email={userEmail}
          avatarUrl={userAvatarUrl}
          className={isMobile ? "h-11 w-11" : "h-12 w-12"}
          items={[
            {
              label: "Settings",
              icon: Settings,
              onSelect: () => {
                const nextParams = new URLSearchParams(searchParams.toString());
                nextParams.set("settings", "1");
                const nextQuery = nextParams.toString();
                router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
                  scroll: false,
                });
              },
            },
            {
              label: "Log out",
              icon: LogOut,
              onSelect: async () => {
                const clearSupabaseAuthStorage = () => {
                  if (typeof window === "undefined") return;
                  const storages: Storage[] = [];

                  try {
                    storages.push(window.localStorage);
                  } catch {}

                  try {
                    storages.push(window.sessionStorage);
                  } catch {}

                  const patterns = [/^sb-.*-auth-token$/i, /^supabase\.auth\.token$/i];

                  for (const storage of storages) {
                    const keys: string[] = [];

                    for (let i = 0; i < storage.length; i++) {
                      const key = storage.key(i);

                      if (key) keys.push(key);
                    }

                    for (const key of keys) {
                      if (patterns.some((pattern) => pattern.test(key))) {
                        storage.removeItem(key);
                      }
                    }
                  }
                };

                try {
                  localStorage.removeItem("os_ref");
                  const supabase = getSupabaseClient();

                  if (supabase) {
                    await supabase.auth.signOut({ scope: "local" });
                  }
                } catch {
                  try {
                    const supabase = getSupabaseClient();

                    if (supabase) {
                      await supabase.auth.signOut();
                    }
                  } catch {
                    // ignore
                  }
                } finally {
                  setUserEmail(null);
                  setUserAvatarUrl(null);
                  clearSupabaseAuthStorage();
                  window.location.assign("/");
                }
              },
            },
          ]}
        />
      </div>
    </div>
  );
};

export default RestaurantLayout;
