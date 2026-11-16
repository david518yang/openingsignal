"use client";

import { useMemo, useState, useEffect, useLayoutEffect, useRef } from "react";
import { ChevronDown, X, Filter, Plus } from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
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
import {
  resolveZipLimit,
  ZIP_LIMIT_BASIS,
  ZIP_LIMITS,
  type ZipLimitTier,
} from "@/lib/zip-limits";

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
  userTier?: "basic" | "pro" | "max" | "team" | "trial" | "admin" | "free" | null;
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
  showMobileFloatingTrigger?: boolean;
  /** sheet = mobile bottom drawer. inline = desktop popover body. */
  presentation?: "sheet" | "inline";
}

function resolveTierForZipLimit(
  tier: ControlPanelProps["userTier"],
): ZipLimitTier | null {
  const normalized = typeof tier === "string" ? tier.trim().toLowerCase() : "";
  if (normalized === "pro") return "pro";
  if (normalized === "max") return "max";
  if (normalized === "basic") return "basic";
  if (normalized === "trial") return "trial";
  if (normalized === "team") return "team";
  if (normalized === "admin") return "admin";
  // tier not yet loaded — don't default to basic and penalise paid users
  return null;
}

function tierDisplayName(tier: ZipLimitTier | null): string {
  if (tier === "max") return "OpeningSignal Max";
  if (tier === "pro") return "OpeningSignal Pro";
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
          className="absolute bottom-0 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium leading-5 text-foreground shadow-md transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isExpanded ? "Show less" : `Show all ${zipCode.length}`}
          <ChevronDown
            className={`h-3 w-3 transition-transform ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
    </div>
  );
}

/**
 * Shown when the lifetime unique-ZIP limit is reached.
 * Pro (and other finite non-Max tiers) upsell Max via Stripe checkout;
 * Max points at sales via Calendly.
 */
function ZipLimitNotice({ tier }: { tier: ZipLimitTier | null }) {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const isMax = tier === "max";
  const currentLimit = tier ? ZIP_LIMITS[tier] : ZIP_LIMITS.pro;
  const maxUnlockLabel = Number.isFinite(ZIP_LIMITS.max)
    ? `${ZIP_LIMITS.max - currentLimit} more ZIP codes`
    : "unlimited ZIP codes";

  const handleUpgradeToMax = async () => {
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
        body: JSON.stringify({ tier: "max", billingCycle: "monthly" }),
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
      console.error("Max checkout error:", err);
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
        {isMax ? (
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
              onClick={handleUpgradeToMax}
              disabled={isRedirecting}
              className={inlineLinkClass}
            >
              {isRedirecting ? "Redirecting…" : "Upgrade to Max"}
            </button>{" "}
            to unlock {maxUnlockLabel}.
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
}: {
  zipCode: string[];
  onZipCodeChange: (values: string[]) => void;
  effectiveTier: ZipLimitTier | null;
  zipLimit: number;
  totalZips: string[];
}) {
  const [zipCodePaste, setZipCodePaste] = useState("");
  const [hitLimitOnAdd, setHitLimitOnAdd] = useState(false);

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

    for (const zip of pasted) {
      if (selected.has(zip)) continue;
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

      {zipCode.length > 0 && (
        <SelectedZipCodeGrid
          zipCode={zipCode}
          onZipCodeChange={onZipCodeChange}
        />
      )}
    </div>
  );
}

function FilterToggleRow({
  checked,
  onCheckedChange,
  title,
  description,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  title: string;
  description: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <Checkbox
        checked={checked}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        className="mt-0.5"
      />
      <div>
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
    </label>
  );
}

function LeadTypeButtons({
  showRestaurants,
  onShowRestaurantsChange,
  showRetail,
  onShowRetailChange,
}: {
  showRestaurants: boolean;
  onShowRestaurantsChange: (value: boolean) => void;
  showRetail: boolean;
  onShowRetailChange: (value: boolean) => void;
}) {
  const buttons = [
    {
      label: "Restaurants",
      active: showRestaurants,
      // Keep at least one lead type on.
      onClick: () => (showRetail || !showRestaurants) && onShowRestaurantsChange(!showRestaurants),
    },
    {
      label: "Retail",
      active: showRetail,
      onClick: () => (showRestaurants || !showRetail) && onShowRetailChange(!showRetail),
    },
  ];
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-semibold text-foreground">Leads</h3>
      <div className="flex gap-1.5" role="group" aria-label="Lead types">
        {buttons.map((button) => (
          <button
            key={button.label}
            type="button"
            aria-pressed={button.active}
            onClick={button.onClick}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              button.active
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {button.label}
          </button>
        ))}
      </div>
    </div>
  );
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

  const categoryRows = (layout: "menu" | "picker") => (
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

  const showRecentToggle = recentlyAddedCount > 0 && Boolean(mostRecentDate);
  const toggleRows = [
    ...(showLeadTypeToggle
      ? [
          <LeadTypeButtons
            key="lead-types"
            showRestaurants={showRestaurantLeads}
            onShowRestaurantsChange={(value) => onShowRestaurantLeadsChange?.(value)}
            showRetail={showRetailLeads}
            onShowRetailChange={(value) => onShowRetailLeadsChange?.(value)}
          />,
        ]
      : []),
    <FilterToggleRow
      key="residential"
      checked={excludeResidential}
      onCheckedChange={(checked) => onExcludeResidentialChange?.(checked)}
      title="Exclude residential"
      description="Hide leads at residential addresses"
    />,
    ...(showRecentToggle && mostRecentDate
      ? [
          <FilterToggleRow
            key="recent"
            checked={showRecentlyAdded}
            onCheckedChange={(checked) => onRecentlyAddedChange?.(checked)}
            title="Recently added"
            description={`${recentlyAddedCount} restaurants added on ${formatRecentDate(mostRecentDate)}`}
          />,
        ]
      : []),
  ];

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
                    />
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-lg border border-border p-3">
                {categoryRows("picker")}
              </div>

              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {toggleRows.map((row) => (
                  <div
                    key={row.key}
                    className="p-3 transition-colors hover:bg-muted/50"
                  >
                    {row}
                  </div>
                ))}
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
            />
          </section>

          <section className="space-y-3">{categoryRows("menu")}</section>

          <section className="space-y-3">{toggleRows}</section>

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
