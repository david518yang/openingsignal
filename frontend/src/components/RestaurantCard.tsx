"use client";

import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Restaurant, BusinessSearchResult, api } from "../lib/api";
import { formatDate } from "../lib/utils";
import {
  MapPin,
  Calendar,
  Building2,
  Wine,
  ExternalLink,
  Search,
  FileText,
  User,
  Clock,
  ChevronDown,
  ChevronUp,
  Info,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { useState } from "react";

interface RestaurantCardProps {
  restaurant: Restaurant;
  isSelected?: boolean;
  onClick?: () => void;
  onBusinessSearch?: (businessName: string) => void;
  onGenerateLeads?: (entityName: string, address: string) => void;
}

export function RestaurantCard({
  restaurant,
  isSelected = false,
  onClick,
  onBusinessSearch,
  onGenerateLeads,
}: RestaurantCardProps) {
  const [sosSearchResults, setSosSearchResults] =
    useState<BusinessSearchResult | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isConfidenceExpanded, setIsConfidenceExpanded] = useState(false);
  const getConfidenceBadge = (confidence?: string) => {
    switch (confidence) {
      case "High":
        return <Badge variant="success">🔥 High Confidence</Badge>;
      case "Medium":
        return <Badge variant="warning">⚠️ Medium Confidence</Badge>;
      case "Low":
        return <Badge variant="secondary">Low Confidence</Badge>;
      default:
        return null;
    }
  };

  const getAlcoholBadge = (status?: string) => {
    if (!status || status === "None") {
      return <Badge variant="outline">❌ No License</Badge>;
    }
    if (status.includes("Pending")) {
      return <Badge variant="warning">🟡 {status}</Badge>;
    }
    return <Badge variant="success">✅ {status}</Badge>;
  };

  // Helper function to remove LLC suffix from company names
  const removeLLCSuffix = (name: string): string => {
    if (!name) return "";
    return name.replace(/\s+(LLC|L\.L\.C\.|L\.L\.C)$/i, "").trim();
  };

  const displayName =
    restaurant.dba_name ||
    (restaurant.llc_name ? removeLLCSuffix(restaurant.llc_name) : "Unknown");
  const entityName = restaurant.llc_name || restaurant.dba_name || "";

  // Calculate confidence score breakdown
  const getConfidenceBreakdown = () => {
    const breakdown = [];
    const score = restaurant.confidence_score || 0;
    const sourceCount = restaurant.source_count || 0;

    // Data sources (40 points max, 10 per source)
    const sourcePoints = Math.min(sourceCount * 10, 40);
    breakdown.push({
      label: "Data Sources",
      points: sourcePoints,
      maxPoints: 40,
      detail: `${sourceCount} source${
        sourceCount !== 1 ? "s" : ""
      } × 10 points`,
      hasIt: sourceCount > 0,
    });

    // Coordinates (20 points)
    const hasCoords = restaurant.lat != null && restaurant.lon != null;
    breakdown.push({
      label: "Location Verified",
      points: hasCoords ? 20 : 0,
      maxPoints: 20,
      detail: hasCoords ? "GPS coordinates available" : "No coordinates",
      hasIt: hasCoords,
    });

    // Alcohol license (15 points)
    const hasAlcohol = restaurant.has_alcohol_license || false;
    breakdown.push({
      label: "Alcohol License",
      points: hasAlcohol ? 15 : 0,
      maxPoints: 15,
      detail: hasAlcohol ? "License on file" : "No license found",
      hasIt: hasAlcohol,
    });

    // Building permit (15 points)
    const hasPermit = !!restaurant.building_permit_number;
    breakdown.push({
      label: "Building Permit",
      points: hasPermit ? 15 : 0,
      maxPoints: 15,
      detail: hasPermit ? "Permit on file" : "No permit found",
      hasIt: hasPermit,
    });

    // Recent data (10 points - within last 2 years)
    const isRecent =
      restaurant.start_date &&
      new Date(restaurant.start_date) >
        new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000);
    breakdown.push({
      label: "Recent Opening",
      points: isRecent ? 10 : 0,
      maxPoints: 10,
      detail: isRecent
        ? "Opened within last 2 years"
        : "Older than 2 years or unknown",
      hasIt: isRecent,
    });

    return {
      breakdown,
      totalScore: score,
      maxScore: 100,
    };
  };

  const confidenceData = getConfidenceBreakdown();

  const handleSosSearch = async (businessName: string) => {
    if (!businessName || isSearching) return;

    setIsSearching(true);
    setSearchError(null);

    try {
      const results = await api.searchBusiness(businessName);
      setSosSearchResults(results);
    } catch (error) {
      console.error("SOS search failed:", error);
      setSearchError(error instanceof Error ? error.message : "Search failed");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <Card
      className={`h-full hover:shadow-lg transition-all duration-200 cursor-pointer ${
        isSelected ? "ring-2 ring-blue-500 shadow-lg" : ""
      }`}
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex justify-between items-start gap-2">
          <CardTitle className="text-lg font-bold text-primary flex-1 min-w-0">
            <div className="truncate">{displayName}</div>
          </CardTitle>
          <div className="flex flex-col items-end gap-1 flex-shrink-0">
            {getConfidenceBadge(restaurant.confidence)}
            <div className="text-xs font-semibold text-muted-foreground">
              Score: {restaurant.confidence_score?.toFixed(0) || 0}/100
            </div>
          </div>
        </div>
        {restaurant.address && (
          <div className="flex items-center text-sm text-muted-foreground">
            <MapPin className="w-4 h-4 mr-1" />
            {restaurant.address}
          </div>
        )}

        {/* Confidence Score Explanation - Collapsible */}
        <div className="mt-3 border rounded-lg">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsConfidenceExpanded(!isConfidenceExpanded);
            }}
            className="w-full flex justify-between items-center p-2 hover:bg-accent/50 transition-colors rounded-lg text-left"
          >
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500" />
              <span className="text-sm font-medium">
                How is this score calculated?
              </span>
            </div>
            {isConfidenceExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {isConfidenceExpanded && (
            <div className="p-3 pt-0 space-y-2">
              <p className="text-xs text-muted-foreground mb-3">
                Confidence score is based on data completeness and verification
                from multiple sources. Higher scores indicate more reliable
                information.
              </p>

              {confidenceData.breakdown.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start justify-between text-xs py-1"
                >
                  <div className="flex items-start gap-2 flex-1">
                    {item.hasIt ? (
                      <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-gray-300 flex-shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <div className="font-medium">{item.label}</div>
                      <div className="text-muted-foreground">{item.detail}</div>
                    </div>
                  </div>
                  <div
                    className={`font-semibold flex-shrink-0 ml-2 ${
                      item.hasIt ? "text-green-600" : "text-gray-400"
                    }`}
                  >
                    +{item.points}/{item.maxPoints}
                  </div>
                </div>
              ))}

              <div className="border-t pt-2 mt-2">
                <div className="flex justify-between text-sm font-bold">
                  <span>Total Score</span>
                  <span className="text-primary">
                    {confidenceData.totalScore.toFixed(0)}/
                    {confidenceData.maxScore}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Business Details */}
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <div className="flex items-center text-muted-foreground mb-1">
              <Building2 className="w-4 h-4 mr-1" />
              Legal Entity
            </div>
            <div className="font-medium">
              {restaurant.llc_name || "Not specified"}
            </div>
          </div>

          <div>
            <div className="flex items-center text-muted-foreground mb-1">
              <Calendar className="w-4 h-4 mr-1" />
              Start Date
            </div>
            <div className="font-medium">
              {formatDate(restaurant.start_date)}
            </div>
          </div>
        </div>

        {/* Concept Type */}
        {restaurant.concept_type && (
          <div>
            <Badge variant="outline">{restaurant.concept_type}</Badge>
          </div>
        )}

        {/* Alcohol License */}
        <div>
          <div className="flex items-center text-muted-foreground mb-1">
            <Wine className="w-4 h-4 mr-1" />
            Alcohol License
          </div>
          {getAlcoholBadge(restaurant.alcohol_license_status)}
        </div>

        {/* Permit Information */}
        {restaurant.latest_permit_date && (
          <div className="border-t pt-3">
            <div className="text-sm">
              <div className="font-medium text-muted-foreground">
                Latest Permit
              </div>
              <div className="text-xs text-muted-foreground">
                {formatDate(restaurant.latest_permit_date)} •{" "}
                {restaurant.latest_permit_type}
              </div>
              {restaurant.latest_permit_desc && (
                <div className="text-xs mt-1">
                  {restaurant.latest_permit_desc.length > 100
                    ? `${restaurant.latest_permit_desc.substring(0, 100)}...`
                    : restaurant.latest_permit_desc}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          {entityName && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleSosSearch(entityName)}
              disabled={isSearching}
              className="flex-1"
            >
              <Search className="w-4 h-4 mr-1" />
              {isSearching ? "Searching..." : "Entity Info"}
            </Button>
          )}
          {entityName && onGenerateLeads && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                onGenerateLeads(entityName, restaurant.address || "")
              }
              className="flex-1"
            >
              <ExternalLink className="w-4 h-4 mr-1" />
              Research
            </Button>
          )}
        </div>

        {/* Alcohol License Details */}
        {restaurant.alcohol_license_details &&
          restaurant.alcohol_license_details.length > 0 && (
            <div className="border-t pt-3">
              <div className="text-sm font-medium text-muted-foreground mb-2">
                License Applications (
                {restaurant.alcohol_license_details.length})
              </div>
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {restaurant.alcohol_license_details
                  .slice(0, 2)
                  .map((detail: any, index: number) => (
                    <div
                      key={index}
                      className="text-xs bg-muted/50 p-2 rounded"
                    >
                      <div className="font-medium">{detail.dba_name}</div>
                      <div className="text-muted-foreground">
                        {detail.license_type} • {detail.status}
                      </div>
                    </div>
                  ))}
                {restaurant.alcohol_license_details.length > 2 && (
                  <div className="text-xs text-muted-foreground">
                    +{restaurant.alcohol_license_details.length - 2} more
                    applications
                  </div>
                )}
              </div>
            </div>
          )}

        {/* California SOS Search Results */}
        {sosSearchResults && (
          <div className="border-t pt-3">
            <div className="text-sm font-medium text-muted-foreground mb-2 flex items-center">
              <FileText className="w-4 h-4 mr-1" />
              California SOS Records
            </div>
            {sosSearchResults.error ? (
              <div className="text-xs text-red-600 bg-red-50 p-2 rounded">
                Error: {sosSearchResults.error}
              </div>
            ) : sosSearchResults.results &&
              sosSearchResults.results.length > 0 ? (
              <div className="space-y-2">
                {sosSearchResults.results
                  .slice(0, 1)
                  .map((result: any, index: number) => (
                    <div key={index} className="text-xs bg-blue-50 p-2 rounded">
                      <div className="grid grid-cols-1 gap-1">
                        {result.details?.agent && (
                          <div className="flex items-center">
                            <User className="w-3 h-3 mr-1 text-muted-foreground" />
                            <span className="font-medium">Agent:</span>
                            <span className="ml-1">{result.details.agent}</span>
                          </div>
                        )}
                        {result.details?.initial_filing_date && (
                          <div className="flex items-center">
                            <Clock className="w-3 h-3 mr-1 text-muted-foreground" />
                            <span className="font-medium">Filed:</span>
                            <span className="ml-1">
                              {result.details.initial_filing_date}
                            </span>
                          </div>
                        )}
                        {result.details?.entity_type && (
                          <div className="flex items-center">
                            <Building2 className="w-3 h-3 mr-1 text-muted-foreground" />
                            <span className="font-medium">Type:</span>
                            <span className="ml-1">
                              {result.details.entity_type}
                            </span>
                          </div>
                        )}
                        {result.details?.status && (
                          <div className="flex items-center">
                            <span className="font-medium">Status:</span>
                            <Badge
                              variant={
                                result.details.status === "Active"
                                  ? "success"
                                  : "secondary"
                              }
                              className="ml-1 text-xs"
                            >
                              {result.details.status}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                No California SOS records found
              </div>
            )}
          </div>
        )}

        {/* Search Error Display */}
        {searchError && (
          <div className="border-t pt-3">
            <div className="text-xs text-red-600 bg-red-50 p-2 rounded">
              Search Error: {searchError}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
