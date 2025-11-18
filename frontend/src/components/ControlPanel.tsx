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

  const handlePasteZipCodes = () => {
    const pasted = zipCodePaste
      .split(/[\n,]/)
      .map((z) => z.trim())
      .filter((z) => z.length > 0);

    const validZipCodes = pasted.filter((z) => zipCodeOptions.includes(z));

    const newZipCodes = Array.from(new Set([...zipCode, ...validZipCodes]));
    onZipCodeChange(newZipCodes);

    setZipCodePaste("");
    setShowPasteInput(false);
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
                      Zip Code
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowPasteInput(!showPasteInput)}
                      className="w-full text-xs"
                    >
                      📋 Paste Zip Codes
                    </Button>

                    {showPasteInput && (
                      <div className="space-y-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-xs font-medium text-blue-900">
                          Paste zip codes (newlines or commas):
                        </p>
                        <textarea
                          value={zipCodePaste}
                          onChange={(e) => setZipCodePaste(e.target.value)}
                          placeholder="90210&#10;90211&#10;90212"
                          className="w-full h-20 p-2 text-sm border rounded resize-none"
                        />
                        <div className="flex gap-2">
                          <Button
                            variant="default"
                            size="sm"
                            onClick={handlePasteZipCodes}
                            className="flex-1 text-xs"
                          >
                            Auto-Select
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setShowPasteInput(false);
                              setZipCodePaste("");
                            }}
                            className="text-xs"
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}

                    <div className="max-h-48 overflow-y-auto space-y-2">
                      {zipCodeOptions.map((option) => (
                        <label
                          key={option}
                          className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={zipCode.includes(option)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                onZipCodeChange([...zipCode, option]);
                              } else {
                                onZipCodeChange(
                                  zipCode.filter((z) => z !== option)
                                );
                              }
                            }}
                            className="w-4 h-4"
                          />
                          <span className="text-sm text-gray-700">
                            {option}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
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
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-gray-900">
                    Zip Code
                    {zipCode.length > 0 && (
                      <span className="ml-2 text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                        {zipCode.length} selected
                      </span>
                    )}
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPasteInput(!showPasteInput)}
                    className="text-xs"
                  >
                    📋 Paste
                  </Button>
                </div>

                {showPasteInput && (
                  <div className="space-y-2 p-3 bg-blue-50 rounded-lg border border-blue-200 mb-2">
                    <p className="text-xs font-medium text-blue-900">
                      Paste zip codes (newlines or commas):
                    </p>
                    <textarea
                      value={zipCodePaste}
                      onChange={(e) => setZipCodePaste(e.target.value)}
                      placeholder="90210&#10;90211&#10;90212"
                      className="w-full h-20 p-2 text-sm border rounded resize-none"
                    />
                    <div className="flex gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        onClick={handlePasteZipCodes}
                        className="flex-1 text-xs"
                      >
                        Auto-Select
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setShowPasteInput(false);
                          setZipCodePaste("");
                        }}
                        className="text-xs"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                  {zipCodeOptions.map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-1 px-2 py-1 rounded cursor-pointer text-xs hover:bg-gray-50 bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={zipCode.includes(option)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            onZipCodeChange([...zipCode, option]);
                          } else {
                            onZipCodeChange(
                              zipCode.filter((z) => z !== option)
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
