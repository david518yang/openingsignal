"use client";

import { useState, useMemo, useEffect, useRef, type ReactNode } from "react";
import {
  Restaurant,
  RestaurantAPI,
  enrichContact,
  PDLEnrichmentSummary,
} from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase-client";
import { calculateSignalStrength } from "@/lib/signal-strength";
import { PipelineStage } from "@/types/pipeline";
import { cn } from "@/lib/utils";
import { SignalStrengthIndicator } from "./SignalStrengthIndicator";
import { PipelineStageBadge } from "./PipelineStageBadge";
import { SignalsDashboard } from "./SignalsDashboard";
import { RestaurantTimeline } from "./RestaurantTimeline";
import { RestaurantEmails } from "./RestaurantEmails";
import { Badge } from "./ui/badge";
import { normalizeEmails } from "@/lib/restaurant-contacts";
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
  Loader2,
  Mail,
  Bookmark,
  BookmarkCheck,
} from "lucide-react";
import { WebPresenceSection } from "./WebPresenceSection";

interface RestaurantDetailPanelProps {
  restaurant: Restaurant | null;
  isOpen: boolean;
  onClose: () => void;
  onPipelineChange?: (restaurant: Restaurant, stage: PipelineStage) => void;
  isSaved?: boolean;
  isSavePending?: boolean;
  onToggleSaved?: (restaurant: Restaurant) => void;
  isHydrating?: boolean;
  hydrationError?: string | null;
  onRetryHydration?: () => void;
  lookupLimitReached?: boolean;
  onLookupComplete?: () => void;
}

interface Person {
  name: string;
  roles?: string[];
  role?: string;
  phone_number?: string;
  phone_type?: string;
  address?: string;
  contact_info?: { phone?: string | null; email?: string | null } | null;
  pdl_phones?: Array<{ number: string; type: string; carrier_type: string; carrier?: string; is_subject_phone?: boolean }>;
  pdl_emails?: string[];
  scored_phones?: Array<{ number: string; confidence: number; type: string; sources: string[] }>;
  pdl_lookup_at?: string;
  pdl_enrichment?: PDLEnrichmentSummary | null;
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

type QuickFactTone = "strong" | "positive" | "neutral" | "warn";

function QuickFactPill({
  text,
  tone = "neutral",
}: {
  text: string;
  tone?: QuickFactTone;
}) {
  const toneClass = {
    strong: "bg-emerald-100 text-emerald-800 border-emerald-200",
    positive: "bg-sky-100 text-sky-800 border-sky-200",
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    warn: "bg-amber-100 text-amber-800 border-amber-200",
  }[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-1 text-[11px] font-medium",
        toneClass
      )}
    >
      {text}
    </span>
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

function formatPhoneForDisplay(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return phone;
}

function formatPhoneForTel(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return digits.length > 0 ? digits : phone;
}

function getPrimaryEmail(person: Person): string | null {
  const contactEmail = person.contact_info?.email?.trim();
  if (contactEmail) return contactEmail;
  const lookupEmail = person.pdl_emails?.find((email) => email?.trim());
  return lookupEmail?.trim() || null;
}

function getPrimaryPhone(person: Person): string | null {
  const directPhone = person.phone_number?.trim();
  if (directPhone) return directPhone;
  const contactPhone = person.contact_info?.phone?.trim();
  if (contactPhone) return contactPhone;
  const lookupPhone = person.pdl_phones?.find((entry) => entry?.number?.trim());
  return lookupPhone?.number?.trim() || null;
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

function getConfidenceClasses(confidence: number): string {
  if (confidence >= 0.75) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (confidence >= 0.55) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (confidence >= 0.35) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  return "bg-gray-50 text-gray-700 border-gray-200";
}

function getConfidenceLabel(confidence: number | null | undefined): string {
  if (typeof confidence !== "number") return "Pending";
  if (confidence >= 0.75) return "High";
  if (confidence >= 0.55) return "Medium";
  if (confidence >= 0.35) return "Low";
  return "Needs review";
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

function formatSnakeCaseLabel(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.replace(/_/g, " ").trim();
  if (!normalized) return null;
  return normalized.replace(/\b\w/g, (m) => m.toUpperCase());
}

function getOpportunityStrengthClass(strength: string | null | undefined): string {
  if ((strength || "").toLowerCase() === "strong") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
}

function getOpportunityTimingClass(timing: string | null | undefined): string {
  const value = (timing || "").toLowerCase();
  if (value === "in_window" || value === "ongoing") {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (value === "approaching") {
    return "bg-violet-50 text-violet-700 border-violet-200";
  }
  return "bg-slate-50 text-slate-700 border-slate-200";
}

const sectionThemes = {
  contacts: {
    headerBg: "from-sky-50 to-blue-50",
    headerBorder: "border-sky-200",
    headerAccent: "border-l-sky-400",
    panelBg: "bg-sky-50/40",
    iconBg: "bg-gradient-to-br from-sky-500 to-blue-500",
    tagBg: "bg-sky-100 text-sky-700 border-sky-200",
  },
  webPresence: {
    headerBg: "from-violet-50 to-indigo-50",
    headerBorder: "border-violet-200",
    headerAccent: "border-l-violet-400",
    panelBg: "bg-violet-50/40",
    iconBg: "bg-gradient-to-br from-violet-500 to-indigo-500",
    tagBg: "bg-violet-100 text-violet-700 border-violet-200",
  },
  webResearch: {
    headerBg: "from-amber-50 to-yellow-50",
    headerBorder: "border-amber-200",
    headerAccent: "border-l-amber-400",
    panelBg: "bg-amber-50/40",
    iconBg: "bg-gradient-to-br from-amber-500 to-orange-500",
    tagBg: "bg-amber-100 text-amber-700 border-amber-200",
  },
  leadAnalysis: {
    headerBg: "from-emerald-50 to-teal-50",
    headerBorder: "border-emerald-200",
    headerAccent: "border-l-emerald-400",
    panelBg: "bg-emerald-50/40",
    iconBg: "bg-gradient-to-br from-emerald-500 to-teal-500",
    tagBg: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  industryOpportunities: {
    headerBg: "from-green-50 to-emerald-50",
    headerBorder: "border-emerald-200",
    headerAccent: "border-l-emerald-400",
    panelBg: "bg-emerald-50/40",
    iconBg: "bg-gradient-to-br from-green-500 to-emerald-500",
    tagBg: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  signals: {
    headerBg: "from-indigo-50 to-blue-50",
    headerBorder: "border-indigo-200",
    headerAccent: "border-l-indigo-400",
    panelBg: "bg-indigo-50/40",
    iconBg: "bg-gradient-to-br from-indigo-500 to-blue-500",
    tagBg: "bg-indigo-100 text-indigo-700 border-indigo-200",
  },
  default: {
    headerBg: "from-gray-50 to-slate-50",
    headerBorder: "border-gray-200",
    headerAccent: "border-l-gray-300",
    panelBg: "bg-gray-50/40",
    iconBg: "bg-gradient-to-br from-gray-400 to-slate-500",
    tagBg: "bg-gray-100 text-gray-700 border-gray-200",
  },
  timeline: {
    headerBg: "from-rose-50 to-pink-50",
    headerBorder: "border-rose-200",
    headerAccent: "border-l-rose-400",
    panelBg: "bg-rose-50/40",
    iconBg: "bg-gradient-to-br from-rose-500 to-pink-500",
    tagBg: "bg-rose-100 text-rose-700 border-rose-200",
  },
} as const;

function SectionPreviewTag({
  text,
  className = "bg-gray-100 text-gray-700 border-gray-200",
}: {
  text: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
        className
      )}
    >
      <span className="mr-1 h-1.5 w-1.5 rounded-full bg-current" />
      {text}
    </span>
  );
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
  isSaved = false,
  isSavePending = false,
  onToggleSaved,
  isHydrating = false,
  hydrationError = null,
  onRetryHydration,
  lookupLimitReached,
  onLookupComplete,
}: RestaurantDetailPanelProps) {
  const [isUpdating, setIsUpdating] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState<string | null>(null);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [searchingContacts, setSearchingContacts] = useState<Set<number>>(new Set());
  const [searchErrors, setSearchErrors] = useState<Map<number, string>>(new Map());
  const [contactOverrides, setContactOverrides] = useState<Map<number, Partial<Person>>>(new Map());
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    contacts: true,
    webPresence: false,
    webResearch: false,
    leadAnalysis: false,
    industryOpportunities: false,
    signals: true,
    timeline: false,
  });

  const scrollRef = useRef<HTMLDivElement>(null);

  const signalBreakdown = useMemo(
    () => (restaurant ? calculateSignalStrength(restaurant) : null),
    [restaurant]
  );

  // Reset scroll position, contact state, and collapse expanded sections when restaurant changes
  useEffect(() => {
    if (restaurant && scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
    setSearchingContacts(new Set());
    setSearchErrors(new Map());
    setContactOverrides(new Map());
  }, [restaurant?.id]);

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
  const saveButtonLabel = isSaved ? "Saved" : "Save";
  const homeBasedBusiness = (restaurant.zip_code || "").includes(",");
  const signalsForDashboard = signalBreakdown.signals.filter(
    (signal) => !['instagram', 'yelp', 'website', 'facebook'].includes(signal.id) && signal.present
  );
  const isPermanentlyClosed =
    restaurant.estimated_opening_start === "PERMANENTLY_CLOSED" ||
    restaurant.opening_estimate_method === "permanently_closed";
  const evidence = restaurant.evidence as any;
  const restaurantEmails = normalizeEmails(restaurant.emails);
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
  const abcLicenses: any[] = Array.isArray(evidence?.abc_licenses)
    ? evidence.abc_licenses
    : Array.isArray(restaurant.alcohol_license_details)
    ? restaurant.alcohol_license_details
    : [];
  const buildingPermits: any[] = Array.isArray(evidence?.building_permits)
    ? evidence.building_permits
    : [];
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
  const leadAnalysis = restaurant.lead_analysis_json ?? null;
  const leadEntitlementCases = Array.isArray(leadAnalysis?.entitlement_cases)
    ? leadAnalysis.entitlement_cases
    : [];
  const leadNotableFlags = Array.isArray(leadAnalysis?.notable_flags)
    ? leadAnalysis.notable_flags
    : [];
  const industryOpportunities = restaurant.industry_opportunities_json ?? null;
  const opportunities = Array.isArray(industryOpportunities?.opportunities)
    ? industryOpportunities.opportunities
    : [];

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

  // Helper to extract phone from person object (supports contact_info format)
  const extractPersonPhone = (p: any): string | undefined => {
    if (p?.phone_number) {
      const pn = p.phone_number;
      return typeof pn === 'string' ? pn : (typeof pn === 'object' && pn?.number ? String(pn.number) : undefined);
    }
    if (p?.contact_info?.phone) return String(p.contact_info.phone);
    return undefined;
  };

  // Helper to normalize person to Person interface
  const toPerson = (p: any, defaultRole?: string): Person => ({
    name: p.name,
    roles: Array.isArray(p.roles) ? p.roles : undefined,
    role: p.role || defaultRole,
    phone_number: extractPersonPhone(p),
    phone_type: p.phone_type,
    address: p.address,
    contact_info: p.contact_info || null,
    pdl_phones: p.pdl_phones,
    pdl_emails: p.pdl_emails,
    scored_phones: p.scored_phones,
    pdl_lookup_at: p.pdl_lookup_at,
    pdl_enrichment: p.pdl_enrichment,
  });

  // SOS Organizers first (highest priority)
  if (Array.isArray(restaurant.sos_organizers)) {
    restaurant.sos_organizers.forEach((org: any) => {
      if (org?.name) {
        allPeople.push(toPerson(org, "Organizer"));
      }
    });
  }

  // General people
  if (Array.isArray(restaurant.people)) {
    restaurant.people.forEach((person: any) => {
      if (person?.name && !allPeople.some((p) => p.name === person.name)) {
        allPeople.push(toPerson(person));
      }
    });
  }

  // Authorized employees
  if (Array.isArray(restaurant.authorized_employees)) {
    restaurant.authorized_employees.forEach((emp: any) => {
      if (emp?.name && !allPeople.some((p) => p.name === emp.name)) {
        allPeople.push(toPerson(emp, "Authorized Agent"));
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
        allPeople.push(toPerson(person));
      }
    });
  }

  const openingWindowSummary = (() => {
    if (isPermanentlyClosed) return "Permanently closed";
    if (restaurant.estimated_opening_start || restaurant.estimated_opening_end) {
      const start = formatDate(restaurant.estimated_opening_start);
      const end = formatDate(restaurant.estimated_opening_end);
      if (start !== "N/A" || end !== "N/A") {
        return start === end ? start : `${start} → ${end}`;
      }
    }
    if (restaurant.location_start_date) {
      return `Intended ${formatDate(restaurant.location_start_date)}`;
    }
    if (sosFilingDate) {
      return `Filing ${formatDate(sosFilingDate)}`;
    }
    if (restaurant.opening_estimate_method) {
      return restaurant.opening_estimate_method.replace(/_/g, " ");
    }
    return "Open date TBD";
  })();

  const verifiedContactCount = allPeople.filter(
    (person) => Boolean(getPrimaryPhone(person) || getPrimaryEmail(person))
  ).length;
  const contactSummary = allPeople.length > 0
    ? `${verifiedContactCount}/${allPeople.length} contacts with direct details`
    : "No contacts yet";
  const pipelineStageLabel = restaurant.pipeline_stage
    ? restaurant.pipeline_stage.replace(/_/g, " ")
    : "new";
  const signalStrengthLabel = `${signalBreakdown.overall} (${signalBreakdown.score}/100)`;

  const strongSignals = signalBreakdown.signals
    .filter((signal) => signal.present && signal.score >= 70)
    .map((signal) => signal.name || signal.id);

  const mediumSignals = signalBreakdown.signals
    .filter((signal) => signal.present && signal.score >= 40 && signal.score < 70)
    .map((signal) => signal.name || signal.id);

  const topSignalHints = [
    ...strongSignals.slice(0, 2).map((name) => `Strong: ${name}`),
    ...mediumSignals.slice(0, 2).map((name) => `Medium: ${name}`),
  ];

  const webPresence = evidence?.web_presence ?? null;
  const webPresenceSocialMedia = webPresence?.social_media ?? {};
  const webPresenceSocialCount = ["instagram", "facebook", "yelp", "tiktok", "twitter"].reduce(
    (count: number, key: string) =>
      webPresenceSocialMedia?.[key] ? count + 1 : count,
    0
  );
  const hasWebPresenceWebsite = Boolean(webPresence?.official_website?.url);
  const webPresenceNewsCount = Array.isArray(webPresence?.news_articles)
    ? webPresence.news_articles.length
    : 0;
  const webPresenceDeliveryCount = Array.isArray(webPresence?.delivery_apps)
    ? webPresence.delivery_apps.length
    : 0;

  const positiveHighlights = [
    verifiedContactCount > 0 && `${verifiedContactCount} direct contacts`,
    hasWebPresenceWebsite && "Website available",
    webPresenceSocialCount > 0 && `${webPresenceSocialCount} social profiles`,
    hasWebResearch && "Recent web research",
    opportunities.length > 0 &&
      `${opportunities.length} industry ${opportunities.length === 1 ? "opportunity" : "opportunities"}`,
  ].filter(Boolean) as string[];

  const timelineHighlightItems = [
    sosFilingDate ? "SOS filing" : null,
    restaurant.estimated_opening_start || restaurant.estimated_opening_end
      ? "Opening estimate"
      : null,
    restaurant.location_start_date ? "Registration filing" : null,
    cubEntitlement?.case_number ? "Zoning filing" : null,
    Array.isArray(leadNotableFlags) && leadNotableFlags.length > 0
      ? "Notable flags"
      : null,
  ].filter(Boolean) as string[];

  const leadAnalysisPreviewTags = [
    leadAnalysis?.establishment_type_label,
    leadAnalysis?.development_stage
      ? `Stage: ${formatSnakeCaseLabel(leadAnalysis.development_stage)}`
      : null,
    leadAnalysis?.scale_scope_label
      ? `Scale: ${formatSnakeCaseLabel(leadAnalysis.scale_scope_label)}`
      : null,
    leadAnalysis?.investment_level
      ? `Budget: ${formatSnakeCaseLabel(leadAnalysis.investment_level)}`
      : null,
  ]
    .filter(Boolean)
    .slice(0, 3) as string[];

  const strongOpportunities = Number(industryOpportunities?.total_strong ?? 0);
  const moderateOpportunities = Number(industryOpportunities?.total_moderate ?? 0);
  const topOpportunity = opportunities[0];
  const industryPreviewTags = [
    strongOpportunities > 0 ? `${strongOpportunities} strong` : null,
    moderateOpportunities > 0 ? `${moderateOpportunities} moderate` : null,
    topOpportunity?.industry_label ||
      formatSnakeCaseLabel(topOpportunity?.industry) ||
      (topOpportunity ? "Opportunity" : null),
  ].filter(Boolean) as string[];

  const contactPreviewNames = allPeople.slice(0, 3).map((person) => person.name);
  const signalPreviewTags = signalBreakdown.signals
    .filter((signal) => signal.present)
    .map((signal) => signal.name || signal.id)
    .slice(0, 3);

  const webResearchPreviewTags = [
    webResearchSummaryToTagText(
      webResearch?.summary,
      webResearchOpeningText,
      filteredWebResearchSources
    ),
  ].filter(Boolean) as string[];

  const webPresencePreviewTags = [
    hasWebPresenceWebsite ? "Website" : null,
    webPresenceSocialCount > 0 ? `${webPresenceSocialCount} socials` : null,
    webPresenceNewsCount > 0 ? `${webPresenceNewsCount} news` : null,
    webPresenceDeliveryCount > 0 ? `${webPresenceDeliveryCount} delivery` : null,
  ].filter(Boolean) as string[];

  function webResearchSummaryToTagText(
    summary: any,
    opening: string | null,
    sources: any[]
  ): string | null {
    if (summary) return "Research summary";
    if (opening) return `Opening: ${opening}`;
    if (sources.length > 0) return `${sources.length} web sources`;
    return null;
  }

  const handleContactEnrichment = async (personIndex: number) => {
    const person = allPeople[personIndex];
    if (!person || !restaurant || searchingContacts.has(personIndex)) return;
    if (lookupLimitReached) return;

    setSearchingContacts((prev) => new Set(prev).add(personIndex));
    setSearchErrors((prev) => {
      const next = new Map(prev);
      next.delete(personIndex);
      return next;
    });

    try {
      const supabase = getSupabaseClient();
      const session = supabase
        ? (await supabase.auth.getSession()).data.session
        : null;
      const accessToken = session?.access_token;

      const result = await enrichContact(
        {
          restaurantId: restaurant.id,
          personName: person.name,
        },
        accessToken
      );

      // Store overrides in local state so UI updates immediately
      setContactOverrides((prev) => {
        const next = new Map(prev);
        const resolvedPhone =
          result.phone_number || result.contact_info?.phone || null;
        const resolvedEmail =
          result.contact_info?.email || result.emails?.[0] || null;
        const lookedUpAt = new Date().toISOString();
        next.set(personIndex, {
          phone_number: resolvedPhone || undefined,
          phone_type: result.phone_type || undefined,
          contact_info: {
            phone: resolvedPhone,
            email: resolvedEmail,
          },
          pdl_phones: result.phones,
          pdl_emails: result.emails,
          scored_phones: result.scored_phones,
          pdl_lookup_at: lookedUpAt,
          pdl_enrichment: result.pdl_enrichment,
        });
        return next;
      });
      onLookupComplete?.();
    } catch (err) {
      console.error("Contact enrichment error:", err);
      const isLimitReached = err instanceof Error && err.message === "LOOKUP_LIMIT_REACHED";
      setSearchErrors((prev) => {
        const next = new Map(prev);
        next.set(
          personIndex,
          isLimitReached
            ? "Phone lookup limit reached"
            : "Enrichment failed \u2014 try again later."
        );
        return next;
      });
      if (isLimitReached) {
        onLookupComplete?.();
      }
    } finally {
      setSearchingContacts((prev) => {
        const next = new Set(prev);
        next.delete(personIndex);
        return next;
      });
    }
  };

  const SectionHeader = ({
    title,
    icon: Icon,
    section,
    isOpen,
    preview,
  }: {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    section: string;
    isOpen: boolean;
    preview?: ReactNode;
  }) => {
    const theme =
      sectionThemes[section as keyof typeof sectionThemes] ??
      sectionThemes.default;

    return (
      <div className="space-y-1">
        <button
          onClick={() => toggleSection(section)}
          className={cn(
            "group w-full flex items-center justify-between rounded-lg bg-gradient-to-r to-white px-2 py-1.5 transition-all hover:to-slate-100",
            "border-l-4",
            theme.headerAccent,
            theme.headerBg,
            theme.headerBorder,
            "border"
          )}
        >
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "inline-flex h-6 w-6 items-center justify-center rounded-full text-white",
                theme.iconBg
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold text-gray-800">{title}</span>
          </div>
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-gray-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-gray-500" />
          )}
        </button>

        {!isOpen && preview && (
          <div
            className={cn(
              "flex flex-wrap gap-1.5 rounded-md px-1.5 py-1",
              theme.panelBg
            )}
          >
            {preview}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={cn(
        "fixed z-50 flex flex-col border border-gray-200 bg-white shadow-2xl transition-all duration-300 ease-out",
        "left-2 right-2 top-2 bottom-2 rounded-xl md:left-auto md:right-4 md:top-4 md:bottom-4 md:w-full md:max-w-md md:rounded-2xl",
        isOpen
          ? "translate-x-0 opacity-100"
          : "translate-x-full opacity-0 pointer-events-none"
      )}
    >
      {/* Header */}
      <div className="z-10 rounded-t-xl bg-white p-3 pb-2 md:rounded-t-2xl md:p-4 md:pb-2">
        <div className="mb-2 flex items-start justify-between gap-3 md:mb-3">
          <div className="flex-1 min-w-0 pr-12">
            <h2 className="text-base font-semibold leading-tight text-gray-900 md:text-lg">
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
          <div className="absolute right-3 top-3 md:right-4 md:top-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 transition-colors hover:bg-gray-100"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Last updated indicator */}
        {restaurant.updated_at && (
          <p className="text-xs text-gray-400">
            Last updated {formatDate(restaurant.updated_at)}
          </p>
        )}

        {isHydrating && (
          <div className="mt-2 inline-flex items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs text-blue-700">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Loading latest evidence...
          </div>
        )}

        {!isHydrating && hydrationError && (
          <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
            <p>{hydrationError}</p>
            {onRetryHydration && (
              <button
                type="button"
                onClick={onRetryHydration}
                className="mt-1 font-semibold text-amber-900 underline underline-offset-2"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <div className="mt-2">
          <button
            type="button"
            onClick={() => {
              if (isSavePending) return;
              onToggleSaved?.(restaurant);
            }}
            disabled={!onToggleSaved || isSavePending}
            title={isSaved ? "Unsave location" : "Save location"}
            className={cn(
              "inline-flex items-center gap-2 h-9 px-3 rounded-md border text-sm font-semibold transition-colors",
              isSaved
                ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100",
              (!onToggleSaved || isSavePending) && "cursor-not-allowed opacity-70"
            )}
            aria-label={isSaved ? "Unsave location" : "Save location"}
          >
            {isSavePending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isSaved ? (
              <BookmarkCheck className="w-4 h-4" />
            ) : (
              <Bookmark className="w-4 h-4" />
            )}
            <span>{saveButtonLabel}</span>
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto overflow-x-hidden px-2 pb-2 md:px-3 md:pb-3">

        <div className="space-y-2 md:space-y-3">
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

            <div className="space-y-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 via-white to-sky-50 p-2.5 md:p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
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
                  <QuickFactPill
                    text={`Signal: ${signalStrengthLabel}`}
                    tone={signalBreakdown.overall === "strong" ? "strong" : "positive"}
                  />
                  <QuickFactPill
                    text={`Sales: ${pipelineStageLabel}`}
                    tone="positive"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <QuickFactPill text={`Opening: ${openingWindowSummary}`} tone="neutral" />
                  {allPeople.length > 0 && (
                    <QuickFactPill
                      text={`${contactSummary}`}
                      tone={verifiedContactCount > 0 ? "positive" : "warn"}
                    />
                  )}
                </div>

                {(topSignalHints.length > 0 || positiveHighlights.length > 0) && (
                  <div className="flex flex-wrap gap-1.5">
                    {topSignalHints.map((hint, index) => (
                      <QuickFactPill
                        key={`${hint}-${index}`}
                        text={hint}
                        tone={hint.startsWith("Strong") ? "strong" : "warn"}
                      />
                    ))}
                    {positiveHighlights.map((hint, index) => (
                      <QuickFactPill
                        key={`${hint}-${index}`}
                        text={hint}
                        tone="positive"
                      />
                    ))}
                  </div>
                )}
              </div>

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
                    <ExpandableAnalysis key={`analysis-${restaurant.id}`} reasoning={restaurant.reasoning} />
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
                      <ExpandableAnalysis key={`cub-${restaurant.id}`} reasoning={cubEntitlement.short_description} />
                    </div>
                  )}
                </div>
              )}

              {/* ABC License Section */}
              {abcLicenses.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2 text-amber-700 font-medium text-sm">
                    <Gavel className="w-4 h-4" />
                    ABC License
                    <span className="text-[10px] font-normal text-amber-600">
                      ({abcLicenses.length})
                    </span>
                  </div>

                  {abcLicenses.slice(0, 3).map((lic: any, idx: number) => {
                    const licenseNum = lic.license_number || lic.license_no || lic.number;
                    const licenseType = lic.type || lic.license_type;
                    const licenseStatus = lic.status || lic.license_status;
                    const filedDate = lic.filed_date || lic.file_date || lic.filing_date;
                    const decisionDate = lic.status_date || lic.decision_date;
                    const issueDate = lic.issue_date || lic.issued_date;

                    return (
                      <div key={idx} className={idx > 0 ? "pt-2 border-t border-amber-100" : ""}>
                        {/* License Number + Status */}
                        <div className="flex items-start gap-2 text-sm">
                          <span className="text-gray-500 min-w-[100px]">License:</span>
                          <div className="flex-1 flex items-center gap-2 flex-wrap">
                            {licenseNum && (
                              <span className="text-gray-900 font-medium font-mono text-xs">
                                {licenseNum}
                              </span>
                            )}
                            {licenseStatus && (
                              <span className={cn(
                                "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                                licenseStatus.toLowerCase().includes("active")
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : licenseStatus.toLowerCase().includes("pending")
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-gray-100 text-gray-700 border-gray-200",
                              )}>
                                {licenseStatus}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* License Type */}
                        {licenseType && (
                          <div className="flex items-start gap-2 text-xs">
                            <span className="text-gray-500 min-w-[100px]">Type:</span>
                            <span className="text-gray-700">{licenseType}</span>
                          </div>
                        )}

                        {/* Filed Date */}
                        {filedDate && (
                          <div className="flex items-start gap-2 text-xs">
                            <span className="text-gray-500 min-w-[100px]">Filed:</span>
                            <span className="text-gray-700">{formatDate(filedDate)}</span>
                          </div>
                        )}

                        {/* Decision / Status Date */}
                        {decisionDate && (
                          <div className="flex items-start gap-2 text-xs">
                            <span className="text-gray-500 min-w-[100px]">Decision:</span>
                            <span className="text-gray-700">{formatDate(decisionDate)}</span>
                          </div>
                        )}

                        {/* Issue Date (fallback if no filed/decision) */}
                        {issueDate && !filedDate && !decisionDate && (
                          <div className="flex items-start gap-2 text-xs">
                            <span className="text-gray-500 min-w-[100px]">Issued:</span>
                            <span className="text-gray-700">{formatDate(issueDate)}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Building Permits Section */}
              {buildingPermits.length > 0 && (
                <div className="bg-sky-50 border border-sky-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2 text-sky-700 font-medium text-sm">
                    <FileText className="w-4 h-4" />
                    Building Permits
                    <span className="text-[10px] font-normal text-sky-600">
                      ({buildingPermits.length})
                    </span>
                  </div>

                  {buildingPermits.slice(0, 5).map((p: any, idx: number) => {
                    const permitNum = p.permit_number || p.number || "Permit";
                    const status = p.permit_status || p.status || p.status_desc;
                    const permitType = p.type || p.permit_type;
                    const workDesc = p.work_description || p.description || p.work_desc;
                    const issueDate = p.permit_issue_date || p.issue_date || p.date || p.issued_at || p.issueDate;
                    const valuation = p.valuation;

                    return (
                      <div key={idx} className={idx > 0 ? "pt-2 border-t border-sky-100" : ""}>
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span className="text-gray-900 font-medium font-mono">
                            {permitNum}
                          </span>
                          {status && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border bg-sky-50 text-sky-700 border-sky-200">
                              {status}
                            </span>
                          )}
                          {permitType && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium border bg-gray-100 text-gray-600 border-gray-200">
                              {permitType}
                            </span>
                          )}
                          {issueDate && (
                            <span className="text-gray-400">{formatDate(issueDate)}</span>
                          )}
                          {valuation != null && valuation > 0 && (
                            <span className="text-gray-400">${Number(valuation).toLocaleString()}</span>
                          )}
                        </div>
                        {workDesc && (
                          <p className="text-[11px] text-gray-600 mt-0.5 line-clamp-2" title={workDesc}>{workDesc}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Business License Section */}
              {evidence?.business_license && (
                <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2 text-teal-700 font-medium text-sm">
                    <FileText className="w-4 h-4" />
                    Business License
                  </div>

                  {/* License Number + Status */}
                  <div className="flex items-start gap-2 text-sm">
                    <span className="text-gray-500 min-w-[100px]">License:</span>
                    <div className="flex-1 flex items-center gap-2 flex-wrap">
                      {evidence.business_license.license_number && (
                        <span className="text-gray-900 font-medium font-mono text-xs">
                          {evidence.business_license.license_number}
                        </span>
                      )}
                      {evidence.business_license.status && (
                        <span className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border",
                          evidence.business_license.status.toLowerCase().includes("active") || evidence.business_license.status.toLowerCase().includes("issued")
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : evidence.business_license.status.toLowerCase().includes("intake") || evidence.business_license.status.toLowerCase().includes("pending")
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-gray-100 text-gray-700 border-gray-200",
                        )}>
                          {evidence.business_license.status}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Alcohol */}
                  {evidence.business_license.has_alcohol !== undefined && (
                    <div className="flex items-start gap-2 text-xs">
                      <span className="text-gray-500 min-w-[100px]">Alcohol:</span>
                      <span className={evidence.business_license.has_alcohol ? "text-purple-700 font-medium" : "text-gray-500"}>
                        {evidence.business_license.has_alcohol ? "Yes" : "No"}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Address Block */}
              {homeBasedBusiness ? (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-orange-800">
                        Mobile / Home-Based Business
                      </p>
                      {restaurant.city && (
                        <p className="text-sm text-orange-700">
                          Serves {restaurant.city} area
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : restaurant.address ? (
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
                      const phoneDisplay = formatPhoneForDisplay(phoneStr) || phoneStr;
                      const phoneHref = formatPhoneForTel(phoneStr) || phoneStr;
                      return (
                        <div key={idx} className="flex items-center gap-2">
                          <a
                            href={`tel:${phoneHref}`}
                            className="text-blue-600 hover:underline"
                          >
                            {phoneDisplay}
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

              {restaurantEmails.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-gray-500 min-w-[80px]">Emails:</span>
                  <div className="flex-1">
                    <RestaurantEmails
                      value={restaurant.emails}
                      className="space-y-1"
                    />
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

          {/* Lead Analysis Section */}
          {leadAnalysis && (
            <div className="space-y-2">
              <SectionHeader
                title="Lead Analysis"
                icon={FileText}
                section="leadAnalysis"
                isOpen={expandedSections.leadAnalysis}
                preview={
                  <div className="flex flex-wrap gap-1.5">
                    {leadAnalysisPreviewTags.length > 0 ? (
                      leadAnalysisPreviewTags.map((tag, index) => (
                        <SectionPreviewTag
                          key={`${tag}-${index}`}
                          text={tag}
                          className={sectionThemes.leadAnalysis.tagBg}
                        />
                      ))
                    ) : (
                      <SectionPreviewTag
                        text="Analysis available"
                        className={sectionThemes.leadAnalysis.tagBg}
                      />
                    )}
                  </div>
                }
              />
              {expandedSections.leadAnalysis && (
                <div className="pl-2 space-y-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {leadAnalysis.establishment_type_label && (
                      <Badge variant="outline" className="text-xs bg-slate-50 text-slate-700 border-slate-200">
                        {leadAnalysis.establishment_type_label}
                      </Badge>
                    )}
                    {leadAnalysis.development_stage && (
                      <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                        {formatSnakeCaseLabel(leadAnalysis.development_stage)}
                      </Badge>
                    )}
                    {leadAnalysis.scale_scope_label && (
                      <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200">
                        {leadAnalysis.scale_scope_label}
                      </Badge>
                    )}
                    {leadAnalysis.investment_level && (
                      <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                        {formatSnakeCaseLabel(leadAnalysis.investment_level)} investment
                      </Badge>
                    )}
                    {leadAnalysis.operator_experience && (
                      <Badge variant="outline" className="text-xs bg-violet-50 text-violet-700 border-violet-200">
                        {formatSnakeCaseLabel(leadAnalysis.operator_experience)} operator
                      </Badge>
                    )}
                  </div>

                  {leadAnalysis.alcohol_detail && (
                    <p className="text-xs text-gray-700">
                      <span className="font-medium text-gray-800">Alcohol:</span> {leadAnalysis.alcohol_detail}
                    </p>
                  )}

                  {leadAnalysis.brief && (
                    <p className="text-sm text-gray-700">{leadAnalysis.brief}</p>
                  )}

                  {leadEntitlementCases.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-gray-600">Entitlement Cases</p>
                      {leadEntitlementCases.map((item, idx: number) => (
                        <div key={`${item.case_type || "case"}-${idx}`} className="rounded-lg border border-gray-200 bg-gray-50 p-2">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1">
                            <Badge variant="outline" className="text-[11px] h-5 bg-white">
                              {item.case_type || "Case"}
                            </Badge>
                            {item.status && (
                              <Badge variant="outline" className="text-[11px] h-5 bg-white">
                                {formatSnakeCaseLabel(item.status)}
                              </Badge>
                            )}
                          </div>
                          {item.interpretation && (
                            <p className="text-xs text-gray-700">{item.interpretation}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {leadNotableFlags.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-gray-600">Notable Flags</p>
                      <ul className="space-y-1.5">
                        {leadNotableFlags.map((flag: string, idx: number) => {
                          const text = flag.includes("_")
                            ? formatSnakeCaseLabel(flag) || flag
                            : flag;
                          return (
                            <li
                              key={`${flag}-${idx}`}
                              className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5"
                            >
                              <p className="text-xs leading-5 text-amber-900 break-words">
                                {text}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Industry Opportunities Section */}
          {industryOpportunities && (
            <div className="space-y-2">
              <SectionHeader
                title="Industry Opportunities"
                icon={Gavel}
                section="industryOpportunities"
                isOpen={expandedSections.industryOpportunities}
                preview={
                  <div className="flex flex-wrap gap-1.5">
                    {industryPreviewTags.length > 0 ? (
                      industryPreviewTags.map((tag, index) => (
                        <SectionPreviewTag
                          key={`${tag}-${index}`}
                          text={tag}
                          className={sectionThemes.industryOpportunities.tagBg}
                        />
                      ))
                    ) : (
                      <SectionPreviewTag
                        text="Opportunities loading"
                        className={sectionThemes.industryOpportunities.tagBg}
                      />
                    )}
                  </div>
                }
              />
              {expandedSections.industryOpportunities && (
                <div className="pl-2 space-y-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                      {Number(industryOpportunities.total_strong ?? 0)} strong
                    </Badge>
                    <Badge variant="outline" className="text-xs bg-amber-50 text-amber-700 border-amber-200">
                      {Number(industryOpportunities.total_moderate ?? 0)} moderate
                    </Badge>
                  </div>

                  {industryOpportunities.lead_summary && (
                    <p className="text-sm text-gray-700">{industryOpportunities.lead_summary}</p>
                  )}

                  {opportunities.length > 0 ? (
                    <div className="space-y-1.5">
                      {opportunities.map((opp, idx: number) => (
                        <div key={`${opp.industry || "opp"}-${idx}`} className="rounded-lg border border-gray-200 bg-gray-50 p-2.5">
                          <div className="mb-1 flex items-start justify-between gap-2">
                            <p className="min-w-0 flex-1 pr-1 text-sm font-medium leading-tight text-gray-900">
                              {opp.industry_label || formatSnakeCaseLabel(opp.industry) || "Opportunity"}
                            </p>
                            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                              <Badge
                                variant="outline"
                                className={cn("text-[11px] h-5", getOpportunityStrengthClass(opp.signal_strength))}
                              >
                                {formatSnakeCaseLabel(opp.signal_strength) || "Moderate"}
                              </Badge>
                              <Badge
                                variant="outline"
                                className={cn("text-[11px] h-5", getOpportunityTimingClass(opp.timing))}
                              >
                                {opp.timing_label || formatSnakeCaseLabel(opp.timing) || "Timing unknown"}
                              </Badge>
                            </div>
                          </div>
                          {opp.reason && (
                            <p className="break-words text-xs leading-5 text-gray-700">
                              {opp.reason}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500">No moderate or strong opportunities returned.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Contacts Section - only show if there are contacts */}
          {allPeople.length > 0 && (
            <div className="space-y-2">
              <SectionHeader
                title={`Contacts (${allPeople.length})`}
                icon={Users}
                section="contacts"
                isOpen={expandedSections.contacts}
                preview={
                  <div className="flex flex-wrap gap-1.5">
                    <SectionPreviewTag
                      text={contactSummary}
                      className={sectionThemes.contacts.tagBg}
                    />
                    {contactPreviewNames.map((name, index) => (
                      <SectionPreviewTag
                        key={`${name}-${index}`}
                        text={name}
                        className={sectionThemes.contacts.tagBg}
                      />
                    ))}
                  </div>
                }
              />
              {expandedSections.contacts && (
                <div className="space-y-1.5">
                  {allPeople.slice(0, 6).map((person, idx) => {
                    // Merge any local overrides from enrichment lookups.
                    const overrides = contactOverrides.get(idx);
                    const mergedPerson = overrides ? { ...person, ...overrides } : person;
                    const primaryPhone = getPrimaryPhone(mergedPerson);
                    const phoneDisplay = formatPhoneForDisplay(primaryPhone);
                    const phoneHref = formatPhoneForTel(primaryPhone);
                    const primaryEmail = getPrimaryEmail(mergedPerson);
                    const topScored = mergedPerson.scored_phones?.[0];
                    const pdl = mergedPerson.pdl_enrichment || null;
                    const confidence =
                      typeof pdl?.confidence === "number"
                        ? pdl.confidence
                        : topScored?.confidence;
                    const confidencePercent =
                      confidence !== undefined ? Math.round(confidence * 100) : null;
                    const isLoading = searchingContacts.has(idx);
                    const confidenceLabel = getConfidenceLabel(confidence);
                    const lastEnrichedAt = mergedPerson.pdl_lookup_at
                      ? formatDate(mergedPerson.pdl_lookup_at)
                      : null;
                    const primaryPhoneKey = primaryPhone
                      ? primaryPhone.replace(/\D/g, "")
                      : "";
                    const additionalPhones = (mergedPerson.pdl_phones || [])
                      .map((entry) => entry?.number?.trim() || "")
                      .filter((value) => Boolean(value))
                      .filter(
                        (value, valueIndex, arr) =>
                          arr.findIndex(
                            (candidate) =>
                              candidate.replace(/\D/g, "") === value.replace(/\D/g, "")
                          ) === valueIndex
                      )
                      .filter(
                        (value) =>
                          !primaryPhoneKey ||
                          value.replace(/\D/g, "") !== primaryPhoneKey
                      )
                      .slice(0, 2);
                    const additionalEmails = (mergedPerson.pdl_emails || [])
                      .map((email) => email?.trim() || "")
                      .filter((email) => Boolean(email))
                      .filter(
                        (email, emailIndex, arr) =>
                          arr.findIndex(
                            (candidate) =>
                              candidate.toLowerCase() === email.toLowerCase()
                          ) === emailIndex
                      )
                      .filter(
                        (email) =>
                          !primaryEmail ||
                          email.toLowerCase() !== primaryEmail.toLowerCase()
                      )
                      .slice(0, 2);
                    const hasDirectContact = Boolean(phoneDisplay || primaryEmail);
                    const hasAdditionalContact =
                      additionalPhones.length > 0 || additionalEmails.length > 0;
                    const hasConfidenceValue =
                      confidencePercent !== null &&
                      (confidencePercent > 0 || hasDirectContact || hasAdditionalContact);
                    const statusText = isLoading
                      ? "Finding contact details..."
                      : hasDirectContact
                      ? "Direct contact available"
                      : pdl?.availability_only
                      ? "Possible match found, but no direct phone/email."
                      : mergedPerson.pdl_lookup_at
                      ? "No direct contact details found."
                      : "Not enriched yet.";

                    return (
                      <div
                        key={idx}
                        className="rounded-lg border border-gray-200 bg-white px-2.5 py-2.5"
                      >
                        <div className="flex items-start gap-2.5">
                          {/* Avatar */}
                          <div className={cn(
                            "mt-0.5 h-8 w-8 flex-shrink-0 rounded-full text-xs font-semibold text-white flex items-center justify-center",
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
                              <button
                                onClick={() => handleContactEnrichment(idx)}
                                disabled={isLoading || !!lookupLimitReached}
                                className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-all hover:from-blue-100 hover:to-indigo-100 disabled:opacity-50"
                                title={
                                  lookupLimitReached
                                    ? "Phone lookup limit reached"
                                    : "Find phone and email"
                                }
                              >
                                {isLoading ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <>
                                    <Phone className="h-3 w-3" />
                                    <Mail className="h-3 w-3" />
                                  </>
                                )}
                                {isLoading ? "Enriching..." : "Enrich"}
                              </button>
                            </div>
                            <div className="text-[11px] text-gray-500 truncate mt-0.5">
                              {normalizePersonRole(mergedPerson).join(", ")}
                              {mergedPerson.address && ` · ${mergedPerson.address}`}
                            </div>

                            <div className="mt-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1.5">
                              <div className="grid grid-cols-[70px_1fr] gap-x-2 gap-y-1 text-[11px]">
                                <span className="text-gray-500">Phone</span>
                                <div className="min-w-0">
                                  {isLoading ? (
                                    <div className="h-3.5 w-32 animate-pulse rounded bg-gray-200" />
                                  ) : phoneDisplay && phoneHref ? (
                                    <a
                                      href={`tel:${phoneHref}`}
                                      className="font-medium text-blue-700 hover:underline"
                                      title={`Call ${phoneDisplay}`}
                                    >
                                      {phoneDisplay}
                                    </a>
                                  ) : mergedPerson.pdl_lookup_at ? (
                                    <span className="text-gray-500 italic">No phone found</span>
                                  ) : (
                                    <span className="text-gray-400">&mdash;</span>
                                  )}
                                </div>

                                <span className="text-gray-500">Email</span>
                                <div className="min-w-0">
                                  {isLoading ? (
                                    <div className="h-3.5 w-40 animate-pulse rounded bg-gray-200" />
                                  ) : primaryEmail ? (
                                    <a
                                      href={`mailto:${primaryEmail}`}
                                      className="truncate text-blue-700 hover:underline"
                                    >
                                      {primaryEmail}
                                    </a>
                                  ) : mergedPerson.pdl_lookup_at ? (
                                    <span className="text-gray-500 italic">No email found</span>
                                  ) : (
                                    <span className="text-gray-400">&mdash;</span>
                                  )}
                                </div>

                                <span className="text-gray-500">Confidence</span>
                                <div className="min-w-0">
                                  {isLoading ? (
                                    <div className="h-3.5 w-24 animate-pulse rounded bg-gray-200" />
                                  ) : (
                                    <span
                                      className={cn(
                                        "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                        hasConfidenceValue
                                          ? getConfidenceClasses(confidence || 0)
                                          : "border-gray-200 bg-white text-gray-500"
                                      )}
                                    >
                                      {hasConfidenceValue
                                        ? `${confidencePercent}% ${confidenceLabel}`
                                        : mergedPerson.pdl_lookup_at
                                        ? "Pending"
                                        : "Pending"}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {hasAdditionalContact && !isLoading && (
                                <div className="mt-1.5 space-y-1 border-t border-gray-200 pt-1.5 text-[11px] text-gray-600">
                                  {additionalPhones.length > 0 && (
                                    <div className="truncate">
                                      More phones:{" "}
                                      {additionalPhones.map((phone, phoneIndex) => {
                                        const display = formatPhoneForDisplay(phone) || phone;
                                        const href = formatPhoneForTel(phone) || phone;
                                        return (
                                          <span key={`${phone}-${phoneIndex}`}>
                                            {phoneIndex > 0 ? ", " : ""}
                                            <a
                                              href={`tel:${href}`}
                                              className="text-blue-600 hover:underline"
                                            >
                                              {display}
                                            </a>
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                  {additionalEmails.length > 0 && (
                                    <div className="truncate">
                                      More emails:{" "}
                                      {additionalEmails.map((email, emailIndex) => (
                                        <span key={`${email}-${emailIndex}`}>
                                          {emailIndex > 0 ? ", " : ""}
                                          <a
                                            href={`mailto:${email}`}
                                            className="text-blue-600 hover:underline"
                                          >
                                            {email}
                                          </a>
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {searchErrors.has(idx) ? (
                              <p className="mt-1 text-[11px] text-red-600">
                                {searchErrors.get(idx)}
                              </p>
                            ) : (
                              <p className="mt-1 text-[11px] text-gray-500">
                                {statusText}
                                {lastEnrichedAt ? ` \u2022 Updated ${lastEnrichedAt}` : ""}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {allPeople.length > 6 && (
                    <p className="text-[11px] text-gray-400 text-center">
                      +{allPeople.length - 6} more
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Web Presence Section */}
          <div className="space-y-2">
            <SectionHeader
              title="Web Presence"
              icon={Globe}
              section="webPresence"
              isOpen={expandedSections.webPresence}
              preview={
                <div className="flex flex-wrap gap-1.5">
                  {webPresencePreviewTags.length > 0 ? (
                    webPresencePreviewTags.map((tag, index) => (
                      <SectionPreviewTag
                        key={`${tag}-${index}`}
                        text={tag}
                        className={sectionThemes.webPresence.tagBg}
                      />
                    ))
                  ) : (
                    <SectionPreviewTag
                      text="No public presence yet"
                      className={sectionThemes.webPresence.tagBg}
                    />
                  )}
                </div>
              }
            />
            {expandedSections.webPresence && (
              <WebPresenceSection evidence={restaurant.evidence} />
            )}
          </div>

          {/* Web Research Section */}
          {hasWebResearch && (
            <div className="space-y-2">
              <SectionHeader
                title="Web Research"
                icon={Search}
                section="webResearch"
                isOpen={expandedSections.webResearch}
                preview={
                  <div className="flex flex-wrap gap-1.5">
                    {webResearchPreviewTags.length > 0 ? (
                      webResearchPreviewTags.map((tag, index) => (
                        <SectionPreviewTag
                          key={`${tag}-${index}`}
                          text={tag}
                          className={sectionThemes.webResearch.tagBg}
                        />
                      ))
                    ) : (
                      <SectionPreviewTag
                        text="No research yet"
                        className={sectionThemes.webResearch.tagBg}
                      />
                    )}
                  </div>
                }
              />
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

          {/* Signals Dashboard Section - only show if there are present signals */}
          {signalsForDashboard.length > 0 && (
            <div className="space-y-2">
              <SectionHeader
                title="Signals"
                icon={MapPin}
                section="signals"
                isOpen={expandedSections.signals}
                preview={
                  <div className="flex flex-wrap gap-1.5">
                    <SectionPreviewTag
                      text={`${signalsForDashboard.length} strong signals`}
                      className={sectionThemes.signals.tagBg}
                    />
                    {signalPreviewTags.slice(0, 2).map((tag, index) => (
                      <SectionPreviewTag
                        key={`${tag}-${index}`}
                        text={tag}
                        className={sectionThemes.signals.tagBg}
                      />
                    ))}
                  </div>
                }
              />
              {expandedSections.signals && (
                <div className="pl-2">
                  <SignalsDashboard signals={signalsForDashboard} />
                </div>
              )}
            </div>
          )}

          {/* Timeline Section */}
          <div className="space-y-2">
            <SectionHeader
              title="Timeline"
              icon={FileText}
              section="timeline"
              isOpen={expandedSections.timeline}
              preview={
                <div className="flex flex-wrap gap-1.5">
                  {timelineHighlightItems.length > 0 ? (
                    timelineHighlightItems.slice(0, 3).map((tag, index) => (
                      <SectionPreviewTag
                        key={`${tag}-${index}`}
                        text={tag}
                        className={sectionThemes.timeline.tagBg}
                      />
                    ))
                  ) : (
                    <SectionPreviewTag
                      text="Timeline milestones available"
                      className={sectionThemes.timeline.tagBg}
                    />
                  )}
                </div>
              }
            />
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
