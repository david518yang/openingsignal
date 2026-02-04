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

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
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
  const webResearch = evidence?.web_research ?? null;
  const webResearchSources: any[] = Array.isArray(webResearch?.sources)
    ? webResearch.sources
    : [];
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
    webResearchSources.length > 0 ||
    Boolean(webResearch?.sources_analyzed);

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
          <h2 className="text-lg font-semibold text-gray-900 leading-tight pr-8">
            {displayName}
          </h2>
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
                  <span className="text-gray-900">
                    {entityName}
                  </span>
                </div>
              )}

              {/* Key Dates Section */}
              {(restaurant.estimated_opening_start || restaurant.estimated_opening_end || restaurant.location_start_date || sosFilingDate) && (
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2 text-blue-700 font-medium text-sm">
                    <Calendar className="w-4 h-4" />
                    Key Dates
                  </div>

                  {/* Estimated Opening Range */}
                  {(restaurant.estimated_opening_start || restaurant.estimated_opening_end) && (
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
                  )}

                  {/* Analysis - expandable, right after Est. Opening */}
                  {restaurant.reasoning && (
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

              <div className="flex items-start gap-2">
                <span className="text-gray-500 min-w-[80px]">Address:</span>
                <div className="flex-1">
                  {restaurant.address && mapsLink ? (
                    <a
                      href={mapsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline flex items-center gap-1"
                    >
                      {restaurant.address}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : restaurant.address ? (
                    <span className="text-gray-700">{restaurant.address}</span>
                  ) : (
                    <span className="text-gray-400">Address pending</span>
                  )}
                </div>
              </div>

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
                {restaurant.restaurant_type && (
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
                  {(webResearch?.sources_analyzed || webResearchSources.length > 0) && (
                    <div className="text-xs text-gray-500">
                      Sources analyzed:{" "}
                      {webResearch?.sources_analyzed ?? webResearchSources.length}
                    </div>
                  )}
                  {webResearchSources.length > 0 && (
                    <div className="space-y-1.5">
                      {webResearchSources.slice(0, 3).map((source: any, idx: number) => (
                        <a
                          key={idx}
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-2 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-gray-900 line-clamp-2">
                                {source.title || "Source"}
                              </p>
                              {source.snippet && (
                                <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-2">
                                  {source.snippet}
                                </p>
                              )}
                            </div>
                            <ExternalLink className="w-3 h-3 text-gray-400 flex-shrink-0 mt-0.5" />
                          </div>
                          {source.source_type && (
                            <p className="text-[10px] text-gray-400 mt-1">
                              {source.source_type}
                            </p>
                          )}
                        </a>
                      ))}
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
                <SignalsDashboard signals={signalBreakdown.signals} />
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
