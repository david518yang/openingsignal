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
import { getSupabaseClient } from "../lib/supabase-client";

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
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [isEvidenceExpanded, setIsEvidenceExpanded] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [detailsRestaurant, setDetailsRestaurant] = useState<Restaurant | null>(
    null
  );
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
        const supabase = getSupabaseClient();
        if (!supabase) return;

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
        if (
          data &&
          data.length > 0 &&
          data[0].contacts &&
          Array.isArray(data[0].contacts)
        ) {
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
    const supabase = getSupabaseClient();
    if (!supabase) return;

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
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE"
          ) {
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
    console.log("[handleRevealPhoneNumber] Called with:", {
      contactIndex,
      contact,
      restaurantId,
    });

    if (!contact || !restaurantId) {
      console.error(
        "[handleRevealPhoneNumber] Missing contact or restaurantId"
      );
      return;
    }

    // Already revealed
    if (contact.phone_number) {
      console.log(
        "[handleRevealPhoneNumber] Phone already exists, just revealing"
      );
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

      console.log(
        "[handleRevealPhoneNumber] API response status:",
        response.status
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error(
          "[handleRevealPhoneNumber] API error:",
          response.statusText,
          errorText
        );
        return;
      }

      const enrichedData = await response.json();
      console.log("[handleRevealPhoneNumber] API response data:", enrichedData);

      // Update contact with phone number from API response
      if (enrichedData.phone_number) {
        console.log(
          "[handleRevealPhoneNumber] Updating contact with phone:",
          enrichedData.phone_number
        );
        setContacts((prev) => {
          const updated = [...prev];
          updated[contactIndex] = {
            ...updated[contactIndex],
            phone_number: enrichedData.phone_number,
            phone_type: enrichedData.phone_type,
          };
          console.log(
            "[handleRevealPhoneNumber] Updated contacts state:",
            updated[contactIndex]
          );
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
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    (restaurant.llc_name ? removeLLCSuffix(restaurant.llc_name) : "Unknown");
  const entityName =
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    restaurant.dba_name ||
    "";

  const effectiveRestaurant = detailsRestaurant ?? restaurant;
  const evidence = (effectiveRestaurant as any).evidence as any;
  const healthInspections: any[] = Array.isArray(
    evidence?.health_inspection?.inspections
  )
    ? evidence.health_inspection.inspections
    : [];
  const abcLicenses: any[] = Array.isArray(evidence?.abc_licenses)
    ? evidence.abc_licenses
    : [];
  const buildingPermits: any[] = Array.isArray(evidence?.building_permits)
    ? evidence.building_permits
    : [];
  const phoneNumbers: string[] = Array.isArray(
    effectiveRestaurant.phone_numbers
  )
    ? effectiveRestaurant.phone_numbers
        .map((p) => String(p ?? "").trim())
        .filter(Boolean)
    : [];

  const peopleList: any[] = Array.isArray((effectiveRestaurant as any).people)
    ? (effectiveRestaurant as any).people
    : [];

  const hasDetailsLoaded =
    (effectiveRestaurant as any).evidence !== undefined ||
    (effectiveRestaurant as any).people !== undefined;

  const fetchDetails = async () => {
    const id = restaurantId || String(restaurant.id);
    if (!id) return;
    setDetailsLoading(true);
    setDetailsError(null);
    try {
      const res = await fetch(`/api/restaurants/${encodeURIComponent(id)}`);
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || res.statusText);
      }
      const full = (await res.json()) as Restaurant;
      setDetailsRestaurant(full);
    } catch (e) {
      setDetailsError(
        e instanceof Error ? e.message : "Failed to load details"
      );
    } finally {
      setDetailsLoading(false);
    }
  };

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
            <CardTitle
              className="text-base font-bold truncate group-hover:text-blue-600 transition-colors"
              style={{ color: "#0B1215" }}
            >
              {displayName}
            </CardTitle>
            {restaurant.address && (
              <div
                className="flex items-center text-xs mt-1 truncate"
                style={{ color: "#020C1A" }}
              >
                <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                <span className="truncate">{restaurant.address}</span>
              </div>
            )}
          </div>

          {/* Score Badge - Compact */}
          <div className="flex flex-col items-end flex-shrink-0 gap-1.5">
            <div className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 rounded-full">
              <span className="text-xs font-bold text-blue-600">
                {restaurant.confidence_score != null
                  ? Number(restaurant.confidence_score).toFixed(0)
                  : "—"}
              </span>
              <span className="text-xs text-blue-500 font-mono">/100</span>
            </div>
            {getConfidenceBadge(restaurant.confidence)}
          </div>
        </div>

        {/* New-schema quick fields */}
        <div className="flex flex-wrap items-center gap-2 mt-1" />
      </div>

      {/* Content Section - Compact */}
      <div className="px-3 py-2 border-t border-gray-200 space-y-2">
        {/* Key Details Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="min-w-0">
            <div
              className="flex items-center mb-1 gap-1.5"
              style={{ color: "#020C1A" }}
            >
              <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="text-xs font-mono">Entity</span>
            </div>
            <div
              className="font-semibold truncate"
              style={{ color: "#0B1215" }}
            >
              {entityName ? removeLLCSuffix(entityName) : "—"}
            </div>
          </div>

          <div className="min-w-0">
            <div
              className="flex items-center mb-1 gap-1.5"
              style={{ color: "#020C1A" }}
            >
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
            <div className="font-semibold mb-1" style={{ color: "#0B1215" }}>
              Latest Permit
            </div>
            <div style={{ color: "#020C1A" }}>
              {formatDate(restaurant.latest_permit_date)} •{" "}
              {restaurant.latest_permit_type}
            </div>
            {restaurant.latest_permit_desc && (
              <div style={{ color: "#020C1A" }} className="mt-1 line-clamp-2">
                {restaurant.latest_permit_desc}
              </div>
            )}
          </div>
        )}

        {/* Evidence + People (lazy-loaded) */}
        {(phoneNumbers.length > 0 || restaurant.reasoning) && (
          <details
            className="border border-gray-200 rounded-md bg-white overflow-hidden"
            open={isEvidenceExpanded}
            onToggle={async (e) => {
              e.stopPropagation();
              const el = e.currentTarget as HTMLDetailsElement;
              setIsEvidenceExpanded(el.open);
              if (el.open && !hasDetailsLoaded && !detailsLoading) {
                await fetchDetails();
              }
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                Evidence & people
              </span>
              <span className="text-gray-500 font-normal">
                {detailsLoading
                  ? "Loading…"
                  : hasDetailsLoaded
                  ? "Expand"
                  : "Expand"}
              </span>
            </summary>

            <div className="px-3 pb-3 pt-2 space-y-2 text-xs">
              {detailsError && (
                <div className="p-2 bg-red-50 border border-red-200 rounded text-red-700">
                  {detailsError}
                </div>
              )}

              {restaurant.reasoning && (
                <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-md text-xs">
                  <div
                    className="font-semibold mb-1"
                    style={{ color: "#0B1215" }}
                  >
                    Notes
                  </div>
                  <div
                    className={`text-xs text-gray-700 whitespace-pre-line ${
                      isNotesExpanded ? "" : "line-clamp-3"
                    }`}
                  >
                    {restaurant.reasoning}
                  </div>
                  {restaurant.reasoning.trim().length > 220 && (
                    <button
                      type="button"
                      className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-700"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsNotesExpanded((v) => !v);
                      }}
                    >
                      {isNotesExpanded ? "Show less" : "Read more"}
                    </button>
                  )}
                </div>
              )}

              {/* Phone numbers */}
              {phoneNumbers.length === 1 && (
                <div className="p-2.5 bg-white border border-gray-200 rounded-md text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-gray-900">
                      <Phone className="w-3.5 h-3.5" />
                      Phone number
                    </div>
                    <div className="font-mono text-gray-900">
                      {phoneNumbers[0]}
                    </div>
                  </div>
                </div>
              )}

              {phoneNumbers.length > 1 && (
                <details
                  className="border border-gray-200 rounded-md bg-white overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5" />
                      Phone numbers{" "}
                      <span className="text-gray-500 font-normal">
                        ({phoneNumbers.length})
                      </span>
                    </span>
                  </summary>
                  <div className="px-3 pb-3 pt-1 space-y-1 text-xs">
                    {phoneNumbers.map((p, idx) => (
                      <div
                        key={`${p}-${idx}`}
                        className="p-2 bg-gray-50 border border-gray-200 rounded font-mono text-gray-900"
                      >
                        {p}
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {/* People */}
              {peopleList.length > 0 && (
                <details
                  className="border border-gray-200 rounded-md bg-white overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
                    <span>
                      People{" "}
                      <span className="text-gray-500 font-normal">
                        ({peopleList.length})
                      </span>
                    </span>
                  </summary>
                  <div className="px-3 pb-3 pt-1 space-y-2 text-xs">
                    {peopleList.slice(0, 10).map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-gray-50 border border-gray-200 rounded"
                      >
                        <div className="font-semibold text-gray-900">
                          {p?.name || "Unknown"}
                        </div>
                        {Array.isArray(p?.roles) && p.roles.length > 0 && (
                          <div className="text-gray-700">
                            {p.roles.join(", ")}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {/* Health inspections */}
              {healthInspections.length > 0 && (
                <details
                  className="border border-gray-200 rounded-md bg-white overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
                    <span>
                      Health inspections{" "}
                      <span className="text-gray-500 font-normal">
                        ({healthInspections.length})
                      </span>
                    </span>
                  </summary>
                  <div className="px-3 pb-3 pt-1 space-y-2 text-xs">
                    {healthInspections.slice(0, 10).map((ins, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-gray-50 border border-gray-200 rounded"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-gray-900">
                            {ins?.inspection_date ||
                              ins?.date ||
                              ins?.performed_at ||
                              "Inspection"}
                          </div>
                          <div className="text-gray-600">
                            {ins?.grade || ins?.result || ins?.status || ""}
                          </div>
                        </div>
                        {Array.isArray(ins?.violations) &&
                          ins.violations.length > 0 && (
                            <div className="mt-1 text-gray-700">
                              Violations: {ins.violations.length}
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {/* Alcohol licenses */}
              {abcLicenses.length > 0 && (
                <details
                  className="border border-gray-200 rounded-md bg-white overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
                    <span>
                      Alcohol Licenses{" "}
                      <span className="text-gray-500 font-normal">
                        ({abcLicenses.length})
                      </span>
                    </span>
                  </summary>
                  <div className="px-3 pb-3 pt-1 space-y-2 text-xs">
                    {abcLicenses.slice(0, 10).map((lic, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-gray-50 border border-gray-200 rounded"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-gray-900">
                            {lic?.license_number ||
                              lic?.license_no ||
                              lic?.number ||
                              "License"}
                          </div>
                          <div className="text-gray-600">
                            {lic?.status || lic?.license_status || ""}
                          </div>
                        </div>
                        <div className="mt-1 text-gray-700">
                          {lic?.type || lic?.license_type ? (
                            <span>{lic.type || lic.license_type}</span>
                          ) : (
                            <span className="text-gray-500">
                              Details unavailable.
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              {/* Building permits */}
              {buildingPermits.length > 0 && (
                <details
                  className="border border-gray-200 rounded-md bg-white overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
                    <span>
                      Building permits{" "}
                      <span className="text-gray-500 font-normal">
                        ({buildingPermits.length})
                      </span>
                    </span>
                  </summary>
                  <div className="px-3 pb-3 pt-1 space-y-2 text-xs">
                    {buildingPermits.slice(0, 10).map((p, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-gray-50 border border-gray-200 rounded"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-gray-900">
                            {p?.permit_number || p?.number || "Permit"}
                          </div>
                          <div className="text-gray-600">
                            {p?.permit_status || p?.status || ""}
                          </div>
                        </div>
                        {p?.work_description && (
                          <div className="mt-1 text-gray-700 line-clamp-3">
                            {p.work_description}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </details>
        )}

        {/* Contacts Section */}
        {contacts.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 mb-2">
              <User
                className="w-3.5 h-3.5 flex-shrink-0"
                style={{ color: "#020C1A" }}
              />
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
                    <p className="font-semibold text-foreground">
                      {contact.name}
                    </p>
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
                      title={
                        revealedPhones.has(idx) ? "Hide phone" : "Reveal phone"
                      }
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
