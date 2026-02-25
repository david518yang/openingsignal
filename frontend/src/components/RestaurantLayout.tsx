"use client";
import { useState, useEffect, useRef } from "react";
import { Restaurant } from "../lib/api";
import { RestaurantCardCompact } from "./RestaurantCardCompact";
import { RestaurantDetailPanel } from "./RestaurantDetailPanel";
import { PipelineStage } from "@/types/pipeline";
import { RestaurantMapView as RestaurantMap } from "./RestaurantMapView";
import { motion } from "framer-motion";
import { ControlPanel } from "./ControlPanel";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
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
  Phone,
  Calendar,
  CalendarDays,
  CalendarRange,
  TrendingUp,
  Wine,
  Sparkles,
  Store,
  HardHat,
  FileText,
  Building2,
  RefreshCw,
  Gavel,
  Bookmark,
} from "lucide-react";
import { calculateSignalStrength } from "@/lib/signal-strength";
import { DeepDiveModal } from "./DeepDiveModal";
import { PeopleDiveModal } from "./PeopleDiveModal";
import Link from "next/link";
import { getSupabaseClient } from "../lib/supabase-client";
import { JobProgressIndicator } from "./JobProgressIndicator";
import { LookupUsageToast } from "./LookupUsageBanner";
import { trackEvent } from "@/lib/mixpanel";
import { useDebouncedTrack } from "@/hooks/useTrackEvent";
import { usePaidStatus } from "@/hooks/usePaidStatus";

interface RestaurantLayoutProps {
  jobId?: string;
}

const LEADS_PER_PAGE = 200;

const RestaurantLayout = ({ jobId }: RestaurantLayoutProps = {}) => {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingTooLong, setLoadingTooLong] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalRestaurants, setTotalRestaurants] = useState<number>(0);
  const [listPage, setListPage] = useState<number>(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isFetchingAllPages, setIsFetchingAllPages] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const cardRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Mobile state
  const { isMobile } = useMobile();
  const [showMap, setShowMap] = useState(true); // Show map by default
  const [showControlPanel, setShowControlPanel] = useState(false); // Unified control panel state
  const [isMobileLeadSheetExpanded, setIsMobileLeadSheetExpanded] =
    useState(true);

  // Deep Dive State
  const [isDeepDiveOpen, setIsDeepDiveOpen] = useState(false);
  const [isDeepDiveLoading, setIsDeepDiveLoading] = useState(false);
  const [deepDiveResults, setDeepDiveResults] = useState<any | null>(null);
  const [deepDiveError, setDeepDiveError] = useState<string | null>(null);
  const [selectedRestaurantForDive, setSelectedRestaurantForDive] =
    useState<Restaurant | null>(null);

  // People Deep Dive State
  const [isPeopleDiveOpen, setIsPeopleDiveOpen] = useState(false);
  const [isPeopleDiveLoading, setIsPeopleDiveLoading] = useState(false);
  const [peopleDiveResults, setPeopleDiveResults] = useState<any | null>(null);
  const [peopleDiveError, setPeopleDiveError] = useState<string | null>(null);
  const [selectedRestaurantForPeopleDive, setSelectedRestaurantForPeopleDive] =
    useState<Restaurant | null>(null);

  // Detail Panel State
  const [isDetailPanelOpen, setIsDetailPanelOpen] = useState(false);
  const [detailPanelRestaurant, setDetailPanelRestaurant] = useState<Restaurant | null>(null);
  const [savingRestaurantIds, setSavingRestaurantIds] = useState<Set<string>>(new Set());

  const [selectedFilters, setSelectedFilters] = useState<{
    zip_code: string[];
  }>({
    zip_code: [],
  });
  const [filterOptions, setFilterOptions] = useState<{
    zip_code_options: string[];
  }>({
    zip_code_options: [],
  });
  // Track if we've loaded initial zip options (don't overwrite with filtered results)
  const [hasLoadedInitialZipOptions, setHasLoadedInitialZipOptions] = useState(false);

  // Sort state - default to best leads for sales reps
  const [sortBy, setSortBy] = useState<string>("lead_priority");
  const sortOptions = [
    { value: "lead_priority", label: "Best leads" },
    { value: "opening_soonest", label: "Opening soonest" },
    { value: "strongest_signal", label: "Strongest signal" },
    { value: "recently_added", label: "Recently added" },
    { value: "name_asc", label: "Name A-Z" },
    { value: "name_desc", label: "Name Z-A" },
  ];

  // Quick Filter State for Sales Reps
  const [quickFilters, setQuickFilters] = useState({
    // Primary filters (visible as buttons)
    notOpenYet: false, // Not yet operational - best leads
    openingThisWeek: false,
    openingThisMonth: false,
    openingSoon: false, // 60 days
    hasPhone: false,
    strongSignal: false,
    newLeads: false,
    saved: false,
    // Secondary filters (in Filters popover)
    nowOpen: false,
    recentPermits: false,
    recentFiling: false,
    hasAlcoholLicense: false,
    sosActive: false,
    zoningFiling: false,
  });

  // Filter button configuration with explanations
  const primaryFilters = [
    { key: 'notOpenYet' as const, label: 'Not Open', icon: Store, tooltip: 'Restaurants not yet operational - your best leads' },
    { key: 'openingThisWeek' as const, label: 'This Week', icon: Calendar, tooltip: 'Opening within 7 days - contact urgently!' },
    { key: 'openingThisMonth' as const, label: 'This Month', icon: CalendarDays, tooltip: 'Opening within 30 days - prime time to reach out' },
    { key: 'openingSoon' as const, label: '60 Days', icon: CalendarRange, tooltip: 'Opening within 60 days - build your pipeline' },
    { key: 'hasPhone' as const, label: 'Has Phone', icon: Phone, tooltip: 'Has a phone number on file' },
    { key: 'strongSignal' as const, label: 'Strong', icon: TrendingUp, tooltip: 'High-quality lead with 70%+ signal score' },
    { key: 'newLeads' as const, label: 'New', icon: Sparkles, tooltip: 'Uncontacted restaurants - fresh opportunities' },
    { key: 'saved' as const, label: 'Saved', icon: Bookmark, tooltip: 'Locations you saved for follow-up' },
  ];

  const secondaryFilters = [
    { key: 'nowOpen' as const, label: 'Now Open', icon: Store, tooltip: 'Already operational per Google Maps' },
    { key: 'recentPermits' as const, label: 'Recent Permits', icon: HardHat, tooltip: 'Building permit issued in last 90 days' },
    { key: 'recentFiling' as const, label: 'New Filing', icon: FileText, tooltip: 'Business registered in last 90 days' },
    { key: 'hasAlcoholLicense' as const, label: 'Alcohol', icon: Wine, tooltip: 'Has an alcohol license' },
    { key: 'sosActive' as const, label: 'SOS Active', icon: Building2, tooltip: 'Active status with Secretary of State' },
    { key: 'zoningFiling' as const, label: 'Zoning Filing', icon: Gavel, tooltip: 'Has a CUB/RBPA zoning entitlement filing' },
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
  const [isInitialZipcodesResolved, setIsInitialZipcodesResolved] =
    useState(false);
  // Store profile zip codes separately so they're always available in filter options
  const [profileZipCodes, setProfileZipCodes] = useState<string[]>([]);

  // Plan/tier info for zip code limits
  const { userTier, lookupCount, lookupLimit, lookupLimitReached, refreshLookupCount } = usePaidStatus();
  const [showLookupBanner, setShowLookupBanner] = useState(false);

  // Analytics refs
  const debouncedTrack = useDebouncedTrack(500);
  const prevQuickFiltersRef = useRef(quickFilters);
  const sortByInitialRender = useRef(true);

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
    const resolveAvatarUrl = (user: any): string | null => {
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
    const loadProfileZipcodes = async () => {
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

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("zipcodes")
          .eq("user_id", userId)
          .single();

        if (profileError) {
          console.warn(
            "[RestaurantMap] Failed to load profile zipcodes:",
            profileError
          );
          setIsInitialZipcodesResolved(true);
          return;
        }

        const raw = (profile as any)?.zipcodes;
        const zips = Array.isArray(raw)
          ? Array.from(
              new Set(
                raw
                  .map((z: any) => String(z ?? "").trim())
                  .filter((z: string) => z.length > 0)
              )
            )
          : [];

        if (zips.length > 0) {
          setProfileZipCodes(zips);
          setSelectedFilters((prev) => ({
            ...prev,
            zip_code: zips,
          }));
        }
      } catch (e) {
        console.warn("[RestaurantMap] Failed to resolve initial zipcodes:", e);
      } finally {
        setIsInitialZipcodesResolved(true);
      }
    };

    loadProfileZipcodes();
  }, []);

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
    showRecentlyAdded ||
    hasActiveQuickFilters;
  const hasActiveSort = sortBy !== "lead_priority"; // Default sort doesn't count as "active"

  // Count active quick filters for badge
  const activeQuickFilterCount = Object.values(quickFilters).filter(Boolean).length;
  const activeFilterCount =
    selectedFilters.zip_code.length +
    activeQuickFilterCount +
    (showRecentlyAdded ? 1 : 0);

  useEffect(() => {
    // Track if this effect should be cancelled (for cleanup when filters change)
    let isCancelled = false;

    const fetchRestaurants = async () => {
      if (!isInitialZipcodesResolved) return;
      console.log("🔄 Starting to fetch restaurants...");
      setLoading(true);
      setError(null);
      setListPage(1);
      setIsFetchingAllPages(false);
      // Clear existing restaurants immediately when filters change
      setRestaurants([]);

      try {
        // Get session token for authenticated API calls
        const supabase = getSupabaseClient();
        const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
        const accessToken = session?.access_token;
        const zipFilters =
          selectedFilters.zip_code.length > 0
            ? selectedFilters.zip_code
            : undefined;
        const perPage = LEADS_PER_PAGE;

        console.log("📡 Making API call...", {
          perPage,
          zipFilters,
          hasToken: !!accessToken,
        });

        const data = await api.getRestaurants({
          page: 1,
          per_page: perPage,
          zip_code: zipFilters,
        }, accessToken);

        // Check if this fetch was cancelled (filters changed while fetching)
        if (isCancelled) {
          console.log("🚫 Fetch cancelled - filters changed");
          return;
        }

        console.log("✅ API call successful:", data);
        console.log("📊 Total restaurants:", data.total);
        console.log(
          "🍽️ First restaurant:",
          data.restaurants[0]?.restaurant_name ||
            data.restaurants[0]?.dba_name ||
            data.restaurants[0]?.llc_name
        );

        // Set restaurants from the filtered response
        setRestaurants(data.restaurants);
        setTotalRestaurants(data.total || 0);

        // Extract unique zip codes from all restaurants
        // Parse comma-separated zip codes (home-based businesses) into individual values
        const allZipCodes = Array.from(
          new Set(
            data.restaurants
              .flatMap((r) => {
                const raw = (r.zip_code || "").trim();
                if (!raw) return [];
                return raw.split(",").map((z: string) => z.trim()).filter((z: string) => z.length > 0);
              })
          )
        ).sort() as string[];

        // Only update zip code options on initial load, not when filtering
        // This preserves the full list of available zip codes for the filter dropdown
        if (!hasLoadedInitialZipOptions) {
          // Combine API zip codes with profile zip codes to ensure user's territory is always available
          const combinedZipCodes = Array.from(
            new Set([...allZipCodes, ...profileZipCodes])
          ).sort();
          setFilterOptions({
            zip_code_options: combinedZipCodes,
          });
          setHasLoadedInitialZipOptions(true);
        }

        setLoading(false);
        console.log("🎉 Restaurant first page loaded successfully!");

        // Hydrate remaining rows for map markers in a single background request.
        // This avoids many sequential paginated calls and keeps first paint fast.
        if ((data.total || 0) > data.restaurants.length) {
          setIsFetchingAllPages(true);
          try {
            const hydrated = await api.getRestaurants(
              {
                page: 1,
                per_page: 5000,
                zip_code: zipFilters,
              },
              accessToken
            );

            if (isCancelled) {
              console.log("🚫 Background hydration cancelled");
              return;
            }

            setRestaurants((prev) => {
              const map = new Map(prev.map((r) => [String(r.id), r]));
              for (const r of hydrated.restaurants || []) {
                map.set(String(r.id), r);
              }
              return Array.from(map.values());
            });
            setTotalRestaurants(hydrated.total || data.total || 0);
            console.log("🗺️ Background hydration complete");
          } catch (bgErr) {
            console.warn("⚠️ Background hydration failed", bgErr);
          } finally {
            if (!isCancelled) setIsFetchingAllPages(false);
          }
        }
      } catch (err) {
        if (isCancelled) return; // Don't set error state if cancelled
        const errorMessage =
          err instanceof Error ? err.message : "Unknown error";
        console.error("❌ Error fetching restaurants:", err);
        setError(`Failed to fetch restaurants: ${errorMessage}`);
        setIsFetchingAllPages(false);
        setLoading(false);
      }
    };

    fetchRestaurants();

    // Cleanup: cancel this effect when filters change
    return () => {
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selectedFilters), isInitialZipcodesResolved]);

  const handleLoadMore = async () => {
    if (loading || isLoadingMore) return;

    if (hasBufferedNextPage) {
      setListPage((prev) => prev + 1);
      return;
    }

    if (!hasMoreOnServer) return;

    setIsLoadingMore(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
      const accessToken = session?.access_token;

      const nextServerPage = Math.floor(restaurants.length / LEADS_PER_PAGE) + 1;
      const next = await api.getRestaurants(
        {
          page: nextServerPage,
          per_page: LEADS_PER_PAGE,
          zip_code:
            selectedFilters.zip_code.length > 0
              ? selectedFilters.zip_code
              : undefined,
        },
        accessToken
      );

      setRestaurants((prev) => {
        const map = new Map(prev.map((r) => [String(r.id), r]));
        for (const r of next.restaurants || []) {
          map.set(String(r.id), r);
        }
        return Array.from(map.values());
      });
      setTotalRestaurants(next.total || totalRestaurants);
      setListPage((prev) => prev + 1);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      setError(`Failed to load more restaurants: ${errorMessage}`);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Load recently added restaurants
  useEffect(() => {
    const loadRecentlyAddedRestaurants = async () => {
      try {
        console.log("[Recently Added] Loading...");
        const response = await fetch("/api/restaurants/recently-added");
        if (response.ok) {
          const data = await response.json();
          console.log("[Recently Added] Data:", {
            count: data.count,
            mostRecentDate: data.most_recent_date,
          });
          setRecentlyAddedIds(new Set(data.restaurant_ids));
          setMostRecentDate(data.most_recent_date);
        }
      } catch (err) {
        console.error("[Recently Added] Error:", err);
      }
    };
    loadRecentlyAddedRestaurants();
  }, []);

  const handleDeepDive = async (restaurant: Restaurant) => {
    // Reset state BEFORE opening modal to prevent stale data from showing
    setDeepDiveResults(null);
    setDeepDiveError(null);
    setIsDeepDiveLoading(true);
    trackEvent("Deep Dive Started", {
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.restaurant_name || restaurant.dba_name || restaurant.llc_name,
    });
    setSelectedRestaurantForDive(restaurant);
    setIsDeepDiveOpen(true);

    const streamStartTime = Date.now();
    console.log("🚀 DEEP_DIVE_START", {
      timestamp: new Date().toISOString(),
      restaurant:
        restaurant.restaurant_name ||
        restaurant.dba_name ||
        restaurant.llc_name,
      address: restaurant.address,
    });

    try {
      // Try streaming first, fall back to non-streaming if not available
      try {
        console.log("📡 INITIATING_STREAM", {
          timestamp: new Date().toISOString(),
          endpoint: "/api/deep_dive/stream",
        });

        const generator = api.deepDiveStream(
          restaurant.restaurant_name ||
            restaurant.dba_name ||
            restaurant.llc_name ||
            "",
          restaurant.address || ""
        );

        let updateCount = 0;
        for await (const streamData of generator) {
          updateCount++;
          const elapsedTime = Date.now() - streamStartTime;

          console.log(`📊 STREAM_UPDATE_#${updateCount}`, {
            timestamp: new Date().toISOString(),
            step: streamData.step,
            status: streamData.status,
            elapsedTime: `${elapsedTime}ms`,
            hasOpeningSignals: !!streamData.analysis?.opening_signals,
            sourcesCount:
              streamData.analysis?.opening_signals?.search_results?.results
                ?.length,
            hasMapsData: !!streamData.analysis?.google_maps_data,
            hasSynthesis: !!streamData.analysis?.synthesis,
          });

          // Update results as each step completes
          console.log(`🔄 SETTING_RESULTS_UPDATE_#${updateCount}`, {
            timestamp: new Date().toISOString(),
            step: streamData.step,
          });

          setDeepDiveResults(streamData.analysis);

          if (
            streamData.status === "complete" ||
            streamData.status === "error"
          ) {
            console.log("✅ STREAM_COMPLETE_OR_ERROR", {
              timestamp: new Date().toISOString(),
              status: streamData.status,
              totalTime: `${Date.now() - streamStartTime}ms`,
              totalUpdates: updateCount,
            });

            setIsDeepDiveLoading(false);
            break;
          }
        }
      } catch (streamError) {
        console.warn("⚠️ STREAMING_FALLBACK", {
          timestamp: new Date().toISOString(),
          error:
            streamError instanceof Error
              ? streamError.message
              : String(streamError),
        });
        // Fall back to non-streaming API
        const results = await api.performDeepDive(
          restaurant.restaurant_name ||
            restaurant.dba_name ||
            restaurant.llc_name ||
            "",
          restaurant.address || ""
        );
        console.log("📥 NON_STREAMING_RESULT_RECEIVED", {
          timestamp: new Date().toISOString(),
          hasSynthesis: !!results.synthesis,
          totalTime: `${Date.now() - streamStartTime}ms`,
        });
        setDeepDiveResults(results);
        setIsDeepDiveLoading(false);
      }
    } catch (err) {
      console.error("❌ DEEP_DIVE_ERROR", {
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Deep dive failed",
        totalTime: `${Date.now() - streamStartTime}ms`,
      });
      setDeepDiveError(err instanceof Error ? err.message : "Deep dive failed");
      setIsDeepDiveLoading(false);
    }
  };

  const handlePeopleDive = async (restaurant: Restaurant) => {
    // Reset state BEFORE opening modal to prevent stale data from showing
    setPeopleDiveResults(null);
    setPeopleDiveError(null);
    setIsPeopleDiveLoading(true);
    trackEvent("People Dive Started", {
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.restaurant_name || restaurant.dba_name || restaurant.llc_name,
    });
    setSelectedRestaurantForPeopleDive(restaurant);
    setIsPeopleDiveOpen(true);

    const startTime = Date.now();
    const stepTimings: { [key: string]: number } = {};
    let lastStepTime = startTime;

    console.log("👥 PEOPLE_DIVE_START", {
      timestamp: new Date().toISOString(),
      entity_name:
        restaurant.business_entity_name ||
        restaurant.llc_name ||
        restaurant.dba_name,
      address: restaurant.address,
    });

    try {
      const businessName =
        restaurant.business_entity_name ||
        restaurant.llc_name ||
        restaurant.dba_name ||
        "";
      let streamedPeople: any[] = [];
      let currentStep = "";
      let entityData: any = null;

      // Use streaming API to get real-time updates
      try {
        console.log("📡 Using streaming CA SOS search...");
        const generator = api.performPeopleDiveStream(
          businessName,
          restaurant.address || ""
        );

        let lastEventTime: number | null = null;
        const timeoutDuration = 15000; // 15 seconds without events = stream complete
        let streamEnded = false;
        let firstEventReceived = false;

        // Set up a timeout to detect stream end (only after first event)
        let completionTimeout: NodeJS.Timeout | null = setInterval(() => {
          if (!firstEventReceived) {
            // Haven't received first event yet, keep waiting
            return;
          }

          if (
            lastEventTime &&
            Date.now() - lastEventTime > timeoutDuration &&
            !streamEnded
          ) {
            console.log(
              "⏳ Stream timeout - no new events for 15 seconds, marking as complete"
            );
            streamEnded = true;
            if (completionTimeout) {
              clearInterval(completionTimeout);
            }
          }
        }, 500);

        for await (const streamData of generator) {
          const now = Date.now();

          // Mark first event received
          if (!firstEventReceived) {
            firstEventReceived = true;
            console.log(
              "📨 First stream event received, starting completion timeout..."
            );
          }

          lastEventTime = now;
          currentStep = streamData.step;

          // Track timing for each step
          if (streamData.step && streamData.step !== currentStep) {
            const stepDuration = now - lastStepTime;
            if (!stepTimings[currentStep]) {
              stepTimings[currentStep] = stepDuration;
            }
            lastStepTime = now;
          }

          console.log(`👥 Stream Update: ${streamData.step}`, {
            ...streamData,
            elapsed: `${now - startTime}ms`,
            stepTime: `${now - lastStepTime}ms`,
          });

          // If response has people array directly (complete response), use it
          if (streamData.success && Array.isArray(streamData.people)) {
            streamedPeople = streamData.people;
            console.log(`✨ Found ${streamedPeople.length} people in response`);
          }

          // Handle person_found events - collect people as they arrive (for streaming responses)
          if (streamData.step === "person_found" && streamData.person_found) {
            const person = streamData.person_found;
            streamedPeople.push(person);
            console.log(`✨ Found person: ${person.name}`, {
              totalPeopleFound: streamedPeople.length,
              elapsed: `${now - startTime}ms`,
            });
          }

          // Handle entity - from complete response or entity_found event
          if (streamData.entity && !entityData) {
            entityData = streamData.entity;
            console.log(
              `🏢 Entity found: ${streamData.query || businessName}`,
              {
                elapsed: `${now - startTime}ms`,
              }
            );
          }

          // Build result object incrementally and update UI in real-time
          const partialResults = {
            entity_name:
              streamData.query || streamData.entity_name || businessName,
            address: restaurant.address,
            status: streamData.status || "processing",
            step: currentStep,
            message: streamData.message,
            entity: streamData.entity || entityData || {},
            filing_agent: streamData.filing_agent
              ? {
                  name: streamData.filing_agent.name,
                  title: "Filing Agent",
                }
              : entityData?.filing_agent
              ? {
                  name: entityData.filing_agent,
                  title: "Filing Agent",
                }
              : { name: "Information pending", title: "Filing Agent" },
            people: streamedPeople,
            total_people_found: streamedPeople.length,
          };

          setPeopleDiveResults(partialResults);

          // When complete (explicit status or stream ends), mark as done
          if (
            streamData.status === "complete" ||
            streamData.step === "complete" ||
            streamEnded
          ) {
            if (completionTimeout) {
              clearInterval(completionTimeout);
            }
            const totalTime = now - startTime;

            // Log detailed timing breakdown
            console.log("⏱️ TIMING BREAKDOWN", {
              total: `${totalTime}ms`,
              steps: stepTimings,
              perPerson:
                streamedPeople.length > 0
                  ? `${(totalTime / streamedPeople.length).toFixed(0)}ms/person`
                  : "N/A",
            });

            console.log("✅ PEOPLE_DIVE_STREAM_COMPLETE", {
              timestamp: new Date().toISOString(),
              totalTime: `${totalTime}ms`,
              peopleFound: streamedPeople.length,
              reason: streamData.status === "complete" ? "explicit" : "timeout",
            });

            // Set final results with complete status and mark loading as done
            console.log("📝 Setting final results with isComplete: true");
            setPeopleDiveResults({
              ...partialResults,
              status: "complete",
              isComplete: true,
            });
            setIsPeopleDiveLoading(false);
            console.log("✓ Loading state set to false");

            break;
          }
        }

        if (completionTimeout) {
          clearInterval(completionTimeout);
        }
      } catch (streamErr) {
        console.warn(
          "⚠️ Streaming unavailable, falling back to CA SOS search",
          streamErr
        );

        // Fallback: Search CA SOS for people
        const caSOSResults = await api.searchCASOSPeople(businessName);

        console.log("✅ PEOPLE_DIVE_SUCCESS (fallback)", {
          timestamp: new Date().toISOString(),
          entity_name: businessName,
          ca_sos_success: caSOSResults.success,
          ca_sos_people_count: caSOSResults.people?.length || 0,
          totalTime: `${Date.now() - startTime}ms`,
        });

        // Combine results - prioritize CA SOS people data
        const combinedResults = {
          ...streamedPeople,
          ca_sos: caSOSResults,
          people: caSOSResults.people || [],
        };

        setPeopleDiveResults(combinedResults);
        setIsPeopleDiveLoading(false);
      }
    } catch (err) {
      console.error("❌ PEOPLE_DIVE_ERROR", {
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "People dive failed",
        totalTime: `${Date.now() - startTime}ms`,
      });
      setPeopleDiveError(
        err instanceof Error ? err.message : "People dive failed"
      );
      setIsPeopleDiveLoading(false);
    }
  };

  const handleClearAllFilters = () => {
    setSelectedFilters({
      zip_code: [],
    });
    setQuickFilters({
      // Primary filters
      notOpenYet: false,
      openingThisWeek: false,
      openingThisMonth: false,
      openingSoon: false,
      hasPhone: false,
      strongSignal: false,
      newLeads: false,
      saved: false,
      // Secondary filters
      nowOpen: false,
      recentPermits: false,
      recentFiling: false,
      hasAlcoholLicense: false,
      sosActive: false,
      zoningFiling: false,
    });
    setShowRecentlyAdded(false);
  };

  const handleRestaurantSelect = (restaurant: Restaurant) => {
    trackEvent("Restaurant Card Clicked", {
      restaurant_name: restaurant.dba_name || restaurant.llc_name,
      restaurant_id: restaurant.id,
    });

    console.log("Restaurant selected:", {
      id: restaurant.id,
      name: restaurant.dba_name || restaurant.llc_name,
      selectedId: selectedRestaurant?.id,
    });
    setSelectedRestaurant(restaurant);

    // Also open the detail panel
    setDetailPanelRestaurant(restaurant);
    setIsDetailPanelOpen(true);

    // Scroll to the selected card in the list
    setTimeout(() => {
      const cardElement = cardRefs.current.get(String(restaurant.id));
      if (cardElement) {
        cardElement.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }, 100); // Small delay to ensure state is updated
  };

  const handleRestaurantsUpdate = (updatedRestaurants: Restaurant[]) => {
    // Merge the updated restaurants (with new coordinates) into the full restaurant list
    setRestaurants((prevRestaurants) => {
      const restaurantMap = new Map(prevRestaurants.map((r) => [r.id, r]));

      // Update restaurants that have new coordinates
      updatedRestaurants.forEach((updated) => {
        if (updated.lat && updated.lon) {
          restaurantMap.set(updated.id, updated);
        }
      });

      return Array.from(restaurantMap.values());
    });
  };

  const handleViewDetails = (restaurant: Restaurant) => {
    setDetailPanelRestaurant(restaurant);
    setIsDetailPanelOpen(true);
  };

  const updateSavedState = (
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
  };

  const handleToggleSaved = async (restaurant: Restaurant) => {
    const restaurantId = String(restaurant.id);
    if (savingRestaurantIds.has(restaurantId)) return;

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

      updateSavedState(
        restaurant.id,
        result.saved,
        result.saved_at ?? (result.saved ? optimisticSavedAt : null)
      );
    } catch (err) {
      console.error("Failed to update saved location:", err);
      updateSavedState(restaurant.id, currentlySaved, originalSavedAt);
    } finally {
      setSavingRestaurantIds((prev) => {
        const next = new Set(prev);
        next.delete(restaurantId);
        return next;
      });
    }
  };

  const handlePipelineChange = async (restaurant: Restaurant, newStage: PipelineStage) => {
    trackEvent("Pipeline Stage Changed", {
      restaurant_id: restaurant.id,
      old_stage: restaurant.pipeline_stage,
      new_stage: newStage,
    });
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
    if (detailPanelRestaurant?.id === restaurant.id) {
      setDetailPanelRestaurant((prev) =>
        prev ? { ...prev, pipeline_stage: newStage, pipeline_stage_updated_at: updatedAt } : null
      );
    }
    // Update selected restaurant if it's the same one
    if (selectedRestaurant?.id === restaurant.id) {
      setSelectedRestaurant((prev) =>
        prev ? { ...prev, pipeline_stage: newStage, pipeline_stage_updated_at: updatedAt } : null
      );
    }

    // Persist to API with authentication
    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
      await api.updatePipelineStage(restaurant.id, newStage, session?.access_token);
    } catch (err) {
      console.error("Failed to update pipeline stage:", err);
      // Revert optimistic update on error
      setRestaurants((prevRestaurants) =>
        prevRestaurants.map((r) =>
          r.id === restaurant.id
            ? { ...r, pipeline_stage: restaurant.pipeline_stage, pipeline_stage_updated_at: restaurant.pipeline_stage_updated_at }
            : r
        )
      );
    }
  };

  // Helper function to check if restaurant has a phone number
  const hasPhoneNumber = (restaurant: Restaurant): boolean => {
    if (Array.isArray(restaurant.phone_numbers) && restaurant.phone_numbers.length > 0) return true;
    if (Array.isArray(restaurant.people)) {
      for (const person of restaurant.people) {
        if (person?.phone_number) return true;
      }
    }
    if (Array.isArray(restaurant.sos_organizers)) {
      for (const org of restaurant.sos_organizers) {
        if (org?.phone_number) return true;
      }
    }
    return false;
  };

  // Helper function to check if opening is within next N days
  const isOpeningWithinDays = (restaurant: Restaurant, days: number): boolean => {
    const openingDate = restaurant.estimated_opening_start
      || restaurant.estimated_opening_end
      || restaurant.location_start_date
      || restaurant.start_date;
    if (!openingDate) return false;
    try {
      const opening = new Date(openingDate);
      const now = new Date();
      const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      return opening >= now && opening <= futureDate;
    } catch {
      return false;
    }
  };

  // Check if restaurant has recent building permits (last 90 days)
  const hasRecentPermit = (restaurant: Restaurant): boolean => {
    const permits = (restaurant.evidence as any)?.building_permits;
    if (!permits?.length) return false;
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    return permits.some((p: any) => {
      const dateStr = p.issue_date || p.permit_issue_date;
      if (!dateStr) return false;
      return new Date(dateStr).getTime() > cutoff;
    });
  };

  // Check if restaurant filed with SOS recently (last 90 days)
  const hasRecentFiling = (restaurant: Restaurant): boolean => {
    if (!restaurant.sos_filing_date) return false;
    const filing = new Date(restaurant.sos_filing_date);
    const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
    return filing.getTime() > cutoff;
  };

  // Check if restaurant is already operational
  const isNowOpen = (restaurant: Restaurant): boolean => {
    const gmaps = (restaurant.evidence as any)?.google_maps;
    return gmaps?.business_status?.toUpperCase() === 'OPERATIONAL';
  };

  // Check if SOS status is active
  const isSosActive = (restaurant: Restaurant): boolean => {
    return restaurant.sos_status?.toLowerCase() === 'active';
  };

  // Helper to get days until opening (for lead priority scoring)
  const getDaysUntilOpening = (restaurant: Restaurant): number | null => {
    const openingDate = restaurant.estimated_opening_start
      || restaurant.estimated_opening_end
      || restaurant.location_start_date
      || restaurant.start_date;
    if (!openingDate) return null;
    try {
      const opening = new Date(openingDate);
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

    return score;
  };

  // Helper to get opening date timestamp for sorting
  const getOpeningTimestamp = (restaurant: Restaurant): number => {
    const openingDate =
      restaurant.estimated_opening_start ||
      restaurant.estimated_opening_end ||
      restaurant.location_start_date ||
      restaurant.start_date;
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

  const filteredRestaurants = restaurants.filter((restaurant) => {
    // Apply search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        restaurant.restaurant_name?.toLowerCase().includes(searchLower) ||
        restaurant.business_entity_name?.toLowerCase().includes(searchLower) ||
        restaurant.dba_name?.toLowerCase().includes(searchLower) ||
        restaurant.llc_name?.toLowerCase().includes(searchLower) ||
        restaurant.address?.toLowerCase().includes(searchLower);
      if (!matchesSearch) return false;
    }

    // Apply recently added filter
    if (showRecentlyAdded && recentlyAddedIds.size > 0) {
      if (!recentlyAddedIds.has(String(restaurant.id))) return false;
    }

    // Apply quick filters - Primary
    if (sortBy === "opening_soonest" && isNowOpen(restaurant)) return false;
    if (quickFilters.notOpenYet && isNowOpen(restaurant)) return false; // Filter OUT already open restaurants
    if (quickFilters.openingThisWeek && !isOpeningWithinDays(restaurant, 7)) return false;
    if (quickFilters.openingThisMonth && !isOpeningWithinDays(restaurant, 30)) return false;
    if (quickFilters.openingSoon && !isOpeningWithinDays(restaurant, 60)) return false;
    if (quickFilters.hasPhone && !hasPhoneNumber(restaurant)) return false;
    if (quickFilters.strongSignal) {
      const signal = calculateSignalStrength(restaurant);
      if (signal.overall !== "strong") return false;
    }
    if (quickFilters.newLeads && restaurant.pipeline_stage !== "new") return false;
    if (quickFilters.saved && !restaurant.is_saved) return false;

    // Apply quick filters - Secondary
    if (quickFilters.nowOpen && !isNowOpen(restaurant)) return false;
    if (quickFilters.recentPermits && !hasRecentPermit(restaurant)) return false;
    if (quickFilters.recentFiling && !hasRecentFiling(restaurant)) return false;
    if (quickFilters.hasAlcoholLicense && !restaurant.has_alcohol_license) return false;
    if (quickFilters.sosActive && !isSosActive(restaurant)) return false;
    if (quickFilters.zoningFiling && !(restaurant.evidence as any)?.cub_entitlement) return false;

    return true;
  });

  // Search Performed — debounced on searchTerm changes
  // Placed after filteredRestaurants so result_count is available
  useEffect(() => {
    if (searchTerm.trim().length > 0) {
      debouncedTrack("Search Performed", {
        search_term: searchTerm,
        result_count: filteredRestaurants.length,
      });
    }
  }, [searchTerm]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sort restaurants based on selected sort option
  const sortedRestaurants = [...filteredRestaurants].sort((a, b) => {
    switch (sortBy) {
      case "lead_priority":
        // Best leads first (not open yet, opening soon, strong signal, has phone)
        return getLeadPriorityScore(b) - getLeadPriorityScore(a);
      case "opening_soonest":
        // Soonest upcoming opening first.
        const openingA = getOpeningTimestamp(a);
        const openingB = getOpeningTimestamp(b);
        if (!Number.isFinite(openingA) && !Number.isFinite(openingB)) return 0;
        if (!Number.isFinite(openingA)) return 1;
        if (!Number.isFinite(openingB)) return -1;
        return openingA - openingB;
      case "strongest_signal":
        // Strongest signal first
        const signalA = calculateSignalStrength(a).score;
        const signalB = calculateSignalStrength(b).score;
        return signalB - signalA;
      case "recently_added":
        // Most recently added first
        return getCreatedTimestamp(b) - getCreatedTimestamp(a);
      case "name_asc":
        return getDisplayName(a).localeCompare(getDisplayName(b));
      case "name_desc":
        return getDisplayName(b).localeCompare(getDisplayName(a));
      default:
        return 0;
    }
  });
  const visibleRestaurants = sortedRestaurants.slice(
    0,
    Math.min(listPage * LEADS_PER_PAGE, sortedRestaurants.length)
  );
  const hasBufferedNextPage =
    visibleRestaurants.length < sortedRestaurants.length;
  const hasMoreOnServer = restaurants.length < totalRestaurants;
  const showLoadMore = hasBufferedNextPage || hasMoreOnServer;
  const waitingForNextPage = !hasBufferedNextPage && hasMoreOnServer;

  useEffect(() => {
    const maxPage = Math.max(
      1,
      Math.ceil(Math.max(sortedRestaurants.length, 1) / LEADS_PER_PAGE)
    );
    setListPage((prev) => Math.min(prev, maxPage));
  }, [sortedRestaurants.length]);

  const mobileMapPreviewRestaurants = sortedRestaurants.slice(0, 6);

  // Debug logging
  console.log("🔍 Restaurant State Debug:", {
    totalRestaurants: restaurants.length,
    filteredRestaurants: filteredRestaurants.length,
    sortedRestaurants: sortedRestaurants.length,
    sortBy,
    loading,
    error,
    hasRestaurants: restaurants.length > 0,
    firstRestaurant:
      restaurants[0]?.restaurant_name ||
      restaurants[0]?.dba_name ||
      restaurants[0]?.llc_name ||
      "No restaurants",
  });

  // Use CSS classes for responsive design instead of JS detection
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Job Progress Indicator - Shows when a job is active */}
      {jobId && <JobProgressIndicator jobId={jobId} />}

      {/* Lookup Usage Toast - slides in from top-right after a lookup */}
      <LookupUsageToast
        lookupCount={lookupCount}
        lookupLimit={lookupLimit}
        show={showLookupBanner}
        onDismiss={() => setShowLookupBanner(false)}
      />

      {/* Mobile Layout - Hidden on desktop via CSS */}
      <div className="flex flex-col h-screen bg-gray-50 md:hidden">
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

          <Input
            type="text"
            placeholder="Search by name or address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="mb-2 w-full text-base"
          />

          <div className="flex items-center gap-2">
            <Button
              variant={hasActiveFilters ? "default" : "outline"}
              size="sm"
              onClick={() => setShowControlPanel(true)}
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
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={`h-8 w-full rounded-md border bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                hasActiveSort
                  ? "border-blue-500 text-blue-700"
                  : "border-gray-300 text-gray-700"
              }`}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Control Panel - Unified Sort & Filter */}
        <ControlPanel
          isOpen={showControlPanel}
          onToggle={() => setShowControlPanel(!showControlPanel)}
          hasActiveFilters={hasActiveFilters}
          zipCode={selectedFilters.zip_code}
          onZipCodeChange={(values) =>
            setSelectedFilters((prev) => ({ ...prev, zip_code: values }))
          }
          onClearAll={handleClearAllFilters}
          showRecentlyAdded={showRecentlyAdded}
          onRecentlyAddedChange={setShowRecentlyAdded}
          recentlyAddedCount={recentlyAddedIds.size}
          mostRecentDate={mostRecentDate}
          userTier={userTier}
          quickFilters={{
            nowOpen: quickFilters.nowOpen,
            recentPermits: quickFilters.recentPermits,
            recentFiling: quickFilters.recentFiling,
            hasAlcoholLicense: quickFilters.hasAlcoholLicense,
            sosActive: quickFilters.sosActive,
            zoningFiling: quickFilters.zoningFiling,
          }}
          onQuickFilterChange={(key, value) => setQuickFilters(prev => ({ ...prev, [key]: value }))}
          showMobileFloatingTrigger={false}
        />

        {/* Mobile Quick Filters */}
        <div className="px-3 py-2 bg-white border-b border-gray-200 overflow-x-auto">
          <div className="flex gap-1.5 min-w-max">
            {/* Primary Filters */}
            {primaryFilters.map(({ key, label, icon: Icon, tooltip }) => (
              <button
                key={key}
                onClick={() => setQuickFilters(prev => ({ ...prev, [key]: !prev[key] }))}
                title={tooltip}
                className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-full border whitespace-nowrap transition-colors ${
                  quickFilters[key]
                    ? "bg-blue-100 border-blue-300 text-blue-700"
                    : "bg-gray-50 border-gray-200 text-gray-600"
                }`}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
            {hasActiveQuickFilters && (
              <button
                onClick={handleClearAllFilters}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-full border border-gray-200 text-gray-500 whitespace-nowrap transition-colors"
              >
                <X className="w-3 h-3" />
                Clear
              </button>
            )}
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
                restaurants={sortedRestaurants}
                selectedRestaurant={selectedRestaurant}
                onRestaurantSelect={handleRestaurantSelect}
                onRestaurantDeselect={() => setSelectedRestaurant(null)}
                onRestaurantsUpdate={handleRestaurantsUpdate}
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
                          : `${sortedRestaurants.length} lead${
                              sortedRestaurants.length !== 1 ? "s" : ""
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
                      {selectedRestaurant && (
                        <button
                          type="button"
                          onClick={() => handleViewDetails(selectedRestaurant)}
                          className="w-full rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-left text-xs font-medium text-blue-700"
                        >
                          Selected:{" "}
                          {selectedRestaurant.restaurant_name ||
                            selectedRestaurant.dba_name ||
                            selectedRestaurant.llc_name}
                        </button>
                      )}

                      {loading ? (
                        <div className="px-2 py-3 text-center text-sm text-gray-600">
                          Loading restaurants...
                        </div>
                      ) : error ? (
                        <div className="px-2 py-3 text-center text-sm text-red-500">
                          {error}
                        </div>
                      ) : mobileMapPreviewRestaurants.length === 0 ? (
                        <div className="px-2 py-3 text-center text-sm text-gray-600">
                          No restaurants match your current filters.
                        </div>
                      ) : (
                        <>
                          {mobileMapPreviewRestaurants.map((restaurant) => (
                            <div
                              key={restaurant.id}
                              className="transform transition-transform duration-150 active:scale-[0.99]"
                            >
                              <RestaurantCardCompact
                                restaurant={restaurant}
                                isSaved={Boolean(restaurant.is_saved)}
                                isSavePending={savingRestaurantIds.has(String(restaurant.id))}
                                onClick={() => {
                                  handleRestaurantSelect(restaurant);
                                  handleViewDetails(restaurant);
                                }}
                                onToggleSaved={handleToggleSaved}
                                onPipelineChange={handlePipelineChange}
                                isSelected={selectedRestaurant?.id === restaurant.id}
                              />
                            </div>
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
            <div className="h-full overflow-y-auto">
              {/* Results Header */}
              <div className="sticky top-0 bg-white border-b border-gray-200 px-4 py-3 z-10">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-700">
                    {loading
                      ? "Loading..."
                      : `${visibleRestaurants.length.toLocaleString()} shown (page ${listPage}, ${LEADS_PER_PAGE}/page) of ${totalRestaurants.toLocaleString()}`}
                  </p>
                  <div className="flex items-center gap-2">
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
                        onClick={() => window.location.reload()}
                        className="mt-4 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Taking too long? Refresh
                      </button>
                    )}
                  </div>
                ) : error ? (
                  <div className="text-center py-8">
                    <p className="text-red-500 mb-2">{error}</p>
                    <Button
                      onClick={() => window.location.reload()}
                      variant="outline"
                      size="sm"
                    >
                      Retry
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
                    {visibleRestaurants.map((restaurant) => {
                      return (
                        <div
                          key={restaurant.id}
                          ref={(el) => {
                            if (el) {
                              cardRefs.current.set(String(restaurant.id), el);
                            } else {
                              cardRefs.current.delete(String(restaurant.id));
                            }
                          }}
                          className="transform transition-transform duration-150 active:scale-95"
                        >
                          <RestaurantCardCompact
                            restaurant={restaurant}
                            isSaved={Boolean(restaurant.is_saved)}
                            isSavePending={savingRestaurantIds.has(String(restaurant.id))}
                            onClick={() => {
                              handleRestaurantSelect(restaurant);
                              handleViewDetails(restaurant);
                            }}
                            onToggleSaved={handleToggleSaved}
                            onPipelineChange={handlePipelineChange}
                            isSelected={
                              selectedRestaurant?.id === restaurant.id
                            }
                          />
                        </div>
                      );
                    })}
                    {showLoadMore && (
                      <div className="pt-2">
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={handleLoadMore}
                          disabled={isLoadingMore}
                        >
                          {isLoadingMore
                            ? "Loading next page..."
                            : waitingForNextPage
                            ? `Load next ${LEADS_PER_PAGE} from server (${restaurants.length.toLocaleString()}/${totalRestaurants.toLocaleString()} loaded)`
                            : `Load next ${LEADS_PER_PAGE}`}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Layout - Hidden on mobile via CSS */}
      <div className="hidden md:flex h-screen bg-gray-50">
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
                <input
                  type="text"
                  placeholder="Search by name or address..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 transition-all focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30"
                  style={{ color: "#0B1215" }}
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
                  open={showControlPanel}
                  onOpenChange={setShowControlPanel}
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
                      {(selectedFilters.zip_code.length > 0 || secondaryFilters.some(f => quickFilters[f.key]) || showRecentlyAdded) && (
                        <span className="inline-flex items-center justify-center px-1.5 py-0.5 bg-blue-600 text-white text-xs rounded-full font-medium ml-auto">
                          {selectedFilters.zip_code.length +
                            secondaryFilters.filter(f => quickFilters[f.key]).length +
                            (showRecentlyAdded ? 1 : 0)}
                        </span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-96 p-3 bg-white border-gray-300">
                    <ControlPanel
                      isOpen={true}
                      onToggle={() => {}}
                      hasActiveFilters={hasActiveFilters}
                      zipCode={selectedFilters.zip_code}
                      onZipCodeChange={(values) =>
                        setSelectedFilters((prev) => ({
                          ...prev,
                          zip_code: values,
                        }))
                      }
                      onClearAll={handleClearAllFilters}
                      showRecentlyAdded={showRecentlyAdded}
                      onRecentlyAddedChange={setShowRecentlyAdded}
                      recentlyAddedCount={recentlyAddedIds.size}
                      mostRecentDate={mostRecentDate}
                      userTier={userTier}
                      quickFilters={{
                        nowOpen: quickFilters.nowOpen,
                        recentPermits: quickFilters.recentPermits,
                        recentFiling: quickFilters.recentFiling,
                        hasAlcoholLicense: quickFilters.hasAlcoholLicense,
                        sosActive: quickFilters.sosActive,
                        zoningFiling: quickFilters.zoningFiling,
                      }}
                      onQuickFilterChange={(key, value) => setQuickFilters(prev => ({ ...prev, [key]: value }))}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Quick Filter Buttons */}
              <div className="flex flex-wrap gap-1.5 pt-2">
                {primaryFilters.map(({ key, label, icon: Icon, tooltip }) => (
                  <button
                    key={key}
                    onClick={() => setQuickFilters(prev => ({ ...prev, [key]: !prev[key] }))}
                    title={tooltip}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border transition-colors ${
                      quickFilters[key]
                        ? "bg-blue-100 border-blue-300 text-blue-700"
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                ))}
                {hasActiveQuickFilters && (
                  <button
                    onClick={handleClearAllFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-full border border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                  >
                    <X className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Restaurant List */}
          <div className="flex-1 overflow-y-auto bg-white">
            <div className="px-3 py-3">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <div className="w-10 h-10 border-2 border-primary/20 border-t-primary rounded-full animate-spin mb-4"></div>
                  <p className="text-muted-foreground text-sm font-medium">
                    Loading...
                  </p>
                  {loadingTooLong && (
                    <button
                      onClick={() => window.location.reload()}
                      className="mt-4 flex items-center gap-2 text-sm text-blue-600 hover:text-blue-700"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Taking too long? Refresh
                    </button>
                  )}
                </div>
              ) : error ? (
                <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                  <p className="text-destructive text-sm font-medium">
                    {error}
                  </p>
                </div>
              ) : sortedRestaurants.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground text-sm">
                    No restaurants found matching your criteria.
                  </p>
                </div>
              ) : (
                <div>
                  {/* Results Header - Simplified */}
                  <div className=" border-b border-gray-200">
                    <p
                      className="text-lg font-semibold mt-1"
                      style={{ color: "#0B1215" }}
                    >
                      {visibleRestaurants.length.toLocaleString()}{" "}
                      <span className="text-blue-600">shown</span>
                      <span className="text-sm font-normal text-gray-500">
                        {" "}
                        (of {totalRestaurants.toLocaleString()})
                      </span>
                    </p>
                    <p className="mb-1 text-xs text-gray-500">
                      Page {listPage} · {LEADS_PER_PAGE} per page
                      {isFetchingAllPages &&
                        ` · map loading ${restaurants.length.toLocaleString()}/${totalRestaurants.toLocaleString()}`}
                    </p>
                  </div>

                  {/* Restaurant Cards */}
                  <div className="space-y-2">
                    {visibleRestaurants.map((restaurant, index) => {
                      return (
                        <div
                          key={restaurant.id}
                          ref={(el) => {
                            if (el) {
                              cardRefs.current.set(String(restaurant.id), el);
                            } else {
                              cardRefs.current.delete(String(restaurant.id));
                            }
                          }}
                          className="animate-slideInUp"
                          style={{
                            animationDelay: `${Math.min(index * 50, 300)}ms`,
                          }}
                        >
                          <RestaurantCardCompact
                            restaurant={restaurant}
                            isSaved={Boolean(restaurant.is_saved)}
                            isSavePending={savingRestaurantIds.has(String(restaurant.id))}
                            onClick={() => {
                              handleRestaurantSelect(restaurant);
                              handleViewDetails(restaurant);
                            }}
                            onToggleSaved={handleToggleSaved}
                            onPipelineChange={handlePipelineChange}
                            isSelected={
                              selectedRestaurant?.id === restaurant.id
                            }
                          />
                        </div>
                      );
                    })}
                    {showLoadMore && (
                      <div className="pt-3">
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={handleLoadMore}
                          disabled={isLoadingMore}
                        >
                          {isLoadingMore
                            ? "Loading next page..."
                            : waitingForNextPage
                            ? `Load next ${LEADS_PER_PAGE} from server (${restaurants.length.toLocaleString()}/${totalRestaurants.toLocaleString()} loaded)`
                            : `Load next ${LEADS_PER_PAGE}`}
                        </Button>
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
            restaurants={sortedRestaurants}
            selectedRestaurant={selectedRestaurant}
            onRestaurantSelect={handleRestaurantSelect}
            onRestaurantDeselect={() => setSelectedRestaurant(null)}
            onRestaurantsUpdate={handleRestaurantsUpdate}
          />

          {/* Desktop Selected Restaurant Card - appears at bottom of map when restaurant selected */}
          {selectedRestaurant && (
            <div className="absolute bottom-4 left-4 right-4 z-40 hidden md:block">
              <div className="bg-white rounded-lg shadow-xl border border-gray-200 p-4 max-w-2xl mx-auto hover:shadow-2xl transition-shadow duration-200">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-lg font-bold text-gray-900 truncate">
                      {selectedRestaurant.restaurant_name ||
                        selectedRestaurant.dba_name ||
                        selectedRestaurant.llc_name}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {selectedRestaurant.address}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedRestaurant(null)}
                    className="p-1 h-8 w-8 flex-shrink-0 hover:bg-gray-100 rounded-full"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-500">Confidence:</span>
                    <span className="font-medium">
                      {selectedRestaurant.confidence_score?.toFixed(0) || 0}
                      /100
                    </span>
                  </div>

                  {selectedRestaurant.concept_type && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Type:</span>
                      <span className="font-medium capitalize">
                        {selectedRestaurant.concept_type.replace("_", " ")}
                      </span>
                    </div>
                  )}

                  {selectedRestaurant.start_date && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Start Date:</span>
                      <span className="font-medium">
                        {new Date(
                          selectedRestaurant.start_date
                        ).toLocaleDateString()}
                      </span>
                    </div>
                  )}

                  {selectedRestaurant.alcohol_license_status && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-500">Alcohol:</span>
                      <span className="font-medium capitalize">
                        {selectedRestaurant.alcohol_license_status}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 pt-3 border-t border-gray-200">
                  <div className="flex gap-2">
                    <Button
                      onClick={() => {
                        handleViewDetails(selectedRestaurant);
                      }}
                      className="flex-1"
                      size="sm"
                    >
                      View Details
                    </Button>
                    <Button
                      onClick={() => {
                        handleDeepDive(selectedRestaurant);
                      }}
                      variant="outline"
                      size="sm"
                      className="flex-1"
                    >
                      Deep Dive
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedRestaurantForDive && (
        <DeepDiveModal
          key={`deep-dive-${selectedRestaurantForDive.id}`}
          isOpen={isDeepDiveOpen}
          onClose={() => setIsDeepDiveOpen(false)}
          restaurantName={
            selectedRestaurantForDive.restaurant_name ||
            selectedRestaurantForDive.dba_name ||
            selectedRestaurantForDive.llc_name ||
            ""
          }
          address={selectedRestaurantForDive.address || ""}
          results={deepDiveResults}
          isLoading={isDeepDiveLoading}
          error={deepDiveError}
        />
      )}

      {selectedRestaurantForPeopleDive && (
        <PeopleDiveModal
          key={`people-dive-${selectedRestaurantForPeopleDive.id}`}
          isOpen={isPeopleDiveOpen}
          onClose={() => setIsPeopleDiveOpen(false)}
          entityName={
            selectedRestaurantForPeopleDive.business_entity_name ||
            selectedRestaurantForPeopleDive.llc_name ||
            selectedRestaurantForPeopleDive.dba_name ||
            ""
          }
          address={selectedRestaurantForPeopleDive.address || ""}
          results={peopleDiveResults}
          isLoading={isPeopleDiveLoading}
          error={peopleDiveError || undefined}
        />
      )}

      {/* Restaurant Detail Panel */}
      <RestaurantDetailPanel
        restaurant={detailPanelRestaurant}
        isOpen={isDetailPanelOpen}
        onClose={() => setIsDetailPanelOpen(false)}
        isSaved={Boolean(detailPanelRestaurant?.is_saved)}
        isSavePending={
          detailPanelRestaurant
            ? savingRestaurantIds.has(String(detailPanelRestaurant.id))
            : false
        }
        onToggleSaved={handleToggleSaved}
        onPipelineChange={handlePipelineChange}
        lookupLimitReached={lookupLimitReached}
        onLookupComplete={() => { setShowLookupBanner(true); refreshLookupCount(); }}
      />

      {/* User menu (bottom-right) */}
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={`fixed right-4 z-[60] flex items-center justify-center overflow-hidden rounded-full border border-border bg-background shadow-lg transition hover:bg-accent focus:outline-none focus:ring-0 ${
              isMobile ? "bottom-24 h-11 w-11" : "bottom-6 h-12 w-12"
            }`}
            title="Account"
          >
            {userAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={userAvatarUrl}
                alt="User avatar"
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
                onError={() => setUserAvatarUrl(null)}
              />
            ) : (
              <span className="text-sm font-semibold text-foreground">
                {(userEmail?.[0] || "U").toUpperCase()}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" side="top" className="z-[80] w-44 p-1">
          <Link
            href="/settings"
            className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
          >
            <Settings className="h-4 w-4" />
            Settings
          </Link>
          <button
            type="button"
            onClick={async () => {
              const clearSupabaseAuthStorage = () => {
                if (typeof window === "undefined") return;
                const storages: Storage[] = [];
                try {
                  storages.push(window.localStorage);
                } catch {}
                try {
                  storages.push(window.sessionStorage);
                } catch {}

                const patterns = [
                  /^sb-.*-auth-token$/i,
                  /^supabase\.auth\.token$/i,
                ];

                for (const storage of storages) {
                  const keys: string[] = [];
                  for (let i = 0; i < storage.length; i++) {
                    const k = storage.key(i);
                    if (k) keys.push(k);
                  }
                  for (const k of keys) {
                    if (patterns.some((p) => p.test(k))) {
                      storage.removeItem(k);
                    }
                  }
                }
              };

              try {
                localStorage.removeItem("os_ref");
                // Clear session client-side, then hard-reload to ensure all state resets.
                // (Some map/worker state can keep the UI feeling "logged in" without a reload.)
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
            }}
            className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-accent"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </PopoverContent>
      </Popover>
    </motion.div>
  );
};

export default RestaurantLayout;
