export interface Person {
  name: string;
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
}

export function formatDate(dateStr: string | null | undefined): string {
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

export function formatMonthYear(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      year: "numeric",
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
  return person.email?.trim() || null;
}

export function getPrimaryPhone(person: Person): string | null {
  return person.phone?.trim() || null;
}

export function normalizePersonRole(person: Person): string[] {
  if (person.roles && person.roles.length > 0) {
    return person.roles;
  }
  if (person.role) {
    return [person.role];
  }
  return ["Contact"];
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
  confidence: number | null | undefined
): string {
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
    const hostname = new URL(url).hostname.replace("www.", "");
    const iconMap: Record<string, string> = {
      "facebook.com": "/icons/facebook.png",
      "instagram.com": "/icons/Instagram_icon.png",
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
      icon: matchedKey ? iconMap[matchedKey] : null,
      domain: hostname,
    };
  } catch {
    return { icon: null, domain: url };
  }
}

// Normalize any raw person to Person interface
export function toPerson(p: any, defaultRole?: string): Person {
  return {
    name: p.name,
    roles: Array.isArray(p.roles) ? p.roles : undefined,
    role: p.role || defaultRole,
    address: p.address,
    phone: p.phone ?? null,
    email: p.email ?? null,
    phone_type: p.phone_type ?? null,
    carrier: p.carrier ?? null,
    carrier_type: p.carrier_type ?? null,
    sources: Array.isArray(p.sources) ? p.sources : undefined,
    confidence: typeof p.confidence === "number" ? p.confidence : undefined,
    retrieved_at: p.retrieved_at ?? null,
  };
}

// Collect all people from various sources on a restaurant
export function collectAllPeople(restaurant: any): Person[] {
  const allPeople: Person[] = [];
  const evidence = restaurant.evidence as any;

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

  return allPeople;
}
