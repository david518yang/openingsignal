"use client";

import { CardTitle } from "./ui/card";
import { Badge } from "./ui/badge";
import { WebPresenceSection } from "./WebPresenceSection";
import { Restaurant, searchbugLookup } from "../lib/api";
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
  ChevronDown,
  Search,
  Mail,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { useMobile } from "../hooks/useMobile";
import { getSupabaseClient } from "../lib/supabase-client";
import { hasOnlyEntityContacts } from "../lib/entity-detection";

interface Contact {
  name: string;
  roles?: string[];
  phone_number?: string;
  phone_type?: string;
  email?: string;
  searchbug_phones?: Array<{ number: string; type: string; carrier_type: string; carrier?: string; is_subject_phone?: boolean }>;
  searchbug_emails?: string[];
  searchbug_lookup_at?: string;
  address?: string;
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const n = Number(trimmed.replace(/[$,]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function formatCurrency(value: unknown): string | null {
  const n = toNumberOrNull(value);
  if (n === null) return null;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return `$${Math.round(n).toLocaleString("en-US")}`;
  }
}

function normalizeInspectionType(raw: unknown): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const lower = s.toLowerCase();

  // Common buckets (best-effort; source data varies by county/city).
  if (lower.includes("reinspect") || lower.includes("re-inspect"))
    return "Reinspection";
  if (lower.includes("follow") || lower.includes("follow-up"))
    return "Follow-up";
  if (lower.includes("complaint")) return "Complaint";
  if (lower.includes("routine") || lower.includes("regular")) return "Routine";
  if (lower.includes("opening") || lower.includes("pre-opening"))
    return "Pre-opening";

  // Title-case fallback.
  return s.length <= 40 ? s : s.slice(0, 40);
}

function getInspectionVisual(inspection: any): {
  label: string;
  bgClass: string;
  textClass: string;
  ringClass: string;
} {
  const gradeRaw = String(
    inspection?.grade ??
      inspection?.result ??
      inspection?.status ??
      inspection?.rating ??
      ""
  )
    .trim()
    .toUpperCase();

  const score =
    toNumberOrNull(
      inspection?.score ??
        inspection?.inspection_score ??
        inspection?.points ??
        inspection?.numeric_score
    ) ?? null;

  // Determine label: prefer numeric score, else grade string.
  const label = score !== null ? String(Math.round(score)) : gradeRaw || "—";

  // Grade-based styling (fallback to score ranges).
  const gradeFirst = gradeRaw ? gradeRaw[0] : "";
  const gradeIsA = gradeFirst === "A" || gradeRaw.includes("PASS");
  const gradeIsB = gradeFirst === "B";
  const gradeIsC = gradeFirst === "C";
  const gradeIsFail =
    gradeFirst === "F" ||
    gradeRaw.includes("FAIL") ||
    gradeRaw.includes("CLOSED") ||
    gradeRaw.includes("SUSPEND");

  if (gradeIsA) {
    return {
      label,
      bgClass: "bg-emerald-100",
      textClass: "text-emerald-700",
      ringClass: "ring-emerald-200",
    };
  }
  if (gradeIsB) {
    return {
      label,
      bgClass: "bg-amber-100",
      textClass: "text-amber-700",
      ringClass: "ring-amber-200",
    };
  }
  if (gradeIsC) {
    return {
      label,
      bgClass: "bg-orange-100",
      textClass: "text-orange-700",
      ringClass: "ring-orange-200",
    };
  }
  if (gradeIsFail) {
    return {
      label,
      bgClass: "bg-rose-100",
      textClass: "text-rose-700",
      ringClass: "ring-rose-200",
    };
  }

  // Score fallback ranges (common 0-100 systems).
  if (score !== null) {
    if (score >= 90)
      return {
        label,
        bgClass: "bg-emerald-100",
        textClass: "text-emerald-700",
        ringClass: "ring-emerald-200",
      };
    if (score >= 80)
      return {
        label,
        bgClass: "bg-amber-100",
        textClass: "text-amber-700",
        ringClass: "ring-amber-200",
      };
    return {
      label,
      bgClass: "bg-rose-100",
      textClass: "text-rose-700",
      ringClass: "ring-rose-200",
    };
  }

  return {
    label,
    bgClass: "bg-gray-100",
    textClass: "text-gray-700",
    ringClass: "ring-gray-200",
  };
}

interface RestaurantCardProps {
  restaurant: Restaurant;
  isSelected?: boolean;
  onClick?: () => void;
  restaurantId?: string;
  initialContacts?: Contact[];
  onFindContact?: (restaurant: Restaurant) => void;
}

export function RestaurantCard({
  restaurant,
  isSelected = false,
  onClick,
  restaurantId,
  initialContacts = [],
  onFindContact,
}: RestaurantCardProps) {
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [isEvidenceExpanded, setIsEvidenceExpanded] = useState(false);

  // Phone reveal state (loading/revealed)
  const [revealedPhones, setRevealedPhones] = useState<Set<number>>(new Set());
  const [loadingPhones, setLoadingPhones] = useState<Set<number>>(new Set());

  // SearchBug lookup state
  const [searchingContacts, setSearchingContacts] = useState<Set<number>>(new Set());
  const [searchErrors, setSearchErrors] = useState<Map<number, string>>(new Map());

  const { isMobileOrTablet } = useMobile();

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

  const removeLLCSuffix = (name: string): string => {
    if (!name) return "";
    return name.replace(/\s+(LLC|L\.L\.C\.|L\.L\.C)$/i, "").trim();
  };

  const safeParseJson = (data: any): any[] => {
    if (Array.isArray(data)) return data;
    if (typeof data === "string") {
      try {
        const parsed = JSON.parse(data);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const homeBasedBusiness = (restaurant.zip_code || "").includes(",");
  const displayName =
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    (restaurant.llc_name ? removeLLCSuffix(restaurant.llc_name) : "Unknown");
  const isPermanentlyClosed =
    (restaurant as any).estimated_opening_start === "PERMANENTLY_CLOSED" ||
    (restaurant as any).opening_estimate_method === "permanently_closed";
  const entityName =
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    restaurant.dba_name ||
    (restaurant as any)?.evidence?.ca_sos?.entity_name ||
    "";

  // Data is now pre-loaded
  const effectiveRestaurant = restaurant;
  const evidence = (effectiveRestaurant as any).evidence as any;
  const isOperational =
    evidence?.google_maps?.business_status?.toUpperCase() === "OPERATIONAL";
  const statusOpeningDate =
    restaurant.estimated_opening_start ||
    restaurant.estimated_opening_end ||
    restaurant.location_start_date ||
    restaurant.start_date ||
    null;
  const hasFutureOpeningDate = (() => {
    if (!statusOpeningDate) return false;
    const timestamp = new Date(statusOpeningDate).getTime();
    return Number.isFinite(timestamp) && timestamp >= Date.now();
  })();
  const openingStatusLabel = isPermanentlyClosed
    ? "Closed"
    : isOperational
    ? "Open"
    : hasFutureOpeningDate
    ? formatDate(statusOpeningDate)
    : "Unsure";
  const openingStatusHeading =
    isPermanentlyClosed || isOperational ? "Status" : "Opens";
  const evidenceSos = evidence?.ca_sos;
  const webResearch = evidence?.web_research ?? null;
  const webPresence = evidence?.web_presence ?? evidence ?? null;
  const sosStatus = effectiveRestaurant.sos_status ?? evidenceSos?.status;
  const sosFilingDate =
    effectiveRestaurant.sos_filing_date ?? evidenceSos?.initial_filing_date;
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
        .map((p: any) => {
          if (!p) return "";
          if (typeof p === "string") return p.trim();
          // Handle object format with {notes, number, source, person_name}
          if (typeof p === "object" && p.number) return String(p.number).trim();
          return "";
        })
        .filter(Boolean)
    : [];

  const abcKeyPeople: any[] = Array.isArray(evidence?.abc_key_people)
    ? evidence.abc_key_people
    : [];
  const rawPeopleList: any[] = safeParseJson((effectiveRestaurant as any).people);
  const peopleList: any[] =
    rawPeopleList.length > 0 ? rawPeopleList : abcKeyPeople;

  const webResearchSources: any[] = Array.isArray(webResearch?.sources)
    ? webResearch.sources
    : [];
  const openingDate = webResearch?.opening_date ?? null;
  const openingDateText = (() => {
    if (!openingDate) return null;
    if (openingDate.exact_date) return formatDate(openingDate.exact_date);
    const start = openingDate.date_range_start
      ? formatDate(openingDate.date_range_start)
      : null;
    const end = openingDate.date_range_end
      ? formatDate(openingDate.date_range_end)
      : null;
    if (start && end) return `${start} – ${end}`;
    return start || end || null;
  })();
  const openingMeta = [openingDate?.date_type, openingDate?.confidence]
    .filter(Boolean)
    .join(" • ");
  const hasWebResearch =
    Boolean(webResearch?.summary) ||
    Boolean(openingDateText) ||
    webResearchSources.length > 0 ||
    Boolean(webResearch?.sources_analyzed);

  // Filter people by source for different sections
  let sosOrganizers = peopleList.filter(
    (p: any) =>
      p?.source === "ca_sos" &&
      (p?.role?.toLowerCase().includes("organizer") ||
        p?.role?.toLowerCase().includes("manager") ||
        p?.role?.toLowerCase().includes("member") ||
        p?.role?.toLowerCase().includes("agent") ||
        p?.role?.toLowerCase().includes("signatory"))
  );

  // Fallback to sos_organizers column if it exists and has more data
  const rawSosOrganizers = safeParseJson(
    (effectiveRestaurant as any).sos_organizers
  );
  if (rawSosOrganizers.length > sosOrganizers.length) {
    sosOrganizers = rawSosOrganizers;
  }

  // Helper to extract phone number from string or object format
  const extractPhone = (phone: any): string | undefined => {
    if (!phone) return undefined;
    if (typeof phone === 'string') return phone;
    if (typeof phone === 'object' && phone.number) return String(phone.number);
    return undefined;
  };

  // Use the best available list for contacts
  const displayContacts: Contact[] = (
    sosOrganizers.length > 0 ? sosOrganizers : peopleList
  ).map((p: any) => ({
    name: p.name || "Unknown",
    roles: Array.isArray(p.roles) ? p.roles : p.role ? [p.role] : [],
    phone_number: extractPhone(p.phone_number) || p.contact_info?.phone || undefined,
    phone_type: p.phone_type,
    email: p.contact_info?.email
      || (Array.isArray(p.searchbug_emails) && p.searchbug_emails.length > 0
        ? p.searchbug_emails[0]
        : undefined),
    searchbug_phones: p.searchbug_phones,
    searchbug_emails: p.searchbug_emails,
    searchbug_lookup_at: p.searchbug_lookup_at,
    address: p.address,
  }));

  // Check if we only have entity contacts (no human names)
  const showFindContactButton = useMemo(
    () => hasOnlyEntityContacts(displayContacts),
    [displayContacts]
  );

  const [contacts, setContacts] = useState<Contact[]>(initialContacts);

  useEffect(() => {
    if (displayContacts.length > 0) {
      setContacts((prev) => {
        const isSame =
          prev.length === displayContacts.length &&
          prev.every((c, i) => c.name === displayContacts[i].name);
        return isSame ? prev : displayContacts;
      });
    }
  }, [JSON.stringify(displayContacts)]);

  const handleRevealPhoneNumber = (contactIndex: number) => {
    setRevealedPhones((prev) => {
      const next = new Set(prev);
      if (next.has(contactIndex)) {
        next.delete(contactIndex);
      } else {
        next.add(contactIndex);
      }
      return next;
    });
  };

  const handleSearchBugLookup = async (contactIndex: number) => {
    const contact = contacts[contactIndex];
    if (!contact || searchingContacts.has(contactIndex)) return;

    setSearchingContacts((prev) => new Set(prev).add(contactIndex));
    setSearchErrors((prev) => {
      const next = new Map(prev);
      next.delete(contactIndex);
      return next;
    });

    try {
      const supabaseClient = getSupabaseClient();
      const session = supabaseClient
        ? (await supabaseClient.auth.getSession()).data.session
        : null;
      const accessToken = session?.access_token;

      const result = await searchbugLookup(
        {
          restaurantId: restaurant.id,
          personName: contact.name,
        },
        accessToken
      );

      // Update contact in local state
      setContacts((prev) =>
        prev.map((c, i) =>
          i === contactIndex
            ? {
                ...c,
                phone_number: result.phone_number || c.phone_number,
                phone_type: result.phone_type || c.phone_type,
                email:
                  result.emails.length > 0
                    ? result.emails[0]
                    : c.email,
                searchbug_phones: result.phones,
                searchbug_emails: result.emails,
                searchbug_lookup_at: new Date().toISOString(),
              }
            : c
        )
      );

      // Auto-reveal the phone if found
      if (result.phone_number) {
        setRevealedPhones((prev) => new Set(prev).add(contactIndex));
      }
    } catch (err) {
      console.error("SearchBug lookup error:", err);
      setSearchErrors((prev) => {
        const next = new Map(prev);
        next.set(
          contactIndex,
          err instanceof Error ? err.message : "Lookup failed"
        );
        return next;
      });
    } finally {
      setSearchingContacts((prev) => {
        const next = new Set(prev);
        next.delete(contactIndex);
        return next;
      });
    }
  };

  const authorizedEmployees = safeParseJson(
    effectiveRestaurant.authorized_employees
  );

  const hasWebPresence = (() => {
    if (!webPresence) return false;
    const hasWebsite = Boolean(webPresence?.official_website?.url);
    const hasNews =
      Array.isArray(webPresence?.news_articles) &&
      webPresence.news_articles.length > 0;
    const hasDelivery =
      Array.isArray(webPresence?.delivery_apps) &&
      webPresence.delivery_apps.length > 0;
    const social = webPresence?.social_media ?? {};
    const hasSocial = Object.values(social).some(
      (entry: any) => entry?.url || entry?.handle
    );
    return hasWebsite || hasNews || hasDelivery || hasSocial;
  })();

  const hasEvidencePanel =
    phoneNumbers.length > 0 ||
    Boolean(restaurant.reasoning) ||
    peopleList.length > 0 ||
    healthInspections.length > 0 ||
    abcLicenses.length > 0 ||
    buildingPermits.length > 0 ||
    sosOrganizers.length > 0 ||
    authorizedEmployees.length > 0 ||
    Boolean(effectiveRestaurant.management_structure) ||
    Boolean(sosStatus) ||
    Boolean(sosFilingDate) ||
    Boolean(evidenceSos?.entity_name) ||
    Boolean(evidenceSos?.filing_agent) ||
    Boolean(evidenceSos?.principal_address) ||
    hasWebResearch ||
    hasWebPresence;

  // Always true now
  const hasDetailsLoaded = true;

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
            {isPermanentlyClosed && (
              <div className="flex items-center gap-1 mt-1">
                <Badge variant="destructive" className="text-xs flex items-center gap-1">
                  <XCircle className="w-3 h-3" />
                  Permanently Closed
                </Badge>
              </div>
            )}
            {homeBasedBusiness ? (
              <div
                className="flex items-center text-xs mt-1"
                style={{ color: "#020C1A" }}
              >
                <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                <span className="inline-flex items-center gap-1">
                  <span className="px-1.5 py-0.5 bg-orange-50 text-orange-700 border border-orange-200 rounded text-[10px] font-medium">
                    Mobile / Home-Based
                  </span>
                </span>
              </div>
            ) : restaurant.address ? (
              <div
                className="flex items-center text-xs mt-1 truncate"
                style={{ color: "#020C1A" }}
              >
                <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                <span className="truncate">{restaurant.address}</span>
              </div>
            ) : null}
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
              style={{
                color: isPermanentlyClosed
                  ? "#dc2626"
                  : isOperational
                  ? "#059669"
                  : "#020C1A",
              }}
            >
              {isPermanentlyClosed ? (
                <XCircle className="w-3.5 h-3.5 flex-shrink-0 text-red-600" />
              ) : isOperational ? (
                <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0 text-emerald-600" />
              ) : (
                <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
              )}
              <span className="text-xs font-mono">{openingStatusHeading}</span>
            </div>
            <div
              className="font-semibold"
              style={{
                color: isPermanentlyClosed
                  ? "#dc2626"
                  : isOperational
                  ? "#059669"
                  : hasFutureOpeningDate
                  ? "#0B1215"
                  : "#b45309",
              }}
            >
              {openingStatusLabel}
            </div>
          </div>
        </div>

        {/* Service Type & Specialty */}
        <div className="space-y-2">
          {/* Restaurant Type (Service Type) */}
          {restaurant.restaurant_type && (
            <div className="flex items-start gap-2 text-xs">
              <span className="font-semibold text-gray-600 min-w-[90px]">
                Service Type:
              </span>
              <span className="text-gray-900">
                {restaurant.restaurant_type}
              </span>
            </div>
          )}

          {/* Business Description (Specialty) */}
          {restaurant.business_description && (
            <div className="flex items-start gap-2 text-xs">
              <span className="font-semibold text-gray-600 min-w-[90px]">
                Specialty:
              </span>
              <span className="text-gray-900">
                {restaurant.business_description}
              </span>
            </div>
          )}

          {/* Concept Type & Alcohol License Badges */}
          <div className="flex items-center gap-2 flex-wrap">
            {restaurant.concept_type &&
              restaurant.concept_type.toLowerCase() !== "unknown" && (
                <Badge variant="outline" className="text-xs">
                  {restaurant.concept_type}
                </Badge>
              )}
            {getAlcoholBadge(restaurant.alcohol_license_status)}
          </div>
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

        {/* Evidence + People (pre-loaded) */}
        {hasEvidencePanel && (
          <details
            className="border border-gray-200 rounded-md bg-white overflow-hidden"
            open={isEvidenceExpanded}
            onToggle={(e) => {
              e.stopPropagation();
              const el = e.currentTarget as HTMLDetailsElement;
              setIsEvidenceExpanded(el.open);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                Evidence & people
              </span>
              <span className="text-gray-500 font-normal">
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isEvidenceExpanded ? "rotate-180" : ""
                  }`}
                />
              </span>
            </summary>

            <div className="px-3 pb-3 pt-2 space-y-2 text-xs">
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

              {hasWebResearch && (
                <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-md text-xs">
                  <div
                    className="font-semibold mb-1"
                    style={{ color: "#0B1215" }}
                  >
                    Web research
                  </div>
                  {webResearch?.summary && (
                    <div className="text-xs text-gray-700 line-clamp-3">
                      {webResearch.summary}
                    </div>
                  )}
                  {openingDateText && (
                    <div className="mt-1 text-gray-700">
                      <span className="font-semibold text-gray-600">
                        Opening date:
                      </span>{" "}
                      <span>{openingDateText}</span>
                      {openingMeta && (
                        <span className="text-gray-500"> ({openingMeta})</span>
                      )}
                    </div>
                  )}
                  {(webResearch?.sources_analyzed || webResearchSources.length > 0) && (
                    <div className="mt-1 text-gray-600">
                      Sources analyzed:{" "}
                      {webResearch?.sources_analyzed ??
                        webResearchSources.length}
                    </div>
                  )}
                </div>
              )}

              {hasWebPresence && (
                <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-md text-xs">
                  <div
                    className="font-semibold mb-1"
                    style={{ color: "#0B1215" }}
                  >
                    Web presence
                  </div>
                  <WebPresenceSection evidence={effectiveRestaurant.evidence} />
                </div>
              )}

              {/* Phone numbers - always visible with blue highlight */}
              {phoneNumbers.length > 0 && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-md">
                  <div className="flex items-center gap-2 mb-2">
                    <Phone className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-semibold text-blue-900">
                      Phone {phoneNumbers.length > 1 ? `Numbers (${phoneNumbers.length})` : "Number"}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {phoneNumbers.map((p, idx) => (
                      <div
                        key={`${p}-${idx}`}
                        className="flex items-center gap-2 p-2 bg-white border border-blue-100 rounded font-mono text-sm text-blue-900 font-medium"
                      >
                        {p}
                      </div>
                    ))}
                  </div>
                </div>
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

              {/* SOS Business Information */}
              {(sosOrganizers.length > 0 ||
                authorizedEmployees.length > 0 ||
                effectiveRestaurant.management_structure ||
                sosFilingDate ||
                sosStatus ||
                evidenceSos?.entity_name ||
                evidenceSos?.filing_agent ||
                evidenceSos?.principal_address) && (
                <details
                  className="border border-gray-200 rounded-md bg-white overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold flex items-center justify-between hover:bg-gray-50">
                    <span className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5" />
                      SOS Business Filing
                    </span>
                  </summary>
                  <div className="px-3 pb-3 pt-2 space-y-2 text-xs">
                    {/* SOS Status & Filing Date */}
                    {(sosStatus || sosFilingDate) && (
                      <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-md">
                        {sosStatus && (
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-gray-600">
                              Status:
                            </span>
                            <span className="text-gray-900">
                              {sosStatus}
                            </span>
                          </div>
                        )}
                        {sosFilingDate && (
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-gray-600">
                              Filed:
                            </span>
                            <span className="text-gray-900">
                              {formatDate(sosFilingDate)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {(evidenceSos?.entity_name ||
                      evidenceSos?.filing_agent ||
                      evidenceSos?.principal_address) && (
                      <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-md space-y-1">
                        {evidenceSos?.entity_name && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-gray-600">
                              Entity:
                            </span>
                            <span className="text-gray-900">
                              {evidenceSos.entity_name}
                            </span>
                          </div>
                        )}
                        {evidenceSos?.filing_agent && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-gray-600">
                              Filing Agent:
                            </span>
                            <span className="text-gray-900">
                              {evidenceSos.filing_agent}
                            </span>
                          </div>
                        )}
                        {evidenceSos?.principal_address && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-gray-600">
                              Address:
                            </span>
                            <span className="text-gray-900">
                              {evidenceSos.principal_address}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Management Structure */}
                    {effectiveRestaurant.management_structure && (
                      <div className="p-2.5 bg-gray-50 border border-gray-200 rounded-md">
                        <div className="font-semibold text-gray-600 mb-1">
                          Management:
                        </div>
                        <div className="text-gray-900">
                          {effectiveRestaurant.management_structure}
                        </div>
                      </div>
                    )}

                    {/* SOS Organizers */}
                    {sosOrganizers.length > 0 && (
                      <div>
                        <div className="font-semibold text-gray-600 mb-1">
                          Organizers & Key People ({sosOrganizers.length})
                        </div>
                        <div className="space-y-1">
                          {sosOrganizers
                            .slice(0, 5)
                            .map((org: any, idx: number) => (
                              <div
                                key={idx}
                                className="p-2 bg-gray-50 border border-gray-200 rounded"
                              >
                                <div className="font-semibold text-gray-900">
                                  {org?.name || "Unknown"}
                                </div>
                                {org?.role && (
                                  <div className="text-gray-700">
                                    {org.role}
                                  </div>
                                )}
                                {org?.address && (
                                  <div className="text-gray-600 text-xs mt-0.5">
                                    {org.address}
                                  </div>
                                )}
                                {(org?.document_type || org?.document_date) && (
                                  <div className="text-gray-500 text-xs mt-0.5">
                                    {org?.document_type && (
                                      <span>{org.document_type}</span>
                                    )}
                                    {org?.document_type &&
                                      org?.document_date && <span> • </span>}
                                    {org?.document_date && (
                                      <span>{org.document_date}</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Authorized Employees */}
                    {authorizedEmployees.length > 0 && (
                      <div>
                        <div className="font-semibold text-gray-600 mb-1">
                          Authorized Agents ({authorizedEmployees.length})
                        </div>
                        <div className="space-y-1">
                          {authorizedEmployees
                            .slice(0, 5)
                            .map((emp: any, idx: number) => (
                              <div
                                key={idx}
                                className="p-2 bg-gray-50 border border-gray-200 rounded"
                              >
                                <div className="font-semibold text-gray-900">
                                  {emp?.name || "Unknown"}
                                </div>
                                {emp?.address && (
                                  <div className="text-gray-600 text-xs mt-0.5">
                                    {emp.address}
                                  </div>
                                )}
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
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
                        className="p-2.5 bg-gray-50 border border-gray-200 rounded"
                      >
                        {(() => {
                          const performedAt =
                            ins?.inspection_date ??
                            ins?.date ??
                            ins?.performed_at ??
                            ins?.performedAt ??
                            null;
                          const formattedDate =
                            typeof performedAt === "string"
                              ? formatDate(performedAt)
                              : String(performedAt ?? "").trim();
                          const gradeText = String(
                            ins?.grade ??
                              ins?.result ??
                              ins?.status ??
                              ins?.rating ??
                              ""
                          ).trim();
                          const typeText =
                            normalizeInspectionType(
                              ins?.inspection_type ??
                                ins?.type ??
                                ins?.reason ??
                                ins?.category
                            ) ?? null;
                          const visual = getInspectionVisual(ins);
                          const violationsCount = Array.isArray(ins?.violations)
                            ? ins.violations.length
                            : toNumberOrNull(
                                ins?.violations_count ?? ins?.violation_count
                              ) ?? null;

                          return (
                            <div className="flex items-start gap-2.5">
                              {/* Score/grade chip */}
                              <div
                                className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ring-1 ${visual.bgClass} ${visual.textClass} ${visual.ringClass}`}
                                title={gradeText || undefined}
                              >
                                {visual.label}
                              </div>

                              {/* Main content */}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-semibold text-gray-900 truncate">
                                      {formattedDate &&
                                      formattedDate !== "Invalid Date"
                                        ? formattedDate
                                        : "Inspection"}
                                    </div>
                                    {typeText && (
                                      <div className="mt-0.5">
                                        <span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                                          {typeText}
                                        </span>
                                      </div>
                                    )}
                                  </div>

                                  {(gradeText || violationsCount !== null) && (
                                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                                      {gradeText && (
                                        <span className="text-[11px] font-semibold text-gray-700">
                                          {gradeText}
                                        </span>
                                      )}
                                      {violationsCount !== null && (
                                        <span className="inline-flex items-center rounded-full bg-gray-200/70 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                                          {violationsCount} violation
                                          {violationsCount === 1 ? "" : "s"}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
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
                        className="p-2.5 bg-gray-50 border border-gray-200 rounded"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-gray-900">
                            {p?.permit_number || p?.number || "Permit"}
                          </div>
                          <div className="text-gray-600">
                            {p?.permit_status || p?.status || ""}
                          </div>
                        </div>
                        {(() => {
                          const issueDate =
                            p?.permit_issue_date ??
                            p?.issue_date ??
                            p?.date ??
                            p?.issued_at ??
                            p?.issueDate ??
                            null;
                          const issueDateText =
                            typeof issueDate === "string"
                              ? formatDate(issueDate)
                              : String(issueDate ?? "").trim();

                          const valuation =
                            formatCurrency(
                              p?.valuation ??
                                p?.project_valuation ??
                                p?.estimated_valuation ??
                                p?.estimated_value ??
                                p?.estimated_cost ??
                                p?.cost ??
                                p?.job_value ??
                                p?.construction_value
                            ) ?? null;

                          if (!issueDateText && !valuation) return null;

                          return (
                            <div className="mt-1 flex items-center gap-2 flex-wrap">
                              {issueDateText &&
                                issueDateText !== "Invalid Date" && (
                                  <span className="inline-flex items-center rounded-full bg-white border border-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                                    {issueDateText}
                                  </span>
                                )}
                              {valuation && (
                                <span className="inline-flex items-center rounded-full bg-white border border-gray-200 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                                  Valuation: {valuation}
                                </span>
                              )}
                            </div>
                          );
                        })()}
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
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <User
                  className="w-3.5 h-3.5 flex-shrink-0"
                  style={{ color: "#020C1A" }}
                />
                <span className="text-xs font-mono font-semibold text-muted-foreground uppercase tracking-widest">
                  People ({contacts.length})
                </span>
              </div>
              {showFindContactButton && onFindContact && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onFindContact(restaurant);
                  }}
                  className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-700 rounded-md hover:bg-purple-200 transition-colors flex items-center gap-1"
                  title="Find human contacts via enrichment"
                >
                  <Search className="w-3 h-3" />
                  Find Contact
                </button>
              )}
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

                  {/* Right: Phone with Reveal Button, Lookup results, or Find Phone/Email Button */}
                  {contact.phone_number ? (
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <div className="text-center">
                        {contact.phone_type && (
                          <p className="text-xs text-muted-foreground mb-1">
                            {contact.phone_type}
                          </p>
                        )}
                        {revealedPhones.has(idx) ? (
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
                        className="p-1 rounded transition-all flex items-center justify-center flex-shrink-0 bg-primary/20 text-primary hover:bg-primary/30"
                        title={
                          revealedPhones.has(idx)
                            ? "Hide phone"
                            : "Reveal phone"
                        }
                      >
                        {revealedPhones.has(idx) ? (
                          <EyeOff className="w-3 h-3" />
                        ) : (
                          <Eye className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  ) : contact.searchbug_lookup_at ? (
                    <span className="text-xs text-muted-foreground italic">
                      No phone found
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSearchBugLookup(idx);
                      }}
                      disabled={searchingContacts.has(idx)}
                      className="px-2 py-1 text-xs font-medium bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 border border-blue-200 rounded-md hover:from-blue-100 hover:to-indigo-100 transition-all flex items-center gap-1.5 disabled:opacity-50"
                      title="Look up phone number and email address"
                    >
                      {searchingContacts.has(idx) ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <>
                          <Phone className="w-3 h-3" />
                          <Mail className="w-3 h-3" />
                        </>
                      )}
                      {searchingContacts.has(idx) ? "Searching..." : "Lookup"}
                    </button>
                  )}
                </div>

                {/* Email display */}
                {contact.email && (
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
                    <Mail className="w-3 h-3" />
                    <span className="font-mono">{contact.email}</span>
                  </div>
                )}

                {/* Additional SearchBug emails */}
                {contact.searchbug_emails && contact.searchbug_emails.length > 1 && (
                  <div className="mt-1 space-y-0.5">
                    {contact.searchbug_emails.slice(1).map((email, eIdx) => (
                      <div
                        key={eIdx}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground"
                      >
                        <Mail className="w-3 h-3" />
                        <span className="font-mono">{email}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Search error message */}
                {searchErrors.has(idx) && (
                  <p className="mt-1 text-xs text-red-600">
                    {searchErrors.get(idx)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
