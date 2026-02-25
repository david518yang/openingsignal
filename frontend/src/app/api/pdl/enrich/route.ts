import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { callPeopleDataLabsEnrichment, type PDLEnrichmentSummary } from "./providers";

type JsonRecord = Record<string, unknown>;
type LookupCountColumn = "pdl_enrichment_count" | "searchbug_lookup_count";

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

async function readLookupCounter(
  supabase: any,
  userId: string
): Promise<{ count: number; column: LookupCountColumn | null }> {
  const primary = await supabase
    .from("profiles")
    .select("pdl_enrichment_count")
    .eq("user_id", userId)
    .single();

  if (!primary.error) {
    return {
      count: Number(primary.data?.pdl_enrichment_count ?? 0) || 0,
      column: "pdl_enrichment_count",
    };
  }
  if (isNoRowsError(primary.error)) {
    return { count: 0, column: "pdl_enrichment_count" };
  }
  if (!isMissingColumnError(primary.error, "pdl_enrichment_count")) {
    console.error("Failed to read enrichment count:", primary.error);
    return { count: 0, column: null };
  }

  const legacy = await supabase
    .from("profiles")
    .select("searchbug_lookup_count")
    .eq("user_id", userId)
    .single();

  if (!legacy.error) {
    return {
      count: Number(legacy.data?.searchbug_lookup_count ?? 0) || 0,
      column: "searchbug_lookup_count",
    };
  }
  if (isNoRowsError(legacy.error)) {
    return { count: 0, column: "searchbug_lookup_count" };
  }
  if (!isMissingColumnError(legacy.error, "searchbug_lookup_count")) {
    console.error("Failed to read legacy lookup count:", legacy.error);
  }
  return { count: 0, column: null };
}

async function writeLookupCounter(
  supabase: any,
  userId: string,
  column: LookupCountColumn | null,
  value: number
) {
  if (!column) return;
  const { error } = await supabase
    .from("profiles")
    .update({ [column]: value })
    .eq("user_id", userId);
  if (error) {
    console.error("Failed to increment lookup count:", error);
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
      { key: "sos_organizers", list: toArray(restaurant.sos_organizers) },
      { key: "authorized_employees", list: toArray(restaurant.authorized_employees) },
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
    const currentCount = lookupCounter.count;
    const lookupLimit = 10;

    if (sourceColumn && person.pdl_lookup_at && person.pdl_enrichment) {
      const pdlSummary =
        person.pdl_enrichment && typeof person.pdl_enrichment === "object"
          ? (person.pdl_enrichment as PDLEnrichmentSummary)
          : null;
      const matched = pdlSummary?.status === "matched";
      const cachedPhones =
        (Array.isArray(person.pdl_phones) ? person.pdl_phones : null) || [];
      const cachedEmails =
        (Array.isArray(person.pdl_emails) ? person.pdl_emails : null) || [];
      return NextResponse.json({
        provider: "peopledatalabs",
        matched,
        phones: cachedPhones,
        emails: cachedEmails,
        scored_phones: person.scored_phones || [],
        pdl_enrichment: pdlSummary,
        cached: true,
        phone_number:
          (typeof personContactInfo?.phone === "string" && personContactInfo.phone) ||
          (typeof person.phone_number === "string" && person.phone_number) ||
          null,
        phone_type: person.phone_type || null,
        contact_info:
          personContactInfo && (personContactInfo.phone || personContactInfo.email)
            ? {
                phone:
                  typeof personContactInfo.phone === "string"
                    ? personContactInfo.phone
                    : null,
                email:
                  typeof personContactInfo.email === "string"
                    ? personContactInfo.email
                    : null,
              }
            : null,
        lookupCount: currentCount,
        lookupLimit,
      });
    }

    if (currentCount >= lookupLimit) {
      return NextResponse.json(
        { error: "Phone lookup limit reached", code: "LOOKUP_LIMIT_REACHED" },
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

    const pdlResult = await callPeopleDataLabsEnrichment({
      personName: readName(person) || String(personName),
      phone: existingPersonPhone,
      company,
      city: restaurant.city || null,
      state: restaurant.state || null,
      postalCode: restaurant.zip_code || null,
    });

    const bestScored = pdlResult.scored_phones[0] || null;
    const bestPhone = bestScored?.number || "";
    const bestPhoneType = bestScored?.type || "";
    const bestEmail = pdlResult.emails[0] || null;

    const contactInfo = {
      ...personContactInfo,
      phone:
        bestPhone ||
        (typeof personContactInfo?.phone === "string" ? personContactInfo.phone : null) ||
        (typeof person.phone_number === "string" ? person.phone_number : null),
      email:
        bestEmail ||
        (typeof personContactInfo?.email === "string" ? personContactInfo.email : null),
    };

    const lookedUpAt = new Date().toISOString();
    const summaryWithLocalDiagnostics: PDLEnrichmentSummary = {
      ...pdlResult.summary,
      diagnostics: {
        ...(pdlResult.summary.diagnostics || {
          provider_outcome:
            pdlResult.summary.status === "matched" ? "matched" : "not_found",
          contact_outcome:
            pdlResult.summary.availability_only
              ? "availability_only"
              : pdlResult.phones.length > 0 || pdlResult.emails.length > 0
              ? "direct_contact"
              : "none",
          attempted_strategy_count: pdlResult.summary.attempted_strategies.length,
          matched_field_count: pdlResult.summary.matched_fields.length,
        }),
        local_match_mode: localMatchMode,
        local_source:
          (sourceColumn as
            | "people"
            | "sos_organizers"
            | "authorized_employees"
            | null) ?? null,
      },
    };
    const matched = summaryWithLocalDiagnostics.status === "matched";

    if (sourceColumn && people && personIndex >= 0) {
      people[personIndex] = {
        ...person,
        pdl_lookup_at: lookedUpAt,
        pdl_enrichment: summaryWithLocalDiagnostics,
        pdl_phones: pdlResult.phones,
        pdl_emails: pdlResult.emails,
        scored_phones: pdlResult.scored_phones,
        phone_number: bestPhone || person.phone_number || null,
        phone_type: bestPhoneType || person.phone_type || null,
        contact_info: contactInfo,
      };

      const { error: updateError } = await supabase
        .from("restaurants")
        .update({ [sourceColumn]: people })
        .eq("id", restaurantId);
      if (updateError) {
        console.error("Supabase update error:", updateError);
      }
    }

    let nextLookupCount = currentCount;
    if (matched) {
      nextLookupCount = currentCount + 1;
      await writeLookupCounter(
        supabase,
        user.id,
        lookupCounter.column,
        nextLookupCount
      );
    }

    return NextResponse.json({
      provider: "peopledatalabs",
      matched,
      phones: pdlResult.phones,
      emails: pdlResult.emails,
      scored_phones: pdlResult.scored_phones,
      pdl_enrichment: summaryWithLocalDiagnostics,
      cached: false,
      phone_number:
        bestPhone ||
        (typeof person.phone_number === "string" ? person.phone_number : null) ||
        null,
      phone_type: bestPhoneType || null,
      contact_info: contactInfo,
      lookupCount: nextLookupCount,
      lookupLimit,
    });
  } catch (e) {
    console.error("Lookup error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
