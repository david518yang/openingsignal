import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase-server";
import { hasActiveSubscriptionStatus } from "@/lib/onboarding-routing";
import {
  hasCurrentPlanAccess,
  hasPlanExpired,
  hasUnlimitedEnrichmentTier,
} from "@/lib/plan-access";
import { contactEnrichmentRefusal, getContactEnrichmentEligibility } from "@/lib/contact-enrichment-eligibility";
import {
  collectNormalizedPersonContacts,
  safeJsonArray,
} from "@/lib/person-contacts";
import {
  callPeopleDataLabsEnrichment,
  callPeopleDataLabsIdentify,
  validatePhoneWithTrestle,
  verifyWithTrestleRealContact,
  trestleGradeConfidenceAdjustment,
  type PDLEnrichmentResult,
  type PDLEnrichmentSummary,
  type TrestleContactGrade,
} from "./providers";
import {
  assessPeopleSearchMatch,
  parseSearchbugPeople,
  type ContactMatchProvenance,
  type LeadIdentityContext,
  type PeopleSearchCandidate,
  type PeopleSearchMatchAssessment,
  type UnverifiedPossibleMatch,
  readContactMatchProvenance,
  readUnverifiedPossibleMatch,
  readSearchbugError,
  parsePersonNameForSearch,
} from "@/lib/people-search-match";
import type { SavedContactPhone } from "@/lib/contact-enrichment-access";

type JsonRecord = Record<string, unknown>;

type ProviderName = "pdl" | "searchbug" | "trestle";

interface SearchbugPhone {
  number: string;
  type: string;
  carrier_type: string;
  carrier: string;
  is_subject_phone: boolean;
  /** Last date SearchBug saw the number with this person, YYYY-MM-DD. */
  last_seen?: string | null;
}

interface SearchbugResult {
  phones: SearchbugPhone[];
  emails: string[];
  /** Every person SearchBug returned (raw) and their parsed identity fields. */
  people: JsonRecord[];
  candidates: PeopleSearchCandidate[];
  attempt: {
    strategy: string;
    endpoint: string;
    request_payload: Record<string, unknown>;
    response_status: number | null;
    provider_status: string;
    matched: boolean;
    likelihood: number | null;
    matched_fields: string[];
    latency_ms: number;
    error: string | null;
  };
}

type EnrichmentAccessTier = "basic" | "pro" | "max" | "trial" | "team" | "admin" | "free" | null;

type EnrichmentAccessProfile = {
  tier?: string | null;
  team_id?: string | null;
  subscription_status?: string | null;
  enrichment_tier?: string | null;
  subscription_cancel_at?: string | null;
} | null;

const ADMIN_LOOKUP_LIMIT = Number.MAX_SAFE_INTEGER;

interface PriorContactAccess {
  exists: boolean;
  hasDirectContact: boolean;
  personName?: string;
}

function readName(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const name = (value as JsonRecord).name;

  return typeof name === "string" ? name.trim() : "";
}

export function normalizeNameForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function namesLikelyMatch(candidateName: string, inputName: string): boolean {
  const a = normalizeNameForMatch(candidateName);
  const b = normalizeNameForMatch(inputName);

  if (!a || !b) return false;

  if (a === b) return true;

  const minOverlapLength = 6;

  if (a.length >= minOverlapLength && b.length >= minOverlapLength) {
    if (a.includes(b) || b.includes(a)) return true;
  }

  const aTokens = a.split(" ").filter(Boolean);
  const bTokens = b.split(" ").filter(Boolean);

  if (aTokens.length >= 2 && bTokens.length >= 2) {
    const aFirst = aTokens[0];
    const aLast = aTokens[aTokens.length - 1];
    const bFirst = bTokens[0];
    const bLast = bTokens[bTokens.length - 1];

    if (
      aLast === bLast &&
      (aFirst === bFirst || aFirst[0] === bFirst[0] || bFirst[0] === aFirst[0])
    ) {
      return true;
    }
  }

  return false;
}

function extractRestaurantPhone(restaurant: JsonRecord): string | null {
  const phoneNumbers = Array.isArray(restaurant.phone_numbers)
    ? restaurant.phone_numbers
    : [];

  for (const entry of phoneNumbers) {
    if (typeof entry === "string" && entry.trim()) return entry.trim();

    const numberValue =
      entry && typeof entry === "object" ? (entry as JsonRecord).number : null;

    if (typeof numberValue === "string" && numberValue.trim()) {
      return numberValue.trim();
    }
  }

  return null;
}

function isMissingTableError(error: unknown, tableName: string): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code || "");
  const message = String((error as { message?: unknown }).message || "");

  return code === "42P01" || message.includes(`relation \"${tableName}\" does not exist`);
}

function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code || "");
  const message = String((error as { message?: unknown }).message || "");

  return (
    code === "42703" ||
    code === "PGRST204" ||
    (message.includes("column") && message.includes("does not exist")) ||
    (message.includes("Could not find") && message.includes("column"))
  );
}

function hasDirectContact(phone: unknown, email: unknown): boolean {
  return Boolean(
    (typeof phone === "string" && phone.trim()) ||
      (typeof email === "string" && email.trim())
  );
}

function buildUserContactAccessRow(params: {
  userId: string;
  restaurantId: string | number;
  personName: string;
  phone: string | null;
  email: string | null;
  phoneType: string | null;
  carrier: string | null;
  carrierType: string | null;
  sources: string[];
  confidence: number;
  retrievedAt: string;
  verificationGrade: TrestleContactGrade | null;
  providerAgreement: "unanimous" | "partial" | "conflicting" | "single_source" | null;
  unlockedAt?: string;
}): Record<string, unknown> {
  return {
    user_id: params.userId,
    restaurant_id: String(params.restaurantId),
    person_name: params.personName,
    phone: params.phone,
    email: params.email,
    phone_type: params.phoneType,
    carrier: params.carrier,
    carrier_type: params.carrierType,
    sources: params.sources,
    confidence: params.confidence,
    retrieved_at: params.retrievedAt,
    verification_grade:
      params.verificationGrade && params.verificationGrade !== "unknown"
        ? params.verificationGrade
        : null,
    provider_agreement: params.providerAgreement,
    has_direct_contact: hasDirectContact(params.phone, params.email),
    updated_at: new Date().toISOString(),
    ...(params.unlockedAt ? { unlocked_at: params.unlockedAt } : {}),
  };
}

type EnrichmentSchemaState = {
  uceHasPayloadColumns: boolean;
  hasContactEnrichmentApiCallsTable: boolean;
  hasApiCallsTable: boolean;
};

async function getPriorContactAccess(
  supabase: SupabaseClient,
  userId: string,
  restaurantId: string | number,
  personName: string,
  schemaState: EnrichmentSchemaState
): Promise<PriorContactAccess> {
  if (schemaState.uceHasPayloadColumns) {
    // Single query on (user_id, restaurant_id) covers both exact and fuzzy matches.
    const { data, error } = await supabase
      .from("user_contact_enrichments")
      .select("person_name, has_direct_contact, phone, email")
      .eq("user_id", userId)
      .eq("restaurant_id", String(restaurantId));

    if (!error) {
      const rows = (data || []) as Array<Record<string, unknown>>;
      const target = String(personName);
      const exact = rows.find((r) => String(r.person_name || "") === target);

      const match =
        exact ??
        rows.find((candidate) =>
          namesLikelyMatch(String(candidate.person_name || ""), target)
        );

      if (match) {
        return {
          exists: true,
          hasDirectContact: Boolean(
            match.has_direct_contact === true ||
              hasDirectContact(match.phone, match.email)
          ),
          personName: String(match.person_name || personName),
        };
      }

      return { exists: false, hasDirectContact: false };
    }

    if (!isMissingColumnError(error)) {
      return { exists: false, hasDirectContact: false };
    }

    schemaState.uceHasPayloadColumns = false;
  }

  const fallback = await supabase
    .from("user_contact_enrichments")
    .select("user_id")
    .eq("user_id", userId)
    .eq("restaurant_id", String(restaurantId))
    .eq("person_name", String(personName))
    .maybeSingle();

  return {
    exists: Boolean(fallback.data),
    // Before the payload columns existed, a row meant the contact was already
    // unlocked. Treat it as direct access so users are not charged twice.
    hasDirectContact: Boolean(fallback.data),
    personName: fallback.data ? String(personName) : undefined,
  };
}

async function upsertUserContactAccess(
  supabase: SupabaseClient,
  row: Record<string, unknown>,
  schemaState: EnrichmentSchemaState
) {
  if (schemaState.uceHasPayloadColumns) {
    const { error } = await supabase
      .from("user_contact_enrichments")
      .upsert(row, { onConflict: "user_id,restaurant_id,person_name" });

    if (!error) return;

    if (!isMissingColumnError(error)) {
      throw new Error(`Failed to record enrichment access: ${error.message}`);
    }

    schemaState.uceHasPayloadColumns = false;
  }

  const fallback = {
    user_id: row.user_id,
    restaurant_id: row.restaurant_id,
    person_name: row.person_name,
  };

  // The key-only row has nothing to update. DO NOTHING also needs no UPDATE
  // policy, which prod lacks: DO UPDATE threw an RLS error on every repeat.
  const { error: fallbackError } = await supabase
    .from("user_contact_enrichments")
    .upsert(fallback, {
      onConflict: "user_id,restaurant_id,person_name",
      ignoreDuplicates: true,
    });

  if (fallbackError) {
    throw new Error(`Failed to record enrichment access: ${fallbackError.message}`);
  }
}

function normalizeTier(value: unknown): EnrichmentAccessTier {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "max" ||
    normalized === "trial" ||
    normalized === "team" ||
    normalized === "admin" ||
    normalized === "free"
  ) {
    return normalized;
  }

  return null;
}

// Pro, Max and Team with a live subscription, team members, and admins.
// Same rule as the rest of the app (plan-access.ts); legacy "basic" and
// "trial" tiers keep access while their subscription is live.
function hasContactEnrichmentAccess(profile: EnrichmentAccessProfile): boolean {
  if (!profile) return false;

  if (hasCurrentPlanAccess(profile)) return true;
  const tier = normalizeTier(profile.tier);

  return (
    (tier === "basic" || tier === "trial") &&
    hasActiveSubscriptionStatus(profile.subscription_status) &&
    !hasPlanExpired(profile.subscription_cancel_at)
  );
}

const LEAD_SELECT =
  "people, phone_numbers, emails, restaurant_name, business_entity_name, address, city, state, zip_code, latitude, longitude";

type LeadRow = {
  people?: unknown;
  phone_numbers?: unknown;
  emails?: unknown;
  restaurant_name?: string | null;
  business_entity_name?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zip_code?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export type LeadKind = "food" | "retail";

export function readLeadKind(value: unknown): LeadKind | null {
  return value === "food" || value === "retail" ? value : null;
}

/**
 * The visible lead the user clicked. Food leads are in restaurants_prod (read
 * as the user); retail leads are in retail_leads_prod (read with the service
 * role, like the lead list). The client sends the kind it shows, because a few
 * ids exist in both tables with different people. Old clients send no kind:
 * food first, then retail.
 */
async function loadLead(
  supabase: SupabaseClient,
  createServiceClient: () => SupabaseClient,
  leadId: string,
  kind: LeadKind | null
): Promise<{ lead: LeadRow; kind: LeadKind } | null> {
  if (kind !== "retail") {
    const { data: food } = await supabase
      .from("restaurants_prod")
      // Only the fields this handler reads; the full row carries ~9 KB of analysis JSON.
      .select(LEAD_SELECT)
      .eq("id", leadId)
      .eq("display_eligible", true)
      .maybeSingle();

    if (food) return { lead: food as LeadRow, kind: "food" };

    if (kind === "food") return null;
  }

  const client = serviceClientOrNull(createServiceClient);

  if (!client) return null;

  const { data: retail } = await client
    .from("retail_leads_prod")
    .select(LEAD_SELECT)
    .eq("id", leadId)
    .eq("display_eligible", true)
    .maybeSingle();

  return retail ? { lead: retail as LeadRow, kind: "retail" } : null;
}

function getLookupLimitForTier(profile: EnrichmentAccessProfile): number {
  if (!profile) return 5;
  const tier = normalizeTier(profile.tier);

  if (tier === "admin" || hasUnlimitedEnrichmentTier(profile.enrichment_tier)) {
    return ADMIN_LOOKUP_LIMIT;
  }

  if (profile.team_id || tier === "team") return 15;

  if (tier === "max") return 30;

  if (tier === "pro" || tier === "basic" || tier === "trial") return 10;

  return 5;
}

function normalizeDigits(raw: string): string {
  return String(raw || "").replace(/\D/g, "");
}

function normalizePhoneE164(raw: string): string {
  const digits = normalizeDigits(raw);

  if (!digits) return "";

  if (digits.length === 10) return `+1${digits}`;

  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;

  return `+${digits}`;
}

function buildUnavailablePDLSummary(reason: string | null): PDLEnrichmentSummary {
  return {
    provider: "peopledatalabs",
    status: "not_found",
    attempted_strategies: [],
    selected_strategy: null,
    likelihood: null,
    matched_fields: [],
    confidence: 0,
    confidence_breakdown: {
      likelihood: 0,
      matched: 0,
      corroboration: 0,
      recency: 0,
      availability: 0,
    },
    strongest_signals: [],
    contact_presence: {
      mobile_phone: false,
      phone_numbers: false,
      emails: false,
      personal_emails: false,
      recommended_personal_email: false,
      work_email: false,
      linkedin_url: false,
    },
    availability_only: false,
    diagnostics: {
      provider_outcome: "not_found",
      contact_outcome: "none",
      attempted_strategy_count: 0,
      matched_field_count: 0,
      decision: "no_provider_match",
      rejection_reason: reason,
      response_200_count: 0,
      response_404_count: 0,
      selected_strategy_pass: null,
      selected_min_likelihood: null,
    },
    person: {
      id: null,
      full_name: null,
      job_title: null,
      job_company_name: null,
      linkedin_url: null,
      location_name: null,
      job_last_verified: null,
      job_last_changed: null,
    },
  };
}

/** SearchBug phone dates are `{year, month, day}`; address dates are "MM/DD/YYYY". */
export function searchbugDate(value: unknown): string | null {
  if (value && typeof value === "object") {
    const rec = value as JsonRecord;
    const year = String(rec.year ?? "").trim();

    if (!/^\d{4}$/.test(year)) return null;
    const month = String(rec.month ?? "01").trim().padStart(2, "0");
    const day = String(rec.day ?? "01").trim().padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  const match = typeof value === "string" ? value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) : null;

  return match ? `${match[3]}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}` : null;
}

function isMobileType(type: string): boolean {
  return /mobile|wireless|cell/i.test(type);
}

const STALE_PHONE_YEARS = 3;

function phoneIsStale(phone: SearchbugPhone, now = Date.now()): boolean {
  const seen = phone.last_seen ? Date.parse(phone.last_seen) : NaN;

  return Number.isFinite(seen) && now - seen > STALE_PHONE_YEARS * 365.25 * 24 * 3600 * 1000;
}

/**
 * Best-first order for a person's SearchBug phones: a phone SearchBug marks as
 * the subject's, then numbers seen in the last 3 years, then mobile before
 * landline, then SearchBug's own order. SearchBug's order is kept over pure
 * recency on purpose: graded with Trestle Real Contact on paid hits
 * (2026-11-17), SearchBug's first mobile was grade A in every case, while a
 * more recently seen second mobile graded C. Landlines and numbers last seen
 * years ago graded C or F.
 */
export function rankSearchbugPhones(phones: SearchbugPhone[]): SearchbugPhone[] {
  const now = Date.now();

  return phones
    .map((phone, index) => ({ phone, index, stale: phoneIsStale(phone, now) }))
    .sort((a, b) => {
      const subject = Number(b.phone.is_subject_phone) - Number(a.phone.is_subject_phone);

      if (subject) return subject;
      const fresh = Number(a.stale) - Number(b.stale);

      if (fresh) return fresh;
      const mobile = Number(isMobileType(b.phone.type)) - Number(isMobileType(a.phone.type));

      return mobile || a.index - b.index;
    })
    .map(({ phone }) => phone);
}

function searchbugContactsFor(person: unknown): {
  phones: SearchbugPhone[];
  emails: string[];
} {
  const firstResult = person && typeof person === "object" ? (person as JsonRecord) : null;

  const rawPhones = firstResult
    ? ((firstResult.phones as JsonRecord | undefined)?.phone as unknown)
    : null;

  const phoneRows = Array.isArray(rawPhones) ? rawPhones : rawPhones ? [rawPhones] : [];

  const phones: SearchbugPhone[] = [];
  const phoneSeen = new Set<string>();

  for (const row of phoneRows) {
    if (!row || typeof row !== "object") continue;
    const item = row as JsonRecord;
    const normalized = normalizePhoneE164(String(item.phoneNumber || ""));

    if (!normalized || phoneSeen.has(normalized)) continue;
    phoneSeen.add(normalized);
    phones.push({
      number: normalized,
      type:
        (typeof item.phoneType === "string" && item.phoneType) ||
        (typeof item.listingType === "string" && item.listingType) ||
        "unknown",
      carrier_type: typeof item.carrierType === "string" ? item.carrierType : "",
      carrier: typeof item.carrier === "string" ? item.carrier : "",
      is_subject_phone: /^(yes|true)$/i.test(String(item.possibleSubjectPhone ?? "")),
      last_seen: searchbugDate(item.lastDate),
    });
  }

  const emailRecords = firstResult
    ? ((firstResult.emailRecords as JsonRecord | undefined)?.emailRecord as unknown)
    : null;

  const emailRows = Array.isArray(emailRecords) ? emailRecords : emailRecords ? [emailRecords] : [];

  const emails: string[] = [];
  const emailSeen = new Set<string>();

  for (const rec of emailRows) {
    if (!rec || typeof rec !== "object") continue;
    const item = rec as JsonRecord;

    const emailObj =
      item.email && typeof item.email === "object" ? (item.email as JsonRecord) : null;

    const address = typeof emailObj?.emailAddress === "string" ? emailObj.emailAddress.trim() : "";

    if (!address) continue;
    const key = address.toLowerCase();

    if (emailSeen.has(key)) continue;
    emailSeen.add(key);
    emails.push(address);
  }

  return { phones: rankSearchbugPhones(phones), emails };
}

async function callSearchBug(params: {
  fname: string;
  lname: string;
  mname: string;
  city: string;
  state: string;
}): Promise<SearchbugResult> {
  const endpoint = "https://data.searchbug.com/api/search.aspx";
  // A multi-word middle ("Harris Jerome") is usually extra given names from a
  // filing, not what the records hold, so only a single middle name or
  // initial narrows the search. Hit rates with and without MNAME were the
  // same (82%) on 178 prod calls before Nov 2026.
  const mname = /^\S+$/.test(params.mname.trim()) ? params.mname.trim() : "";

  const requestPayload: Record<string, unknown> = {
    FNAME: params.fname,
    LNAME: params.lname,
    MNAME: mname || null,
    CITY: params.city || null,
    STATE: params.state || null,
  };

  const apiKey = process.env.SEARCHBUG_API_KEY;
  const coCode = process.env.SEARCHBUG_CO_CODE;

  if (!apiKey || !coCode) {
    return {
      phones: [],
      emails: [],
      people: [],
      candidates: [],
      attempt: {
        strategy: "fname_lname_city_state",
        endpoint,
        request_payload: requestPayload,
        response_status: null,
        provider_status: "not_configured",
        matched: false,
        likelihood: null,
        matched_fields: [],
        latency_ms: 0,
        error: "SearchBug API not configured",
      },
    };
  }

  const startMs = Date.now();
  const searchParams = new URLSearchParams();
  searchParams.set("CO_CODE", coCode);
  searchParams.set("PASS", apiKey);
  searchParams.set("TYPE", "api_ppl");
  searchParams.set("FORMAT", "JSON");
  searchParams.set("FNAME", params.fname);
  searchParams.set("LNAME", params.lname);

  if (mname) searchParams.set("MNAME", mname);

  if (params.city) searchParams.set("CITY", params.city);

  if (params.state) searchParams.set("STATE", params.state);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: searchParams.toString(),
    });

    const elapsed = Date.now() - startMs;

    if (!response.ok) {
      const text = await response.text();
      console.error("[ContactEnrichment] SearchBug HTTP", response.status, text.slice(0, 200));

      return {
        phones: [],
        emails: [],
        people: [],
        candidates: [],
        attempt: {
          strategy: "fname_lname_city_state",
          endpoint,
          request_payload: requestPayload,
          response_status: response.status,
          provider_status: "http_error",
          matched: false,
          likelihood: null,
          matched_fields: [],
          latency_ms: elapsed,
          error: text || `SearchBug HTTP ${response.status}`,
        },
      };
    }

    const data = (await response.json().catch(() => null)) as JsonRecord | null;
    // SearchBug answers account and input errors with HTTP 200. Reading those
    // as "no rows" hid a suspended account as 33 straight "not found" misses
    // (Nov 2 - Nov 17 2026).
    const providerError = readSearchbugError(data);

    if (providerError) {
      console.error("[ContactEnrichment] SearchBug error:", providerError);

      return {
        phones: [],
        emails: [],
        people: [],
        candidates: [],
        attempt: {
          strategy: "fname_lname_city_state",
          endpoint,
          request_payload: requestPayload,
          response_status: response.status,
          provider_status: "provider_error",
          matched: false,
          likelihood: null,
          matched_fields: [],
          latency_ms: elapsed,
          error: providerError,
        },
      };
    }

    const rowCount = Number.parseInt(String(data?.rows || "0"), 10) || 0;

    const peopleNode =
      data && typeof data.people === "object" && data.people
        ? ((data.people as JsonRecord).person as unknown)
        : null;

    const people = (
      Array.isArray(peopleNode) ? peopleNode : peopleNode ? [peopleNode] : []
    ).filter((row): row is JsonRecord => Boolean(row) && typeof row === "object");

    // Contacts of the first person are the legacy default; the handler
    // re-selects after the identity check (see assessPeopleSearchMatch).
    const { phones, emails } = searchbugContactsFor(people[0]);

    return {
      phones,
      emails,
      people,
      candidates: parseSearchbugPeople(data),
      attempt: {
        strategy: "fname_lname_city_state",
        endpoint,
        request_payload: requestPayload,
        response_status: response.status,
        provider_status: rowCount > 0 ? "matched" : "not_found",
        matched: rowCount > 0,
        likelihood: null,
        matched_fields: [],
        latency_ms: elapsed,
        error: null,
      },
    };
  } catch (error) {
    const elapsed = Date.now() - startMs;
    console.error("[ContactEnrichment] SearchBug request failed:", error);

    return {
      phones: [],
      emails: [],
      people: [],
      candidates: [],
      attempt: {
        strategy: "fname_lname_city_state",
        endpoint,
        request_payload: requestPayload,
        response_status: null,
        provider_status: "network_error",
        matched: false,
        likelihood: null,
        matched_fields: [],
        latency_ms: elapsed,
        error: error instanceof Error ? error.message : "Unknown SearchBug error",
      },
    };
  }
}

function rawPersonName(value: JsonRecord): string {
  const firstLast = [value.first_name, value.last_name]
    .filter((part): part is string => typeof part === "string" && Boolean(part.trim()))
    .join(" ");

  for (const candidate of [value.raw_name, value.name, value.person_name, value.full_name, firstLast, value.contact_name]) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }

  return "";
}

const ABC_OFFICER_ROLE_RE = /\b(director|president|chief|officer|secretary|treasurer|stockholder|member|manager|trustee|partner)\b/i;

function readPersonRoleText(record: JsonRecord): string {
  const parts: string[] = [];

  if (typeof record.role === "string") parts.push(record.role);

  if (Array.isArray(record.roles)) {
    for (const r of record.roles) {
      if (typeof r === "string") parts.push(r);
    }
  }

  return parts.join(" ");
}

function collectAbcRawEntries(restaurant: JsonRecord): Array<{ raw: string; isPrimaryOwner: boolean }> {
  const entries: Array<{ raw: string; isPrimaryOwner: boolean }> = [];

  const push = (value: unknown, isPrimaryOwner: boolean) => {
    if (typeof value === "string" && value.trim()) {
      entries.push({ raw: value.trim(), isPrimaryOwner });
    }
  };

  for (const row of safeJsonArray(restaurant.people)) {
    const raw = rawPersonName(row);
    const roleText = readPersonRoleText(row);

    const sourceText = [
      typeof row.source === "string" ? row.source : "",
      ...(Array.isArray(row.contact_sources) ? row.contact_sources.map(String) : []),
    ].join(" ");

    const isPrimary =
      /\babc primary owner\b/i.test(roleText) ||
      (/abc_licenses|liquor_license/i.test(sourceText) &&
        /\bowner \(sole proprietor\)\b/i.test(roleText) &&
        !ABC_OFFICER_ROLE_RE.test(roleText));

    if (raw) entries.push({ raw, isPrimaryOwner: isPrimary });
  }

  const evidence =
    restaurant.evidence && typeof restaurant.evidence === "object"
      ? (restaurant.evidence as JsonRecord)
      : null;

  const abcSources: unknown[] = [evidence?.abc_licenses, (restaurant as JsonRecord).alcohol_license_details];

  for (const sourceVal of abcSources) {
    const containers = Array.isArray(sourceVal) ? sourceVal : sourceVal ? [sourceVal] : [];

    for (const container of containers) {
      if (!container || typeof container !== "object") continue;
      const rec = container as JsonRecord;
      push(rec.primary_owner, true);

      const licenses = Array.isArray(rec.licenses) ? rec.licenses : [];

      for (const lic of licenses) {
        if (!lic || typeof lic !== "object") continue;
        push((lic as JsonRecord).primary_owner, true);
      }
    }
  }

  for (const row of safeJsonArray(evidence?.abc_key_people)) {
    push(rawPersonName(row), /\babc primary owner\b/i.test(readPersonRoleText(row)));
  }

  return entries;
}

function matchesRawPersonCandidate(raw: string, targets: string[]): boolean {
  const rawNorm = normalizeNameForMatch(raw);

  const flippedNorm = normalizeNameForMatch(
    parsePersonNameForSearch(raw, { lastFirstAbcPrimary: true }).display
  );

  const doubleFlippedNorm = normalizeNameForMatch(parsePersonNameForSearch(raw).display);

  return targets.some(
    (target) => target === rawNorm || target === flippedNorm || target === doubleFlippedNorm
  );
}

function resolvePersonSearchName(params: {
  restaurant: JsonRecord;
  person: JsonRecord;
  personName: string;
}): ReturnType<typeof parsePersonNameForSearch> {
  const { restaurant, person, personName } = params;

  const targets = Array.from(
    new Set(
      [
        normalizeNameForMatch(personName),
        normalizeNameForMatch(readName(person)),
        normalizeNameForMatch(parsePersonNameForSearch(personName).display),
      ].filter(Boolean)
    )
  );

  const rawEntries = collectAbcRawEntries(restaurant);
  const matching = rawEntries.filter((entry) => matchesRawPersonCandidate(entry.raw, targets));

  const explicit = matching.find(
    (entry) => /\s{2,}/.test(entry.raw) || /^([^,]+),\s*([^,]+)$/.test(entry.raw)
  );

  if (explicit) {
    return parsePersonNameForSearch(explicit.raw);
  }

  const personRole = readPersonRoleText(person);
  const isOfficer = ABC_OFFICER_ROLE_RE.test(personRole);

  const primaryMatch = !isOfficer
    ? matching.find((entry) => entry.isPrimaryOwner)
    : undefined;

  if (primaryMatch) {
    return parsePersonNameForSearch(primaryMatch.raw, { lastFirstAbcPrimary: true });
  }

  return parsePersonNameForSearch(personName);
}

/**
 * This is deliberately separate from the legacy provider matcher: holds need
 * exact identity comparison without discarding Unicode letters or numbers.
 */
function normalizeHeldNameForExactMatch(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(new RegExp("[^\\p{L}\\p{N}]+", "gu"), " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** A held record is only blocked on its exact Unicode-aware normalized name. */
function isExactHeldPersonName(people: unknown, requestedName: string): boolean {
  const requested = normalizeHeldNameForExactMatch(requestedName);

  if (!requested) return false;

  return safeJsonArray(people).some((person) =>
    person.is_outreach_contact === false &&
    normalizeHeldNameForExactMatch(rawPersonName(person)) === requested
  );
}

export function isPdlContactEnrichmentEnabled(
  env: Record<string, string | undefined> = process.env
): boolean {
  return /^(1|true|yes|on)$/i.test(String(env.CONTACT_ENRICHMENT_PDL_ENABLED || "").trim());
}

function contactDigits(value: unknown): string[] {
  const out: string[] = [];

  for (const row of Array.isArray(value) ? value : [value]) {
    const raw =
      row && typeof row === "object"
        ? (row as JsonRecord).number ?? (row as JsonRecord).digits ?? (row as JsonRecord).phone
        : row;

    const digits = normalizeDigits(String(raw ?? ""));

    if (digits.length >= 10) out.push(digits.slice(-10));
  }

  return out;
}

function contactEmails(value: unknown): string[] {
  const out: string[] = [];

  for (const row of Array.isArray(value) ? value : [value]) {
    const raw =
      row && typeof row === "object"
        ? (row as JsonRecord).address ?? (row as JsonRecord).email ?? (row as JsonRecord).email_address
        : row;

    const email = String(raw ?? "").trim().toLowerCase();

    if (email.includes("@")) out.push(email);
  }

  return out;
}

/**
 * What the lead already says about this person, for the people-search
 * identity check: the person's own filing/license addresses and every phone
 * or email on the lead's records.
 */
export function buildLeadIdentityContext(params: {
  restaurant: JsonRecord;
  person: JsonRecord;
  personName: string;
  personOnLead: boolean;
}): LeadIdentityContext {
  const { restaurant, person, personName } = params;
  const personAddresses = new Set<string>();
  const knownPhones = new Set<string>();
  const knownEmails = new Set<string>();
  const add = (set: Set<string>, values: string[]) => values.forEach((v) => set.add(v));

  const stored = safeJsonArray(restaurant.people).filter((row) =>
    namesLikelyMatch(rawPersonName(row), personName)
  );

  for (const row of [person, ...stored]) {
    for (const key of ["address", "mailing_address", "business_address", "residence_address"]) {
      const value = row[key];

      if (typeof value === "string" && value.trim()) personAddresses.add(value.trim());
    }

    add(knownPhones, contactDigits(row.phone));
    add(knownPhones, contactDigits(row.phone_numbers));
    add(knownEmails, contactEmails(row.email));
    add(knownEmails, contactEmails(row.emails));
  }

  add(knownPhones, contactDigits(restaurant.phone_numbers));
  add(knownEmails, contactEmails(restaurant.emails));

  return {
    requestedName: personName,
    personOnLead: params.personOnLead,
    leadCity: typeof restaurant.city === "string" ? restaurant.city : null,
    leadState: typeof restaurant.state === "string" ? restaurant.state : null,
    leadZip:
      typeof restaurant.zip_code === "string" || typeof restaurant.zip_code === "number"
        ? String(restaurant.zip_code)
        : null,
    leadAddress: typeof restaurant.address === "string" ? restaurant.address : null,
    personAddresses: Array.from(personAddresses),
    knownPhones: Array.from(knownPhones),
    knownEmails: Array.from(knownEmails),
  };
}

// Paid lookup results are stored here, not in restaurants_prod.people.
// restaurants_prod is read-only to signed-in users (RLS), so the user-scoped
// update there matched 0 rows. Every signed-in user can read people[], so it
// cannot gate a paid contact either. Only the service role reads this table.
export const LOOKUP_RESULTS_TABLE = "contact_enrichment_results";

/**
 * A completed lookup that found no contact is reused for this long, so a
 * repeat click does not pay for the same people search again. After that the
 * person is searched again, since people-search data changes.
 */
export const NOT_FOUND_RECHECK_MS = 90 * 24 * 60 * 60 * 1000;

function serviceClientOrNull(factory: () => SupabaseClient): SupabaseClient | null {
  try {
    return factory();
  } catch (error) {
    console.error("[ContactEnrichment] Service client unavailable:", error);

    return null;
  }
}

/** The person fields saved by an earlier paid lookup, or null. */
async function readStoredLookup(
  client: SupabaseClient | null,
  restaurantId: string | number,
  personKey: string
): Promise<JsonRecord | null> {
  if (!client || !personKey) return null;

  const { data, error } = await client
    .from(LOOKUP_RESULTS_TABLE)
    .select("person_patch, retrieved_at")
    .eq("restaurant_id", String(restaurantId))
    .eq("person_key", personKey)
    .maybeSingle();

  if (error) {
    console.error("[ContactEnrichment] Stored lookup read failed:", error.message);

    return null;
  }

  const row = data as JsonRecord | null;
  const patch = row?.person_patch;

  if (!patch || typeof patch !== "object") return null;
  const out = { ...(patch as JsonRecord) };

  if (!out.retrieved_at && !out.pdl_lookup_at && typeof row?.retrieved_at === "string") {
    out.retrieved_at = row.retrieved_at;
  }

  return out;
}

function findPersonInSources(
  sources: { key: string; list: JsonRecord[] }[],
  personName: string
): {
  source: { key: string; list: JsonRecord[] };
  index: number;
  mode: "exact_name" | "fuzzy_name";
} | null {
  const normalizedTarget = normalizeNameForMatch(personName);

  for (const src of sources) {
    const idx = src.list.findIndex(
      (p) => normalizeNameForMatch(readName(p)) === normalizedTarget
    );

    if (idx !== -1) {
      return { source: src, index: idx, mode: "exact_name" };
    }
  }

  for (const src of sources) {
    const idx = src.list.findIndex((p) => namesLikelyMatch(readName(p), personName));

    if (idx !== -1) {
      return { source: src, index: idx, mode: "fuzzy_name" };
    }
  }

  return null;
}

/**
 * Get the current month's direct-contact unlock count from user_contact_enrichments.
 * The database RPC owns the exact month boundary and direct-contact criteria.
 * Throws on error so callers fail closed (return 500, not stale data).
 */
async function getMonthlyEnrichmentCount(
  supabase: SupabaseClient,
  userId: string
): Promise<number> {
  const { data, error } = await supabase.rpc("get_monthly_enrichment_count", {
    p_user_id: userId,
  });

  if (error) {
    throw new Error(`Failed to read enrichment count: ${error.message}`);
  }

  return Number(data ?? 0);
}

/**
 * Best-effort update of the denormalized cache column on profiles.
 * Not load-bearing — the RPC counts from user_contact_enrichments directly.
 */
async function syncEnrichmentCountCache(
  supabase: SupabaseClient,
  userId: string,
  count: number
) {
  const { error } = await supabase
    .from("profiles")
    .update({ monthly_enrichment_count: count })
    .eq("user_id", userId);

  if (error) {
    console.warn("Failed to sync enrichment count cache:", error.message);
  }
}

function estimatedCost(provider: ProviderName, billable: boolean): number {
  if (!billable) return 0;

  const searchbugCost = Number(
    process.env.SEARCHBUG_ESTIMATED_CALL_COST_USD ||
      process.env.SEARCHBUG_ESTIMATED_HIT_COST_USD ||
      "0.79"
  );

  const pdlCost = Number(process.env.PDL_ESTIMATED_MATCH_COST_USD || "0.28");
  const trestleCost = Number(process.env.TRESTLE_ESTIMATED_REAL_CONTACT_COST_USD || "0.03");

  if (provider === "searchbug") return Number.isFinite(searchbugCost) ? searchbugCost : 0;

  if (provider === "trestle") return Number.isFinite(trestleCost) ? trestleCost : 0;

  return Number.isFinite(pdlCost) ? pdlCost : 0;
}

async function insertRowsBestEffort(
  supabase: SupabaseClient,
  table: string,
  rows: Array<Record<string, unknown>>
): Promise<boolean> {
  if (rows.length === 0) return true;
  const { error } = await supabase.from(table).insert(rows);

  if (!error) return true;

  if (isMissingTableError(error, table)) {
    console.warn(
      `[Lookup] Usage table '${table}' is missing. Run SQL migration to enable enrichment usage logging.`
    );

    return false;
  }

  if (isMissingColumnError(error)) {
    console.warn(
      `[Lookup] Usage table '${table}' has an older schema. Run the latest Supabase migrations.`
    );

    return false;
  }

  console.error(`Failed to insert ${table} logs:`, error);

  return false;
}

function escalationLevelForProvider(provider: string): number {
  if (provider === "searchbug") return 2;

  if (provider === "trestle") return 3;

  return 1;
}

function usageMetadata(row: Record<string, unknown>): JsonRecord {
  const responseSummary =
    row.response_summary &&
    typeof row.response_summary === "object" &&
    !Array.isArray(row.response_summary)
      ? (row.response_summary as JsonRecord)
      : {};

  return {
    lookup_id: row.lookup_id,
    user_id: row.user_id,
    feature: "contact_enrichment",
    is_billable: row.is_billable,
    estimated_cost_usd: row.estimated_cost_usd,
    request_strategy: row.request_strategy,
    request_payload: row.request_payload,
    provider_status: row.provider_status,
    matched: row.matched,
    likelihood: row.likelihood,
    phone_count: row.phone_count,
    email_count: row.email_count,
    latency_ms: row.latency_ms,
    restaurant_name: row.restaurant_name,
    person_name: row.person_name,
    city: row.city,
    state: row.state,
    error: row.error,
    response_summary: responseSummary,
  };
}

function toContactEnrichmentApiCallRows(rows: Array<Record<string, unknown>>) {
  return rows.map((row) => {
    const responseSummary =
      row.response_summary &&
      typeof row.response_summary === "object" &&
      !Array.isArray(row.response_summary)
        ? (row.response_summary as JsonRecord)
        : {};

    const { lookup_id, is_billable, estimated_cost_usd, ...rest } = row;

    return {
      ...rest,
      response_summary: {
        ...responseSummary,
        lookup_id,
        is_billable,
        estimated_cost_usd,
      },
    };
  });
}

function toAgentLedgerApiCallRows(rows: Array<Record<string, unknown>>) {
  return rows.map((row) => {
    const provider = String(row.provider || "unknown");
    const cost = Number(row.estimated_cost_usd ?? 0);

    return {
      agent_run_id: null,
      // User-clicked lookup. Kept apart from the backend contact timer
      // (agent_name "contact_enrichment") so spend audits do not read it as proactive.
      agent_name: "user_contact_enrichment",
      provider,
      model: null,
      endpoint: row.endpoint || "contact_enrichment",
      units: 1,
      unit_type: "requests",
      usd_cost: Number.isFinite(cost) ? Number(cost.toFixed(6)) : 0,
      input_tokens: null,
      output_tokens: null,
      cache_read_input_tokens: null,
      cache_creation_input_tokens: null,
      success: !row.error,
      status_code: row.response_status,
      error: row.error,
      latency_ms: row.latency_ms,
      restaurant_id: row.restaurant_id,
      meta: usageMetadata(row),
    };
  });
}

function toFeatureApiCallRows(rows: Array<Record<string, unknown>>) {
  return rows.map((row) => {
    const provider = String(row.provider || "unknown");

    return {
      lookup_id: row.lookup_id,
      user_id: row.user_id,
      feature: "contact_enrichment",
      provider,
      endpoint: row.endpoint,
      method: "POST",
      status_code: row.response_status,
      success: !row.error,
      is_billable: row.is_billable,
      estimated_cost_usd: row.estimated_cost_usd,
      units: 1,
      escalation_level: escalationLevelForProvider(provider),
      restaurant_id: row.restaurant_id,
      restaurant_name: row.restaurant_name,
      person_name: row.person_name,
      metadata: usageMetadata(row),
    };
  });
}

async function insertUsageLogs(
  supabase: SupabaseClient,
  rows: Array<Record<string, unknown>>,
  ledgerClient: SupabaseClient | null,
  schemaState: EnrichmentSchemaState
) {
  if (rows.length === 0) return;

  const writeContactUsage = async () => {
    if (!schemaState.hasContactEnrichmentApiCallsTable) return;

    const { error } = await supabase
      .from("contact_enrichment_api_calls")
      .insert(toContactEnrichmentApiCallRows(rows));

    if (!error) return;

    if (isMissingTableError(error, "contact_enrichment_api_calls")) {
      schemaState.hasContactEnrichmentApiCallsTable = false;
      console.warn(
        "[Lookup] Usage table 'contact_enrichment_api_calls' is missing. Run the latest Supabase migrations."
      );

      return;
    }

    if (isMissingColumnError(error)) {
      console.warn(
        "[Lookup] Usage table 'contact_enrichment_api_calls' has an older schema. Run the latest Supabase migrations."
      );

      return;
    }

    console.error("Failed to insert contact_enrichment_api_calls logs:", error);
  };

  const writeLedgerUsage = async () => {
    // api_calls is the shared cost ledger the backend agents write with the
    // service role. In prod it has RLS on, no policies, and no grants for
    // anon/authenticated, so a user-JWT insert fails with 42501 and enrichment
    // spend never reached the ledger. Write it with the service role instead.
    if (!ledgerClient) {
      console.warn("[Lookup] Service client unavailable; skipping api_calls ledger rows.");

      return;
    }

    if (!schemaState.hasApiCallsTable) return;

    const { error } = await ledgerClient
      .from("api_calls")
      .insert(toAgentLedgerApiCallRows(rows));

    if (!error) return;

    if (isMissingTableError(error, "api_calls")) {
      schemaState.hasApiCallsTable = false;
      console.warn("[Lookup] Usage table 'api_calls' is missing. Run the latest Supabase migrations.");

      return;
    }

    await insertRowsBestEffort(ledgerClient, "api_calls", toFeatureApiCallRows(rows));
  };

  await Promise.all([writeContactUsage(), writeLedgerUsage()]);
}

export interface EnrichmentRouteDependencies {
  createServerClient?: typeof createServerClient;
  createServiceRoleClient?: () => SupabaseClient;
  getMonthlyEnrichmentCount?: typeof getMonthlyEnrichmentCount;
}

/** Factory keeps the live route and its paid-work boundary testable. */
export function createEnrichmentPostHandler(
  dependencies: EnrichmentRouteDependencies = {}
) {
  const routeCreateServerClient = dependencies.createServerClient || createServerClient;

  const routeCreateServiceRoleClient =
    dependencies.createServiceRoleClient || (() => createServiceRoleClient());

  const routeGetMonthlyEnrichmentCount =
    dependencies.getMonthlyEnrichmentCount || getMonthlyEnrichmentCount;

  const schemaState: EnrichmentSchemaState = {
    uceHasPayloadColumns: true,
    hasContactEnrichmentApiCallsTable: true,
    hasApiCallsTable: true,
  };

  return async function POST(request: NextRequest) {
    try {
    const token = request.headers.get("authorization")?.replace("Bearer ", "");

    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = routeCreateServerClient(token);

    const [{ data: { user } }, parsedBody] = await Promise.all([
      supabase.auth.getUser(token),
      request.json().catch(() => null),
    ]);

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body =
      parsedBody && typeof parsedBody === "object"
        ? (parsedBody as Record<string, unknown>)
        : {};

    const rawRestaurantId = body.restaurantId;
    const rawPersonName = body.personName;

    const restaurantId =
      typeof rawRestaurantId === "string" || typeof rawRestaurantId === "number"
        ? String(rawRestaurantId)
        : "";

    const personName = typeof rawPersonName === "string" ? rawPersonName : "";
    const requestedLeadKind = readLeadKind(body.leadKind);
    const hasLeadRequest = Boolean(restaurantId && personName);

    // Speculatively read user-scoped food lead alongside profile to save a round trip;
    // retail leads (service-role) are only read after plan access is confirmed below.
    const [{ data: profile }, foodLookup] = await Promise.all([
      supabase
        .from("profiles")
        .select("tier, team_id, subscription_status, subscription_cancel_at, enrichment_tier")
        .eq("user_id", user.id)
        .maybeSingle(),
      hasLeadRequest && requestedLeadKind !== "retail"
        ? supabase
            .from("restaurants_prod")
            .select(LEAD_SELECT)
            .eq("id", String(restaurantId))
            .eq("display_eligible", true)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (!hasContactEnrichmentAccess(profile as EnrichmentAccessProfile)) {
      return NextResponse.json(
        {
          error: "Contact enrichment requires an active Pro, Max or Team plan",
          code: "CONTACT_ENRICHMENT_REQUIRES_PRO",
        },
        { status: 403 }
      );
    }

    if (!hasLeadRequest) {
      return NextResponse.json(
        { error: "restaurantId and personName are required" },
        { status: 400 }
      );
    }

    // Food leads are in restaurants_prod; retail leads are in retail_leads_prod,
    // which (like the lead list) is read with the service role.
    let loaded: { lead: LeadRow; kind: LeadKind } | null = foodLookup.data
      ? { lead: foodLookup.data as LeadRow, kind: "food" }
      : null;

    if (!loaded && requestedLeadKind !== "food") {
      loaded = await loadLead(
        supabase,
        routeCreateServiceRoleClient,
        String(restaurantId),
        "retail"
      );
    }

    const restaurant = loaded?.lead ?? null;
    const leadKind = loaded?.kind ?? null;

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    if (isExactHeldPersonName(restaurant.people, String(personName))) {
      return NextResponse.json(
        {
          error: "This contact is held from person enrichment",
          code: "CONTACT_ENRICHMENT_HELD_CONTACT",
        },
        { status: 400 }
      );
    }

    const canonicalPeople = collectNormalizedPersonContacts({
      people: restaurant.people,
      evidence: (restaurant as JsonRecord).evidence,
    }).map((contact) => ({ ...contact })) as JsonRecord[];

    const sources: { key: string; list: JsonRecord[] }[] = [
      { key: "people", list: canonicalPeople },
    ];

    const searchName = parsePersonNameForSearch(String(personName)).display;

    const found =
      findPersonInSources(sources, String(personName)) ||
      (searchName && searchName !== String(personName).trim()
        ? findPersonInSources(sources, searchName)
        : null);

    const sourceColumn = "people";
    const people = canonicalPeople;
    const personIndex = found?.index ?? -1;
    const localMatchMode = found?.mode ?? "no_local_record";

    const person: JsonRecord =
      people && personIndex >= 0
        ? (people[personIndex] as JsonRecord)
        : ({ name: String(personName).trim() } as JsonRecord);

    // Organizations and people the backend labelled clear non-owners
    // (architect, agent service, expediter, landlord, prior tenant ...) are
    // shown with their provenance but are not people-provider lookup targets.
    // This is before every quota read and provider request.
    const eligibility = getContactEnrichmentEligibility(person);

    if (!eligibility.allowed) {
      return NextResponse.json(
        { error: contactEnrichmentRefusal(eligibility), code: eligibility.code },
        { status: 400 }
      );
    }

    // A stored paid lookup fills the cached-reveal paths below, so a repeat
    // lookup on this person never calls the provider again.
    const resolvedSearchName = resolvePersonSearchName({
      restaurant: restaurant as JsonRecord,
      person,
      personName: String(personName),
    });

    const personKey = normalizeNameForMatch(readName(person) || String(personName));
    const searchKey = normalizeNameForMatch(resolvedSearchName.display);
    const serviceClient = serviceClientOrNull(routeCreateServiceRoleClient);

    // Source of truth for quota: count direct contact unlocks from
    // user_contact_enrichments. Provider matches without a phone/email are
    // logged for cost analytics, but do not consume the user's visible quota.
    const [primaryStoredLookup, fallbackStoredLookup, currentCount, priorAccess] = await Promise.all([
      readStoredLookup(serviceClient, restaurantId, personKey),
      searchKey && searchKey !== personKey
        ? readStoredLookup(serviceClient, restaurantId, searchKey)
        : Promise.resolve(null),
      routeGetMonthlyEnrichmentCount(supabase, user.id),
      getPriorContactAccess(supabase, user.id, restaurantId, String(personName), schemaState),
    ]);

    const storedLookup = primaryStoredLookup || fallbackStoredLookup;

    if (storedLookup) Object.assign(person, storedLookup);

    const personContactInfo =
      person.contact_info && typeof person.contact_info === "object"
        ? (person.contact_info as JsonRecord)
        : null;

    const lookupLimit = getLookupLimitForTier(profile as EnrichmentAccessProfile);
    const accessPersonName = priorAccess.personName || String(personName);

    const cachedPhone = typeof person.phone === "string" ? person.phone : null;
    const cachedEmail = typeof person.email === "string" ? person.email : null;
    const cachedHasDirectContact = hasDirectContact(cachedPhone, cachedEmail);

    if (
      sourceColumn &&
      (person.retrieved_at || person.pdl_lookup_at) &&
      cachedHasDirectContact
    ) {
      const cachedSources = Array.isArray(person.sources)
        ? person.sources.map((source) => String(source || "")).filter(Boolean)
        : [];

      const cachedRetrievedAt = String(person.retrieved_at || person.pdl_lookup_at);

      const cachedVerificationGrade =
        person.verification_grade === "A" ||
        person.verification_grade === "B" ||
        person.verification_grade === "C" ||
        person.verification_grade === "D" ||
        person.verification_grade === "F"
          ? (person.verification_grade as TrestleContactGrade)
          : null;

      const cachedProviderAgreement =
        person.provider_agreement === "unanimous" ||
        person.provider_agreement === "partial" ||
        person.provider_agreement === "conflicting" ||
        person.provider_agreement === "single_source"
          ? (person.provider_agreement as
              | "unanimous"
              | "partial"
              | "conflicting"
              | "single_source")
          : null;

      // Only bill on first reveal of a contact with data, not on re-clicks.
      let nextLookupCount = currentCount;
      const shouldBillCachedReveal = !priorAccess.hasDirectContact;

      if (shouldBillCachedReveal) {
        if (currentCount >= lookupLimit) {
          return NextResponse.json(
            {
              error: "Monthly enrichment limit reached",
              code: "LOOKUP_LIMIT_REACHED",
              lookupCount: currentCount,
              lookupLimit,
            },
            { status: 429 }
          );
        }

        await upsertUserContactAccess(
          supabase,
          buildUserContactAccessRow({
            userId: user.id,
            restaurantId,
            personName: accessPersonName,
            phone: cachedPhone,
            email: cachedEmail,
            phoneType: typeof person.phone_type === "string" ? person.phone_type : null,
            carrier: typeof person.carrier === "string" ? person.carrier : null,
            carrierType:
              typeof person.carrier_type === "string" ? person.carrier_type : null,
            sources: cachedSources,
            confidence: typeof person.confidence === "number" ? person.confidence : 0,
            retrievedAt: cachedRetrievedAt,
            verificationGrade: cachedVerificationGrade,
            providerAgreement: cachedProviderAgreement,
            unlockedAt: new Date().toISOString(),
          }),
          schemaState
        );
        nextLookupCount = currentCount + 1;
        await syncEnrichmentCountCache(supabase, user.id, nextLookupCount);
      } else if (priorAccess.exists && schemaState.uceHasPayloadColumns) {
        await upsertUserContactAccess(
          supabase,
          buildUserContactAccessRow({
            userId: user.id,
            restaurantId,
            personName: accessPersonName,
            phone: cachedPhone,
            email: cachedEmail,
            phoneType: typeof person.phone_type === "string" ? person.phone_type : null,
            carrier: typeof person.carrier === "string" ? person.carrier : null,
            carrierType:
              typeof person.carrier_type === "string" ? person.carrier_type : null,
            sources: cachedSources,
            confidence: typeof person.confidence === "number" ? person.confidence : 0,
            retrievedAt: cachedRetrievedAt,
            verificationGrade: cachedVerificationGrade,
            providerAgreement: cachedProviderAgreement,
          }),
          schemaState
        );
      }

      return NextResponse.json({
        cached: true,
        matched: cachedHasDirectContact,
        has_direct_contact: cachedHasDirectContact,
        phone: cachedPhone,
        email: cachedEmail,
        phone_type: person.phone_type || null,
        carrier: person.carrier || null,
        carrier_type: person.carrier_type || null,
        sources: cachedSources,
        confidence: typeof person.confidence === "number" ? person.confidence : 0,
        retrieved_at: cachedRetrievedAt,
        lookupCount: nextLookupCount,
        lookupLimit,
        verified:
          cachedVerificationGrade === "A" ||
          cachedVerificationGrade === "B",
        verification_grade: cachedVerificationGrade,
        provider_agreement: cachedProviderAgreement,
        match_status:
          readContactMatchProvenance(person.contact_match)?.status ?? null,
        match_basis: readContactMatchProvenance(person.contact_match)?.basis ?? [],
        match_reasons: readContactMatchProvenance(person.contact_match)?.reasons ?? [],
        match_provider: readContactMatchProvenance(person.contact_match)?.provider ?? null,
      });
    }

    // A previous lookup found only an unverified possible match. Reveal that
    // (labelled) instead of paying for the same people search again.
    const cachedPossibleMatch = readUnverifiedPossibleMatch(person.unverified_possible_match);

    if (person.retrieved_at && !cachedHasDirectContact && cachedPossibleMatch) {
      let nextLookupCount = currentCount;
      const shouldBill = !priorAccess.hasDirectContact;

      if (shouldBill && currentCount >= lookupLimit) {
        return NextResponse.json(
          {
            error: "Monthly enrichment limit reached",
            code: "LOOKUP_LIMIT_REACHED",
            lookupCount: currentCount,
            lookupLimit,
          },
          { status: 429 }
        );
      }

      if (shouldBill || schemaState.uceHasPayloadColumns) {
        await upsertUserContactAccess(
          supabase,
          buildUserContactAccessRow({
            userId: user.id,
            restaurantId: String(restaurantId),
            personName: accessPersonName,
            phone: cachedPossibleMatch.phone,
            email: cachedPossibleMatch.email,
            phoneType: cachedPossibleMatch.phone_type,
            carrier: cachedPossibleMatch.carrier,
            carrierType: cachedPossibleMatch.carrier_type,
            sources: ["searchbug_unverified"],
            confidence: 0,
            retrievedAt: cachedPossibleMatch.retrieved_at || String(person.retrieved_at),
            verificationGrade: null,
            providerAgreement: null,
            ...(shouldBill ? { unlockedAt: new Date().toISOString() } : {}),
          }),
          schemaState
        );
      }

      if (shouldBill) {
        nextLookupCount = currentCount + 1;
        await syncEnrichmentCountCache(supabase, user.id, nextLookupCount);
      }

      return NextResponse.json({
        cached: true,
        matched: true,
        has_direct_contact: false,
        phone: cachedPossibleMatch.phone,
        email: cachedPossibleMatch.email,
        phone_type: cachedPossibleMatch.phone_type,
        carrier: cachedPossibleMatch.carrier,
        carrier_type: cachedPossibleMatch.carrier_type,
        sources: ["searchbug_unverified"],
        confidence: 0,
        retrieved_at: cachedPossibleMatch.retrieved_at || String(person.retrieved_at),
        lookupCount: nextLookupCount,
        lookupLimit,
        verified: false,
        verification_grade: null,
        match_status: "unverified_possible_match",
        match_basis: cachedPossibleMatch.basis,
        match_reasons: cachedPossibleMatch.reasons,
        match_provider: cachedPossibleMatch.provider,
      });
    }

    // A recent lookup on this person found no contact. Give the same answer
    // without a new provider call. Nothing was delivered, so no quota is used.
    const storedRetrievedAt =
      storedLookup && typeof storedLookup.retrieved_at === "string"
        ? Date.parse(storedLookup.retrieved_at)
        : NaN;

    if (
      !cachedHasDirectContact &&
      !cachedPossibleMatch &&
      Number.isFinite(storedRetrievedAt) &&
      Date.now() - storedRetrievedAt < NOT_FOUND_RECHECK_MS
    ) {
      const match = readContactMatchProvenance(person.contact_match);

      return NextResponse.json({
        cached: true,
        matched: false,
        has_direct_contact: false,
        phone: null,
        email: null,
        phone_type: null,
        carrier: null,
        carrier_type: null,
        sources: [],
        confidence: 0,
        retrieved_at: String(storedLookup?.retrieved_at),
        lookupCount: currentCount,
        lookupLimit,
        verified: false,
        verification_grade: null,
        provider_agreement: null,
        match_status: null,
        match_basis: match?.basis ?? [],
        match_reasons: match?.reasons ?? [],
        match_provider: match?.provider ?? null,
        phones: [],
        emails: [],
      });
    }

    if (currentCount >= lookupLimit) {
      return NextResponse.json(
        {
          error: "Monthly enrichment limit reached",
          code: "LOOKUP_LIMIT_REACHED",
          lookupCount: currentCount,
          lookupLimit,
        },
        { status: 429 }
      );
    }

    const existingPersonPhone =
      (typeof person.phone_number === "string" && person.phone_number) ||
      (typeof personContactInfo?.phone === "string" && personContactInfo.phone) ||
      extractRestaurantPhone(restaurant as JsonRecord);

    const company =
      restaurant.restaurant_name ||
      restaurant.business_entity_name ||
      null;

    const { fname, mname, lname } = resolvedSearchName;
    const city = String(restaurant.city || "");
    const state = String(restaurant.state || "");

    // PDL person/enrich returned 0 phones and 0 emails across all 154 prod
    // lookups (May 26 - Oct 1 2026) while billing $0.28 per match, so it is
    // off unless explicitly re-enabled.
    const shouldCallPDL =
      isPdlContactEnrichmentEnabled() &&
      Boolean(process.env.PEOPLEDATALABS_API_KEY?.trim());

    const shouldCallSearchbug = Boolean(process.env.SEARCHBUG_API_KEY && process.env.SEARCHBUG_CO_CODE);

    if (!shouldCallPDL && !shouldCallSearchbug) {
      return NextResponse.json(
        { error: "No enrichment providers are configured" },
        { status: 500 }
      );
    }

    const enrichmentParams = {
      personName: resolvedSearchName.display || readName(person) || String(personName),
      phone: existingPersonPhone,
      company,
      city: city || null,
      state: state || null,
      postalCode: restaurant.zip_code || null,
    };

    const pdlStart = Date.now();

    let pdlError: string | null = !shouldCallPDL
      ? "People Data Labs API is not configured"
      : null;

    let pdlResult: PDLEnrichmentResult | null = null;

    if (shouldCallPDL) {
      try {
        pdlResult = await callPeopleDataLabsEnrichment(enrichmentParams);
      } catch (error) {
        pdlError =
          error instanceof Error
            ? error.message
            : "People Data Labs enrichment failed";
      }
    }

    // PDL Identify fallback — when Enrichment returns no match, try Identify
    let pdlUsedIdentify = false;

    if (
      shouldCallPDL &&
      !pdlError &&
      pdlResult &&
      pdlResult.summary.status !== "matched"
    ) {
      try {
        const identifyResult = await callPeopleDataLabsIdentify(enrichmentParams);

        if (identifyResult && identifyResult.summary.status === "matched") {
          pdlResult = identifyResult;
          pdlUsedIdentify = true;
        }
      } catch {
        // Identify is best-effort, don't fail the enrichment
      }
    }

    const effectivePdlResult: PDLEnrichmentResult =
      pdlResult || {
        provider: "peopledatalabs",
        phones: [],
        emails: [],
        scored_phones: [],
        summary: buildUnavailablePDLSummary(pdlError),
      };

    const pdlLatency = Date.now() - pdlStart;
    const pdlMatched = effectivePdlResult.summary.status === "matched";

    const pdlReturnedDirectContact = Boolean(
      pdlMatched &&
        (effectivePdlResult.phones.length > 0 || effectivePdlResult.emails.length > 0)
    );

    const shouldEscalateToSearchbug =
      shouldCallSearchbug && (!shouldCallPDL || !pdlReturnedDirectContact);

    const searchbugStart = Date.now();

    const searchbugResult = shouldEscalateToSearchbug
      ? await callSearchBug({ fname, lname, mname, city, state })
      : null;

    const searchbugLatency = shouldEscalateToSearchbug
      ? Date.now() - searchbugStart
      : 0;

    const pdlAttempt = {
      strategy: effectivePdlResult.summary.selected_strategy || "none",
      endpoint: pdlUsedIdentify
        ? "https://api.peopledatalabs.com/v5/person/identify"
        : "https://api.peopledatalabs.com/v5/person/enrich",
      request_payload: {
        personName: readName(person) || String(personName),
        phone: existingPersonPhone || null,
        company: company || null,
        city: city || null,
        state: state || null,
        postalCode: restaurant.zip_code || null,
        used_identify_fallback: pdlUsedIdentify,
      },
      response_status: !shouldCallPDL ? null : pdlError ? 500 : pdlMatched ? 200 : 404,
      provider_status: !shouldCallPDL
        ? "not_configured"
        : pdlError
        ? "error"
        : pdlMatched
        ? "matched"
        : "not_found",
      matched: pdlMatched,
      likelihood: effectivePdlResult.summary.likelihood,
      matched_fields: effectivePdlResult.summary.matched_fields || [],
      latency_ms: pdlLatency,
      error: pdlError,
    };

    const searchbugMatched = Boolean(
      searchbugResult &&
        (searchbugResult.attempt.matched ||
          searchbugResult.phones.length > 0 ||
          searchbugResult.emails.length > 0)
    );

    // ── Identity check: a people-search hit is only the owner's contact when
    // it corroborates the lead (address / filing / city-state). ──
    let searchbugAssessment: PeopleSearchMatchAssessment | null = null;

    let searchbugSelected: { phones: SearchbugPhone[]; emails: string[] } = {
      phones: [],
      emails: [],
    };

    if (searchbugResult && searchbugResult.people.length > 0) {
      searchbugAssessment = assessPeopleSearchMatch(
        searchbugResult.candidates,
        buildLeadIdentityContext({
          restaurant: restaurant as JsonRecord,
          person,
          personName: resolvedSearchName.display || searchName || String(personName),
          personOnLead: Boolean(found),
        })
      );

      if (searchbugAssessment.candidateIndex !== null) {
        searchbugSelected = searchbugContactsFor(
          searchbugResult.people[searchbugAssessment.candidateIndex]
        );
      }
    }

    const searchbugVerified = searchbugAssessment?.status === "verified";

    const acceptedSearchbug = searchbugVerified
      ? searchbugSelected
      : { phones: [] as SearchbugPhone[], emails: [] as string[] };

    const possibleSearchbug =
      searchbugAssessment && !searchbugVerified &&
      (searchbugSelected.phones.length > 0 || searchbugSelected.emails.length > 0)
        ? searchbugSelected
        : null;

    const searchbugReturnedDirectContact = Boolean(
      acceptedSearchbug.phones.length > 0 || acceptedSearchbug.emails.length > 0
    );

    // ── Merge phones from all providers ──
    const mergedPhoneMap = new Map<string, SearchbugPhone>();

    for (const p of effectivePdlResult.phones) {
      const key = normalizeDigits(String(p.number || ""));

      if (!key || mergedPhoneMap.has(key)) continue;
      mergedPhoneMap.set(key, {
        number: String(p.number || ""),
        type: String(p.type || "unknown"),
        carrier_type: String(p.carrier_type || ""),
        carrier: String(p.carrier || ""),
        is_subject_phone: Boolean(p.is_subject_phone),
      });
    }

    for (const p of acceptedSearchbug.phones) {
      const key = normalizeDigits(p.number);

      if (!key || mergedPhoneMap.has(key)) continue;
      mergedPhoneMap.set(key, p);
    }

    const mergedEmailSeen = new Set<string>();
    const mergedEmails: string[] = [];

    for (const email of [...effectivePdlResult.emails, ...acceptedSearchbug.emails]) {
      const cleaned = String(email || "").trim();

      if (!cleaned) continue;
      const k = cleaned.toLowerCase();

      if (mergedEmailSeen.has(k)) continue;
      mergedEmailSeen.add(k);
      mergedEmails.push(cleaned);
    }

    // ── Score phones with enhanced cross-provider corroboration ──
    const pdlPhoneKeys = new Set(
      effectivePdlResult.scored_phones.map((p) => normalizeDigits(String(p.number || "")))
    );

    const searchbugPhoneKeys = new Set(
      acceptedSearchbug.phones.map((p) => normalizeDigits(p.number))
    );

    const scoredMap = new Map<string, { number: string; confidence: number; type: string; sources: string[]; isSubjectPhone: boolean }>();

    for (const phone of effectivePdlResult.scored_phones) {
      const key = normalizeDigits(String(phone.number || ""));

      if (!key) continue;
      scoredMap.set(key, {
        number: String(phone.number || ""),
        confidence: Number(phone.confidence || 0),
        type: String(phone.type || "unknown"),
        sources: Array.isArray(phone.sources) ? phone.sources : ["pdl"],
        isSubjectPhone: Boolean(phone.isSubjectPhone),
      });
    }

    // Enhanced SearchBug scoring (replaces flat 0.52)
    for (const phone of acceptedSearchbug.phones) {
      const key = normalizeDigits(phone.number);

      if (!key) continue;

      // Cross-provider corroboration check
      if (scoredMap.has(key)) {
        const existing = scoredMap.get(key);

        if (existing && !existing.sources.includes("searchbug")) {
          existing.sources = [...existing.sources, "searchbug"];
          // Enhanced corroboration bonus: +0.15 when both providers agree
          existing.confidence = Math.min(1, Number((existing.confidence + 0.15).toFixed(2)));
          scoredMap.set(key, existing);
        }

        continue;
      }

      // Calculate SearchBug-specific confidence (not flat 0.52)
      let sbConfidence = 0.35; // base

      if (isMobileType(phone.type || "")) sbConfidence += 0.15;

      if (phone.is_subject_phone) sbConfidence += 0.10;
      // Fewer total results = more confident in each
      const totalSbPhones = acceptedSearchbug.phones.length || 1;

      if (totalSbPhones === 1) sbConfidence += 0.10;
      else if (totalSbPhones <= 3) sbConfidence += 0.05;

      // A number last seen with the person 3+ years ago is likely
      // reassigned or dead (Trestle graded those F).
      if (phoneIsStale(phone)) sbConfidence -= 0.15;

      // SearchBug's first phone for the person is its best (graded A on every
      // paid hit checked); keep it first when the scores tie.
      if (phone === acceptedSearchbug.phones[0]) sbConfidence += 0.05;

      scoredMap.set(key, {
        number: phone.number,
        confidence: Math.min(1, Math.max(0, Number(sbConfidence.toFixed(2)))),
        type: phone.type || "unknown",
        sources: ["searchbug"],
        isSubjectPhone: phone.is_subject_phone,
      });
    }

    // Determine provider agreement
    const allPhoneKeys = new Set(Array.from(pdlPhoneKeys).concat(Array.from(searchbugPhoneKeys)).filter(Boolean));
    const sharedKeys = Array.from(pdlPhoneKeys).filter((k) => k && searchbugPhoneKeys.has(k));
    let providerAgreement: "unanimous" | "partial" | "conflicting" | "single_source" = "single_source";

    if (pdlPhoneKeys.size > 0 && searchbugPhoneKeys.size > 0) {
      if (sharedKeys.length > 0 && sharedKeys.length === allPhoneKeys.size) {
        providerAgreement = "unanimous";
      } else if (sharedKeys.length > 0) {
        providerAgreement = "partial";
      } else {
        providerAgreement = "conflicting";
      }
    }

    let scoredPhones = Array.from(scoredMap.values()).sort((a, b) => b.confidence - a.confidence);

    // ── Trestle Phone Validation — filter out dead numbers ──
    const shouldCallTrestle = Boolean(process.env.TRESTLE_API_KEY?.trim());
    let trestleValidationResults: Array<{ key: string; result: Awaited<ReturnType<typeof validatePhoneWithTrestle>> }> = [];

    if (shouldCallTrestle && scoredPhones.length > 0) {
      const topCandidates = scoredPhones.slice(0, 3);

      const validationPromises = topCandidates.map(async (phone) => {
        const result = await validatePhoneWithTrestle(phone.number);

        return { key: normalizeDigits(phone.number), result };
      });

      trestleValidationResults = await Promise.all(validationPromises);

      // Filter out invalid/disconnected phones
      const invalidKeys = new Set<string>();

      for (const { key, result } of trestleValidationResults) {
        if (!result.is_valid || (result.activity_score >= 0 && result.activity_score < 20)) {
          invalidKeys.add(key);
        }

        // Update carrier/type info from Trestle if better
        const entry = mergedPhoneMap.get(key);

        if (entry && result.carrier && !entry.carrier) {
          entry.carrier = result.carrier;
        }

        if (entry && result.line_type && result.line_type !== "unknown") {
          entry.type = result.line_type;
        }
      }

      if (invalidKeys.size > 0 && invalidKeys.size < scoredPhones.length) {
        // Only filter if we'd still have candidates left
        scoredPhones = scoredPhones.filter(
          (p) => !invalidKeys.has(normalizeDigits(p.number))
        );
      }
    }

    // ── Trestle Real Contact — verify phone-person correlation ──
    let verificationGrade: TrestleContactGrade = "unknown";
    let verificationLatency = 0;
    let verificationError: string | null = null;
    let verificationCalls = 0;
    let verificationBilledCalls = 0;
    let verificationNameMatch: boolean | null = null;

    if (shouldCallTrestle && scoredPhones.length > 0) {
      // Verify top candidate(s) — try up to 2 if first fails
      for (let vi = 0; vi < Math.min(2, scoredPhones.length); vi++) {
        const candidate = scoredPhones[vi];

        const verifyResult = await verifyWithTrestleRealContact({
          phone: candidate.number,
          firstName: fname,
          lastName: lname,
        });

        verificationLatency += verifyResult.latency_ms;
        verificationCalls += 1;

        if (verifyResult.error) {
          console.error("[ContactEnrichment] Trestle Real Contact error:", verifyResult.error);
          verificationError = verifyResult.error;
          break; // Don't retry on API errors
        }

        verificationBilledCalls += 1;

        verificationNameMatch = verifyResult.phone_name_match;
        const adjustment = trestleGradeConfidenceAdjustment(verifyResult.grade);
        candidate.confidence = Math.min(1, Math.max(0, Number((candidate.confidence + adjustment).toFixed(2))));
        verificationGrade = verifyResult.grade;

        if (verifyResult.grade === "F" && vi === 0 && scoredPhones.length > 1) {
          // First candidate failed verification — try second
          continue;
        }

        if (verifyResult.grade === "F") {
          // Both candidates failed or only one candidate
          break;
        }

        // Grade A-D: accept this candidate (with adjusted confidence)
        if (vi > 0) {
          // We promoted the second candidate — re-sort
          scoredPhones.sort((a, b) => b.confidence - a.confidence);
        }

        break;
      }
    }

    // Re-sort after all adjustments
    scoredPhones.sort((a, b) => b.confidence - a.confidence);
    const bestScored = scoredPhones[0] || null;
    const bestPhone = bestScored?.number || "";
    const bestPhoneType = bestScored?.type || "";
    const bestEmail = mergedEmails[0] || null;

    const summaryWithLocalDiagnostics: PDLEnrichmentSummary = {
      ...effectivePdlResult.summary,
      diagnostics: {
        ...(effectivePdlResult.summary.diagnostics || {
          provider_outcome:
            effectivePdlResult.summary.status === "matched" ? "matched" : "not_found",
          contact_outcome:
            effectivePdlResult.summary.availability_only
              ? "availability_only"
              : effectivePdlResult.phones.length > 0 || effectivePdlResult.emails.length > 0
              ? "direct_contact"
              : "none",
          attempted_strategy_count: effectivePdlResult.summary.attempted_strategies.length,
          matched_field_count: effectivePdlResult.summary.matched_fields.length,
        }),
        local_match_mode: localMatchMode,
        local_source: (sourceColumn as "people" | null) ?? null,
      },
    };

    const lookupId = randomUUID();

    const baseLog = {
      lookup_id: lookupId,
      user_id: user.id,
      restaurant_id: String(restaurantId),
      restaurant_name:
        restaurant.restaurant_name ||
        restaurant.business_entity_name ||
        null,
      person_name: String(personName),
      city: restaurant.city || null,
      state: restaurant.state || null,
      lat:
        typeof (restaurant as JsonRecord).lat === "number"
          ? (restaurant as JsonRecord).lat
          : typeof (restaurant as JsonRecord).latitude === "number"
          ? (restaurant as JsonRecord).latitude
          : null,
      lon:
        typeof (restaurant as JsonRecord).lon === "number"
          ? (restaurant as JsonRecord).lon
          : typeof (restaurant as JsonRecord).longitude === "number"
          ? (restaurant as JsonRecord).longitude
          : null,
    };

    const pdlCost = estimatedCost("pdl", pdlAttempt.matched);
    const usageRows: Array<Record<string, unknown>> = [];

    if (shouldCallPDL) usageRows.push(
      {
        ...baseLog,
        provider: "pdl",
        endpoint: pdlAttempt.endpoint,
        request_strategy: pdlAttempt.strategy,
        request_payload: pdlAttempt.request_payload,
        response_status: pdlAttempt.response_status,
        provider_status: pdlAttempt.provider_status,
        matched: pdlAttempt.matched,
        likelihood: pdlAttempt.likelihood,
        phone_count: effectivePdlResult.phones.length,
        email_count: effectivePdlResult.emails.length,
        latency_ms: pdlAttempt.latency_ms,
        is_billable: pdlCost > 0,
        estimated_cost_usd: Number(pdlCost.toFixed(4)),
        error: pdlAttempt.error,
        response_summary: {
          escalation_level: 1,
          escalated_to_searchbug: shouldEscalateToSearchbug,
          matched_fields: pdlAttempt.matched_fields,
          summary: summaryWithLocalDiagnostics,
        },
      },
    );

    if (searchbugResult) {
      // SearchBug is only treated as billable when it returns a match.
      // Misses/no-result calls should log for observability with $0 cost.
      const searchbugBillable = searchbugMatched;
      const sbCost = estimatedCost("searchbug", searchbugBillable);
      usageRows.push({
        ...baseLog,
        provider: "searchbug",
        endpoint: searchbugResult.attempt.endpoint,
        request_strategy: searchbugResult.attempt.strategy,
        request_payload: searchbugResult.attempt.request_payload,
        response_status: searchbugResult.attempt.response_status,
        provider_status: searchbugResult.attempt.provider_status,
        matched: searchbugMatched,
        likelihood: null,
        phone_count: searchbugSelected.phones.length,
        email_count: searchbugSelected.emails.length,
        latency_ms: searchbugResult.attempt.latency_ms || searchbugLatency,
        is_billable: sbCost > 0,
        estimated_cost_usd: Number(sbCost.toFixed(4)),
        error: searchbugResult.attempt.error,
        response_summary: {
          escalation_level: 2,
          escalated_from_provider: shouldCallPDL ? "pdl" : null,
          matched_fields: searchbugAssessment?.basis ?? [],
          match_status: searchbugAssessment?.status ?? null,
          match_basis: searchbugAssessment?.basis ?? [],
          match_reasons: searchbugAssessment?.reasons ?? [],
          candidate_count: searchbugResult.people.length,
          candidate_address_count:
            searchbugResult.candidates.reduce((n, c) => n + c.addresses.length, 0),
        },
      });
    }

    // Log every Trestle call, including errors. Before Nov 2026 only graded
    // calls were logged, which hid that Real Contact was called on a version
    // path (3.2) that does not exist and returned 403 on every lookup.
    const trestleValidationErrors = trestleValidationResults
      .map(({ result }) => result.error)
      .filter((error): error is string => Boolean(error));

    const trestleWasUsed =
      shouldCallTrestle && (trestleValidationResults.length > 0 || verificationCalls > 0);

    if (trestleWasUsed) {
      if (!verificationError && trestleValidationErrors.length > 0) {
        verificationError = trestleValidationErrors[0];
      }

      // Only answered calls bill: $0.015 per validation, $0.03 per Real Contact.
      const trestleCost =
        (trestleValidationResults.length - trestleValidationErrors.length) * 0.015 +
        verificationBilledCalls * 0.03;

      usageRows.push({
        ...baseLog,
        provider: "trestle",
        endpoint: "https://api.trestleiq.com/1.1/real_contact",
        request_strategy: "phone_validation_and_real_contact",
        request_payload: {
          phone: bestPhone || null,
          first_name: fname,
          last_name: lname,
          validation_count: trestleValidationResults.length,
        },
        response_status: verificationError ? 500 : 200,
        provider_status: verificationError ? "error" : "matched",
        matched: verificationGrade === "A" || verificationGrade === "B",
        likelihood: null,
        phone_count: 0,
        email_count: 0,
        latency_ms: verificationLatency,
        is_billable: trestleCost > 0,
        estimated_cost_usd: Number(trestleCost.toFixed(4)),
        error: verificationError,
        response_summary: {
          escalation_level: 3,
          escalated_from_provider: bestScored?.sources?.includes("searchbug")
            ? "searchbug"
            : "pdl",
          verification_grade: verificationGrade,
          phone_name_match: verificationNameMatch,
          real_contact_calls: verificationCalls,
          provider_agreement: providerAgreement,
          phones_validated: trestleValidationResults.length,
          validation_errors: trestleValidationErrors,
        },
      });
    }

    for (const row of usageRows) {
      const summary = row.response_summary && typeof row.response_summary === "object"
        ? (row.response_summary as JsonRecord)
        : {};

      row.response_summary = { ...summary, lead_kind: leadKind };
    }

    await insertUsageLogs(supabase, usageRows, serviceClient, schemaState);

    // A failed provider call is not "no contact found". Say so, so the user
    // is not told the owner has no phone when the lookup never ran.
    const searchbugFailed = Boolean(
      searchbugResult &&
        ["provider_error", "http_error", "network_error"].includes(
          searchbugResult.attempt.provider_status
        )
    );

    if (searchbugFailed && !pdlReturnedDirectContact) {
      return NextResponse.json(
        {
          error: "Contact lookup is unavailable right now. You were not charged.",
          code: "CONTACT_PROVIDER_UNAVAILABLE",
          lookupCount: currentCount,
          lookupLimit,
        },
        { status: 503 }
      );
    }

    const lookedUpAt = new Date().toISOString();
    const isVerified = verificationGrade === "A" || verificationGrade === "B";
    const responseBestPhoneKey = normalizeDigits(bestPhone);

    const responseBestPhoneEntry = responseBestPhoneKey
      ? mergedPhoneMap.get(responseBestPhoneKey)
      : null;

    const responseSources: string[] = [];

    if (pdlReturnedDirectContact) responseSources.push("pdl");

    if (searchbugReturnedDirectContact) responseSources.push("searchbug");

    if (isVerified) responseSources.push("trestle_verified");

    const responseConfidence =
      bestScored?.confidence ?? summaryWithLocalDiagnostics?.confidence ?? 0;

    const foundDirectContact = hasDirectContact(bestPhone, bestEmail);

    // Provenance of a people-search answer: which provider, whether it
    // corroborated the lead, and on what basis.
    const contactMatch: ContactMatchProvenance | null = searchbugAssessment
      ? {
          status: searchbugAssessment.status,
          provider: "searchbug",
          basis: searchbugAssessment.basis,
          reasons: searchbugAssessment.reasons,
          candidate_count: searchbugAssessment.candidateCount,
          checked_at: lookedUpAt,
        }
      : null;

    const possibleMatch: UnverifiedPossibleMatch | null =
      possibleSearchbug && searchbugAssessment && !foundDirectContact
        ? {
            phone: possibleSearchbug.phones[0]?.number || null,
            email: possibleSearchbug.emails[0] || null,
            phone_type: possibleSearchbug.phones[0]?.type || null,
            carrier: possibleSearchbug.phones[0]?.carrier || null,
            carrier_type: possibleSearchbug.phones[0]?.carrier_type || null,
            provider: "searchbug",
            basis: searchbugAssessment.basis,
            reasons: searchbugAssessment.reasons,
            candidate_count: searchbugAssessment.candidateCount,
            retrieved_at: lookedUpAt,
          }
        : null;

    // Every phone and email of the chosen SearchBug person, best first. A hit
    // costs $0.79, so all of it is kept, not just the best number.
    const searchbugContacts = {
      phones: searchbugSelected.phones.map((phone): SavedContactPhone => ({
        number: phone.number,
        type: phone.type && phone.type !== "unknown" ? phone.type : null,
        carrier: phone.carrier || null,
        carrier_type: phone.carrier_type || null,
        last_seen: phone.last_seen ?? null,
        stale: phoneIsStale(phone),
      })),
      emails: searchbugSelected.emails,
    };

    // Only a verified hit's lists are the owner's contacts.
    const deliveredLists = foundDirectContact && searchbugVerified
      ? searchbugContacts
      : { phones: [] as SavedContactPhone[], emails: [] as string[] };

    // The person fields a later lookup reveals from the stored result.
    const lookupPatch: JsonRecord = {
      retrieved_at: lookedUpAt,
      lead_kind: leadKind,
      ...(contactMatch ? { contact_match: contactMatch } : {}),
      ...(searchbugAssessment?.candidateIndex != null
        ? { searchbug_contacts: { status: searchbugAssessment.status, ...searchbugContacts } }
        : {}),
      ...(foundDirectContact
        ? {
            phone: bestPhone || null,
            email: bestEmail || null,
            phone_type: bestPhoneType || null,
            carrier: responseBestPhoneEntry?.carrier || null,
            carrier_type: responseBestPhoneEntry?.carrier_type || null,
            sources: responseSources,
            confidence: responseConfidence,
            verification_grade:
              verificationGrade !== "unknown" ? verificationGrade : null,
            provider_agreement: providerAgreement,
            contact_sources: [...responseSources, "provider_lookup"],
            phones: deliveredLists.phones,
            emails: deliveredLists.emails,
          }
        : {}),
      ...(possibleMatch ? { unverified_possible_match: possibleMatch } : {}),
    };

    // Only record access and count against quota when the user received
    // contact info: a corroborated contact, or a clearly-labelled unverified
    // possible match (the paid lookup was spent on it either way).
    // Provider-only matches and availability-only responses are logged above,
    // but do not consume the user's visible enrichment allowance.
    const deliveredPhone = foundDirectContact ? bestPhone || null : possibleMatch?.phone ?? null;
    const deliveredEmail = foundDirectContact ? bestEmail || null : possibleMatch?.email ?? null;
    const didMatch = hasDirectContact(deliveredPhone, deliveredEmail);

    const matchStatus = foundDirectContact
      ? searchbugReturnedDirectContact
        ? "verified"
        : null
      : possibleMatch
        ? "unverified_possible_match"
        : null;

    const deliveredPhoneType = foundDirectContact ? bestPhoneType || null : possibleMatch?.phone_type ?? null;

    const deliveredCarrier = foundDirectContact
      ? responseBestPhoneEntry?.carrier || null
      : possibleMatch?.carrier ?? null;

    const deliveredCarrierType = foundDirectContact
      ? responseBestPhoneEntry?.carrier_type || null
      : possibleMatch?.carrier_type ?? null;

    const deliveredSources = foundDirectContact
      ? responseSources
      : possibleMatch
        ? ["searchbug_unverified"]
        : responseSources;

    // Store every completed answer, including "no contact found", before the
    // per-user access write, which can throw. A failed provider call returned
    // 503 above and is never stored. A failed store costs a repeat lookup, so
    // log it and carry on.
    if (searchbugMatched || foundDirectContact || (searchbugResult && !searchbugFailed)) {
      const { error: storeError } = serviceClient
        ? await serviceClient.from(LOOKUP_RESULTS_TABLE).upsert(
            {
              restaurant_id: String(restaurantId),
              person_key: personKey,
              person_name: readName(person) || String(personName),
              provider: searchbugResult ? "searchbug" : "pdl",
              match_status: matchStatus,
              phone: deliveredPhone,
              email: deliveredEmail,
              person_patch: lookupPatch,
              provider_response: searchbugResult
                ? {
                    request: searchbugResult.attempt.request_payload,
                    people: searchbugResult.people,
                  }
                : null,
              lookup_id: lookupId,
              user_id: user.id,
              retrieved_at: lookedUpAt,
              updated_at: lookedUpAt,
            },
            { onConflict: "restaurant_id,person_key" }
          )
        : { error: { message: "service client unavailable" } };

      if (storeError) {
        console.error("[ContactEnrichment] Failed to store lookup result:", storeError.message);
      }
    }

    let nextLookupCount = currentCount;

    if (didMatch) {
      const shouldCountDirectUnlock = !priorAccess.hasDirectContact;

      if (shouldCountDirectUnlock) {
        if (currentCount >= lookupLimit) {
          return NextResponse.json(
            {
              error: "Monthly enrichment limit reached",
              code: "LOOKUP_LIMIT_REACHED",
              lookupCount: currentCount,
              lookupLimit,
            },
            { status: 429 }
          );
        }

        nextLookupCount = currentCount + 1;
      }

      await upsertUserContactAccess(
        supabase,
        buildUserContactAccessRow({
          userId: user.id,
          restaurantId,
          personName: accessPersonName,
          phone: deliveredPhone,
          email: deliveredEmail,
          phoneType: deliveredPhoneType,
          carrier: deliveredCarrier,
          carrierType: deliveredCarrierType,
          sources: deliveredSources,
          confidence: foundDirectContact ? responseConfidence : 0,
          retrievedAt: lookedUpAt,
          verificationGrade:
            foundDirectContact && verificationGrade !== "unknown" ? verificationGrade : null,
          providerAgreement: foundDirectContact ? providerAgreement : null,
          unlockedAt: shouldCountDirectUnlock ? lookedUpAt : undefined,
        }),
        schemaState
      );

      if (shouldCountDirectUnlock) {
        await syncEnrichmentCountCache(supabase, user.id, nextLookupCount);
      }
    }

    return NextResponse.json({
      cached: false,
      matched: didMatch,
      has_direct_contact: foundDirectContact,
      phone: deliveredPhone,
      email: deliveredEmail,
      phone_type: deliveredPhoneType,
      carrier: deliveredCarrier,
      carrier_type: deliveredCarrierType,
      sources: deliveredSources,
      confidence: foundDirectContact ? responseConfidence : 0,
      retrieved_at: lookedUpAt,
      lookupCount: nextLookupCount,
      lookupLimit,
      verified: foundDirectContact && isVerified,
      verification_grade:
        foundDirectContact && verificationGrade !== "unknown" ? verificationGrade : null,
      provider_agreement: providerAgreement,
      match_status: matchStatus,
      match_basis: contactMatch?.basis ?? [],
      match_reasons: contactMatch?.reasons ?? [],
      match_provider: contactMatch?.provider ?? null,
      phones: deliveredLists.phones,
      emails: deliveredLists.emails,
    });
    } catch (e) {
    console.error("Lookup error:", e);

    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
    }
  };
}

export const postEnrichment = createEnrichmentPostHandler();
