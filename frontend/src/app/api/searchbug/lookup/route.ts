import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";
import { callSearchBug, callWhitepages, ProviderResult } from "./providers";
import { scorePhones, mergeEmails } from "./scorer";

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

function parseName(fullName: string): {
  fname: string;
  mname: string;
  lname: string;
} {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return { fname: "", mname: "", lname: "" };
  if (parts.length === 1) return { fname: parts[0], mname: "", lname: "" };
  if (parts.length === 2)
    return { fname: parts[0], mname: "", lname: parts[1] };
  return {
    fname: parts[0],
    mname: parts.slice(1, -1).join(" "),
    lname: parts[parts.length - 1],
  };
}

export async function POST(request: NextRequest) {
  try {
    // Auth check
    const token = request.headers
      .get("authorization")
      ?.replace("Bearer ", "");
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
    console.log("[Lookup] Request:", { restaurantId, personName });

    if (!restaurantId || !personName) {
      return NextResponse.json(
        { error: "restaurantId and personName are required" },
        { status: 400 }
      );
    }

    // Fetch restaurant row
    const { data: restaurant, error: fetchError } = await supabase
      .from("restaurants")
      .select("*")
      .eq("id", restaurantId)
      .single();

    if (fetchError || !restaurant) {
      return NextResponse.json(
        { error: "Restaurant not found" },
        { status: 404 }
      );
    }

    // Parse all person-containing JSONB columns
    const toArray = (v: unknown): any[] => {
      const parsed = parseJsonSafe(v);
      return Array.isArray(parsed) ? parsed : [];
    };

    const nameNorm = personName.trim().toLowerCase();

    // Search across all sources: people, sos_organizers, authorized_employees
    const sources: { key: string; list: any[] }[] = [
      { key: "people", list: toArray(restaurant.people) },
      { key: "sos_organizers", list: toArray(restaurant.sos_organizers) },
      { key: "authorized_employees", list: toArray(restaurant.authorized_employees) },
    ];

    let foundSource: { key: string; list: any[] } | null = null;
    let personIndex = -1;

    for (const src of sources) {
      const idx = src.list.findIndex(
        (p: any) => (p?.name || "").trim().toLowerCase() === nameNorm
      );
      if (idx !== -1) {
        foundSource = src;
        personIndex = idx;
        break;
      }
    }

    if (!foundSource || personIndex === -1) {
      return NextResponse.json(
        { error: "Person not found in restaurant data" },
        { status: 404 }
      );
    }

    const people = foundSource.list;
    const sourceColumn = foundSource.key;
    const person = people[personIndex];

    // Fetch lookup count for this user
    const { data: profile } = await supabase
      .from("profiles")
      .select("searchbug_lookup_count")
      .eq("user_id", user.id)
      .single();
    const currentCount = profile?.searchbug_lookup_count ?? 0;
    const lookupLimit = 10;

    // Cache check — return cached results without calling any provider
    if (person.searchbug_lookup_at) {
      console.log("[Lookup] Returning cached result from", person.searchbug_lookup_at);
      return NextResponse.json({
        phones: person.searchbug_phones || [],
        emails: person.searchbug_emails || [],
        scored_phones: person.scored_phones || [],
        cached: true,
        phone_number: person.contact_info?.phone || person.phone_number || null,
        phone_type: person.phone_type || null,
        contact_info: person.contact_info || null,
        lookupCount: currentCount,
        lookupLimit,
      });
    }

    // Enforce lookup limit before calling providers
    if (currentCount >= lookupLimit) {
      return NextResponse.json(
        { error: "Phone lookup limit reached", code: "LOOKUP_LIMIT_REACHED" },
        { status: 429 }
      );
    }

    // Parse name
    const { fname, mname, lname } = parseName(personName);
    if (!fname && !lname) {
      return NextResponse.json(
        { error: "Could not parse person name" },
        { status: 400 }
      );
    }

    const city = restaurant.city || "";
    const state = restaurant.state || "";

    // Call all configured providers in parallel
    const providerPromises: Promise<ProviderResult>[] = [
      callSearchBug({ fname, lname, mname, city, state }),
    ];
    if (process.env.WHITEPAGES_API_KEY) {
      providerPromises.push(callWhitepages({ name: personName, city, state }));
    }

    console.log("[Lookup] Calling %d providers...", providerPromises.length);
    const settled = await Promise.allSettled(providerPromises);

    const providerResults: ProviderResult[] = [];
    for (const result of settled) {
      if (result.status === "fulfilled") {
        providerResults.push(result.value);
      } else {
        console.error("[Lookup] Provider failed:", result.reason);
      }
    }

    if (providerResults.length === 0) {
      return NextResponse.json(
        { error: "All phone lookup providers failed" },
        { status: 502 }
      );
    }

    // Score phones across providers and merge emails
    const scoredPhones = scorePhones(providerResults);
    const allEmails = mergeEmails(providerResults);

    // Pick best phone from scored results
    const bestScored = scoredPhones.length > 0 ? scoredPhones[0] : null;
    const bestPhone = bestScored?.number || "";
    const bestPhoneType = bestScored?.type || "";

    console.log("[Lookup] Scored phones:", scoredPhones.map(p => ({
      number: p.number, confidence: p.confidence, sources: p.sources, type: p.type,
    })));
    console.log("[Lookup] Best phone: %s (confidence: %s)", bestPhone, bestScored?.confidence);

    // Build legacy searchbug_phones for backward compat
    const sbResult = providerResults.find((r) => r.source === "searchbug");
    const legacyPhones = (sbResult?.phones || []).map((p) => ({
      number: p.number,
      type: p.type,
      carrier_type: p.carrierType,
      carrier: p.carrier,
      is_subject_phone: p.isSubjectPhone,
    }));

    // Build contact_info object
    const contactInfo = {
      ...(person.contact_info || {}),
      phone: bestPhone || person.contact_info?.phone || null,
      email: allEmails.length > 0 ? allEmails[0] : person.contact_info?.email || null,
    };

    // Update the person entry with results from all providers
    people[personIndex] = {
      ...person,
      searchbug_phones: legacyPhones,
      searchbug_emails: sbResult?.emails || [],
      searchbug_lookup_at: new Date().toISOString(),
      scored_phones: scoredPhones,
      phone_number: bestPhone || person.phone_number || null,
      phone_type: bestPhoneType || person.phone_type || null,
      contact_info: contactInfo,
    };

    // Update Supabase row
    const { error: updateError } = await supabase
      .from("restaurants")
      .update({ [sourceColumn]: people })
      .eq("id", restaurantId);

    if (updateError) {
      console.error("Supabase update error:", updateError);
    }

    // Increment the user's lookup count
    const { error: countError } = await supabase
      .from("profiles")
      .update({ searchbug_lookup_count: currentCount + 1 })
      .eq("user_id", user.id);

    if (countError) {
      console.error("Failed to increment lookup count:", countError);
    }

    return NextResponse.json({
      phones: legacyPhones,
      emails: allEmails,
      scored_phones: scoredPhones,
      cached: false,
      phone_number: bestPhone || null,
      phone_type: bestPhoneType || null,
      contact_info: contactInfo,
      lookupCount: currentCount + 1,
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
