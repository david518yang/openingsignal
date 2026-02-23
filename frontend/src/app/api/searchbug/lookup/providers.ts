export interface PhoneCandidate {
  number: string;
  type: string;
  carrier: string;
  carrierType: string;
  isSubjectPhone: boolean;
  providerScore?: number;
  source: string;
}

export interface ProviderResult {
  phones: PhoneCandidate[];
  emails: string[];
  source: string;
}

function ensureArray<T>(value: T | T[] | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  if (value !== null && value !== undefined) return [value];
  return [];
}

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "").slice(-10);
}

export async function callSearchBug(params: {
  fname: string;
  lname: string;
  mname: string;
  city: string;
  state: string;
}): Promise<ProviderResult> {
  const apiKey = process.env.SEARCHBUG_API_KEY;
  const coCode = process.env.SEARCHBUG_CO_CODE;
  if (!apiKey || !coCode) throw new Error("SearchBug API not configured");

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

  console.log("[SearchBug] API request:", {
    FNAME: params.fname,
    LNAME: params.lname,
    MNAME: params.mname,
    CITY: params.city,
    STATE: params.state,
  });

  const response = await fetch("https://data.searchbug.com/api/search.aspx", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: searchParams.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[SearchBug] API error:", response.status, errorText);
    throw new Error(`SearchBug API error: ${response.status}`);
  }

  const data = await response.json();
  const rowCount = parseInt(data?.rows || "0", 10);
  console.log(
    "[SearchBug] Response: rows=%d, errors=%s",
    rowCount,
    data?.errors
  );

  const personResults = ensureArray(data?.people?.person);
  const firstResult = personResults.length > 0 ? personResults[0] : null;

  if (!firstResult && rowCount > 0) {
    console.error(
      "[SearchBug] rows returned but person parsing failed:",
      Object.keys(data || {})
    );
  }

  const rawPhones = ensureArray(firstResult?.phones?.phone);
  const phones: PhoneCandidate[] = rawPhones
    .map((p: any) => ({
      number: normalizePhone(String(p?.phoneNumber || "")),
      type: p?.phoneType || p?.listingType || "Unknown",
      carrier: p?.carrier || "",
      carrierType: p?.carrierType || "",
      isSubjectPhone: p?.possibleSubjectPhone === "Yes",
      source: "searchbug" as const,
    }))
    .filter((p) => p.number.length >= 7);

  const rawEmailRecords = ensureArray(
    firstResult?.emailRecords?.emailRecord
  );
  const emails = rawEmailRecords
    .map((rec: any) => rec?.email?.emailAddress || "")
    .filter(Boolean);

  console.log(
    "[SearchBug] Found %d phones, %d emails",
    phones.length,
    emails.length
  );

  return { phones, emails, source: "searchbug" };
}

export async function callWhitepages(params: {
  name: string;
  city: string;
  state: string;
}): Promise<ProviderResult> {
  const apiKey = process.env.WHITEPAGES_API_KEY;
  if (!apiKey) throw new Error("Whitepages API not configured");

  const url = new URL("https://api.whitepages.com/v1/person");
  url.searchParams.set("name", params.name);
  if (params.city) url.searchParams.set("city", params.city);
  if (params.state) url.searchParams.set("state_code", params.state);

  console.log("[Whitepages] API request:", {
    name: params.name,
    city: params.city,
    state: params.state,
  });

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { "X-Api-Key": apiKey },
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[Whitepages] API error:", response.status, errorText);
    throw new Error(`Whitepages API error: ${response.status}`);
  }

  const data = await response.json();
  const persons = Array.isArray(data) ? data : [];
  const firstResult = persons.length > 0 ? persons[0] : null;

  if (!firstResult) {
    console.log("[Whitepages] No results found");
    return { phones: [], emails: [], source: "whitepages" };
  }

  const rawPhones: any[] = Array.isArray(firstResult.phones)
    ? firstResult.phones
    : [];
  const phones: PhoneCandidate[] = rawPhones
    .map((p: any) => ({
      number: normalizePhone(String(p?.number || "")),
      type: (p?.type || "unknown").toLowerCase(),
      carrier: "",
      carrierType: "",
      isSubjectPhone: false,
      providerScore:
        typeof p?.score === "number" ? p.score : undefined,
      source: "whitepages" as const,
    }))
    .filter((p) => p.number.length >= 7);

  const emails = Array.isArray(firstResult.emails)
    ? firstResult.emails.filter(
        (e: any) => typeof e === "string" && e.trim()
      )
    : [];

  console.log(
    "[Whitepages] Found %d phones, %d emails",
    phones.length,
    emails.length
  );

  return { phones, emails, source: "whitepages" };
}
