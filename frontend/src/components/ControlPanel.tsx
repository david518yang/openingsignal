"use client";
import { useState, useEffect } from "react";
import { ChevronDown, X, Filter } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

// Add animation styles
const animationStyles = `
  /* No animations - instant rendering for performance */
`;

interface ControlPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  hasActiveFilters: boolean;
  confidence: string[];
  onConfidenceChange: (values: string[]) => void;
  confidenceOptions: string[];
  zipCode: string[];
  onZipCodeChange: (values: string[]) => void;
  zipCodeOptions: string[];
  onClearAll: () => void;
  showRecentlyAdded?: boolean;
  onRecentlyAddedChange?: (value: boolean) => void;
  recentlyAddedCount?: number;
  mostRecentDate?: string | null;
}

export function ControlPanel({
  isOpen,
  onToggle,
  hasActiveFilters,
  confidence,
  onConfidenceChange,
  confidenceOptions,
  zipCode,
  onZipCodeChange,
  zipCodeOptions,
  onClearAll,
  showRecentlyAdded = false,
  onRecentlyAddedChange,
  recentlyAddedCount = 0,
  mostRecentDate,
}: ControlPanelProps) {
  const [expandedSections, setExpandedSections] = useState<{
    confidence: boolean;
    zipCode: boolean;
  }>({
    confidence: false,
    zipCode: false,
  });
  const [isMounted, setIsMounted] = useState(false);
  const [zipCodePaste, setZipCodePaste] = useState("");
  const [showPasteInput, setShowPasteInput] = useState(false);

  // Track if component is mounted to avoid hydration mismatch
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const toggleSection = (section: "confidence" | "zipCode") => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handleAddZipCodes = () => {
    const pasted = zipCodePaste
      .split(/[\s,]+/)
      .map((z) => z.trim())
      .filter((z) => z.length > 0);

    if (pasted.length === 0) return;

    const newZipCodes = Array.from(new Set([...zipCode, ...pasted]));
    onZipCodeChange(newZipCodes);

    setZipCodePaste("");
  };

  // Always render both mobile and desktop, let CSS handle visibility
  const isMobile = isMounted
    ? typeof window !== "undefined" && window.innerWidth < 768
    : false;

  return (
    <div className="relative">
      {/* Inject animation styles */}
      <style>{animationStyles}</style>

      {/* Floating Control Button - Mobile Only */}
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
                  Sort & Filter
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
              {/* Confidence Filter Section */}
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <button
                  onClick={() => toggleSection("confidence")}
                  className="w-full flex items-center justify-between p-3 hover:bg-gray-50 transition-colors bg-gray-50"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">
                      Confidence
                    </span>
                    {confidence.length > 0 && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                        {confidence.length} selected
                      </span>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      expandedSections.confidence ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {expandedSections.confidence && (
                  <div className="p-3 space-y-2 border-t border-gray-200">
                    {confidenceOptions.map((option) => (
                      <label
                        key={option}
                        className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={confidence.includes(option)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              onConfidenceChange([...confidence, option]);
                            } else {
                              onConfidenceChange(
                                confidence.filter((c) => c !== option)
                              );
                            }
                          }}
                          className="w-4 h-4"
                        />
                        <span className="text-sm text-gray-700">{option}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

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
                      <label className="text-xs font-medium text-gray-700">
                        Enter Zip Codes
                      </label>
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
                        placeholder="e.g., 90210 90211 90212"
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30"
                      />
                      <div className="flex gap-2">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={handleAddZipCodes}
                          className="flex-1 text-xs"
                        >
                          Add
                        </Button>
                      </div>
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
        <div className="bg-white border-b border-gray-200">
          <div className="p-4">
            {/* Header with Toggle */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-semibold text-gray-900">
                  Filters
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
              </div>
            </div>

            {/* Content - Desktop always shows expanded sections with smooth animation */}
            <div className="space-y-4">
              {/* Confidence Filter Section */}
              <div className="pt-3 border-t border-gray-200">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">
                  Confidence
                  {confidence.length > 0 && (
                    <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                      {confidence.length} selected
                    </span>
                  )}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {confidenceOptions.map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-1 px-2 py-1 rounded cursor-pointer text-xs hover:bg-gray-50 bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={confidence.includes(option)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            onConfidenceChange([...confidence, option]);
                          } else {
                            onConfidenceChange(
                              confidence.filter((c) => c !== option)
                            );
                          }
                        }}
                        className="w-3 h-3"
                      />
                      <span className="text-gray-700">{option}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Zip Code Filter Section */}
              <div className="pt-3 border-t border-gray-200 space-y-2">
                <h3 className="text-sm font-semibold text-gray-900">
                  Zip Codes
                  {zipCode.length > 0 && (
                    <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                      {zipCode.length} selected
                    </span>
                  )}
                </h3>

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
                    placeholder="e.g., 90210 90211 90212"
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30"
                  />
                  <Button
                    variant="default"
                    size="sm"
                    onClick={handleAddZipCodes}
                    className="w-full text-xs"
                  >
                    Add Zip Code(s)
                  </Button>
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
