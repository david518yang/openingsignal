"use client";
import { useState, useEffect } from "react";
import { ChevronDown, X, Filter, Store, HardHat, FileText, Wine, Building2, Gavel } from "lucide-react";
import { Button } from "./ui/button";

const ZIP_LIMITS: Record<string, number> = {
  basic: 10,
  pro: 30,
  trial: 10,
  team: Infinity,
};

interface ControlPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  hasActiveFilters: boolean;
  zipCode: string[];
  onZipCodeChange: (values: string[]) => void;
  onClearAll: () => void;
  showRecentlyAdded?: boolean;
  onRecentlyAddedChange?: (value: boolean) => void;
  recentlyAddedCount?: number;
  mostRecentDate?: string | null;
  userTier?: "basic" | "pro" | "team" | "trial" | "free" | null;
  // Secondary quick filters
  quickFilters?: {
    nowOpen: boolean;
    recentPermits: boolean;
    recentFiling: boolean;
    hasAlcoholLicense: boolean;
    sosActive: boolean;
    zoningFiling: boolean;
  };
  onQuickFilterChange?: (key: string, value: boolean) => void;
  showMobileFloatingTrigger?: boolean;
}

function resolveTierForZipLimit(
  tier: ControlPanelProps["userTier"]
): keyof typeof ZIP_LIMITS | null {
  const normalized = typeof tier === "string" ? tier.trim().toLowerCase() : "";
  if (normalized === "pro") return "pro";
  if (normalized === "basic") return "basic";
  if (normalized === "trial") return "trial";
  if (normalized === "team") return "team";
  // tier not yet loaded — don't default to basic and penalise paid users
  return null;
}

const secondaryFilterConfig = [
  { key: 'nowOpen', label: 'Now Open', icon: Store, tooltip: 'Already operational per Google Maps' },
  { key: 'recentPermits', label: 'Recent Permits', icon: HardHat, tooltip: 'Building permit issued in last 90 days' },
  { key: 'recentFiling', label: 'New Filing', icon: FileText, tooltip: 'Business registered in last 90 days' },
  { key: 'hasAlcoholLicense', label: 'Alcohol License', icon: Wine, tooltip: 'Has an alcohol license' },
  { key: 'sosActive', label: 'SOS Active', icon: Building2, tooltip: 'Active status with Secretary of State' },
  { key: 'zoningFiling', label: 'Zoning Filing', icon: Gavel, tooltip: 'Has a CUB/RBPA zoning entitlement filing' },
];

export function ControlPanel({
  isOpen,
  onToggle,
  hasActiveFilters,
  zipCode,
  onZipCodeChange,
  onClearAll,
  showRecentlyAdded = false,
  onRecentlyAddedChange,
  recentlyAddedCount = 0,
  mostRecentDate,
  userTier,
  quickFilters,
  onQuickFilterChange,
  showMobileFloatingTrigger = true,
}: ControlPanelProps) {
  const [expandedSections, setExpandedSections] = useState<{
    zipCode: boolean;
    moreFilters: boolean;
  }>({
    zipCode: false,
    moreFilters: true, // Show more filters by default
  });
  const [isMounted, setIsMounted] = useState(false);
  const [zipCodePaste, setZipCodePaste] = useState("");

  // Track if component is mounted to avoid hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const toggleSection = (section: "zipCode" | "moreFilters") => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const effectiveTier = resolveTierForZipLimit(userTier);
  const zipLimit = effectiveTier !== null ? ZIP_LIMITS[effectiveTier] : Infinity;
  const isAtLimit = zipCode.length >= zipLimit;

  const handleAddZipCodes = () => {
    const pasted = (zipCodePaste.match(/\d{5}/g) || []);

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

  // Always render both mobile and desktop, let CSS handle visibility
  const isMobile = isMounted
    ? typeof window !== "undefined" && window.innerWidth < 768
    : false;

  return (
    <div className="relative">
      {/* Floating Control Button - Mobile Only */}
      {showMobileFloatingTrigger && (
        <button
          onClick={onToggle}
          className={`fixed bottom-6 right-6 md:hidden z-40 flex items-center justify-center w-14 h-14 rounded-full shadow-lg transition-all ${
            hasActiveFilters
              ? "bg-blue-600 text-white"
              : "bg-white text-gray-700 border-2 border-gray-300"
          } hover:shadow-xl`}
        >
          <Filter className="w-6 h-6" />
          {hasActiveFilters && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold">
              {1}
            </span>
          )}
        </button>
      )}

      {/* Collapsible Control Panel - Mobile */}
      {isOpen && isMobile && (
        <div className="fixed inset-0 z-50 bg-black bg-opacity-50">
          <div
            className="fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between rounded-t-2xl">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-blue-600" />
                <h2 className="text-lg font-semibold text-gray-900">
                  More Filters
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={onClearAll}
                    className="text-xs text-red-600 hover:bg-red-50"
                  >
                    Clear All
                  </Button>
                )}
                <button
                  onClick={onToggle}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-4 space-y-3">
              {/* Secondary Quick Filters */}
              {quickFilters && onQuickFilterChange && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-gray-900">Additional Filters</h3>
                  <div className="flex flex-wrap gap-2">
                    {secondaryFilterConfig.map(({ key, label, icon: Icon, tooltip }) => (
                      <button
                        key={key}
                        onClick={() => onQuickFilterChange(key, !quickFilters[key as keyof typeof quickFilters])}
                        title={tooltip}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                          quickFilters[key as keyof typeof quickFilters]
                            ? "bg-purple-100 border-purple-300 text-purple-700"
                            : "bg-gray-50 border-gray-200 text-gray-600"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Zip Code Filter Section */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => toggleSection("zipCode")}
                  className="w-full flex items-center justify-between p-3 hover:bg-gray-50 transition-colors bg-gray-50"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">
                      Zip Codes
                    </span>
                    {zipCode.length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                        {zipCode.length} selected
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      expandedSections.zipCode ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {expandedSections.zipCode && (
                  <div className="p-3 space-y-3 border-t border-gray-200">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-gray-700">
                          Enter Zip Codes
                        </label>
                        {zipLimit !== Infinity && (
                          <span className={`text-xs ${isAtLimit ? "text-amber-600 font-medium" : "text-gray-400"}`}>
                            {zipCode.length}/{zipLimit}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={zipCodePaste}
                        onChange={(e) => setZipCodePaste(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddZipCodes();
                          }
                        }}
                        placeholder={isAtLimit ? `${effectiveTier} plan limit reached` : "e.g., 90210 90211 90212"}
                        disabled={isAtLimit}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 disabled:bg-gray-50 disabled:text-gray-400"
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
                    </div>

                    {zipCode.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-gray-700">
                          Selected Zip Codes:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {zipCode.map((z) => (
                            <div
                              key={z}
                              className="flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs"
                            >
                              <span>{z}</span>
                              <button
                                onClick={() =>
                                  onZipCodeChange(
                                    zipCode.filter((zc) => zc !== z)
                                  )
                                }
                                className="ml-1 text-blue-600 hover:text-blue-800 font-semibold"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Recently Added Filter Section - Mobile */}
              {recentlyAddedCount > 0 && mostRecentDate && (
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <label className="w-full flex items-center gap-2 p-3 hover:bg-gray-50 transition-colors bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showRecentlyAdded}
                      onChange={(e) =>
                        onRecentlyAddedChange?.(e.target.checked)
                      }
                      className="w-4 h-4 text-blue-600 rounded cursor-pointer accent-blue-600"
                    />
                    <div className="flex-1">
                      <span className="font-semibold text-gray-900 text-sm">
                        Recently Added
                      </span>
                      <span className="text-xs text-gray-500 block mt-0.5">
                        {recentlyAddedCount} restaurants added on{" "}
                        {new Date(mostRecentDate).toLocaleDateString(
                          "en-US",
                          {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          }
                        )}
                      </span>
                    </div>
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Desktop Collapsible Control Panel */}
      {isOpen && !isMobile && (
        <div className="bg-white">
          <div className="space-y-4">
            {/* Secondary Quick Filters */}
            {quickFilters && onQuickFilterChange && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  Additional Filters
                  {activeSecondaryCount > 0 && (
                    <span className="ml-2 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded">
                      {activeSecondaryCount} active
                    </span>
                  )}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {secondaryFilterConfig.map(({ key, label, icon: Icon, tooltip }) => (
                    <button
                      key={key}
                      onClick={() => onQuickFilterChange(key, !quickFilters[key as keyof typeof quickFilters])}
                      title={tooltip}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                        quickFilters[key as keyof typeof quickFilters]
                          ? "bg-purple-100 border-purple-300 text-purple-700"
                          : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Zip Code Filter Section */}
            <div className="pt-3 border-t border-gray-200 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">
                  Territory (Zip Codes)
                  {zipCode.length > 0 && (
                    <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                      {zipCode.length} selected
                    </span>
                  )}
                </h3>
                {zipLimit !== Infinity && (
                  <span className={`text-xs ${isAtLimit ? "text-amber-600 font-medium" : "text-gray-400"}`}>
                    {zipCode.length}/{zipLimit}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={zipCodePaste}
                  onChange={(e) => setZipCodePaste(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddZipCodes();
                    }
                  }}
                  placeholder={isAtLimit ? `${effectiveTier} plan limit reached` : "e.g., 90210 90211 90212"}
                  disabled={isAtLimit}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 disabled:bg-gray-50 disabled:text-gray-400"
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
              </div>

              {zipCode.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {zipCode.map((z) => (
                      <div
                        key={z}
                        className="flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs"
                      >
                        <span>{z}</span>
                        <button
                          onClick={() =>
                            onZipCodeChange(zipCode.filter((zc) => zc !== z))
                          }
                          className="ml-1 text-blue-600 hover:text-blue-800 font-semibold"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Recently Added Filter Section */}
            {recentlyAddedCount > 0 && mostRecentDate && (
              <div className="pt-3 border-t border-gray-200 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showRecentlyAdded}
                    onChange={(e) =>
                      onRecentlyAddedChange?.(e.target.checked)
                    }
                    className="w-4 h-4 text-blue-600 rounded cursor-pointer accent-blue-600"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">
                      Recently Added
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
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
