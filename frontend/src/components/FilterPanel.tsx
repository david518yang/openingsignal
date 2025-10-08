"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { X, ChevronDown, ChevronUp } from "lucide-react";

interface FilterPanelProps {
  filters: {
    confidence_options: string[];
    zip_code_options: string[];
  };
  selectedFilters: {
    confidence: string[];
    zip_code: string[];
  };
  onFilterChange: (type: string, values: string[]) => void;
  onClearAllFilters: () => void;
}

export function FilterPanel({
  filters,
  selectedFilters,
  onFilterChange,
  onClearAllFilters,
}: FilterPanelProps) {
  const [isConfidenceExpanded, setIsConfidenceExpanded] = useState(true);
  const [isZipCodeExpanded, setIsZipCodeExpanded] = useState(true);
  const [zipCodeSearch, setZipCodeSearch] = useState("");

  const toggleFilter = (type: string, value: string) => {
    const currentValues =
      selectedFilters?.[type as keyof typeof selectedFilters] || [];
    const newValues = currentValues.includes(value)
      ? currentValues.filter((v) => v !== value)
      : [...currentValues, value];
    onFilterChange(type, newValues);
  };

  const hasActiveFilters =
    selectedFilters?.confidence?.length > 0 ||
    selectedFilters?.zip_code?.length > 0;

  // Filter zip codes based on search
  const filteredZipCodes = filters.zip_code_options.filter((zip) =>
    zip.toLowerCase().includes(zipCodeSearch.toLowerCase())
  );

  return (
    <div className="space-y-4 p-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg">Filters</CardTitle>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClearAllFilters}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4 mr-1" />
                Clear All
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Confidence Filter Section */}
          <div className="border rounded-lg">
            <button
              onClick={() => setIsConfidenceExpanded(!isConfidenceExpanded)}
              className="w-full flex justify-between items-center p-3 hover:bg-accent/50 transition-colors rounded-lg"
            >
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">Confidence</h3>
                {selectedFilters?.confidence?.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedFilters.confidence.length}
                  </Badge>
                )}
              </div>
              {isConfidenceExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {isConfidenceExpanded && (
              <div className="p-3 pt-0">
                <div className="flex flex-wrap gap-2">
                  {filters.confidence_options.map((option) => (
                    <Badge
                      key={option}
                      variant={
                        selectedFilters?.confidence?.includes(option)
                          ? "default"
                          : "outline"
                      }
                      className="cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => toggleFilter("confidence", option)}
                    >
                      {option}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Zip Code Filter Section */}
          <div className="border rounded-lg">
            <button
              onClick={() => setIsZipCodeExpanded(!isZipCodeExpanded)}
              className="w-full flex justify-between items-center p-3 hover:bg-accent/50 transition-colors rounded-lg"
            >
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold">Zip Code</h3>
                {selectedFilters?.zip_code?.length > 0 && (
                  <Badge variant="secondary" className="text-xs">
                    {selectedFilters.zip_code.length}
                  </Badge>
                )}
              </div>
              {isZipCodeExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {isZipCodeExpanded && (
              <div className="p-3 pt-0 space-y-3">
                {/* Search Input */}
                <div className="relative">
                  <Input
                    type="text"
                    placeholder="Search zip codes..."
                    value={zipCodeSearch}
                    onChange={(e) => setZipCodeSearch(e.target.value)}
                    className="w-full"
                  />
                  {zipCodeSearch && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setZipCodeSearch("")}
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  )}
                </div>

                {/* Selected Zip Codes */}
                {selectedFilters?.zip_code?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Selected:</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedFilters.zip_code.map((zip) => (
                        <Badge
                          key={zip}
                          variant="default"
                          className="cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => toggleFilter("zip_code", zip)}
                        >
                          {zip}
                          <X className="w-3 h-3 ml-1" />
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Available Zip Codes */}
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Available ({filteredZipCodes.length}):
                  </p>
                  <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
                    {filteredZipCodes.length > 0 ? (
                      filteredZipCodes.map((option) => (
                        <Badge
                          key={option}
                          variant={
                            selectedFilters?.zip_code?.includes(option)
                              ? "default"
                              : "outline"
                          }
                          className="cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => toggleFilter("zip_code", option)}
                        >
                          {option}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No zip codes found
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
