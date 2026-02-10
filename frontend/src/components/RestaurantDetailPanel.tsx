"use client";

import { useState, useMemo, useEffect } from "react";
import { Restaurant, RestaurantAPI } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import { calculateSignalStrength } from "@/lib/signal-strength";
import { PipelineStage } from "@/types/pipeline";
import { cn } from "@/lib/utils";
import { SignalStrengthIndicator } from "./SignalStrengthIndicator";
import { PipelineStageBadge } from "./PipelineStageBadge";
import { SignalsDashboard } from "./SignalsDashboard";
import { RestaurantTimeline } from "./RestaurantTimeline";
import { Badge } from "./ui/badge";
import {
  MapPin,
  Phone,
  Building2,
  Users,
  ExternalLink,
  FileText,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Calendar,
  X,
  Search,
  Globe,
  Landmark,
  Gavel,
  AlertTriangle,
} from "lucide-react";
import { WebPresenceSection } from "./WebPresenceSection";
import { hasOnlyEntityContacts } from "../lib/entity-detection";

interface RestaurantDetailPanelProps {
  restaurant: Restaurant | null;
  isOpen: boolean;
  onClose: () => void;
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
}

interface Person {
  name: string;
  roles?: string[];
  role?: string;
  phone_number?: string;
  phone_type?: string;
  address?: string;
}

function getDisplayName(restaurant: Restaurant): string {
  return (
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    "Unknown Restaurant"
  );
}

function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "N/A";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "N/A";
  }
}

function normalizePersonRole(person: Person): string[] {
  if (person.roles && person.roles.length > 0) {
    return person.roles;
  }
  if (person.role) {
    return [person.role];
  }
  return ["Contact"];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const avatarColors = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-purple-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-cyan-600",
  "bg-indigo-600",
  "bg-teal-600",
];

const getSourceIconAndDomain = (url: string): { icon: string | null; domain: string } => {
  try {
    const hostname = new URL(url).hostname.replace('www.', '');
    const iconMap: Record<string, string> = {
      'facebook.com': '/icons/facebook.png',
      'instagram.com': '/icons/Instagram_icon.png',
      'yelp.com': '/icons/yelp_icon.svg',
      'google.com': '/icons/google.webp',
      'maps.google.com': '/icons/google-maps.png',
      'eater.com': '/icons/eater.svg',
      'theinfatuation.com': '/icons/infatuation.png',
      'whatnow.com': '/icons/whatnow.png',
    };

    // Find matching icon by checking if hostname contains the key
    const matchedKey = Object.keys(iconMap).find(key => hostname.includes(key.replace('.com', '')));
    return {
      icon: matchedKey ? iconMap[matchedKey] : null,
      domain: hostname
    };
  } catch {
    return { icon: null, domain: url };
  }
};

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

const CUB_CASE_TYPE_LABELS: Record<string, string> = {
  CUB: "Conditional Use Beverage",
  RBPA: "Restaurant Beverage Program",
  MPA: "Master Plan Approval",
  SPPC: "Specific Plan Compliance",
  OZA: "Office of Zoning Admin",
};

function getCaseTypeLabel(caseType: string | undefined): string {
  if (!caseType) return "";
  return CUB_CASE_TYPE_LABELS[caseType.toUpperCase()] || caseType;
}

function getCaseDeterminationStyle(determination: string | null | undefined): { bg: string; text: string; border: string } {
  if (!determination) return { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" };
  const d = determination.toUpperCase();
  if (d === "AUTHORIZED" || d.includes("APPROVED")) {
    return { bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" };
  }
  if (d === "PENDING") {
    return { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" };
  }
  if (d === "DENIED" || d.includes("DISAPPROVED")) {
    return { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" };
  }
  return { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" };
}

function ExpandableAnalysis({ reasoning }: { reasoning: string }) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Approximate characters that fit in 2 lines minus space for "... read more"
  const maxChars = 110;
  const needsTruncation = reasoning.length > maxChars;

  const getTruncatedText = () => {
    if (!needsTruncation) return reasoning;
    const truncated = reasoning.slice(0, maxChars);
    const lastSpace = truncated.lastIndexOf(" ");
    return lastSpace > maxChars * 0.6 ? truncated.slice(0, lastSpace) : truncated;
  };

  return (
    <div className="text-xs">
      <span className="text-blue-600 font-medium">Analysis: </span>
      <span className="text-gray-600">
        {isExpanded ? reasoning : getTruncatedText()}
      </span>
      {needsTruncation && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-blue-500 hover:text-blue-600"
        >
          {isExpanded ? " show less" : "... read more"}
        </button>
      )}
    </div>
  );
}

export function RestaurantDetailPanel({
  restaurant,
  isOpen,
  onClose,
  onPipelineChange,
}: RestaurantDetailPanelProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    contacts: true,
    webPresence: true,
    webResearch: true,
    signals: true,
    timeline: true,
    analysis: false,
  });

  const signalBreakdown = useMemo(
    () => (restaurant ? calculateSignalStrength(restaurant) : null),
    [restaurant]
  );

  // Close on escape key - must be before early return to maintain hook order
  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!restaurant || !signalBreakdown) return null;

  const displayName = getDisplayName(restaurant);
  const signalsForDashboard = signalBreakdown.signals.filter(
    (signal) => !['instagram', 'yelp', 'website', 'facebook'].includes(signal.id)
  );
  const isPermanentlyClosed =
    restaurant.estimated_opening_start === "PERMANENTLY_CLOSED" ||
    restaurant.opening_estimate_method === "permanently_closed";
  const evidence = restaurant.evidence as any;
  const gmaps = evidence?.google_maps;
  const placeId = gmaps?.place_id;
  const mapsUrl =
    gmaps?.google_maps_url ??
    (placeId ? `https://www.google.com/maps/place/?q=place_id:${placeId}` : null);
  const addressSearchUrl = restaurant.address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        restaurant.address
      )}`
    : null;
  const mapsLink = mapsUrl ?? addressSearchUrl;
  const evidenceSos = evidence?.ca_sos;
  const cubEntitlement = evidence?.cub_entitlement ?? null;
  const isCubOnlyLead = cubEntitlement && !evidence?.google_maps && !evidence?.ca_sos && !evidence?.web_presence && !evidence?.building_permits;
  const isConsultantFiling = cubEntitlement?.is_consultant_filing === true;
  const webResearch = evidence?.web_research ?? null;
  const webResearchSources: any[] = Array.isArray(webResearch?.sources)
    ? webResearch.sources
    : [];

  // Deduplicate: get Press Coverage URLs to filter from Web Research sources
  const pressCoverageUrls = new Set(
    (evidence?.web_presence?.news_articles ?? []).map((a: any) => a.url)
  );
  const filteredWebResearchSources = webResearchSources.filter(
    (source: any) => !pressCoverageUrls.has(source.url)
  );

  const webResearchOpening = webResearch?.opening_date ?? null;
  const webResearchOpeningText = (() => {
    if (!webResearchOpening) return null;
    if (webResearchOpening.exact_date) return formatDate(webResearchOpening.exact_date);
    const start = webResearchOpening.date_range_start
      ? formatDate(webResearchOpening.date_range_start)
      : null;
    const end = webResearchOpening.date_range_end
      ? formatDate(webResearchOpening.date_range_end)
      : null;
    if (start && end) return `${start} – ${end}`;
    return start || end || null;
  })();
  const webResearchMeta = [webResearchOpening?.date_type, webResearchOpening?.confidence]
    .filter(Boolean)
    .join(" • ");
  const sosStatus = restaurant.sos_status ?? evidenceSos?.status;
  const sosFilingDate =
    restaurant.sos_filing_date ?? evidenceSos?.initial_filing_date;
  const entityName =
    restaurant.business_entity_name ??
    restaurant.llc_name ??
    evidenceSos?.entity_name ??
    undefined;
  const hasWebResearch =
    Boolean(webResearch?.summary) ||
    Boolean(webResearchOpeningText) ||
    filteredWebResearchSources.length > 0;

  const handlePipelineChange = async (newStage: PipelineStage) => {
    if (isUpdating) return;

    setIsUpdating(true);
    try {
      // Get session token for authenticated API call
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };

      const api = new RestaurantAPI();
      await api.updatePipelineStage(restaurant.id, newStage, session?.access_token);
      onPipelineChange?.(restaurant, newStage);
    } catch (error) {
      console.error("Failed to update pipeline stage:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCopyPhone = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(phone);
      setTimeout(() => setCopiedPhone(null), 2000);
    } catch (error) {
      console.error("Failed to copy phone:", error);
    }
  };

  const handleCopyAddress = async () => {
    if (!restaurant.address) return;
    const fullAddress = [
      restaurant.address,
      [restaurant.city, restaurant.state].filter(Boolean).join(", "),
      restaurant.zip_code,
    ].filter(Boolean).join(", ");
    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 2000);
    } catch (error) {
      console.error("Failed to copy address:", error);
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // Collect all people from various sources
  const allPeople: Person[] = [];

  // SOS Organizers first (highest priority)
  if (Array.isArray(restaurant.sos_organizers)) {
    restaurant.sos_organizers.forEach((org: any) => {
      if (org?.name) {
        allPeople.push({
          name: org.name,
          role: org.role || "Organizer",
          phone_number: org.phone_number,
          address: org.address,
        });
      }
    });
  }

  // General people
  if (Array.isArray(restaurant.people)) {
    restaurant.people.forEach((person: any) => {
      if (person?.name && !allPeople.some((p) => p.name === person.name)) {
        allPeople.push({
          name: person.name,
          roles: person.roles,
          phone_number: person.phone_number,
          phone_type: person.phone_type,
        });
      }
    });
  }

  // Authorized employees
  if (Array.isArray(restaurant.authorized_employees)) {
    restaurant.authorized_employees.forEach((emp: any) => {
      if (emp?.name && !allPeople.some((p) => p.name === emp.name)) {
        allPeople.push({
          name: emp.name,
          role: "Authorized Agent",
          address: emp.address,
        });
      }
    });
  }

  // ABC key people (from evidence)
  const abcKeyPeople = Array.isArray(evidence?.abc_key_people)
    ? evidence.abc_key_people
    : [];
  if (abcKeyPeople.length > 0) {
    abcKeyPeople.forEach((person: any) => {
      if (person?.name && !allPeople.some((p) => p.name === person.name)) {
        allPeople.push({
          name: person.name,
          roles: person.roles,
          role: person.role,
          phone_number: person.phone_number,
          phone_type: person.phone_type,
          address: person.address,
        });
      }
    });
  }

  const SectionHeader = ({
    title,
    icon: Icon,
    section,
  }: {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    section: string;
  }) => (
    <button
      onClick={() => toggleSection(section)}
      className="w-full flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
    >
      <div className="flex items-center gap-2">
        <Icon className="w-4 h-4 text-gray-500" />
        <span className="font-medium text-sm text-gray-700">{title}</span>
      </div>
      {expandedSections[section] ? (
        <ChevronUp className="w-4 h-4 text-gray-400" />
      ) : (
        <ChevronDown className="w-4 h-4 text-gray-400" />
      )}
    </button>
  );

  return (
    <div
      className={cn(
        "fixed right-4 top-4 bottom-4 z-50 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 transition-all duration-300 ease-out",
        isOpen
          ? "translate-x-0 opacity-100"
          : "translate-x-full opacity-0 pointer-events-none"
      )}
    >
      {/* Header */}
      <div className="sticky top-0 bg-white rounded-t-2xl p-4 pb-2 z-10">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0 pr-8">
            <h2 className="text-lg font-semibold text-gray-900 leading-tight">
              {displayName}
            </h2>
            {isPermanentlyClosed && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs font-semibold rounded-full border border-red-200">
                  <X className="w-3 h-3" />
                  Permanently Closed
                </span>
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Last updated indicator */}
        {restaurant.updated_at && (
          <p className="text-xs text-gray-400">
            Last updated {formatDate(restaurant.updated_at)}
          </p>
        )}
      </div>

      {/* Scrollable Content */}
      <div className="overflow-y-auto px-4 pb-4" style={{ maxHeight: "calc(100% - 90px)" }}>

        <div className="space-y-4">
          {/* Overview Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                Overview
              </h4>
              <div className="flex items-center gap-2">
                <SignalStrengthIndicator
                  strength={signalBreakdown.overall}
                  score={signalBreakdown.score}
                  showLabel
                  size="sm"
                />
                <PipelineStageBadge
                  stage={restaurant.pipeline_stage}
                  onChange={handlePipelineChange}
                  disabled={isUpdating}
                  size="sm"
                />
              </div>
            </div>

            <div className="space-y-2 text-sm">
              {entityName && (
                <div className="flex items-start gap-2">
                  <span className="text-gray-500 min-w-[80px]">Entity:</span>
                  <div className="flex-1">
                    <span className="text-gray-900">
                      {entityName}
                    </span>
                    {isConsultantFiling && (
                      <span className="ml-1.5 inline-flex items-center gap-1 text-xs text-amber-600">
                        <AlertTriangle className="w-3 h-3" />
                        Consultant (not restaurant name)
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Key Dates Section */}
              {(restaurant.estimated_opening_start || restaurant.estimated_opening_end || restaurant.location_start_date || sosFilingDate) && (
                <div className={`${isPermanentlyClosed ? "bg-red-50 border-red-100" : "bg-blue-50 border-blue-100"} border rounded-lg p-3 space-y-2`}>
                  <div className={`flex items-center gap-2 ${isPermanentlyClosed ? "text-red-700" : "text-blue-700"} font-medium text-sm`}>
                    <Calendar className="w-4 h-4" />
                    {isPermanentlyClosed ? "Status" : "Key Dates"}
                  </div>

                  {/* Permanently Closed Notice */}
                  {isPermanentlyClosed ? (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-red-700 font-medium">
                        This location is permanently closed according to Google Maps.
                      </span>
                    </div>
                  ) : (
                    /* Estimated Opening Range */
                    (restaurant.estimated_opening_start || restaurant.estimated_opening_end) && (
                      <div className="flex items-start gap-2 text-sm">
                        <span className="text-gray-500 min-w-[100px]">Est. Opening:</span>
                        <div className="flex-1">
                          <span className="text-gray-900 font-medium">
                            {(() => {
                              const formatOpts: Intl.DateTimeFormatOptions = { month: "short", year: "numeric" };
                              const start = restaurant.estimated_opening_start
                                ? new Date(restaurant.estimated_opening_start).toLocaleDateString("en-US", formatOpts)
                                : null;
                              const end = restaurant.estimated_opening_end
                                ? new Date(restaurant.estimated_opening_end).toLocaleDateString("en-US", formatOpts)
                                : null;
                              if (start && end && start !== end) return `${start} – ${end}`;
                              return start || end || "TBD";
                            })()}
                          </span>
                          {restaurant.opening_estimate_method && (
                            <span className="text-xs text-gray-500 ml-2">
                              ({restaurant.opening_estimate_method.replace(/_/g, " ")})
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  )}

                  {/* Analysis - expandable, right after Est. Opening (hidden when permanently closed) */}
                  {restaurant.reasoning && !isPermanentlyClosed && (
                    <ExpandableAnalysis reasoning={restaurant.reasoning} />
                  )}

                  {/* Intended Opening from Business Registration */}
                  {restaurant.location_start_date && (
                    <div className="flex items-start gap-2 text-xs">
                      <span className="text-gray-500 min-w-[100px]">Intended:</span>
                      <span className="text-gray-700">
                        {new Date(restaurant.location_start_date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })}
                        <span className="text-gray-500 ml-1">(from registration)</span>
                      </span>
                    </div>
                  )}

                  {/* SOS Filing Date */}
                  {sosFilingDate && (
                    <div className="flex items-start gap-2 text-xs">
                      <span className="text-gray-500 min-w-[100px]">Filed:</span>
                      <span className="text-gray-700">
                        {new Date(sosFilingDate).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* CUB Entitlement Section */}
              {cubEntitlement && (
                <div className="bg-violet-50 border border-violet-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2 text-violet-700 font-medium text-sm">
                    <Gavel className="w-4 h-4" />
                    Zoning / Entitlement Filing
                    {isCubOnlyLead && (
                      <span className="ml-auto text-[10px] font-normal bg-violet-100 text-violet-600 px-1.5 py-0.5 rounded-full border border-violet-200">
                        Early Lead
                      </span>
                    )}
                  </div>

                  {/* Case Number + Type */}
                  <div className="flex items-start gap-2 text-sm">
                    <span className="text-gray-500 min-w-[100px]">Case:</span>
                    <div className="flex-1 flex items-center gap-2 flex-wrap">
                      <span className="text-gray-900 font-medium font-mono text-xs">
                        {cubEntitlement.case_number || "N/A"}
                      </span>
                      {cubEntitlement.case_type && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-100 text-violet-700 border border-violet-200" title={getCaseTypeLabel(cubEntitlement.case_type)}>
                          {cubEntitlement.case_type}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Status / Determination */}
                  {(cubEntitlement.case_determination || !cubEntitlement.case_determination) && (
                    <div className="flex items-start gap-2 text-sm">
                      <span className="text-gray-500 min-w-[100px]">Status:</span>
                      <span className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                        getCaseDeterminationStyle(cubEntitlement.case_determination).bg,
                        getCaseDeterminationStyle(cubEntitlement.case_determination).text,
                        getCaseDeterminationStyle(cubEntitlement.case_determination).border,
                      )}>
                        {cubEntitlement.case_determination || "Pending"}
                      </span>
                    </div>
                  )}

                  {/* Filing Date */}
                  {cubEntitlement.filing_date && (
                    <div className="flex items-start gap-2 text-xs">
                      <span className="text-gray-500 min-w-[100px]">Filed:</span>
                      <span className="text-gray-700">
                        {formatDate(cubEntitlement.filing_date)}
                      </span>
                    </div>
                  )}

                  {/* Case Type Description */}
                  {cubEntitlement.case_type && (
                    <div className="flex items-start gap-2 text-xs">
                      <span className="text-gray-500 min-w-[100px]">Type:</span>
                      <span className="text-gray-700">
                        {getCaseTypeLabel(cubEntitlement.case_type)}
                      </span>
                    </div>
                  )}

                  {/* Community Plan Area */}
                  {cubEntitlement.community_plan_area && (
                    <div className="flex items-start gap-2 text-xs">
                      <span className="text-gray-500 min-w-[100px]">Area:</span>
                      <span className="text-gray-700">
                        {cubEntitlement.community_plan_area}
                      </span>
                    </div>
                  )}

                  {/* Short Description */}
                  {cubEntitlement.short_description && (
                    <div className="text-xs text-gray-600 pt-1 border-t border-violet-100">
                      <ExpandableAnalysis reasoning={cubEntitlement.short_description} />
                    </div>
                  )}
                </div>
              )}

              {/* Address Block */}
              {restaurant.address ? (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900">
                        {restaurant.address}
                      </p>
                      {(restaurant.city || restaurant.state || restaurant.zip_code) && (
                        <p className="text-sm text-gray-600">
                          {[restaurant.city, restaurant.state].filter(Boolean).join(", ")}
                          {restaurant.zip_code && ` ${restaurant.zip_code}`}
                        </p>
                      )}
                    </div>
                  </div>
                  {/* Zoning Info */}
                  {restaurant.address_details?.zoning && !restaurant.address_details.zoning.error && (
                    <div className={cn(
                      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium",
                      restaurant.address_details.zoning.allows_food_service
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                    )}>
                      <Landmark className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>
                        {restaurant.address_details.zoning.zone_code} · {restaurant.address_details.zoning.classification} · {restaurant.address_details.zoning.allows_food_service ? "Food Service Allowed" : "No Food Service"}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 pl-6">
                    {mapsLink && (
                      <a
                        href={mapsLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition-colors"
                      >
                        <img src="/google-maps-icon.png" alt="" className="w-3.5 h-3.5 object-contain" />
                        Open in Google Maps
                      </a>
                    )}
                    <button
                      onClick={handleCopyAddress}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-md hover:bg-gray-100 transition-colors"
                    >
                      {copiedAddress ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-600">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy Address
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <span className="text-gray-500 min-w-[80px]">Address:</span>
                  <span className="text-gray-400">Address pending</span>
                </div>
              )}

              {Array.isArray(restaurant.phone_numbers) && restaurant.phone_numbers.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-gray-500 min-w-[80px]">Phones:</span>
                  <div className="flex-1 space-y-1">
                    {restaurant.phone_numbers.map((phone: any, idx) => {
                      // Handle both string and object formats for phone numbers
                      const phoneStr = typeof phone === 'string'
                        ? phone
                        : (typeof phone === 'object' && phone?.number ? String(phone.number) : '');
                      if (!phoneStr) return null;
                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <a
                            href={`tel:${phoneStr}`}
                            className="text-blue-600 hover:underline"
                          >
                            {phoneStr}
                          </a>
                          <button
                            onClick={() => handleCopyPhone(phoneStr)}
                            className="text-gray-400 hover:text-gray-600"
                            title="Copy phone"
                          >
                            {copiedPhone === phoneStr ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {restaurant.business_description && (
                <div className="flex items-start gap-2">
                  <span className="text-gray-500 min-w-[80px]">Description:</span>
                  <span className="text-gray-700">
                    {restaurant.business_description}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 flex-wrap pt-1">
                {cubEntitlement && (
                  <Badge variant="outline" className="text-xs bg-violet-50 text-violet-700 border-violet-200">
                    {cubEntitlement.case_type || "Zoning"} Filing
                  </Badge>
                )}
                {restaurant.restaurant_type && restaurant.restaurant_type !== "unknown" && (
                  <Badge variant="outline" className="text-xs">
                    {restaurant.restaurant_type}
                  </Badge>
                )}
                {restaurant.concept_type &&
                  restaurant.concept_type !== restaurant.restaurant_type && (
                    <Badge variant="outline" className="text-xs">
                      {restaurant.concept_type}
                    </Badge>
                  )}
                {sosStatus && (
                  <Badge
                    variant={
                      sosStatus.toLowerCase() === "active"
                        ? "default"
                        : "secondary"
                    }
                    className="text-xs"
                  >
                    SOS: {sosStatus}
                  </Badge>
                )}
                {Array.isArray(restaurant.tags) && restaurant.tags.map((tag, idx) => (
                  <Badge
                    key={idx}
                    variant="outline"
                    className="text-xs bg-blue-50 text-blue-700 border-blue-200"
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Contacts Section - only show if there are contacts */}
          {allPeople.length > 0 && (
            <div className="space-y-2">
              <SectionHeader title={`Contacts (${allPeople.length})`} icon={Users} section="contacts" />
              {expandedSections.contacts && (
                <div className="space-y-1.5">
                  {allPeople.slice(0, 10).map((person, idx) => {
                    const phoneStr = (() => {
                      if (!person.phone_number) return null;
                      const pn = person.phone_number as any;
                      return typeof pn === 'string'
                        ? pn
                        : (typeof pn === 'object' && pn?.number ? String(pn.number) : null);
                    })();

                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-2.5 py-2 px-2.5 bg-white border border-gray-200 rounded-lg"
                      >
                        {/* Avatar */}
                        <div className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0",
                          getAvatarColor(person.name)
                        )}>
                          {getInitials(person.name)}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-medium text-xs text-gray-900 truncate">
                              {person.name}
                            </div>
                            {phoneStr && (
                              <a
                                href={`tel:${phoneStr}`}
                                className="flex-shrink-0 text-[11px] text-blue-600 hover:underline"
                              >
                                {phoneStr}
                              </a>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500 truncate">
                            {normalizePersonRole(person).join(", ")}
                            {person.address && ` · ${person.address}`}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {allPeople.length > 10 && (
                    <p className="text-[11px] text-gray-400 text-center">
                      +{allPeople.length - 10} more
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Web Presence Section */}
          <div className="space-y-2">
            <SectionHeader title="Web Presence" icon={Globe} section="webPresence" />
            {expandedSections.webPresence && (
              <WebPresenceSection evidence={restaurant.evidence} />
            )}
          </div>

          {/* Web Research Section */}
          {hasWebResearch && (
            <div className="space-y-2">
              <SectionHeader title="Web Research" icon={Search} section="webResearch" />
              {expandedSections.webResearch && (
                <div className="pl-2 space-y-2">
                  {webResearch?.summary && (
                    <p className="text-sm text-gray-700">{webResearch.summary}</p>
                  )}
                  {webResearchOpeningText && (
                    <div className="text-xs text-gray-600">
                      <span className="font-medium text-gray-700">Opening date:</span>{" "}
                      <span>{webResearchOpeningText}</span>
                      {webResearchMeta && (
                        <span className="text-gray-500"> ({webResearchMeta})</span>
                      )}
                    </div>
                  )}
                  {filteredWebResearchSources.length > 0 && (
                    <div className="space-y-1.5">
                      {filteredWebResearchSources.slice(0, 3).map((source: any, idx: number) => {
                        const { icon, domain } = getSourceIconAndDomain(source.url);
                        return (
                          <a
                            key={idx}
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-2 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 px-2 py-1 bg-white border border-gray-200 rounded-full">
                                {icon && (
                                  <img
                                    src={icon}
                                    alt=""
                                    className="w-3.5 h-3.5 object-contain"
                                  />
                                )}
                                <span className="text-[11px] font-medium text-gray-700">
                                  {domain}
                                </span>
                              </div>
                              <ExternalLink className="w-3 h-3 text-gray-400 flex-shrink-0" />
                            </div>
                            {source.title && (
                              <p className="text-xs text-gray-600 mt-1.5 line-clamp-2">
                                {source.title}
                              </p>
                            )}
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Signals Dashboard Section */}
          <div className="space-y-2">
            <SectionHeader title="Signals" icon={MapPin} section="signals" />
            {expandedSections.signals && (
              <div className="pl-2">
                <SignalsDashboard signals={signalsForDashboard} />
              </div>
            )}
          </div>

          {/* Timeline Section */}
          <div className="space-y-2">
            <SectionHeader title="Timeline" icon={FileText} section="timeline" />
            {expandedSections.timeline && (
              <div className="pl-2 py-2">
                <RestaurantTimeline restaurant={restaurant} />
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
