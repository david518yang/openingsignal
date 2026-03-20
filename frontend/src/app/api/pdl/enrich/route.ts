import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@/lib/supabase-server";
import { hasActiveSubscriptionStatus } from "@/lib/onboarding-routing";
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

type JsonRecord = Record<string, unknown>;
type LookupCountColumn = "pdl_enrichment_count" | "searchbug_lookup_count";
type ProviderName = "pdl" | "searchbug";

interface SearchbugPhone {
  number: string;
  type: string;
  carrier_type: string;
  carrier: string;
  is_subject_phone: boolean;
}

interface SearchbugResult {
  phones: SearchbugPhone[];
  emails: string[];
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

interface LookupCounter {
  count: number;
  column: LookupCountColumn | null;
  usageMonth: string | null;
}

type EnrichmentAccessTier = "basic" | "pro" | "trial" | "team" | "free" | null;

type EnrichmentAccessProfile = {
  tier?: string | null;
  team_id?: string | null;
  subscription_status?: string | null;
} | null;

function parseJsonSafe(value: unknown) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  if (typeof value !== "string") return null;
  const s = value.trim();
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function readName(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const name = (value as JsonRecord).name;
  return typeof name === "string" ? name.trim() : "";
}

function normalizeNameForMatch(value: string): string {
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

function isMissingColumnError(error: unknown, column: string): boolean {
  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: unknown }).message || "")
      : "";
  return message.includes(column) && message.includes("schema cache");
}

function isNoRowsError(error: unknown): boolean {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code || "")
      : "";
  return code === "PGRST116";
}

function isMissingTableError(error: unknown, tableName: string): boolean {
  if (!error || typeof error !== "object") return false;
  const code = String((error as { code?: unknown }).code || "");
  const message = String((error as { message?: unknown }).message || "");
  return code === "42P01" || message.includes(`relation \"${tableName}\" does not exist`);
}

function monthStartUTC(date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

function monthKeyFromDate(value: unknown): string | null {
  if (typeof value !== "string" || value.length < 7) return null;
  return value.slice(0, 7);
}

function normalizeTier(value: unknown): EnrichmentAccessTier {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  if (
    normalized === "basic" ||
    normalized === "pro" ||
    normalized === "trial" ||
    normalized === "team" ||
    normalized === "free"
  ) {
    return normalized;
  }
  return null;
}

function hasContactEnrichmentAccess(profile: EnrichmentAccessProfile): boolean {
  if (!profile) return false;
  if (profile.team_id) return true;

  const tier = normalizeTier(profile.tier);
  if (tier !== "pro" && tier !== "team" && tier !== "trial") return false;

  return hasActiveSubscriptionStatus(profile.subscription_status);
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

function parseName(fullName: string): {
  fname: string;
  mname: string;
  lname: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { fname: "", mname: "", lname: "" };
  if (parts.length === 1) return { fname: parts[0], mname: "", lname: "" };
  if (parts.length === 2) return { fname: parts[0], mname: "", lname: parts[1] };
  return {
    fname: parts[0],
    mname: parts.slice(1, -1).join(" "),
    lname: parts[parts.length - 1],
  };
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

async function callSearchBug(params: {
  fname: string;
  lname: string;
  mname: string;
  city: string;
  state: string;
}): Promise<SearchbugResult> {
  const endpoint = "https://data.searchbug.com/api/search.aspx";
  const requestPayload: Record<string, unknown> = {
    FNAME: params.fname,
    LNAME: params.lname,
    MNAME: params.mname || null,
    CITY: params.city || null,
    STATE: params.state || null,
  };

  const apiKey = process.env.SEARCHBUG_API_KEY;
  const coCode = process.env.SEARCHBUG_CO_CODE;
  if (!apiKey || !coCode) {
    return {
      phones: [],
      emails: [],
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
  if (params.mname) searchParams.set("MNAME", params.mname);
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
      return {
        phones: [],
        emails: [],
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
    const rowCount = Number.parseInt(String(data?.rows || "0"), 10) || 0;
    const people =
      data && typeof data.people === "object" && data.people
        ? ((data.people as JsonRecord).person as unknown)
        : null;
    const firstResult = Array.isArray(people)
      ? people[0]
      : people && typeof people === "object"
      ? people
      : null;

    const rawPhones =
      firstResult && typeof firstResult === "object"
        ? ((firstResult as JsonRecord).phones as JsonRecord | undefined)?.phone
        : null;
    const phoneRows = Array.isArray(rawPhones)
      ? rawPhones
      : rawPhones
      ? [rawPhones]
      : [];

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
        is_subject_phone: item.possibleSubjectPhone === "Yes",
      });
    }

    const emailRecords =
      firstResult && typeof firstResult === "object"
        ? ((firstResult as JsonRecord).emailRecords as JsonRecord | undefined)
            ?.emailRecord
        : null;
    const emailRows = Array.isArray(emailRecords)
      ? emailRecords
      : emailRecords
      ? [emailRecords]
      : [];

    const emails: string[] = [];
    const emailSeen = new Set<string>();
    for (const rec of emailRows) {
      if (!rec || typeof rec !== "object") continue;
      const item = rec as JsonRecord;
      const emailObj =
        item.email && typeof item.email === "object"
          ? (item.email as JsonRecord)
          : null;
      const address = typeof emailObj?.emailAddress === "string" ? emailObj.emailAddress.trim() : "";
      if (!address) continue;
      const key = address.toLowerCase();
      if (emailSeen.has(key)) continue;
      emailSeen.add(key);
      emails.push(address);
    }

    return {
      phones,
      emails,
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
    return {
      phones: [],
      emails: [],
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

async function readLookupCounter(
  supabase: SupabaseClient,
  userId: string
): Promise<LookupCounter> {
  const primary = await supabase
    .from("profiles")
    .select("pdl_enrichment_count,enrichment_usage_month")
    .eq("user_id", userId)
    .single();

  if (!primary.error) {
    return {
      count: Number(primary.data?.pdl_enrichment_count ?? 0) || 0,
      column: "pdl_enrichment_count",
      usageMonth:
        typeof primary.data?.enrichment_usage_month === "string"
          ? primary.data.enrichment_usage_month
          : null,
    };
  }

  if (isNoRowsError(primary.error)) {
    return { count: 0, column: "pdl_enrichment_count", usageMonth: null };
  }

  const shouldFallbackLegacy =
    isMissingColumnError(primary.error, "pdl_enrichment_count") ||
    isMissingColumnError(primary.error, "enrichment_usage_month");

  if (!shouldFallbackLegacy) {
    console.error("Failed to read enrichment count:", primary.error);
    return { count: 0, column: null, usageMonth: null };
  }

  const legacy = await supabase
    .from("profiles")
    .select("searchbug_lookup_count,enrichment_usage_month")
    .eq("user_id", userId)
    .single();

  if (!legacy.error) {
    return {
      count: Number(legacy.data?.searchbug_lookup_count ?? 0) || 0,
      column: "searchbug_lookup_count",
      usageMonth:
        typeof legacy.data?.enrichment_usage_month === "string"
          ? legacy.data.enrichment_usage_month
          : null,
    };
  }

  if (isNoRowsError(legacy.error)) {
    return { count: 0, column: "searchbug_lookup_count", usageMonth: null };
  }

  if (isMissingColumnError(legacy.error, "enrichment_usage_month")) {
    const legacyNoMonth = await supabase
      .from("profiles")
      .select("searchbug_lookup_count")
      .eq("user_id", userId)
      .single();

    if (!legacyNoMonth.error) {
      return {
        count: Number(legacyNoMonth.data?.searchbug_lookup_count ?? 0) || 0,
        column: "searchbug_lookup_count",
        usageMonth: null,
      };
    }
  }

  console.error("Failed to read legacy enrichment count:", legacy.error);
  return { count: 0, column: null, usageMonth: null };
}

async function writeLookupCounter(
  supabase: SupabaseClient,
  userId: string,
  column: LookupCountColumn | null,
  countValue: number,
  monthStart: string
) {
  if (!column) return;

  const payload: Record<string, unknown> = {
    [column]: countValue,
    enrichment_usage_month: monthStart,
  };

  const write = await supabase.from("profiles").update(payload).eq("user_id", userId);
  if (!write.error) return;

  if (isMissingColumnError(write.error, "enrichment_usage_month")) {
    const fallback = await supabase
      .from("profiles")
      .update({ [column]: countValue })
      .eq("user_id", userId);
    if (!fallback.error) return;
    console.error("Failed to write lookup counter (fallback):", fallback.error);
    return;
  }

  console.error("Failed to write lookup counter:", write.error);
}

function estimatedCost(provider: ProviderName, matched: boolean): number {
  if (!matched) return 0;
  const searchbugCost = Number(process.env.SEARCHBUG_ESTIMATED_HIT_COST_USD || "0.76");
  const pdlCost = Number(process.env.PDL_ESTIMATED_MATCH_COST_USD || "0.28");
  if (provider === "searchbug") return Number.isFinite(searchbugCost) ? searchbugCost : 0;
  return Number.isFinite(pdlCost) ? pdlCost : 0;
}

async function insertUsageLogs(
  supabase: SupabaseClient,
  rows: Array<Record<string, unknown>>
) {
  if (rows.length === 0) return;
  const table = "contact_enrichment_api_calls";
  const { error } = await supabase.from(table).insert(rows);
  if (!error) return;
  if (isMissingTableError(error, table)) {
    console.warn(
      `[Lookup] Usage table '${table}' is missing. Run SQL migration to enable enrichment usage logging.`
    );
    return;
  }
  console.error("Failed to insert contact enrichment logs:", error);
}

export async function POST(request: NextRequest) {
  try {
    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createServerClient(token);
    const {
      data: { user },
    } = await supabase.auth.getUser(token);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("tier, team_id, subscription_status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!hasContactEnrichmentAccess(profile as EnrichmentAccessProfile)) {
      return NextResponse.json(
        {
          error: "Contact enrichment requires Pro",
          code: "CONTACT_ENRICHMENT_REQUIRES_PRO",
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { restaurantId, personName } = body;
    if (!restaurantId || !personName) {
      return NextResponse.json(
        { error: "restaurantId and personName are required" },
        { status: 400 }
      );
    }

    const { data: restaurant, error: fetchError } = await supabase
      .from("restaurants")
      .select("*")
      .eq("id", restaurantId)
      .single();

    if (fetchError || !restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const toArray = (v: unknown): JsonRecord[] => {
      const parsed = parseJsonSafe(v);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is JsonRecord => Boolean(item && typeof item === "object"))
        : [];
    };

    const sources: { key: string; list: JsonRecord[] }[] = [
      { key: "people", list: toArray(restaurant.people) },
    ];

    const found = findPersonInSources(sources, String(personName));
    const sourceColumn = found?.source.key ?? null;
    const people = found?.source.list ?? null;
    const personIndex = found?.index ?? -1;
    const localMatchMode = found?.mode ?? "no_local_record";

    const person: JsonRecord =
      people && personIndex >= 0
        ? (people[personIndex] as JsonRecord)
        : ({ name: String(personName).trim() } as JsonRecord);

    const personContactInfo =
      person.contact_info && typeof person.contact_info === "object"
        ? (person.contact_info as JsonRecord)
        : null;

    const lookupCounter = await readLookupCounter(supabase, user.id);
    const lookupLimit = 10;
    const activeMonthStart = monthStartUTC();
    const activeMonthKey = activeMonthStart.slice(0, 7);
    const profileMonthKey = monthKeyFromDate(lookupCounter.usageMonth);

    let currentCount = lookupCounter.count;
    if (profileMonthKey !== activeMonthKey) {
      currentCount = 0;
      await writeLookupCounter(supabase, user.id, lookupCounter.column, 0, activeMonthStart);
    }

    if (sourceColumn && (person.retrieved_at || person.pdl_lookup_at)) {
      const cachedMatched = Boolean(person.phone || person.email);

      const { data: priorAccess } = await supabase
        .from("user_contact_enrichments")
        .select("user_id")
        .eq("user_id", user.id)
        .eq("restaurant_id", String(restaurantId))
        .eq("person_name", String(personName))
        .maybeSingle();

      // Align with fresh-enrichment billing: count a lookup only when we surface
      // contact info, and only the first time this user unlocks this person (not
      // on every re-click). Enforce the monthly cap before charging.
      let nextLookupCount = currentCount;
      const shouldBillCachedReveal = !priorAccess && cachedMatched;
      if (shouldBillCachedReveal) {
        if (currentCount >= lookupLimit) {
          return NextResponse.json(
            {
              error: "Monthly enrichment limit reached",
              code: "LOOKUP_LIMIT_REACHED",
              lookupCount: currentCount,
              lookupLimit,
              lookupMonth: activeMonthStart,
            },
            { status: 429 }
          );
        }
        nextLookupCount = currentCount + 1;
        await writeLookupCounter(
          supabase,
          user.id,
          lookupCounter.column,
          nextLookupCount,
          activeMonthStart
        );
      }

      await supabase.from("user_contact_enrichments").upsert(
        {
          user_id: user.id,
          restaurant_id: String(restaurantId),
          person_name: String(personName),
        },
        { onConflict: "user_id,restaurant_id,person_name" }
      );

      return NextResponse.json({
        cached: true,
        matched: cachedMatched,
        phone: typeof person.phone === "string" ? person.phone : null,
        email: typeof person.email === "string" ? person.email : null,
        phone_type: person.phone_type || null,
        carrier: person.carrier || null,
        carrier_type: person.carrier_type || null,
        sources: Array.isArray(person.sources) ? person.sources : [],
        confidence: typeof person.confidence === "number" ? person.confidence : 0,
        retrieved_at: person.retrieved_at || person.pdl_lookup_at || null,
        lookupCount: nextLookupCount,
        lookupLimit,
        lookupMonth: activeMonthStart,
      });
    }

    if (currentCount >= lookupLimit) {
      return NextResponse.json(
        {
          error: "Monthly enrichment limit reached",
          code: "LOOKUP_LIMIT_REACHED",
          lookupCount: currentCount,
          lookupLimit,
          lookupMonth: activeMonthStart,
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
      restaurant.dba_name ||
      restaurant.business_entity_name ||
      restaurant.llc_name ||
      null;

    const { fname, mname, lname } = parseName(String(personName));
    const city = String(restaurant.city || "");
    const state = String(restaurant.state || "");

    const shouldCallPDL = Boolean(process.env.PEOPLEDATALABS_API_KEY?.trim());
    const shouldCallSearchbug = Boolean(process.env.SEARCHBUG_API_KEY && process.env.SEARCHBUG_CO_CODE);
    if (!shouldCallPDL && !shouldCallSearchbug) {
      return NextResponse.json(
        { error: "No enrichment providers are configured" },
        { status: 500 }
      );
    }

    const enrichmentParams = {
      personName: readName(person) || String(personName),
      phone: existingPersonPhone,
      company,
      city: city || null,
      state: state || null,
      postalCode: restaurant.zip_code || null,
    };

    const pdlStart = Date.now();
    const pdlPromise = shouldCallPDL
      ? callPeopleDataLabsEnrichment(enrichmentParams)
      : Promise.resolve<PDLEnrichmentResult | null>(null);

    const searchbugStart = Date.now();
    const searchbugPromise = shouldCallSearchbug
      ? callSearchBug({ fname, lname, mname, city, state })
      : Promise.resolve<SearchbugResult | null>(null);

    const [pdlSettled, searchbugSettled] = await Promise.allSettled([
      pdlPromise,
      searchbugPromise,
    ]);

    const pdlError =
      pdlSettled.status === "rejected"
        ? pdlSettled.reason instanceof Error
          ? pdlSettled.reason.message
          : "People Data Labs enrichment failed"
        : !shouldCallPDL
        ? "People Data Labs API is not configured"
        : null;
    let pdlResult =
      pdlSettled.status === "fulfilled" ? pdlSettled.value : null;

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
    const searchbugResult =
      searchbugSettled.status === "fulfilled" ? searchbugSettled.value : null;
    const searchbugLatency = Date.now() - searchbugStart;

    const pdlMatched = effectivePdlResult.summary.status === "matched";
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
    for (const p of searchbugResult?.phones || []) {
      const key = normalizeDigits(p.number);
      if (!key || mergedPhoneMap.has(key)) continue;
      mergedPhoneMap.set(key, p);
    }
    const mergedEmailSeen = new Set<string>();
    const mergedEmails: string[] = [];
    for (const email of [...effectivePdlResult.emails, ...(searchbugResult?.emails || [])]) {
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
      (searchbugResult?.phones || []).map((p) => normalizeDigits(p.number))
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
    for (const phone of searchbugResult?.phones || []) {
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
      const isMobile = /mobile|wireless|cell/i.test(phone.type || "");
      if (isMobile) sbConfidence += 0.15;
      if (phone.is_subject_phone) sbConfidence += 0.10;
      // Fewer total results = more confident in each
      const totalSbPhones = searchbugResult?.phones.length || 1;
      if (totalSbPhones === 1) sbConfidence += 0.10;
      else if (totalSbPhones <= 3) sbConfidence += 0.05;

      scoredMap.set(key, {
        number: phone.number,
        confidence: Math.min(1, Number(sbConfidence.toFixed(2))),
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

        if (verifyResult.error) {
          verificationError = verifyResult.error;
          break; // Don't retry on API errors
        }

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
        restaurant.dba_name ||
        restaurant.business_entity_name ||
        restaurant.llc_name ||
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
    const usageRows: Array<Record<string, unknown>> = [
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
          matched_fields: pdlAttempt.matched_fields,
          summary: summaryWithLocalDiagnostics,
        },
      },
    ];

    if (searchbugResult) {
      const sbCost = estimatedCost("searchbug", searchbugMatched);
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
        phone_count: searchbugResult.phones.length,
        email_count: searchbugResult.emails.length,
        latency_ms: searchbugResult.attempt.latency_ms || searchbugLatency,
        is_billable: sbCost > 0,
        estimated_cost_usd: Number(sbCost.toFixed(4)),
        error: searchbugResult.attempt.error,
        response_summary: {
          matched_fields: searchbugResult.attempt.matched_fields,
        },
      });
    }

    // Log Trestle verification if it ran
    const trestleWasUsed = shouldCallTrestle && verificationGrade !== "unknown";
    if (trestleWasUsed) {
      const trestleCost = trestleValidationResults.length * 0.015 + 0.03;
      usageRows.push({
        ...baseLog,
        provider: "trestle",
        endpoint: "https://api.trestleiq.com/3.2/real_contact",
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
          verification_grade: verificationGrade,
          provider_agreement: providerAgreement,
          phones_validated: trestleValidationResults.length,
        },
      });
    }

    await insertUsageLogs(supabase, usageRows);

    const lookedUpAt = new Date().toISOString();
    const isVerified = verificationGrade === "A" || verificationGrade === "B";

    if (sourceColumn && people && personIndex >= 0) {
      const sources: string[] = [];
      if (pdlMatched) sources.push("pdl");
      if (searchbugMatched) sources.push("searchbug");
      if (isVerified) sources.push("trestle_verified");

      const bestPhoneKey = normalizeDigits(bestPhone);
      const bestPhoneEntry = bestPhoneKey ? mergedPhoneMap.get(bestPhoneKey) : null;

      people[personIndex] = {
        name: person.name,
        roles: person.roles,
        role: person.role,
        address: person.address,
        phone: bestPhone || null,
        email: bestEmail || null,
        phone_type: bestPhoneType || null,
        carrier: bestPhoneEntry?.carrier || null,
        carrier_type: bestPhoneEntry?.carrier_type || null,
        sources,
        confidence: bestScored?.confidence ?? summaryWithLocalDiagnostics?.confidence ?? 0,
        retrieved_at: lookedUpAt,
        verification_grade: verificationGrade !== "unknown" ? verificationGrade : null,
        provider_agreement: providerAgreement,
      };

      const { error: updateError } = await supabase
        .from("restaurants")
        .update({ [sourceColumn]: people })
        .eq("id", restaurantId);
      if (updateError) {
        console.error("Supabase update error:", updateError);
      }
    }

    // Track that this user has access to this enrichment (fresh enrichment path)
    await supabase
      .from("user_contact_enrichments")
      .upsert(
        { user_id: user.id, restaurant_id: String(restaurantId), person_name: String(personName) },
        { onConflict: "user_id,restaurant_id,person_name" }
      );

    // Only charge if we actually found contact info
    const didMatch = pdlMatched || searchbugMatched;
    let nextLookupCount = currentCount;
    if (didMatch) {
      nextLookupCount = currentCount + 1;
      await writeLookupCounter(
        supabase,
        user.id,
        lookupCounter.column,
        nextLookupCount,
        activeMonthStart
      );
    }

    const responseSources: string[] = [];
    if (pdlMatched) responseSources.push("pdl");
    if (searchbugMatched) responseSources.push("searchbug");
    if (isVerified) responseSources.push("trestle_verified");

    const responseBestPhoneKey = normalizeDigits(bestPhone);
    const responseBestPhoneEntry = responseBestPhoneKey ? mergedPhoneMap.get(responseBestPhoneKey) : null;

    return NextResponse.json({
      cached: false,
      matched: didMatch,
      phone: bestPhone || null,
      email: bestEmail || null,
      phone_type: bestPhoneType || null,
      carrier: responseBestPhoneEntry?.carrier || null,
      carrier_type: responseBestPhoneEntry?.carrier_type || null,
      sources: responseSources,
      confidence: bestScored?.confidence ?? summaryWithLocalDiagnostics?.confidence ?? 0,
      retrieved_at: lookedUpAt,
      lookupCount: nextLookupCount,
      lookupLimit,
      lookupMonth: activeMonthStart,
      verified: isVerified,
      verification_grade: verificationGrade !== "unknown" ? verificationGrade : null,
      provider_agreement: providerAgreement,
    });
  } catch (e) {
    console.error("Lookup error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
