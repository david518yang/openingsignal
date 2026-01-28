"use client";

import { useState, useMemo, useEffect } from "react";
import { Restaurant, RestaurantAPI } from "@/lib/api";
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
  onFindContact?: (restaurant: Restaurant) => void;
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

export function RestaurantDetailPanel({
  restaurant,
  isOpen,
  onClose,
  onPipelineChange,
  onFindContact,
}: RestaurantDetailPanelProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    contacts: true,
    webPresence: true,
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

  const handlePipelineChange = async (newStage: PipelineStage) => {
    if (isUpdating) return;

    setIsUpdating(true);
    try {
      const api = new RestaurantAPI();
      await api.updatePipelineStage(restaurant.id, newStage);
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

  // Check if we only have entity contacts (no human names)
  const showFindContactButton = hasOnlyEntityContacts(allPeople);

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
      <div className="sticky top-0 bg-white rounded-t-2xl border-b border-gray-100 p-4 z-10">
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
          <p className="text-xs text-gray-400 mb-3">
            Last updated {formatDate(restaurant.updated_at)}
          </p>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <SignalStrengthIndicator
            strength={signalBreakdown.overall}
            score={signalBreakdown.score}
            showLabel
            size="md"
          />
          <PipelineStageBadge
            stage={restaurant.pipeline_stage}
            onChange={handlePipelineChange}
            disabled={isUpdating}
            size="md"
          />
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="overflow-y-auto p-4" style={{ maxHeight: "calc(100% - 120px)" }}>

        <div className="py-4 space-y-4">
          {/* Overview Section */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              Overview
            </h4>

            <div className="space-y-2 text-sm">
              {restaurant.business_entity_name && (
                <div className="flex items-start gap-2">
                  <span className="text-gray-500 min-w-[80px]">Entity:</span>
                  <span className="text-gray-900">
                    {restaurant.business_entity_name}
                  </span>
                </div>
              )}

              {/* Key Dates Section */}
              {(restaurant.estimated_opening_start || restaurant.estimated_opening_end || restaurant.location_start_date || restaurant.sos_filing_date) && (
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

                  {/* Intended Opening from Business Registration */}
                  {restaurant.location_start_date && (
                    <div className="flex items-start gap-2 text-sm">
                      <span className="text-gray-500 min-w-[100px]">Intended:</span>
                      <span className="text-gray-900">
                        {new Date(restaurant.location_start_date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })}
                        <span className="text-xs text-gray-500 ml-2">(from registration)</span>
                      </span>
                    </div>
                  )}

                  {/* SOS Filing Date */}
                  {restaurant.sos_filing_date && (
                    <div className="flex items-start gap-2 text-sm">
                      <span className="text-gray-500 min-w-[100px]">Filed:</span>
                      <span className="text-gray-900">
                        {new Date(restaurant.sos_filing_date).toLocaleDateString("en-US", {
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
                  {restaurant.address ? (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.address)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline flex items-center gap-1"
                    >
                      {restaurant.address}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-gray-400">Address pending</span>
                  )}
                </div>
              </div>

              {restaurant.phone_numbers && restaurant.phone_numbers.length > 0 && (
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
                {restaurant.sos_status && (
                  <Badge
                    variant={
                      restaurant.sos_status.toLowerCase() === "active"
                        ? "default"
                        : "secondary"
                    }
                    className="text-xs"
                  >
                    SOS: {restaurant.sos_status}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Contacts Section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <SectionHeader title="Contacts" icon={Users} section="contacts" />
              {showFindContactButton && onFindContact && (
                <button
                  onClick={() => onFindContact(restaurant)}
                  className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-700 rounded-md hover:bg-purple-200 transition-colors flex items-center gap-1"
                  title="Find human contacts via enrichment"
                >
                  <Search className="w-3 h-3" />
                  Find Contact
                </button>
              )}
            </div>
            {expandedSections.contacts && (
              <div className="space-y-2 pl-2">
                {allPeople.length > 0 ? (
                  allPeople.slice(0, 10).map((person, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between py-2 px-3 bg-white border rounded-lg"
                    >
                      <div>
                        <div className="font-medium text-sm text-gray-900">
                          {person.name}
                        </div>
                        <div className="text-xs text-gray-500">
                          {normalizePersonRole(person).join(", ")}
                        </div>
                        {person.address && (
                          <div className="text-xs text-gray-400 mt-0.5">
                            {person.address}
                          </div>
                        )}
                      </div>
                      {person.phone_number && (() => {
                        // Handle both string and object formats for phone number
                        const pn = person.phone_number as any;
                        const phoneStr = typeof pn === 'string'
                          ? pn
                          : (typeof pn === 'object' && pn?.number
                            ? String(pn.number)
                            : '');
                        if (!phoneStr) return null;
                        return (
                        <div className="flex items-center gap-1">
                          <a
                            href={`tel:${phoneStr}`}
                            className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3" />
                            {phoneStr}
                          </a>
                        </div>
                        );
                      })()}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-gray-400 py-2 px-3">
                    No contacts found
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Web Presence Section */}
          <div className="space-y-2">
            <SectionHeader title="Web Presence" icon={Globe} section="webPresence" />
            {expandedSections.webPresence && (
              <WebPresenceSection evidence={restaurant.evidence} />
            )}
          </div>

          {/* Signals Dashboard Section */}
          <div className="space-y-2">
            <SectionHeader title="Signals Dashboard" icon={MapPin} section="signals" />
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

          {/* Analysis Section */}
          <div className="space-y-2">
            <SectionHeader title="Analysis" icon={FileText} section="analysis" />
            {expandedSections.analysis && (
              <div className="pl-2 space-y-3">
                {restaurant.reasoning ? (
                  <div className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg">
                    {restaurant.reasoning}
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">No AI analysis available</p>
                )}

                {restaurant.confidence_score !== undefined &&
                  restaurant.confidence_score !== null && (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-gray-500">Legacy Confidence:</span>
                      <Badge variant="outline">
                        {restaurant.confidence_score}%
                      </Badge>
                    </div>
                  )}

                <div className="text-xs text-gray-400 space-y-1">
                  {restaurant.created_at && (
                    <div>Created: {formatDate(restaurant.created_at)}</div>
                  )}
                  {restaurant.updated_at && (
                    <div>Updated: {formatDate(restaurant.updated_at)}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
