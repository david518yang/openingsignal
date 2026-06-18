"use client";
import { useState, useEffect } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  ChevronDown,
  X,
  Filter,
  Store,
  HardHat,
  FileText,
  Wine,
  Building2,
  Gavel,
  Sparkles,
  Rocket,
  CalendarClock,
  Hammer,
  Search,
  Sprout,
  Radar,
  ShoppingBag,
} from "lucide-react";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { ScrollArea } from "./ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./ui/sheet";
import { useMobile } from "@/hooks/useMobile";
import { FilterChip } from "@/components/shared/FilterChip";
import { cn } from "@/lib/utils";
import { ZIP_LIMITS, resolveZipLimitOverride } from "@/lib/zip-limits";

const ZIP_UPGRADE_TRIGGER = 30;
const ZIP_UPGRADE_MAX = 100;
const SELECTED_ZIP_GRID_CLASS =
  "grid grid-cols-5 gap-1.5 min-[420px]:grid-cols-6";
const SELECTED_ZIP_SCROLL_CLASS =
  "max-h-[10.25rem] overflow-y-auto overscroll-contain pr-1 [scrollbar-gutter:stable]";
const SELECTED_ZIP_CHIP_CLASS =
  "grid w-full grid-cols-[1fr_auto_1fr_auto_1fr] items-center rounded-md bg-blue-100 py-1 text-[11px] leading-5 text-blue-700";
const SELECTED_ZIP_REMOVE_CLASS =
  "col-start-4 flex h-3.5 w-3.5 items-center justify-center rounded text-blue-600 transition-colors hover:bg-blue-200 hover:text-blue-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const ZIP_UPGRADE_BUTTON_CLASS =
  "group h-9 w-full border-amber-300 bg-gradient-to-b from-amber-50 to-amber-100 px-3 text-xs font-semibold text-amber-900 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:from-amber-100 hover:to-amber-100 hover:text-amber-950 hover:shadow-md active:translate-y-0 active:shadow-sm";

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
  verticals?: string[];
  onVerticalsChange?: (values: string[]) => void;
  // Secondary quick filters
  quickFilters?: {
    newLeads: boolean;
    nowOpen: boolean;
    recentPermits: boolean;
    recentFiling: boolean;
    hasAlcoholLicense: boolean;
    sosActive: boolean;
    zoningFiling: boolean;
    // Tier (display_tier) toggles — each surfaces leads from that bucket only
    stageUrgent?: boolean;
    stageSoon?: boolean;
    stageInProgress?: boolean;
    stageNamePending?: boolean;
    stageEarly?: boolean;
    stageRadar?: boolean;
  };
  onQuickFilterChange?: (key: string, value: boolean) => void;
  excludeNonCommercial?: boolean;
  onExcludeNonCommercialChange?: (value: boolean) => void;
  showMobileFloatingTrigger?: boolean;
  // Counts of leads in each tier (helps reps see what's available before clicking)
  tierCounts?: Partial<
    Record<
      "urgent" | "soon" | "in_progress" | "name_pending" | "early" | "radar",
      number
    >
  >;
}

type SecondaryQuickFilters = NonNullable<ControlPanelProps["quickFilters"]>;

function resolveTierForZipLimit(
  tier: ControlPanelProps["userTier"],
): keyof typeof ZIP_LIMITS | null {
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

const secondaryFilterConfig: Array<{
  key: keyof SecondaryQuickFilters;
  label: string;
  icon: LucideIcon;
  tooltip: string;
}> = [
  {
    key: "newLeads",
    label: "New Leads",
    icon: Sparkles,
    tooltip: "Uncontacted restaurants - fresh opportunities",
  },
  {
    key: "nowOpen",
    label: "Now Open",
    icon: Store,
    tooltip: "Already operational per Google Maps",
  },
  {
    key: "recentPermits",
    label: "Recent Permits",
    icon: HardHat,
    tooltip: "Building permit issued in last 90 days",
  },
  {
    key: "recentFiling",
    label: "New Filing",
    icon: FileText,
    tooltip: "Business registered in last 90 days",
  },
  {
    key: "hasAlcoholLicense",
    label: "Alcohol License",
    icon: Wine,
    tooltip: "Has an alcohol license",
  },
  {
    key: "sosActive",
    label: "SOS Active",
    icon: Building2,
    tooltip: "Active status with Secretary of State",
  },
  {
    key: "zoningFiling",
    label: "Zoning Filing",
    icon: Gavel,
    tooltip: "Has a CUB/RBPA zoning entitlement filing",
  },
];

// Tier-stage filter chips — multi-select OR within stage category. Counts shown.
const stageFilterConfig: Array<{
  key: keyof SecondaryQuickFilters;
  tier: "urgent" | "soon" | "in_progress" | "name_pending" | "early" | "radar";
  label: string;
  icon: LucideIcon;
  tooltip: string;
}> = [
  {
    key: "stageUrgent",
    tier: "urgent",
    label: "Opening This Month",
    icon: Rocket,
    tooltip: "Imminent opening (≤30 days) — top sales priority",
  },
  {
    key: "stageSoon",
    tier: "soon",
    label: "Coming Up (1-3 mo)",
    icon: CalendarClock,
    tooltip: "Opening in 1-3 months OR just opened ≤30 days ago",
  },
  {
    key: "stageInProgress",
    tier: "in_progress",
    label: "In Progress",
    icon: Hammer,
    tooltip: "Pre-open with verified evidence — first-mover sweet spot",
  },
  {
    key: "stageNamePending",
    tier: "name_pending",
    label: "Name Pending",
    icon: Search,
    tooltip: "Permit/filing confirmed but operator name not yet resolved",
  },
  {
    key: "stageEarly",
    tier: "early",
    label: "Early Stage",
    icon: Sprout,
    tooltip: "Long-range pre-open / detected leads",
  },
  {
    key: "stageRadar",
    tier: "radar",
    label: "Radar / Watch",
    icon: Radar,
    tooltip: "Low-coverage leads — kept for monitoring",
  },
];

type SecondaryFilterKey = keyof SecondaryQuickFilters;

function ZipCodeBadge({
  zip,
  onRemove,
}: {
  zip: string;
  onRemove: () => void;
}) {
  return (
    <div className={SELECTED_ZIP_CHIP_CLASS}>
      <span className="col-start-2 shrink-0">{zip}</span>
      <button
        type="button"
        onClick={onRemove}
        className={SELECTED_ZIP_REMOVE_CLASS}
        aria-label={`Remove ${zip}`}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

function ZipUpgradeButton() {
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className={ZIP_UPGRADE_BUTTON_CLASS}
    >
      <a href="/pricing" className="flex w-full items-center justify-center gap-1.5">
        <span className="text-[13px] leading-none" aria-hidden="true">
          🔒
        </span>
        <span>Upgrade to Max for {ZIP_UPGRADE_MAX} zips</span>
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-200/80 text-amber-900 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:bg-amber-300"
          aria-hidden="true"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </a>
    </Button>
  );
}

function VerticalFilter({
  isAdmin,
  value,
  onChange,
}: {
  isAdmin: boolean;
  value: string[];
  onChange: (values: string[]) => void;
}) {
  const current = value.length > 0 ? value : ["food"];
  const toggle = (key: "food" | "retail") => {
    const next = current.includes(key)
      ? current.filter((item) => item !== key)
      : [...current, key];

    onChange(next.length > 0 ? next : ["food"]);
  };

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label
        className={cn(
          "group flex min-h-12 cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-sm transition-colors",
          current.includes("food")
            ? "border-slate-300 bg-slate-50 text-slate-950"
            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
        )}
      >
        <Checkbox
          checked={current.includes("food")}
          onCheckedChange={() => toggle("food")}
        />
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-slate-600 ring-1 ring-inset ring-slate-200 transition-colors group-hover:text-slate-900">
          <Store className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0 flex-1 font-medium leading-tight">
          Restaurants
        </span>
      </label>

      {isAdmin ? (
        <label
          className={cn(
            "group flex min-h-12 cursor-pointer items-center gap-2 rounded-md border px-2.5 py-2 text-sm transition-colors",
            current.includes("retail")
              ? "border-amber-300 bg-amber-50/70 text-slate-950"
              : "border-slate-200 bg-white text-slate-600 hover:border-amber-300"
          )}
        >
          <Checkbox
            checked={current.includes("retail")}
            onCheckedChange={() => toggle("retail")}
          />
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-amber-700 ring-1 ring-inset ring-amber-200 transition-colors group-hover:text-amber-800">
            <ShoppingBag className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1 font-medium leading-tight">
            Retail
          </span>
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700">
            Experimental
          </span>
        </label>
      ) : (
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span
                className="flex min-h-12 cursor-not-allowed select-none items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-muted-foreground opacity-70"
                aria-disabled="true"
              >
                <Checkbox checked={false} disabled />
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-white text-slate-400 ring-1 ring-inset ring-slate-200">
                  <ShoppingBag className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1 font-medium leading-tight">
                  Retail
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent className="rounded bg-slate-900 px-2 py-1 text-xs text-white">
              Coming soon
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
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
  return (
    <div className={SELECTED_ZIP_SCROLL_CLASS} aria-label="Selected zip codes">
      <div className={SELECTED_ZIP_GRID_CLASS}>
        {zipCode.map((z) => (
          <ZipCodeBadge
            key={z}
            zip={z}
            onRemove={() => onZipCodeChange(zipCode.filter((zc) => zc !== z))}
          />
        ))}
      </div>
    </div>
  );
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
  verticals = ["food"],
  onVerticalsChange,
  quickFilters,
  onQuickFilterChange,
  excludeNonCommercial = true,
  onExcludeNonCommercialChange,
  showMobileFloatingTrigger = true,
  tierCounts = {},
}: ControlPanelProps) {
  const [expandedSections, setExpandedSections] = useState<{
    zipCode: boolean;
  }>({
    zipCode: false,
  });
  const [zipCodePaste, setZipCodePaste] = useState("");
  const { isMobile } = useMobile();

  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onToggle();
      }
    };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [isOpen, isMobile, onToggle]);

  const toggleSection = (section: "zipCode") => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const effectiveTier = resolveTierForZipLimit(userTier);
  const zipLimit =
    resolveZipLimitOverride(userEmail) ??
    (effectiveTier !== null ? ZIP_LIMITS[effectiveTier] : Infinity);
  const isAtLimit = zipCode.length >= zipLimit;
  const showZipUpgradeCta =
    zipLimit === ZIP_UPGRADE_TRIGGER && zipCode.length >= ZIP_UPGRADE_TRIGGER;
  const isAdmin = effectiveTier === "admin";
  const handleVerticalsChange = onVerticalsChange ?? (() => {});

  const handleAddZipCodes = () => {
    const pasted = zipCodePaste.match(/(?<!\d)\d{5}(?!\d)/g) || [];

    if (pasted.length === 0) return;

    const merged = Array.from(new Set([...zipCode, ...pasted]));
    // Enforce plan limit - only keep up to the max allowed
    const newZipCodes = merged.slice(0, zipLimit);
    onZipCodeChange(newZipCodes);

    setZipCodePaste("");
  };

  // Count active secondary filters
  const activeSecondaryCount = quickFilters
    ? Object.values(quickFilters).filter(Boolean).length
    : 0;
  const isSecondaryFilterActive = (key: SecondaryFilterKey): boolean =>
    Boolean(quickFilters?.[key]);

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
        open={isOpen && isMobile}
        onOpenChange={(open) => !open && onToggle()}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="max-h-[80vh] rounded-t-2xl border-x-0 border-b-0 px-0 pb-0 pt-0 md:hidden"
        >
          <SheetHeader className="sticky top-0 z-10 rounded-t-2xl border-b border-gray-200 bg-white px-4 py-4">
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

          <ScrollArea className="max-h-[calc(80vh-5.25rem)] px-4 py-4">
            <div className="space-y-3">
              <div className="overflow-hidden rounded-lg border border-border">
                <div className="border-b border-border bg-muted/50 p-3">
                  <h3 className="text-sm font-semibold text-foreground">
                    Industry
                  </h3>
                </div>
                <div className="p-3">
                  <VerticalFilter
                    isAdmin={isAdmin}
                    value={verticals}
                    onChange={handleVerticalsChange}
                  />
                </div>
              </div>

              {/* Stage filters — multi-select OR within stage category */}
              {quickFilters && onQuickFilterChange && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-gray-900">
                    By Stage
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {stageFilterConfig.map(
                      ({ key, tier, label, icon: Icon, tooltip }) => {
                        const count = tierCounts[tier] ?? 0;
                        return (
                          <FilterChip
                            key={key}
                            label={count > 0 ? `${label} (${count})` : label}
                            icon={Icon}
                            active={isSecondaryFilterActive(key)}
                            onClick={() =>
                              onQuickFilterChange(
                                key,
                                !isSecondaryFilterActive(key),
                              )
                            }
                            title={
                              count === 0
                                ? `${tooltip} — no leads in this stage`
                                : tooltip
                            }
                            disabled={count === 0}
                            className="text-sm"
                          />
                        );
                      },
                    )}
                  </div>
                </div>
              )}

              {/* Secondary Quick Filters */}
              {quickFilters && onQuickFilterChange && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-gray-900">
                    Additional Filters
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {secondaryFilterConfig.map(
                      ({ key, label, icon: Icon, tooltip }) => (
                        <FilterChip
                          key={key}
                          label={label}
                          icon={Icon}
                          active={isSecondaryFilterActive(key)}
                          onClick={() =>
                            onQuickFilterChange(
                              key,
                              !isSecondaryFilterActive(key),
                            )
                          }
                          title={tooltip}
                          className="text-sm"
                        />
                      ),
                    )}
                  </div>
                </div>
              )}

              {/* Zip Code Filter Section */}
              <div className="overflow-hidden rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => toggleSection("zipCode")}
                  className="flex w-full items-center justify-between bg-muted/50 p-3 transition-colors hover:bg-muted"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      Zip codes
                    </span>
                    {zipCode.length > 0 && (
                      <Badge
                        variant="secondary"
                        className="rounded-md bg-primary/10 px-2 py-1 text-xs text-primary hover:bg-primary/10"
                      >
                        {zipCode.length} selected
                      </Badge>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      expandedSections.zipCode ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {expandedSections.zipCode && (
                  <div className="space-y-3 border-t border-border p-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-muted-foreground">
                          Enter zip codes
                        </label>
                        {zipLimit !== Infinity && (
                          <span
                            className={cn(
                              "text-xs",
                              isAtLimit
                                ? "font-medium text-amber-600"
                                : "text-muted-foreground",
                            )}
                          >
                            {zipCode.length}/{zipLimit}
                          </span>
                        )}
                      </div>
                      {showZipUpgradeCta ? (
                        <ZipUpgradeButton />
                      ) : (
                        <>
                          <Input
                            value={zipCodePaste}
                            onChange={(e) => setZipCodePaste(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddZipCodes();
                              }
                            }}
                            placeholder={
                              isAtLimit
                                ? `${effectiveTier} plan limit reached`
                                : "e.g., 90210 90211 90212"
                            }
                            disabled={isAtLimit}
                            className="text-sm"
                          />
                          <div className="flex gap-2">
                            <Button
                              variant="default"
                              size="sm"
                              onClick={handleAddZipCodes}
                              disabled={isAtLimit}
                              className="flex-1 text-xs"
                            >
                              Add
                            </Button>
                          </div>
                          {isAtLimit && (
                            <p className="text-xs text-amber-600">
                              Upgrade your plan for more zip codes.
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {zipCode.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">
                          Selected zip codes:
                        </p>
                        <SelectedZipCodeGrid
                          zipCode={zipCode}
                          onZipCodeChange={onZipCodeChange}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onZipCodeChange([])}
                          className="h-8 w-full text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          Clear zip codes
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Exclude Non-Commercial Filter - Mobile */}
              <div className="overflow-hidden rounded-lg border border-border">
                <label className="flex w-full cursor-pointer items-center gap-3 bg-muted/50 p-3 transition-colors hover:bg-muted">
                  <Checkbox
                    checked={excludeNonCommercial}
                    onCheckedChange={(checked) =>
                      onExcludeNonCommercialChange?.(checked === true)
                    }
                  />
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-foreground">
                      Exclude Non-Commercial
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      Hide leads at residential and non-commercial addresses
                    </span>
                  </div>
                </label>
              </div>

              {/* Recently Added Filter Section - Mobile */}
              {recentlyAddedCount > 0 && mostRecentDate && (
                <div className="overflow-hidden rounded-lg border border-border">
                  <label className="flex w-full cursor-pointer items-center gap-3 bg-muted/50 p-3 transition-colors hover:bg-muted">
                    <Checkbox
                      checked={showRecentlyAdded}
                      onCheckedChange={(checked) =>
                        onRecentlyAddedChange?.(checked === true)
                      }
                    />
                    <div className="flex-1">
                      <span className="text-sm font-semibold text-foreground">
                        Recently Added
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {recentlyAddedCount} restaurants added on{" "}
                        {new Date(mostRecentDate).toLocaleDateString("en-US", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Desktop Collapsible Control Panel */}
      {isOpen && !isMobile && (
        <div className="bg-white">
          <div className="space-y-4">
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-gray-900">
                Industry
              </h3>
              <VerticalFilter
                isAdmin={isAdmin}
                value={verticals}
                onChange={handleVerticalsChange}
              />
            </div>

            {/* Stage filters — top of the list, multi-select OR within stage */}
            {quickFilters && onQuickFilterChange && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  By Stage
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {stageFilterConfig.map(
                    ({ key, tier, label, icon: Icon, tooltip }) => {
                      const count = tierCounts[tier] ?? 0;
                      return (
                        <FilterChip
                          key={key}
                          label={count > 0 ? `${label} (${count})` : label}
                          icon={Icon}
                          active={isSecondaryFilterActive(key)}
                          onClick={() =>
                            onQuickFilterChange(
                              key,
                              !isSecondaryFilterActive(key),
                            )
                          }
                          title={tooltip}
                          className={
                            count === 0 ? "text-xs opacity-60" : "text-xs"
                          }
                        />
                      );
                    },
                  )}
                </div>
              </div>
            )}

            {/* Secondary Quick Filters */}
            {quickFilters && onQuickFilterChange && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  Additional Filters
                  {activeSecondaryCount > 0 && (
                    <span className="ml-2 rounded bg-blue-100 px-2 py-0.5 text-xs text-blue-700">
                      {activeSecondaryCount} active
                    </span>
                  )}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {secondaryFilterConfig.map(
                    ({ key, label, icon: Icon, tooltip }) => (
                      <FilterChip
                        key={key}
                        label={label}
                        icon={Icon}
                        active={isSecondaryFilterActive(key)}
                        onClick={() =>
                          onQuickFilterChange(
                            key,
                            !isSecondaryFilterActive(key),
                          )
                        }
                        title={tooltip}
                        className="text-xs"
                      />
                    ),
                  )}
                </div>
              </div>
            )}

            {/* Zip Code Filter Section */}
            <div className="space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Zip codes
                  {zipCode.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="ml-2 rounded-md bg-primary/10 px-2 py-0.5 text-xs text-primary hover:bg-primary/10"
                    >
                      {zipCode.length} selected
                    </Badge>
                  )}
                </h3>
                {zipLimit !== Infinity && (
                  <span
                    className={cn(
                      "text-xs",
                      isAtLimit
                        ? "font-medium text-amber-600"
                        : "text-muted-foreground",
                    )}
                  >
                    {zipCode.length}/{zipLimit}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {showZipUpgradeCta ? (
                  <ZipUpgradeButton />
                ) : (
                  <>
                    <Input
                      value={zipCodePaste}
                      onChange={(e) => setZipCodePaste(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddZipCodes();
                        }
                      }}
                      placeholder={
                        isAtLimit
                          ? `${effectiveTier} plan limit reached`
                          : "e.g., 90210 90211 90212"
                      }
                      disabled={isAtLimit}
                      className="text-sm"
                    />
                    <Button
                      variant="default"
                      size="sm"
                      onClick={handleAddZipCodes}
                      disabled={isAtLimit}
                      className="w-full text-xs"
                    >
                      Add Zip Code(s)
                    </Button>
                    {isAtLimit && (
                      <p className="text-xs text-amber-600">
                        Upgrade your plan for more zip codes.
                      </p>
                    )}
                  </>
                )}
              </div>

              {zipCode.length > 0 && (
                <div className="space-y-2">
                  <SelectedZipCodeGrid
                    zipCode={zipCode}
                    onZipCodeChange={onZipCodeChange}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onZipCodeChange([])}
                    className="h-8 w-full text-xs text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Clear zip codes
                  </Button>
                </div>
              )}
            </div>

            {/* Exclude Non-Commercial Filter */}
            <div className="space-y-2 border-t border-border pt-3">
              <label className="flex cursor-pointer items-start gap-3">
                <Checkbox
                  checked={excludeNonCommercial}
                  onCheckedChange={(checked) =>
                    onExcludeNonCommercialChange?.(checked === true)
                  }
                  className="mt-0.5"
                />
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Exclude Non-Commercial
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Hide leads at residential and non-commercial addresses
                  </p>
                </div>
              </label>
            </div>

            {/* Recently Added Filter Section */}
            {recentlyAddedCount > 0 && mostRecentDate && (
              <div className="space-y-2 border-t border-border pt-3">
                <label className="flex cursor-pointer items-start gap-3">
                  <Checkbox
                    checked={showRecentlyAdded}
                    onCheckedChange={(checked) =>
                      onRecentlyAddedChange?.(checked === true)
                    }
                    className="mt-0.5"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Recently Added
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {recentlyAddedCount} restaurants added on{" "}
                      {new Date(mostRecentDate).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </label>
              </div>
            )}

            {/* Clear All Button */}
            {hasActiveFilters && (
              <div className="pt-3 border-t border-gray-200">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onClearAll}
                  className="w-full text-xs text-red-600 hover:bg-red-50"
                >
                  Clear All Filters
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
