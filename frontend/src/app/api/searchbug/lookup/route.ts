import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase-server";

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

function parseAddress(addressStr: string): {
  address: string;
  city: string;
  state: string;
} {
  // Expected format: "123 Main St, City, CA 90001" or similar
  const parts = addressStr.split(",").map((s) => s.trim());
  if (parts.length >= 3) {
    // Last part might be "CA 90001" — extract state
    const stateZip = parts[parts.length - 1].trim();
    const stateMatch = stateZip.match(/^([A-Z]{2})\b/);
    return {
      address: parts[0],
      city: parts[parts.length - 2],
      state: stateMatch ? stateMatch[1] : stateZip.split(/\s+/)[0],
    };
  }
  if (parts.length === 2) {
    const stateZip = parts[1].trim();
    const stateMatch = stateZip.match(/^([A-Z]{2})\b/);
    return {
      address: parts[0],
      city: "",
      state: stateMatch ? stateMatch[1] : "",
    };
  }
  return { address: addressStr, city: "", state: "" };
}

function ensureArray<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  if (value !== null && value !== undefined) return [value];
  return [];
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
    console.log("[SearchBug] Request:", { restaurantId, personName });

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

    console.log("[SearchBug] Searching sources:", sources.map(s => ({ key: s.key, count: s.list.length, names: s.list.map((p: any) => p?.name) })));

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
      console.log("[SearchBug] Person not found. Looking for:", nameNorm);
      return NextResponse.json(
        { error: "Person not found in restaurant data" },
        { status: 404 }
      );
    }

    const people = foundSource.list;
    const sourceColumn = foundSource.key;
    const person = people[personIndex];
    console.log("[SearchBug] Found person in column:", sourceColumn, "at index:", personIndex, "person:", person);

    // Fetch lookup count for this user
    const { data: profile } = await supabase
      .from("profiles")
      .select("searchbug_lookup_count")
      .eq("user_id", user.id)
      .single();
    const currentCount = profile?.searchbug_lookup_count ?? 0;
    const lookupLimit = 10;

    // Cache check
    if (person.searchbug_lookup_at) {
      console.log("[SearchBug] Returning cached result from", person.searchbug_lookup_at);
      return NextResponse.json({
        phones: person.searchbug_phones || [],
        emails: person.searchbug_emails || [],
        cached: true,
        phone_number: person.contact_info?.phone || person.phone_number || null,
        phone_type: person.phone_type || null,
        contact_info: person.contact_info || null,
        lookupCount: currentCount,
        lookupLimit,
      });
    }

    // Enforce lookup limit before making SearchBug API call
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

    // Only use city and state — no street address
    const city = restaurant.city || "";
    const state = restaurant.state || "";

    // Call SearchBug API
    const apiKey = process.env.SEARCHBUG_API_KEY;
    const coCode = process.env.SEARCHBUG_CO_CODE;

    if (!apiKey || !coCode) {
      return NextResponse.json(
        { error: "SearchBug API not configured" },
        { status: 500 }
      );
    }

    const searchParams = new URLSearchParams();
    searchParams.set("CO_CODE", coCode);
    searchParams.set("PASS", apiKey);
    searchParams.set("TYPE", "api_ppl");
    searchParams.set("FORMAT", "JSON");
    searchParams.set("FNAME", fname);
    searchParams.set("LNAME", lname);
    if (mname) searchParams.set("MNAME", mname);
    if (city) searchParams.set("CITY", city);
    if (state) searchParams.set("STATE", state);

    console.log("[SearchBug] API request params:", {
      FNAME: fname, LNAME: lname, MNAME: mname,
      CITY: city, STATE: state,
    });

    const searchbugResponse = await fetch(
      "https://data.searchbug.com/api/search.aspx",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: searchParams.toString(),
      }
    );

    if (!searchbugResponse.ok) {
      const errorText = await searchbugResponse.text();
      console.error("SearchBug API error:", searchbugResponse.status, errorText);
      return NextResponse.json(
        { error: "SearchBug API request failed" },
        { status: 502 }
      );
    }

    const searchbugData = await searchbugResponse.json();

    // SearchBug actual response structure:
    //   { searchTime, rows, errors, people: { person: [ { phones: { phone: [...] }, emailRecords: { emailRecord: [...] }, ... } ] } }
    const rowCount = parseInt(searchbugData?.rows || "0", 10);
    console.log("[SearchBug] Response: rows=%d, errors=%s, topKeys=%s",
      rowCount, searchbugData?.errors, Object.keys(searchbugData || {}).join(","));

    // Person results are at top-level `people.person`, NOT under `Data`
    const personResults = ensureArray(searchbugData?.people?.person);
    const firstResult = personResults.length > 0 ? personResults[0] : null;

    if (!firstResult && rowCount > 0) {
      console.error("[SearchBug] API returned rows but person parsing failed. Raw keys:",
        Object.keys(searchbugData || {}), JSON.stringify(searchbugData?.people).slice(0, 500));
    }

    // Extract phones from phones.phone array
    // Each phone: { phoneNumber, phoneType, carrier, carrierType, listingType, firstDate, lastDate }
    const rawPhones = ensureArray(firstResult?.phones?.phone);
    const phones = rawPhones.map(
      (p: any) => ({
        number: String(p?.phoneNumber || "").replace(/\D/g, "").slice(-10),
        type: p?.phoneType || p?.listingType || "Unknown",
        carrier_type: p?.carrierType || "",
        carrier: p?.carrier || "",
        is_subject_phone: p?.possibleSubjectPhone === "Yes",
      })
    ).filter((p) => p.number.length >= 7);

    // Extract emails from emailRecords.emailRecord array
    // Each record: { email: { emailAddress: "..." } }
    const rawEmailRecords = ensureArray(firstResult?.emailRecords?.emailRecord);
    const emails = rawEmailRecords
      .map((rec: any) => rec?.email?.emailAddress || "")
      .filter(Boolean);

    console.log("[SearchBug] Phones found:", phones.length, phones.map(p => ({
      number: p.number, type: p.type, carrier_type: p.carrier_type, is_subject: p.is_subject_phone,
    })));
    console.log("[SearchBug] Emails found:", emails);

    // Pick best phone: prefer possibleSubjectPhone="Yes", then Mobile/Wireless
    let bestPhone = "";
    let bestPhoneType = "";
    if (phones.length > 0) {
      const sorted = [...phones].sort((a, b) => {
        // Subject phones first
        if (a.is_subject_phone && !b.is_subject_phone) return -1;
        if (!a.is_subject_phone && b.is_subject_phone) return 1;
        // Then prefer Mobile/Wireless
        const aIsMobile = /mobile|wireless|cell/i.test(a.type) || /wireless/i.test(a.carrier_type);
        const bIsMobile = /mobile|wireless|cell/i.test(b.type) || /wireless/i.test(b.carrier_type);
        if (aIsMobile && !bIsMobile) return -1;
        if (!aIsMobile && bIsMobile) return 1;
        return 0;
      });
      bestPhone = sorted[0].number;
      bestPhoneType = sorted[0].type;
    }

    // Build contact_info object
    const contactInfo = {
      ...(person.contact_info || {}),
      phone: bestPhone || person.contact_info?.phone || null,
      email: emails.length > 0 ? emails[0] : person.contact_info?.email || null,
    };

    console.log("[SearchBug] Parsed results:", { phones: phones.length, emails: emails.length, bestPhone, bestPhoneType });

    // Update the person entry in the people array
    people[personIndex] = {
      ...person,
      searchbug_phones: phones,
      searchbug_emails: emails,
      searchbug_lookup_at: new Date().toISOString(),
      phone_number: bestPhone || person.phone_number || null,
      phone_type: bestPhoneType || person.phone_type || null,
      contact_info: contactInfo,
    };

    // Update Supabase row — write back to the correct column (pass raw array, not stringified)
    const { error: updateError } = await supabase
      .from("restaurants")
      .update({ [sourceColumn]: people })
      .eq("id", restaurantId);

    if (updateError) {
      console.error("Supabase update error:", updateError);
      // Still return results even if cache update fails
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
      phones,
      emails,
      cached: false,
      phone_number: bestPhone || null,
      phone_type: bestPhoneType || null,
      contact_info: contactInfo,
      lookupCount: currentCount + 1,
      lookupLimit,
    });
  } catch (e) {
    console.error("SearchBug lookup error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unknown error" },
      { status: 500 }
    );
  }
}
