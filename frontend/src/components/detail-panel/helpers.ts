import type { ContactRoleContext } from "@/lib/contact-presentation";
import type { ContactSource } from "@/lib/contact-attribution";
import type { RestaurantPhoneNumber, RestaurantEmail } from "@/lib/restaurant-contacts";
import { articleHostFromUrl, faviconUrlForHost } from "@/lib/article-source";
import {
  type PersonRoleEvidence,
  collectNormalizedPersonContacts,
  normalizePersonContact,
} from "@/lib/person-contacts";
import { isPipelineSourceSlug } from "@/lib/restaurant-contacts";
import type { ContactRoleClass } from "@/lib/contact-roles";
import type {
  ContactMatchProvenance,
  UnverifiedPossibleMatch,
} from "@/lib/people-search-match";

export interface Person extends ContactRoleContext {
  role_evidence?: PersonRoleEvidence[];
  name: string;
  attribution_sources?: ContactSource[];
  phone_numbers?: RestaurantPhoneNumber[];
  emails?: RestaurantEmail[];
  roles?: string[];
  role?: string;
  address?: string;
  phone?: string | null;
  email?: string | null;
  phone_type?: string | null;
  carrier?: string | null;
  carrier_type?: string | null;
  sources?: string[];
  confidence?: number;
  retrieved_at?: string | null;
  verification_grade?: "A" | "B" | "C" | "D" | "F" | null;
  provider_agreement?: "unanimous" | "partial" | "conflicting" | "single_source";
  contact_sources?: string[];
  source_url?: string | null;
  source_title?: string | null;
  source_type?: string | null;
  verification_status?: string | null;
  contact_type?: string | null;
  contact_name_quality?: "person" | "organization" | "unknown_person";
  entity_type?: "organization" | "person";
  raw_name?: string | null;
  normalization_warnings?: string[];
  contact_match?: ContactMatchProvenance;
  unverified_possible_match?: UnverifiedPossibleMatch;
  is_outreach_contact?: boolean;
  /** Backend role label (contact_roles.label_lead_contacts); absent on older rows. */
  role_class?: ContactRoleClass;
  role_confidence?: number;
  role_basis?: string;
  role_filled?: string[];
  provenance?: Record<string, unknown>;
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "N/A";
  try {
    const parsed = new Date(dateStr);
    // Epoch/near-epoch means a zero or malformed timestamp upstream, not a
    // real event date — rendering "Jan 1, 1970" misleads (audit 2026-08-08:
    // 5 leads showed epoch dates).
    if (Number.isNaN(parsed.getTime()) || parsed.getUTCFullYear() < 2000) {
      return "N/A";
    }
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return "N/A";
  }
}

export function formatMonthYear(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return null;
  }
}

export function formatPhoneForDisplay(
  phone: string | null | undefined
): string | null {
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

export function formatPhoneForTel(
  phone: string | null | undefined
): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return digits.length > 0 ? digits : phone;
}

export function getPrimaryEmail(person: Person): string | null {
  if (typeof person.email !== "string") return null;
  const email = person.email.trim();
  if (!email) return null;
  // Street mailing lines must never render in the Email slot.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (/\b(blvd|boulevard|avenue|street|suite|ste\.|road|drive|lane|way)\b/i.test(email)) {
    return null;
  }
  return email;
}

export function getPrimaryPhone(person: Person): string | null {
  if (typeof person.phone === "string") return person.phone.trim() || null;
  return null;
}

function displayPersonRole(role: string): string | null {
  const trimmed = role.replace(/\s+/g, " ").trim();
  if (!trimmed) return null;
  if (isPipelineSourceSlug(trimmed)) return null;
  if (/^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(trimmed)) return null;
  return trimmed.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function normalizePersonRole(person: Person): string[] {
  const raw = [
    ...(Array.isArray(person.roles) ? person.roles : []),
    person.role,
  ].filter((role): role is string => typeof role === "string");
  const seen = new Set<string>();
  const roles: string[] = [];
  for (const role of raw) {
    const display = displayPersonRole(role);
    if (!display) continue;
    const key = display.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    roles.push(display);
  }
  return roles.length ? roles : ["Contact"];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getConfidenceClasses(confidence: number): string {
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

export function getConfidenceLabel(
  confidence: number | null | undefined,
  verificationGrade?: "A" | "B" | "C" | "D" | "F" | null
): string {
  if (verificationGrade === "A" || verificationGrade === "B") return "Verified";
  if (typeof confidence !== "number") return "—";
  if (confidence >= 0.75) return "High";
  if (confidence >= 0.55) return "Medium";
  return "—";
}

export function getVerificationClasses(
  grade: "A" | "B" | "C" | "D" | "F" | null | undefined
): string | null {
  if (!grade) return null;
  if (grade === "A" || grade === "B")
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (grade === "C") return "bg-blue-50 text-blue-700 border-blue-200";
  if (grade === "D") return "bg-amber-50 text-amber-700 border-amber-200";
  if (grade === "F") return "bg-red-50 text-red-700 border-red-200";
  return null;
}

export type ProviderStatus = "pending" | "checking" | "found" | "not_found" | "error";

export interface ProviderIndicator {
  id: string;
  label: string;
  status: ProviderStatus;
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

export function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return avatarColors[Math.abs(hash) % avatarColors.length];
}

export function formatSnakeCaseLabel(
  value: string | null | undefined
): string | null {
  if (!value) return null;
  const normalized = value.replace(/_/g, " ").trim();
  if (!normalized) return null;
  return normalized.replace(/\b\w/g, (m) => m.toUpperCase());
}

export function getDisplayName(restaurant: {
  restaurant_name?: string;
  dba_name?: string;
  business_entity_name?: string;
  llc_name?: string;
}): string {
  return (
    restaurant.restaurant_name ||
    restaurant.dba_name ||
    restaurant.business_entity_name ||
    restaurant.llc_name ||
    "Unknown Restaurant"
  );
}

export const CUB_CASE_TYPE_LABELS: Record<string, string> = {
  CUB: "Conditional Use Beverage",
  RBPA: "Restaurant Beverage Program",
  MPA: "Master Plan Approval",
  SPPC: "Specific Plan Compliance",
  OZA: "Office of Zoning Admin",
};

export function getCaseTypeLabel(caseType: string | undefined): string {
  if (!caseType) return "";
  return CUB_CASE_TYPE_LABELS[caseType.toUpperCase()] || caseType;
}

export function getCaseDeterminationStyle(
  determination: string | null | undefined
): { bg: string; text: string; border: string } {
  if (!determination)
    return {
      bg: "bg-gray-100",
      text: "text-gray-700",
      border: "border-gray-200",
    };
  const d = determination.toUpperCase();
  if (d === "AUTHORIZED" || d.includes("APPROVED")) {
    return {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-200",
    };
  }
  if (d === "PENDING") {
    return {
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200",
    };
  }
  if (d === "DENIED" || d.includes("DISAPPROVED")) {
    return {
      bg: "bg-red-50",
      text: "text-red-700",
      border: "border-red-200",
    };
  }
  return {
    bg: "bg-gray-100",
    text: "text-gray-700",
    border: "border-gray-200",
  };
}

export function getOpportunityStrengthClass(
  strength: string | null | undefined
): string {
  if ((strength || "").toLowerCase() === "strong") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
}

export function getOpportunityTimingClass(
  timing: string | null | undefined
): string {
  const value = (timing || "").toLowerCase();
  if (value === "in_window" || value === "ongoing") {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (value === "approaching") {
    return "bg-violet-50 text-violet-700 border-violet-200";
  }
  return "bg-slate-50 text-slate-700 border-slate-200";
}

export function getSourceIconAndDomain(
  url: string
): { icon: string | null; domain: string } {
  try {
    const hostname = articleHostFromUrl(url) || new URL(url).hostname.replace("www.", "");
    const iconMap: Record<string, string> = {
      "facebook.com": "/icons/facebook.png",
      "instagram.com": "/icons/Instagram_icon.webp",
      "yelp.com": "/icons/yelp_icon.svg",
      "google.com": "/icons/google.webp",
      "maps.google.com": "/icons/google-maps.png",
      "eater.com": "/icons/eater.svg",
      "theinfatuation.com": "/icons/infatuation.png",
      "whatnow.com": "/icons/whatnow.png",
    };

    const matchedKey = Object.keys(iconMap).find((key) =>
      hostname.includes(key.replace(".com", ""))
    );
    return {
      icon: matchedKey ? iconMap[matchedKey] : faviconUrlForHost(hostname),
      domain: hostname,
    };
  } catch {
    return { icon: null, domain: url };
  }
}

function toStringOrNull(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    // Handle phone objects {notes, number, source, person_name}
    if ("number" in value && (value as any).number) return String((value as any).number);
    // Handle email objects {address, source, person_name, notes}
    if ("address" in value && (value as any).address) return String((value as any).address);
  }
  return null;
}

// Normalize any raw person to Person interface.
// Some legacy/hard-locked rows nest contact data under `contact_info` instead
// of flattening to top-level email/phone/address. Fall back to that shape when
// the flat fields are absent so DetailPanelContacts renders email/phone.
export function toPerson(p: any, defaultRole?: string): Person {
  const normalized = normalizePersonContact(p, { defaultRole });
  if (normalized) return normalized;

  const ci =
    p && typeof p === "object" && p.contact_info && typeof p.contact_info === "object"
      ? p.contact_info
      : null;
  const ciPhone = ci
    ? ci.phone ?? (Array.isArray(ci.phones) ? ci.phones[0] : null)
    : null;
  return {
    name: typeof p.name === "string" ? p.name : String(p.name || "Unknown"),
    roles: Array.isArray(p.roles) ? p.roles : undefined,
    role: p.role || defaultRole,
    address:
      typeof p.address === "string"
        ? p.address
        : ci && typeof ci.address === "string"
        ? ci.address
        : undefined,
    phone: toStringOrNull(p.phone) ?? toStringOrNull(ciPhone),
    email: toStringOrNull(p.email) ?? (ci ? toStringOrNull(ci.email) : null),
    phone_type: typeof p.phone_type === "string" ? p.phone_type : null,
    carrier: typeof p.carrier === "string" ? p.carrier : null,
    carrier_type: typeof p.carrier_type === "string" ? p.carrier_type : null,
    sources: Array.isArray(p.sources) ? p.sources : undefined,
    confidence: typeof p.confidence === "number" ? p.confidence : undefined,
    retrieved_at: typeof p.retrieved_at === "string" ? p.retrieved_at : null,
  };
}

// Collect person contacts only. Phone-only records live in phone_numbers.
export function collectAllPeople(restaurant: any): Person[] {
  return collectNormalizedPersonContacts(restaurant);
}

/**
 * Whole-word status match used by the evidence StatusBadge.
 *
 * A substring test scores "Inactive" as positive because it contains
 * "active", which tells the customer a dead record is a good one. Portal
 * statuses reach the badge verbatim, so the match has to respect word
 * boundaries. Multi-word terms ("in review") match across the space.
 */
export function matchesStatusWord(status: string, term: string): boolean {
  const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`).test(status.toLowerCase());
}
