"use client";

import { CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { Restaurant } from "../lib/api";
import { formatDate } from "../lib/utils";
import {
  MapPin,
  Calendar,
  Building2,
  Wine,
  Info,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Phone,
  User,
  Loader2,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useMobile } from "../hooks/useMobile";
import { supabase } from "../lib/supabase-client";

interface Contact {
  name: string;
  roles?: string[];
  phone_number?: string;
  phone_type?: string;
}

interface RestaurantCardProps {
  restaurant: Restaurant;
  isSelected?: boolean;
  onClick?: () => void;
  restaurantId?: string;
  initialContacts?: Contact[];
}

export function RestaurantCard({
  restaurant,
  isSelected = false,
  onClick,
  restaurantId,
  initialContacts = [],
}: RestaurantCardProps) {
  const [isConfidenceExpanded, setIsConfidenceExpanded] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>(initialContacts);
  const [revealedPhones, setRevealedPhones] = useState<Set<number>>(new Set());
  const [loadingPhones, setLoadingPhones] = useState<Set<number>>(new Set());
  const { isMobileOrTablet } = useMobile();

  // Load initial contacts and subscribe to real-time updates
  useEffect(() => {
    if (!restaurantId) {
      return;
    }

    const loadAndSubscribe = async () => {
      try {
        // Load existing contacts from the database
        // The restaurant_contacts table has a contacts field which is a JSON array
        const { data, error } = await supabase
          .from("restaurant_contacts")
          .select("contacts")
          .eq("restaurant_id", restaurantId);

        if (error) {
          console.error("[RestaurantCard] Error loading contacts:", error);
          return;
        }

        // data is an array of rows, get the first one if it exists
        if (data && data.length > 0 && data[0].contacts && Array.isArray(data[0].contacts)) {
          // The contacts array from the database already has name and roles
          setContacts(data[0].contacts as Contact[]);
        }
      } catch (err) {
        console.error("[RestaurantCard] Error fetching contacts:", err);
      }
    };

    // Load initial data
    loadAndSubscribe();

    // Subscribe to real-time updates
    const subscription = supabase
      .channel(`restaurant_contacts:${restaurantId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "restaurant_contacts",
          filter: `restaurant_id=eq.${restaurantId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
            // payload.new contains the full row including the contacts array
            const row = payload.new as any;
            if (row.contacts && Array.isArray(row.contacts)) {
              setContacts(row.contacts as Contact[]);
            }
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [restaurantId]);

  const handleRevealPhoneNumber = async (contactIndex: number) => {
    const contact = contacts[contactIndex];
    console.log("[handleRevealPhoneNumber] Called with:", { contactIndex, contact, restaurantId });

    if (!contact || !restaurantId) {
      console.error("[handleRevealPhoneNumber] Missing contact or restaurantId");
      return;
    }

    // Already revealed
    if (contact.phone_number) {
      console.log("[handleRevealPhoneNumber] Phone already exists, just revealing");
      setRevealedPhones((prev) => {
        const next = new Set(prev);
        next.add(contactIndex);
        return next;
      });
      return;
    }

    console.log("[handleRevealPhoneNumber] Setting loading state");
    setLoadingPhones((prev) => {
      const next = new Set(prev);
      next.add(contactIndex);
      return next;
    });

    try {
      const requestBody = {
        restaurant_id: restaurantId,
        name: contact.name,
        city: restaurant.address?.split(",")[1]?.trim() || "Los Angeles",
        state: "CA",
      };

      console.log("[handleRevealPhoneNumber] Calling API with:", requestBody);

      // Call enrichment API
      const response = await fetch("/api/enrichment/searchbug", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      console.log("[handleRevealPhoneNumber] API response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("[handleRevealPhoneNumber] API error:", response.statusText, errorText);
        return;
      }

      const enrichedData = await response.json();
      console.log("[handleRevealPhoneNumber] API response data:", enrichedData);

      // Update contact with phone number from API response
      if (enrichedData.phone_number) {
        console.log("[handleRevealPhoneNumber] Updating contact with phone:", enrichedData.phone_number);
        setContacts((prev) => {
          const updated = [...prev];
          updated[contactIndex] = {
            ...updated[contactIndex],
            phone_number: enrichedData.phone_number,
            phone_type: enrichedData.phone_type,
          };
          console.log("[handleRevealPhoneNumber] Updated contacts state:", updated[contactIndex]);
          return updated;
        });
        // Immediately show the revealed phone number
        setRevealedPhones((prev) => {
          const next = new Set(prev);
          next.add(contactIndex);
          console.log("[handleRevealPhoneNumber] Added to revealed set:", next);
          return next;
        });
      } else {
        console.error("[handleRevealPhoneNumber] No phone_number in response");
      }
    } catch (error) {
      console.error("[handleRevealPhoneNumber] Exception:", error);
    } finally {
      console.log("[handleRevealPhoneNumber] Clearing loading state");
      setLoadingPhones((prev) => {
        const next = new Set(prev);
        next.delete(contactIndex);
        return next;
      });
    }
  };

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
      return (
        <Badge variant="outline" className="flex items-center gap-1">
          <Wine className="w-3.5 h-3.5" style={{ color: "inherit" }} />
          No Liquor License
        </Badge>
      );
    }
    if (status.includes("Pending")) {
      return (
        <Badge variant="warning" className="flex items-center gap-1">
          <Wine className="w-3.5 h-3.5" style={{ color: "inherit" }} />
          Pending Liquor License
        </Badge>
      );
    }
    return (
      <Badge variant="success" className="flex items-center gap-1">
        <Wine className="w-3.5 h-3.5" style={{ color: "inherit" }} />
        Has Liquor License
      </Badge>
    );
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

  // Calculate confidence score breakdown for POS sales optimization
  const getConfidenceBreakdown = () => {
    const breakdown = [];
    const score = restaurant.confidence_score || 0;
    const sourceCount = restaurant.source_count || 0;
    const now = new Date(); // Define now at function scope for use throughout

    // 1. Timeline Confidence (40 points max) - More forgiving scoring
    let timelineScore = 0;
    let timelineDetail = "No opening date available";

    if (restaurant.start_date) {
      const startDate = new Date(restaurant.start_date);
      const daysDiff = Math.ceil(
        (startDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysDiff > 0) {
        // Future opening date - more forgiving scoring
        if (daysDiff <= 30) {
          timelineScore = Math.round(40 * (1 - (daysDiff / 30) * 0.15));
          timelineDetail = `Opening in ${daysDiff} days - Very high confidence`;
        } else if (daysDiff <= 90) {
          timelineScore = Math.round(38 * Math.exp(-(daysDiff - 30) / 90));
          timelineDetail = `Opening in ${daysDiff} days - High confidence`;
        } else if (daysDiff <= 180) {
          timelineScore = Math.round(30 * Math.exp(-(daysDiff - 90) / 120));
          timelineDetail = `Opening in ${daysDiff} days - Moderate confidence`;
        } else if (daysDiff <= 365) {
          timelineScore = Math.round(20 * Math.exp(-(daysDiff - 180) / 200));
          timelineDetail = `Opening in ${daysDiff} days - Lower confidence`;
        } else if (daysDiff <= 730) {
          timelineScore = Math.round(12 * Math.exp(-(daysDiff - 365) / 365));
          timelineDetail = `Opening in ${daysDiff} days - Distant opening`;
        } else {
          timelineScore = Math.round(8 * Math.exp(-(daysDiff - 730) / 730));
          timelineDetail = `Opening in ${daysDiff} days - Very distant opening`;
        }
      } else {
        // Past opening date - more forgiving for recent openings
        const daysPast = Math.abs(daysDiff);
        if (daysPast <= 30) {
          timelineScore = 38;
          timelineDetail = `Opened ${daysPast} days ago - High confidence for immediate POS needs`;
        } else if (daysPast <= 90) {
          timelineScore = 30;
          timelineDetail = `Opened ${daysPast} days ago - Good confidence`;
        } else if (daysPast <= 180) {
          timelineScore = 22;
          timelineDetail = `Opened ${daysPast} days ago - Decent confidence`;
        } else if (daysPast <= 365) {
          timelineScore = 15;
          timelineDetail = `Opened ${daysPast} days ago - Moderate confidence`;
        } else if (daysPast <= 730) {
          timelineScore = 10;
          timelineDetail = `Opened ${daysPast} days ago - Some confidence`;
        } else {
          timelineScore = 6;
          timelineDetail = `Opened ${daysPast} days ago - Minimal confidence`;
        }
      }
    } else {
      // No start date - give moderate score instead of zero
      timelineScore = 20;
      timelineDetail = "No opening date - Moderate confidence";
    }

    breakdown.push({
      label: "Timeline Confidence",
      points: timelineScore,
      maxPoints: 40,
      detail: timelineDetail,
      hasIt: timelineScore > 0,
    });

    // 2. Data Quality (25 points max) - Multiple corroborated sources
    let dataQualityScore = 0;
    let dataQualityDetail = "";

    if (sourceCount >= 4) {
      dataQualityScore = 25;
      dataQualityDetail = "Excellent corroboration from 4+ sources";
    } else if (sourceCount === 3) {
      dataQualityScore = 20;
      dataQualityDetail = "Good corroboration from 3 sources";
    } else if (sourceCount === 2) {
      dataQualityScore = 15;
      dataQualityDetail = "Moderate corroboration from 2 sources";
    } else if (sourceCount === 1) {
      dataQualityScore = 8;
      dataQualityDetail = "Single source - limited verification";
    } else {
      dataQualityScore = 0;
      dataQualityDetail = "No data sources";
    }

    breakdown.push({
      label: "Data Quality",
      points: dataQualityScore,
      maxPoints: 25,
      detail: dataQualityDetail,
      hasIt: sourceCount > 0,
    });

    // 3. Business Signals (20 points max) - Permits, licenses, construction
    let businessSignals = 0;
    let businessDetails = [];

    // Alcohol license (8 points)
    const hasAlcohol = restaurant.has_alcohol_license || false;
    if (hasAlcohol) {
      businessSignals += 8;
      businessDetails.push("Alcohol license");
    }

    // Building permit (7 points)
    const hasPermit = !!restaurant.building_permit_number;
    if (hasPermit) {
      businessSignals += 7;
      businessDetails.push("Building permit");

      // Additional points for high-value construction
      const constructionValue = restaurant.construction_valuation || 0;
      if (constructionValue > 100000) {
        businessSignals += 3;
        businessDetails.push("High-value construction ($100k+)");
      } else if (constructionValue > 50000) {
        businessSignals += 2;
        businessDetails.push("Medium-value construction ($50k+)");
      } else if (constructionValue > 10000) {
        businessSignals += 1;
        businessDetails.push("Construction activity ($10k+)");
      }
    }

    // Recent permit activity (5 points)
    if (restaurant.latest_permit_date) {
      const permitDate = new Date(restaurant.latest_permit_date);
      const daysSincePermit = Math.ceil(
        (now.getTime() - permitDate.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSincePermit <= 90) {
        businessSignals += 5;
        businessDetails.push(
          `Recent permit activity (${daysSincePermit} days ago)`
        );
      } else if (daysSincePermit <= 180) {
        businessSignals += 3;
        businessDetails.push(
          `Moderate permit activity (${daysSincePermit} days ago)`
        );
      } else if (daysSincePermit <= 365) {
        businessSignals += 1;
        businessDetails.push(
          `Older permit activity (${daysSincePermit} days ago)`
        );
      }
    }

    breakdown.push({
      label: "Business Signals",
      points: Math.min(businessSignals, 20),
      maxPoints: 20,
      detail:
        businessDetails.length > 0
          ? businessDetails.join(", ")
          : "No business signals",
      hasIt: businessSignals > 0,
    });

    // 4. Location Verification (15 points max) - Verified coordinates and address
    let locationScore = 0;
    let locationDetails = [];

    // Verified coordinates (10 points)
    const hasCoords = restaurant.lat != null && restaurant.lon != null;
    if (hasCoords) {
      locationScore += 10;
      locationDetails.push("GPS coordinates verified");
    }

    // Complete address information (5 points)
    const addressFields = [restaurant.address, restaurant.zip_code];
    const completeAddressFields = addressFields.filter((field) => field).length;
    const addressCompleteness =
      (completeAddressFields / addressFields.length) * 5;
    locationScore += addressCompleteness;

    if (addressCompleteness > 0) {
      locationDetails.push(
        `${completeAddressFields}/${addressFields.length} address fields complete`
      );
    }

    breakdown.push({
      label: "Location Verification",
      points: Math.round(locationScore),
      maxPoints: 15,
      detail:
        locationDetails.length > 0
          ? locationDetails.join(", ")
          : "Incomplete location data",
      hasIt: locationScore > 0,
    });

    return {
      breakdown,
      totalScore: score,
      maxScore: 100,
    };
  };

  const confidenceData = getConfidenceBreakdown();

  return (
    <div
      className={`group relative overflow-hidden rounded-lg border transition-all duration-200 cursor-pointer ${
        isSelected
          ? "border-blue-400 bg-blue-100/50 shadow-sm"
          : "border-gray-200 bg-white hover:border-blue-300 hover:shadow-sm"
      } ${isMobileOrTablet ? "active:scale-95" : ""}`}
      onClick={onClick}
    >
      {/* Accent bar on left */}
      <div
        className={`absolute top-0 left-0 w-0.5 h-full bg-blue-600 transition-all duration-300 ${
          isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-50"
        }`}
      />

      {/* Header Section - Compact */}
      <div className="p-3 pb-2">
        <div className="flex justify-between items-start gap-3 mb-2">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-base font-bold truncate group-hover:text-blue-600 transition-colors" style={{ color: "#0B1215" }}>
              {displayName}
            </CardTitle>
            {restaurant.address && (
              <div className="flex items-center text-xs mt-1 truncate" style={{ color: "#020C1A" }}>
                <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                <span className="truncate">{restaurant.address}</span>
              </div>
            )}
          </div>

          {/* Score Badge - Compact */}
          <div className="flex flex-col items-end flex-shrink-0 gap-1.5">
            <div className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 rounded-full">
              <span className="text-xs font-bold text-blue-600">
                {restaurant.confidence_score?.toFixed(0) || 0}
              </span>
              <span className="text-xs text-blue-500 font-mono">/100</span>
            </div>
            {getConfidenceBadge(restaurant.confidence)}
          </div>
        </div>

        {/* Confidence Score Explanation - Collapsible */}
        <div className="mt-2 border border-gray-200 rounded-md overflow-hidden">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsConfidenceExpanded(!isConfidenceExpanded);
            }}
            className="w-full flex justify-between items-center px-3 py-2 hover:bg-gray-50 transition-colors text-left group/btn"
          >
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-500 group-hover/btn:text-blue-600 transition-colors" />
              <span className="text-xs font-medium group-hover/btn:text-gray-900 transition-colors" style={{ color: "#020C1A" }}>
                Score breakdown
              </span>
            </div>
            <svg
              className={`w-4 h-4 transition-all duration-300 ${
                isConfidenceExpanded ? "rotate-180" : ""
              }`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              style={{ color: "#0B0B0B" }}
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
          </button>

          {isConfidenceExpanded && (
            <div className="px-3 py-3 pt-2 border-t border-gray-200 bg-gray-50 space-y-2 animate-slideInDown">
              <p className="text-xs" style={{ color: "#020C1A" }}>
                Based on data completeness, verification, and business signals.
              </p>

              <div className="space-y-1.5">
                {confidenceData.breakdown.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between text-xs gap-2"
                  >
                    <div className="flex items-start gap-2 flex-1">
                      {item.hasIt ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-success flex-shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-muted-foreground/40 flex-shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-foreground">{item.label}</div>
                        <div className="text-muted-foreground text-xs">{item.detail}</div>
                      </div>
                    </div>
                    <div
                      className={`font-mono font-semibold flex-shrink-0 ${
                        item.hasIt ? "text-success" : "text-muted-foreground/40"
                      }`}
                    >
                      +{item.points}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-gray-200 pt-2 mt-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-mono" style={{ color: "#020C1A" }}>Total</span>
                  <span className="font-bold text-blue-600">
                    {confidenceData.totalScore.toFixed(0)}/{confidenceData.maxScore}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Content Section - Compact */}
      <div className="px-3 py-2 border-t border-gray-200 space-y-2">
        {/* Key Details Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="min-w-0">
            <div className="flex items-center mb-1 gap-1.5" style={{ color: "#020C1A" }}>
              <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="text-xs font-mono">Entity</span>
            </div>
            <div className="font-semibold truncate" style={{ color: "#0B1215" }}>
              {restaurant.llc_name ? removeLLCSuffix(restaurant.llc_name) : "—"}
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex items-center mb-1 gap-1.5" style={{ color: "#020C1A" }}>
              <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="text-xs font-mono">Opens</span>
            </div>
            <div className="font-semibold" style={{ color: "#0B1215" }}>
              {formatDate(restaurant.start_date) || "—"}
            </div>
          </div>
        </div>

        {/* Concept & Alcohol */}
        <div className="flex items-center gap-2 flex-wrap">
          {restaurant.concept_type &&
            restaurant.concept_type.toLowerCase() !== "unknown" && (
              <Badge variant="outline" className="text-xs">
                {restaurant.concept_type}
              </Badge>
            )}
          {getAlcoholBadge(restaurant.alcohol_license_status)}
        </div>

        {/* Latest Permit */}
        {restaurant.latest_permit_date && (
          <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-md text-xs">
            <div className="font-semibold mb-1" style={{ color: "#0B1215" }}>Latest Permit</div>
            <div style={{ color: "#020C1A" }}>
              {formatDate(restaurant.latest_permit_date)} • {restaurant.latest_permit_type}
            </div>
            {restaurant.latest_permit_desc && (
              <div style={{ color: "#020C1A" }} className="mt-1 line-clamp-2">
                {restaurant.latest_permit_desc}
              </div>
            )}
          </div>
        )}

        {/* Contacts Section */}
        {contacts.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 mb-2">
              <User className="w-3.5 h-3.5 flex-shrink-0" style={{ color: "#020C1A" }} />
              <span className="text-xs font-mono font-semibold text-muted-foreground uppercase tracking-widest">
                Contacts ({contacts.length})
              </span>
            </div>
            {contacts.map((contact, idx) => (
              <div
                key={idx}
                className="p-2.5 bg-primary/5 border border-primary/20 rounded-md text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Left: Name and Role */}
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground">{contact.name}</p>
                    {contact.roles && contact.roles.length > 0 && (
                      <p className="text-primary/60 text-xs">
                        {contact.roles[0]}
                      </p>
                    )}
                  </div>

                  {/* Right: Phone with Reveal Button */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <div className="text-center">
                      {contact.phone_type && (
                        <p className="text-xs text-muted-foreground mb-1">
                          {contact.phone_type}
                        </p>
                      )}
                      {contact.phone_number && revealedPhones.has(idx) ? (
                        <span className="font-mono text-primary font-semibold text-xs">
                          {contact.phone_number}
                        </span>
                      ) : (
                        <span className="text-muted-foreground font-semibold text-xs">
                          ••••••••••
                        </span>
                      )}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRevealPhoneNumber(idx);
                      }}
                      disabled={loadingPhones.has(idx)}
                      className="p-1 rounded transition-all flex items-center justify-center flex-shrink-0 bg-primary/20 text-primary hover:bg-primary/30 disabled:opacity-50 disabled:cursor-not-allowed"
                      title={revealedPhones.has(idx) ? "Hide phone" : "Reveal phone"}
                    >
                      {loadingPhones.has(idx) ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : revealedPhones.has(idx) ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Eye className="w-3 h-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
