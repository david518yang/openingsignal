"use client";

import { useMemo, useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Filter,
  Home,
  Plus,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { ScrollArea } from "./ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./ui/sheet";
import { useMobile } from "@/hooks/useMobile";
import { cn } from "@/lib/utils";
import { getSupabaseClient } from "@/lib/supabase-client";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { CategoryPillRow } from "@/components/CategoryPillRow";
import {
  CUISINE_FILTER_OPTIONS,
  OPERATOR_FILTER_OPTIONS,
  TYPE_FILTER_OPTIONS,
} from "@/lib/lead-category-filters";
import { RETAIL_FILTER_GROUPS } from "@/lib/retail-subcategory";
import {
  resolveZipLimit,
  ZIP_LIMIT_BASIS,
  ZIP_LIMITS,
  type ZipLimitTier,
} from "@/lib/zip-limits";
import {
  METRO_PLAN_LIMITS,
  PLAN_LABELS,
  isMetroPlanTier,
  nextMetroPlan,
  parsePlanTier,
  type MetroPlanTier,
  type PlanTier,
} from "@/lib/plan-limits";

type MetroLimitsModule = typeof import("@/lib/metro-limits");

/** Chips size to the ZIP, so the popover fits ~7 per row and a phone ~5. */
const SELECTED_ZIP_GRID_CLASS =
  "grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-1";

const SELECTED_ZIP_CHIP_CLASS =
  "flex items-center justify-center gap-0.5 rounded bg-blue-100 py-0.5 pl-1 pr-0.5 text-[11px] leading-5 tabular-nums text-blue-700";

const SELECTED_ZIP_REMOVE_CLASS =
  "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded text-blue-600 transition-colors hover:bg-blue-200 hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Collapse only when there are more than this many ZIPs and they overflow two rows. */
const SELECTED_ZIP_COLLAPSE_THRESHOLD = 10;

/** Two chip rows (24px each) plus one 4px gap. */
const SELECTED_ZIP_TWO_ROWS_PX = 52;

interface ControlPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  hasActiveFilters: boolean;
  activeFilterCount?: number;
  zipCode: string[];
  onZipCodeChange: (values: string[]) => void;
  onClearAll: () => void;
  showRecentlyAdded?: boolean;
  onRecentlyAddedChange?: (value: boolean) => void;
  recentlyAddedCount?: number;
  mostRecentDate?: string | null;
  userTier?: PlanTier | null;
  userEmail?: string | null;
  unlimitedZipcodes?: boolean;
  /** Lifetime set of unique ZIPs the user has ever added (profiles.total_zips). */
  totalZips?: string[];
  /** Admin only: the Restaurants / Retail lead type buttons. */
  showLeadTypeToggle?: boolean;
  showRestaurantLeads?: boolean;
  onShowRestaurantLeadsChange?: (value: boolean) => void;
  showRetailLeads?: boolean;
  onShowRetailLeadsChange?: (value: boolean) => void;
  excludeResidential?: boolean;
  onExcludeResidentialChange?: (value: boolean) => void;
  conceptType?: string[];
  onConceptTypeChange?: (values: string[]) => void;
  cuisine?: string[];
  onCuisineChange?: (values: string[]) => void;
  operator?: string[];
  onOperatorChange?: (values: string[]) => void;
  retailSubcategory?: string[];
  onRetailSubcategoryChange?: (values: string[]) => void;
  showMobileFloatingTrigger?: boolean;
  /** sheet = mobile bottom drawer. inline = desktop popover body. */
  presentation?: "sheet" | "inline";
}

function resolveTierForZipLimit(
  tier: ControlPanelProps["userTier"],
): ZipLimitTier | null {
  const normalized = parsePlanTier(tier);

  // tier not yet loaded — don't default to basic and penalise paid users
  return normalized === "free" ? null : normalized;
}

function tierDisplayName(tier: ZipLimitTier | null): string {
  if (tier === "max") return "OpeningSignal Max";

  if (tier === "pro") return "OpeningSignal Pro";

  if (tier && isMetroPlanTier(tier)) return `OpeningSignal ${PLAN_LABELS[tier]}`;

  if (tier === "trial") return "your OpeningSignal trial";

  if (tier === "team") return "OpeningSignal Team";

  return "your OpeningSignal plan";
}

function ZipCodeBadge({
  zip,
  onRemove,
}: {
  zip: string;
  onRemove: () => void;
}) {
  return (
    <div className={SELECTED_ZIP_CHIP_CLASS}>
      <span>{zip}</span>
      <button
        type="button"
        onClick={onRemove}
        className={SELECTED_ZIP_REMOVE_CLASS}
        aria-label={`Remove ${zip}`}
      >
        <X className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

function SelectedZipCodeGrid({
  zipCode,
  onZipCodeChange,
}: {
  zipCode: string[];
  onZipCodeChange: (values: string[]) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [overflowsTwoRows, setOverflowsTwoRows] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  // Column count depends on width, so measure instead of counting chips.
  useLayoutEffect(() => {
    const grid = gridRef.current;

    if (!grid) return;

    const measure = () =>
      setOverflowsTwoRows(grid.scrollHeight > SELECTED_ZIP_TWO_ROWS_PX + 1);

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);

    return () => observer.disconnect();
  }, [zipCode.length]);

  const canCollapse =
    zipCode.length > SELECTED_ZIP_COLLAPSE_THRESHOLD && overflowsTwoRows;

  return (
    <div
      className={canCollapse ? "relative pb-3" : undefined}
      aria-label="Selected zip codes"
    >
      <div
        className={cn(
          canCollapse &&
            (isExpanded
              ? "max-h-[13.5rem] overflow-y-auto overscroll-contain pb-2 pr-1 [scrollbar-gutter:stable]"
              : "max-h-[52px] overflow-hidden"),
        )}
      >
        <div ref={gridRef} className={SELECTED_ZIP_GRID_CLASS}>
          {zipCode.map((z) => (
            <ZipCodeBadge
              key={z}
              zip={z}
              onRemove={() => onZipCodeChange(zipCode.filter((zc) => zc !== z))}
            />
          ))}
        </div>
      </div>
      {canCollapse && (
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-label={
            isExpanded ? "Collapse zip codes" : `Show all ${zipCode.length} zip codes`
          }
          title={isExpanded ? "Collapse" : `Show all ${zipCode.length}`}
          className="absolute bottom-0 left-1/2 z-10 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      )}
    </div>
  );
}

/** "Upgrade to …" target and what it unlocks, for the limit notice. */
interface UpgradeOffer {
  checkoutTier: string;
  label: string;
  unlock: string;
}

function upgradeOffer(tier: ZipLimitTier | null): UpgradeOffer | null {
  if (tier === "max" || tier === "national") return null;

  if (tier && isMetroPlanTier(tier)) {
    const next = nextMetroPlan(tier);

    if (!next) return null;

    const metros = METRO_PLAN_LIMITS[next].metros;

    return {
      checkoutTier: next,
      label: `Upgrade to ${PLAN_LABELS[next]}`,
      unlock: Number.isFinite(metros) ? `${metros} metros` : "every metro",
    };
  }

  const currentLimit = tier ? ZIP_LIMITS[tier] : ZIP_LIMITS.pro;

  return {
    checkoutTier: "max",
    label: "Upgrade to Max",
    unlock: Number.isFinite(ZIP_LIMITS.max)
      ? `${ZIP_LIMITS.max - currentLimit} more ZIP codes`
      : "unlimited ZIP codes",
  };
}

/**
 * Shown when the ZIP or metro limit is reached.
 * Pro (and other finite non-Max tiers) upsell Max via Stripe checkout;
 * Local upsells Regional and Regional upsells National.
 * Max and National point at sales via Calendly.
 */
function ZipLimitNotice({ tier }: { tier: ZipLimitTier | null }) {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const offer = upgradeOffer(tier);

  const handleUpgrade = async () => {
    if (!offer) return;

    setCheckoutError(null);
    setIsRedirecting(true);

    try {
      const supabase = getSupabaseClient();

      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;

      const accessToken = session?.access_token;

      if (!accessToken) {
        window.location.href = "/pricing";

        return;
      }

      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ tier: offer.checkoutTier, billingCycle: "monthly" }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || typeof data?.url !== "string") {
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : "Failed to start checkout",
        );
      }

      window.location.href = data.url;
    } catch (err) {
      console.error("Upgrade checkout error:", err);
      setCheckoutError("Could not start checkout. Please try again.");
      setIsRedirecting(false);
    }
  };

  const inlineLinkClass =
    "font-semibold text-amber-900 underline decoration-amber-400 underline-offset-2 transition-colors hover:text-amber-950 hover:decoration-amber-600 disabled:opacity-60";

  return (
    <div className="space-y-1">
      <p className="text-[11px] leading-relaxed text-amber-700">
        You&apos;ve reached the limit for {tierDisplayName(tier)}.{" "}
        {!offer ? (
          <>
            Need more ZIPs?{" "}
            <a
              href={CALENDLY_DEMO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={inlineLinkClass}
            >
              Talk to sales
            </a>
            .
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleUpgrade}
              disabled={isRedirecting}
              className={inlineLinkClass}
            >
              {isRedirecting ? "Redirecting…" : offer.label}
            </button>{" "}
            to unlock {offer.unlock}.
          </>
        )}
      </p>
      {checkoutError && (
        <p className="text-[11px] text-red-600">{checkoutError}</p>
      )}
    </div>
  );
}

/**
 * ZIP entry + selected list, shared by the mobile sheet and desktop popover.
 *
 * For "lifetime" tiers (Pro/Basic/trial) the limit applies to the LIFETIME
 * set of unique ZIPs (totalZips ∪ current selection) — removing a ZIP frees
 * the list but never refunds the lifetime count, and re-adding a ZIP already
 * in the lifetime set is always allowed. For "current" tiers (Max) the limit
 * only applies to the ZIPs selected at once. See ZIP_LIMIT_BASIS.
 */
function ZipCodeSection({
  zipCode,
  onZipCodeChange,
  effectiveTier,
  zipLimit,
  totalZips,
  metroCapLifted,
}: {
  zipCode: string[];
  onZipCodeChange: (values: string[]) => void;
  effectiveTier: ZipLimitTier | null;
  zipLimit: number;
  totalZips: string[];
  /** profiles.unlimited_zipcodes: support lifted the metro cap. */
  metroCapLifted: boolean;
}) {
  const [zipCodePaste, setZipCodePaste] = useState("");
  const [hitLimitOnAdd, setHitLimitOnAdd] = useState(false);
  const [outsideZips, setOutsideZips] = useState<string[]>([]);

  // Local and Regional are capped by metros. The ZIP→metro table loads
  // only for them, so other plans never download it.
  const metroTier: MetroPlanTier | null =
    effectiveTier && isMetroPlanTier(effectiveTier) && !metroCapLifted ? effectiveTier : null;

  const [metroLimits, setMetroLimits] = useState<MetroLimitsModule | null>(null);

  useEffect(() => {
    if (!metroTier || !Number.isFinite(METRO_PLAN_LIMITS[metroTier].metros)) return;

    let cancelled = false;

    void import("@/lib/metro-limits").then((module) => {
      if (!cancelled) setMetroLimits(module);
    });

    return () => {
      cancelled = true;
    };
  }, [metroTier]);

  const lifetimeSet = useMemo(() => {
    const set = new Set(totalZips);

    for (const zip of zipCode) set.add(zip);

    return set;
  }, [totalZips, zipCode]);

  const countedSet =
    effectiveTier && ZIP_LIMIT_BASIS[effectiveTier] === "current"
      ? new Set(zipCode)
      : lifetimeSet;

  const totalUniqueCount = countedSet.size;
  const hasFiniteLimit = Number.isFinite(zipLimit);
  const isAtLimit = hasFiniteLimit && totalUniqueCount >= zipLimit;

  const handleAddZipCodes = () => {
    const pasted = zipCodePaste.match(/(?<!\d)\d{5}(?!\d)/g) || [];

    if (pasted.length === 0) return;

    // ZIPs already in the lifetime set never count again; only brand-new
    // ZIPs consume the remaining allowance.
    const selected = new Set(zipCode);

    const remaining = hasFiniteLimit
      ? Math.max(0, zipLimit - totalUniqueCount)
      : Infinity;

    let newUniqueUsed = 0;
    let droppedAtLimit = false;
    const outside: string[] = [];

    for (const zip of pasted) {
      if (selected.has(zip)) continue;

      // Metro plans: the server refuses a new metro past the cap or a ZIP
      // outside every metro, so drop those here and show the notice.
      if (metroTier && metroLimits) {
        const check = metroLimits.checkMetroCap({
          tier: metroTier,
          currentZips: zipCode,
          priorTotalZips: totalZips,
          requestedZips: [...Array.from(selected), zip],
        });

        if (check.allowed) selected.add(zip);
        else if (check.code === "ZIP_OUTSIDE_METROS") outside.push(zip);
        else droppedAtLimit = true;

        continue;
      }

      if (countedSet.has(zip)) {
        selected.add(zip);
        continue;
      }

      if (newUniqueUsed < remaining) {
        selected.add(zip);
        newUniqueUsed++;
      } else {
        droppedAtLimit = true;
      }
    }

    setHitLimitOnAdd(droppedAtLimit);
    setOutsideZips(outside);
    onZipCodeChange(Array.from(selected));
    setZipCodePaste("");
  };

  const showLimitNotice = isAtLimit || hitLimitOnAdd;

  return (
    <div className="space-y-1.5">
      <div className="flex gap-1.5">
        <Input
          value={zipCodePaste}
          onChange={(e) => setZipCodePaste(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddZipCodes();
            }
          }}
          placeholder="e.g., 90210 90211 90212"
          className="h-9 flex-1 text-sm"
        />
        <Button
          variant="default"
          size="sm"
          onClick={handleAddZipCodes}
          className="h-9 shrink-0 gap-1 px-2.5 text-xs [&_svg]:size-3.5"
        >
          <Plus />
          Add
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onZipCodeChange([])}
          disabled={zipCode.length === 0}
          className="h-9 shrink-0 px-2.5 text-xs text-red-600 hover:bg-red-50 hover:text-red-700 disabled:text-red-600/40"
        >
          Clear
        </Button>
      </div>

      {showLimitNotice && <ZipLimitNotice tier={effectiveTier} />}

      {outsideZips.length > 0 && (
        <p className="text-[11px] leading-relaxed text-amber-700">
          Outside our coverage metros: {outsideZips.join(", ")}.
        </p>
      )}

      {zipCode.length > 0 && (
        <SelectedZipCodeGrid
          zipCode={zipCode}
          onZipCodeChange={onZipCodeChange}
        />
      )}
    </div>
  );
}

type ToggleButtonSpec = {
  key: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
  title?: string;
};

/** Equal-width toggle buttons, two per row, centered. */
function ToggleButtonRow({ buttons, label }: { buttons: ToggleButtonSpec[]; label: string }) {
  if (buttons.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label={label}>
      {buttons.map(({ key, label: text, icon: Icon, active, onClick, title }) => (
        <button
          key={key}
          type="button"
          aria-pressed={active}
          title={title}
          onClick={onClick}
          className={cn(
            "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            buttons.length === 1 && "col-span-2",
            active
              ? "border-primary/40 bg-primary/10 text-primary"
              : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {active ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
          <span className="truncate">{text}</span>
        </button>
      ))}
    </div>
  );
}

function formatShortDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatRecentDate(date: string): string {
  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ControlPanel({
  isOpen,
  onToggle,
  hasActiveFilters,
  activeFilterCount = 0,
  zipCode,
  onZipCodeChange,
  onClearAll,
  showRecentlyAdded = false,
  onRecentlyAddedChange,
  recentlyAddedCount = 0,
  mostRecentDate,
  userTier,
  userEmail,
  unlimitedZipcodes = false,
  totalZips = [],
  showLeadTypeToggle = false,
  showRestaurantLeads = true,
  onShowRestaurantLeadsChange,
  showRetailLeads = false,
  onShowRetailLeadsChange,
  excludeResidential = true,
  onExcludeResidentialChange,
  conceptType = [],
  onConceptTypeChange,
  cuisine = [],
  onCuisineChange,
  operator = [],
  onOperatorChange,
  retailSubcategory = [],
  onRetailSubcategoryChange,
  showMobileFloatingTrigger = true,
  presentation,
}: ControlPanelProps) {
  const [isZipSectionExpanded, setIsZipSectionExpanded] = useState(true);
  const { isMobile } = useMobile();
  const isSheet = presentation === "sheet" || (presentation == null && isMobile);

  useEffect(() => {
    if (!isOpen || !isSheet) return;

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onToggle();
      }
    };

    window.addEventListener("keydown", onEscape);

    return () => window.removeEventListener("keydown", onEscape);
  }, [isOpen, isSheet, onToggle]);

  const effectiveTier = resolveTierForZipLimit(userTier);

  const zipLimit = resolveZipLimit({
    tier: userTier,
    email: userEmail,
    unlimitedZipcodes,
  });

  const uniqueZipCount = useMemo(() => {
    const set = new Set(totalZips);

    for (const zip of zipCode) set.add(zip);

    return set.size;
  }, [totalZips, zipCode]);

  const zipCountLabel = !Number.isFinite(zipLimit)
    ? `${zipCode.length} selected · ${uniqueZipCount} unique`
    : effectiveTier && ZIP_LIMIT_BASIS[effectiveTier] === "current"
      ? `${zipCode.length}/${zipLimit} selected`
      : `${zipCode.length} selected · ${uniqueZipCount}/${zipLimit} unique`;

  // Restaurant pills while restaurants are on; the retail breakdown while retail is on.
  const restaurantRowsOn = !showRetailLeads || showRestaurantLeads;

  const categoryRows = (layout: "menu" | "picker") => (
    <>
      {restaurantRowsOn && (
        <>
          <CategoryPillRow
            title="Concept"
            layout={layout}
            options={TYPE_FILTER_OPTIONS}
            selected={conceptType}
            onChange={(values) => onConceptTypeChange?.(values)}
          />
          <CategoryPillRow
            title="Cuisine"
            layout={layout}
            options={CUISINE_FILTER_OPTIONS}
            selected={cuisine}
            onChange={(values) => onCuisineChange?.(values)}
          />
        </>
      )}
      {showRetailLeads &&
        RETAIL_FILTER_GROUPS.map((group) => (
          <CategoryPillRow
            key={group.title}
            title={group.title}
            layout={layout}
            options={group.options}
            // Each row edits only its own values; the selection spans all groups.
            selected={retailSubcategory.filter((value) => group.options.some((option) => option.value === value))}
            onChange={(values) =>
              onRetailSubcategoryChange?.([
                ...retailSubcategory.filter((value) => !group.options.some((option) => option.value === value)),
                ...values,
              ])
            }
          />
        ))}
      <CategoryPillRow
        title="Operator"
        layout={layout}
        singleRow
        options={OPERATOR_FILTER_OPTIONS}
        selected={operator}
        onChange={(values) => onOperatorChange?.(values)}
      />
    </>
  );

  const leadTypeButtons: ToggleButtonSpec[] = showLeadTypeToggle
    ? [
        {
          key: "restaurants",
          label: "Restaurants",
          icon: UtensilsCrossed,
          active: showRestaurantLeads,
          // Keep at least one lead type on.
          onClick: () => {
            if (showRetailLeads || !showRestaurantLeads) {
              onShowRestaurantLeadsChange?.(!showRestaurantLeads);
            }
          },
        },
        {
          key: "retail",
          label: "Retail",
          icon: ShoppingBag,
          active: showRetailLeads,
          onClick: () => {
            if (showRestaurantLeads || !showRetailLeads) {
              onShowRetailLeadsChange?.(!showRetailLeads);
            }
          },
        },
      ]
    : [];

  const optionButtons: ToggleButtonSpec[] = [
    {
      key: "residential",
      label: "Exclude residential",
      icon: Home,
      active: excludeResidential,
      onClick: () => onExcludeResidentialChange?.(!excludeResidential),
      title: "Hide leads at residential addresses",
    },
    ...(recentlyAddedCount > 0 && mostRecentDate
      ? [
          {
            key: "recent",
            label: `Added ${formatShortDate(mostRecentDate)} (${recentlyAddedCount})`,
            icon: Sparkles,
            active: showRecentlyAdded,
            onClick: () => onRecentlyAddedChange?.(!showRecentlyAdded),
            title: `${recentlyAddedCount} restaurants added on ${formatRecentDate(mostRecentDate)}`,
          },
        ]
      : []),
  ];

  const toggleButtons = (
    <>
      <ToggleButtonRow label="Lead types" buttons={leadTypeButtons} />
      <ToggleButtonRow label="Options" buttons={optionButtons} />
    </>
  );

  return (
    <div className="relative">
      {/* Floating Control Button - Mobile Only */}
      {showMobileFloatingTrigger && (
        <Button
          type="button"
          onClick={onToggle}
          variant={hasActiveFilters ? "default" : "outline"}
          size="icon"
          className="fixed bottom-6 right-6 z-40 h-14 w-14 rounded-full shadow-lg hover:shadow-xl md:hidden"
          aria-label="Toggle filter panel"
          aria-expanded={isOpen}
        >
          <Filter className="w-6 h-6" />
          {activeFilterCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-destructive px-1 text-xs font-bold text-destructive-foreground">
              {activeFilterCount}
            </span>
          )}
        </Button>
      )}

      {/* Collapsible Control Panel - Mobile */}
      <Sheet
        open={isSheet && isOpen}
        onOpenChange={(open) => {
          if (open !== isOpen) onToggle();
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-t-2xl border-x-0 border-b-0 px-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-0"
        >
          <SheetHeader className="shrink-0 rounded-t-2xl border-b border-gray-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-blue-600" />
                <div>
                  <SheetTitle>More Filters</SheetTitle>
                  <SheetDescription>
                    Refine your restaurant lead list.
                  </SheetDescription>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClearAll}
                    className="text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Clear All
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onToggle}
                  className="h-8 w-8 rounded-full"
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>
            </div>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1 px-4 py-3">
            <div className="space-y-3 pb-4">
              {/* Zip Code Filter Section */}
              <div className="overflow-hidden rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setIsZipSectionExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between bg-muted/50 p-3 transition-colors hover:bg-muted"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 font-semibold text-foreground">
                      Zip codes
                    </span>
                    <Badge
                      variant="secondary"
                      className="max-w-[11.5rem] truncate rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] leading-4 text-primary hover:bg-primary/10"
                    >
                      {zipCountLabel}
                    </Badge>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      isZipSectionExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isZipSectionExpanded && (
                  <div className="border-t border-border p-3">
                    <ZipCodeSection
                      zipCode={zipCode}
                      onZipCodeChange={onZipCodeChange}
                      effectiveTier={effectiveTier}
                      zipLimit={zipLimit}
                      totalZips={totalZips}
                      metroCapLifted={unlimitedZipcodes}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3 rounded-lg border border-border p-3">
                {categoryRows("picker")}
              </div>

              <div className="space-y-2 rounded-lg border border-border p-3">
                {toggleButtons}
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Desktop popover body */}
      {isOpen && !isSheet && (
        <div className="divide-y divide-border bg-white [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 [&>*]:py-3">
          <section className="space-y-2">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="shrink-0 text-sm font-semibold text-foreground">
                Zip codes
              </h3>
              <Badge
                variant="secondary"
                className="truncate rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium leading-4 text-primary hover:bg-primary/10"
              >
                {zipCountLabel}
              </Badge>
            </div>
            <ZipCodeSection
              zipCode={zipCode}
              onZipCodeChange={onZipCodeChange}
              effectiveTier={effectiveTier}
              zipLimit={zipLimit}
              totalZips={totalZips}
              metroCapLifted={unlimitedZipcodes}
            />
          </section>

          <section className="space-y-2">{categoryRows("menu")}</section>

          <section className="space-y-2">{toggleButtons}</section>

          {hasActiveFilters && (
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearAll}
                className="h-7 px-2 text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
