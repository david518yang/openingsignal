export interface PhoneCandidate {
  number: string;
  type: string;
  carrier: string;
  carrierType: string;
  isSubjectPhone: boolean;
  source: string;
  providerScore?: number;
  numSources?: number;
  firstSeen?: string | null;
  lastSeen?: string | null;
}

export interface ProviderResult {
  phones: PhoneCandidate[];
  emails: string[];
  source: string;
}

export interface ScoredPhone {
  number: string;
  confidence: number;
  type: string;
  sources: string[];
  isSubjectPhone: boolean;
}

export interface PDLEnrichmentSignal {
  label: string;
  strength: "high" | "medium" | "low";
  weight: number;
}

export interface PDLEnrichmentSummary {
  provider: "peopledatalabs";
  status: "matched" | "not_found";
  attempted_strategies: string[];
  selected_strategy: string | null;
  likelihood: number | null;
  matched_fields: string[];
  confidence: number;
  confidence_breakdown: {
    likelihood: number;
    matched: number;
    corroboration: number;
    recency: number;
    availability: number;
  };
  strongest_signals: PDLEnrichmentSignal[];
  contact_presence: {
    mobile_phone: boolean;
    phone_numbers: boolean;
    emails: boolean;
    personal_emails: boolean;
    recommended_personal_email: boolean;
    work_email: boolean;
    linkedin_url: boolean;
  };
  availability_only: boolean;
  diagnostics?: {
    provider_outcome: "matched" | "not_found";
    contact_outcome: "direct_contact" | "availability_only" | "none";
    attempted_strategy_count: number;
    matched_field_count: number;
    decision?: "accepted" | "no_provider_match" | "rejected_by_quality";
    rejection_reason?: string | null;
    response_200_count?: number;
    response_404_count?: number;
    selected_strategy_pass?: "strict_contact" | "identity_recall" | null;
    selected_min_likelihood?: number | null;
    local_match_mode?: "exact_name" | "fuzzy_name" | "no_local_record";
    local_source?: "people" | null;
  };
  person: {
    id: string | null;
    full_name: string | null;
    job_title: string | null;
    job_company_name: string | null;
    linkedin_url: string | null;
    location_name: string | null;
    job_last_verified: string | null;
    job_last_changed: string | null;
  };
}

export interface PDLEnrichmentResult {
  provider: "peopledatalabs";
  phones: Array<{
    number: string;
    type: string;
    carrier_type: string;
    carrier: string;
    is_subject_phone: boolean;
  }>;
  emails: string[];
  scored_phones: ScoredPhone[];
  summary: PDLEnrichmentSummary;
}

interface EnrichmentQuery {
  id: string;
  params: Record<string, string>;
  minLikelihood: number;
  pass: "strict_contact" | "identity_recall";
  required?: string;
}

const PDL_ENRICH_ENDPOINT = "https://api.peopledatalabs.com/v5/person/enrich";

const CONTACT_REQUIRED_EXPR =
  "phone_numbers OR mobile_phone OR work_email OR recommended_personal_email OR emails";

const PDL_DATA_INCLUDE =
  "id,full_name,job_title,job_company_name,linkedin_url,location_name,job_last_verified,job_last_changed,location_last_updated,mobile_phone,phone_numbers,phones,emails,personal_emails,recommended_personal_email,work_email,experience";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function cleanString(value: unknown): string {
  if (typeof value !== "string") return "";

  return value.trim();
}

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");

  if (!digits) return "";

  if (digits.length === 10) return `+1${digits}`;

  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;

  return `+${digits}`;
}

function phoneCompareKey(raw: string): string {
  return raw.replace(/\D/g, "");
}

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return date;
}

function isArrayOfObjects(value: unknown): value is Array<Record<string, unknown>> {
  return Array.isArray(value);
}

function boolOrData(value: unknown): boolean {
  if (typeof value === "boolean") return value;

  if (typeof value === "string") return value.trim().length > 0;

  if (Array.isArray(value)) return value.length > 0;

  if (value && typeof value === "object") return Object.keys(value).length > 0;

  return false;
}

function extractMatchedFields(matched: unknown): string[] {
  if (Array.isArray(matched)) {
    return matched.filter((field): field is string => typeof field === "string");
  }

  if (!matched || typeof matched !== "object") return [];
  const output: string[] = [];

  for (const [key, value] of Object.entries(matched)) {
    if (value === true) output.push(key);
  }

  return output;
}

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const trimmed = value.trim();

    if (!trimmed) continue;
    const key = trimmed.toLowerCase();

    if (seen.has(key)) continue;
    seen.add(key);
    output.push(trimmed);
  }

  return output;
}

function getBestDate(current: string | null, candidate: string | null): string | null {
  if (!candidate) return current;

  if (!current) return candidate;
  const currentDate = parseDate(current);
  const candidateDate = parseDate(candidate);

  if (!candidateDate) return current;

  if (!currentDate) return candidate;

  return candidateDate > currentDate ? candidate : current;
}

function daysSince(value: string | null): number | null {
  if (!value) return null;
  const date = parseDate(value);

  if (!date) return null;

  return (Date.now() - date.getTime()) / (24 * 60 * 60 * 1000);
}

function freshnessScore(value: string | null): number {
  const days = daysSince(value);

  if (days === null) return 0.45;

  if (days <= 180) return 1;

  if (days <= 365) return 0.85;

  if (days <= 730) return 0.65;

  if (days <= 1460) return 0.45;

  return 0.25;
}

function splitNameParts(fullName: string): { firstName: string; lastName: string } {
  const normalized = cleanString(fullName)
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) return { firstName: "", lastName: "" };
  const tokens = normalized.split(" ").filter(Boolean);

  if (tokens.length < 2) return { firstName: "", lastName: "" };

  return {
    firstName: tokens[0],
    lastName: tokens[tokens.length - 1],
  };
}

function buildQueries(params: {
  personName: string;
  phone?: string | null;
  company?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}): EnrichmentQuery[] {
  const name = cleanString(params.personName);
  const phone = cleanString(params.phone || "");
  const company = cleanString(params.company || "");
  const locality = cleanString(params.city || "");
  const region = cleanString(params.state || "");
  const postalCode = cleanString(params.postalCode || "");
  const { firstName, lastName } = splitNameParts(name);

  const strictRows: Array<{
    id: string;
    minLikelihood: number;
    required?: string;
    fields: Record<string, string>;
  }> = [
    {
      id: "name_phone_company_location",
      minLikelihood: 7,
      required: CONTACT_REQUIRED_EXPR,
      fields: { name, phone, company, locality, region, postal_code: postalCode },
    },
    {
      id: "first_last_phone_company_location",
      minLikelihood: 7,
      required: CONTACT_REQUIRED_EXPR,
      fields: {
        first_name: firstName,
        last_name: lastName,
        phone,
        company,
        locality,
        region,
        postal_code: postalCode,
      },
    },
    {
      id: "name_company_location",
      minLikelihood: 6,
      required: CONTACT_REQUIRED_EXPR,
      fields: { name, company, locality, region, postal_code: postalCode },
    },
    {
      id: "first_last_company_location",
      minLikelihood: 6,
      required: CONTACT_REQUIRED_EXPR,
      fields: {
        first_name: firstName,
        last_name: lastName,
        company,
        locality,
        region,
        postal_code: postalCode,
      },
    },
    {
      id: "name_location",
      minLikelihood: 5,
      required: CONTACT_REQUIRED_EXPR,
      fields: { name, locality, region, postal_code: postalCode },
    },
    {
      id: "first_last_location",
      minLikelihood: 5,
      required: CONTACT_REQUIRED_EXPR,
      fields: {
        first_name: firstName,
        last_name: lastName,
        locality,
        region,
        postal_code: postalCode,
      },
    },
    {
      id: "name_company",
      minLikelihood: 5,
      required: CONTACT_REQUIRED_EXPR,
      fields: { name, company },
    },
    {
      id: "first_last_company",
      minLikelihood: 5,
      required: CONTACT_REQUIRED_EXPR,
      fields: { first_name: firstName, last_name: lastName, company },
    },
    {
      id: "name_region",
      minLikelihood: 4,
      required: CONTACT_REQUIRED_EXPR,
      fields: { name, region },
    },
    {
      id: "first_last_region",
      minLikelihood: 4,
      required: CONTACT_REQUIRED_EXPR,
      fields: { first_name: firstName, last_name: lastName, region },
    },
  ];

  const recallRows: Array<{
    id: string;
    minLikelihood: number;
    required?: string;
    fields: Record<string, string>;
  }> = [
    {
      id: "name_phone_company_location_recall",
      minLikelihood: 5,
      fields: { name, phone, company, locality, region, postal_code: postalCode },
    },
    {
      id: "first_last_phone_company_location_recall",
      minLikelihood: 5,
      fields: {
        first_name: firstName,
        last_name: lastName,
        phone,
        company,
        locality,
        region,
        postal_code: postalCode,
      },
    },
    {
      id: "name_company_location_recall",
      minLikelihood: 4,
      fields: { name, company, locality, region, postal_code: postalCode },
    },
    {
      id: "first_last_company_location_recall",
      minLikelihood: 4,
      fields: {
        first_name: firstName,
        last_name: lastName,
        company,
        locality,
        region,
        postal_code: postalCode,
      },
    },
    {
      id: "name_location_recall",
      minLikelihood: 3,
      fields: { name, locality, region, postal_code: postalCode },
    },
    {
      id: "first_last_location_recall",
      minLikelihood: 3,
      fields: {
        first_name: firstName,
        last_name: lastName,
        locality,
        region,
        postal_code: postalCode,
      },
    },
    {
      id: "name_company_recall",
      minLikelihood: 3,
      fields: { name, company },
    },
    {
      id: "first_last_company_recall",
      minLikelihood: 3,
      fields: { first_name: firstName, last_name: lastName, company },
    },
    {
      id: "name_region_recall",
      minLikelihood: 3,
      fields: { name, region },
    },
    {
      id: "first_last_region_recall",
      minLikelihood: 3,
      fields: { first_name: firstName, last_name: lastName, region },
    },
  ];

  const dedupe = new Set<string>();
  const output: EnrichmentQuery[] = [];

  const rows = [
    ...strictRows.map((row) => ({ ...row, pass: "strict_contact" as const })),
    ...recallRows.map((row) => ({ ...row, pass: "identity_recall" as const })),
  ];

  for (const row of rows) {
    const filtered = Object.fromEntries(
      Object.entries(row.fields).filter(([, value]) => cleanString(value).length > 0)
    );

    const hasFullName = Boolean(filtered.name);
    const hasSplitName = Boolean(filtered.first_name) && Boolean(filtered.last_name);

    if (!hasFullName && !hasSplitName) continue;

    const hasRequiredContext =
      Boolean(filtered.phone) ||
      Boolean(filtered.locality) ||
      Boolean(filtered.region) ||
      Boolean(filtered.postal_code) ||
      Boolean(filtered.company);

    if (!hasRequiredContext) continue;

    const key = `${row.pass}:${JSON.stringify(filtered)}`;

    if (dedupe.has(key)) continue;
    dedupe.add(key);
    output.push({
      id: row.id,
      params: filtered,
      minLikelihood: row.minLikelihood,
      pass: row.pass,
      required: row.required,
    });
  }

  return output;
}

function hasNameMatch(matchedFields: string[]): boolean {
  return (
    matchedFields.includes("name") ||
    (matchedFields.includes("first_name") && matchedFields.includes("last_name"))
  );
}

function evaluateCandidate(params: {
  query: EnrichmentQuery;
  likelihood: number;
  matchedFields: string[];
  phones: PhoneCandidate[];
  emails: string[];
}): { accepted: boolean; score: number; reason: string | null } {
  const inputFields = Object.keys(params.query.params);

  const matchedCount = inputFields.filter((field) =>
    params.matchedFields.includes(field)
  ).length;

  const matchedNorm = inputFields.length ? matchedCount / inputFields.length : 0;

  const hasNameInput =
    Boolean(params.query.params.name) ||
    (Boolean(params.query.params.first_name) && Boolean(params.query.params.last_name));

  const hasPhoneInput = Boolean(params.query.params.phone);
  const directContact = params.phones.length > 0 || params.emails.length > 0;
  const nameMatched = hasNameMatch(params.matchedFields);
  const phoneMatched = params.matchedFields.includes("phone");

  if (params.likelihood < params.query.minLikelihood) {
    return { accepted: false, score: 0, reason: "below_min_likelihood" };
  }

  if (hasNameInput && !nameMatched && params.likelihood < 9) {
    return { accepted: false, score: 0, reason: "name_not_matched" };
  }

  if (hasPhoneInput && !phoneMatched && params.likelihood < 8) {
    return { accepted: false, score: 0, reason: "phone_not_matched" };
  }

  if (params.query.pass === "strict_contact" && !directContact) {
    return { accepted: false, score: 0, reason: "required_contact_missing" };
  }

  const qualityScore =
    0.55 * clamp(params.likelihood / 10, 0, 1) +
    0.2 * matchedNorm +
    0.1 * (nameMatched ? 1 : 0) +
    0.1 * (phoneMatched ? 1 : hasPhoneInput ? 0 : 0.5) +
    0.05 * (directContact ? 1 : 0);

  const threshold = params.query.pass === "strict_contact" ? 0.6 : 0.45;

  if (qualityScore < threshold) {
    return { accepted: false, score: round2(qualityScore), reason: "quality_too_low" };
  }

  return { accepted: true, score: round2(qualityScore), reason: null };
}

function extractPhones(data: Record<string, unknown>): PhoneCandidate[] {
  const map = new Map<string, PhoneCandidate>();

  const upsert = (candidate: PhoneCandidate) => {
    const number = normalizePhone(candidate.number);

    if (!number) return;
    const key = phoneCompareKey(number);

    if (!key) return;

    const existing = map.get(key);

    if (!existing) {
      map.set(key, { ...candidate, number });

      return;
    }

    const sourceSet = new Set(
      [...existing.source.split(","), ...candidate.source.split(",")].filter(Boolean)
    );

    const isSubjectPhone = existing.isSubjectPhone || candidate.isSubjectPhone;

    const preferredType =
      /mobile|wireless|cell/i.test(candidate.type) || !existing.type
        ? candidate.type
        : existing.type;

    const numSources = Math.max(existing.numSources || 0, candidate.numSources || 0);

    const firstSeen =
      getBestDate(candidate.firstSeen || null, existing.firstSeen || null) || existing.firstSeen || null;

    const lastSeen =
      getBestDate(existing.lastSeen || null, candidate.lastSeen || null) || existing.lastSeen || null;

    map.set(key, {
      number,
      type: preferredType || existing.type || "unknown",
      carrier: existing.carrier || candidate.carrier || "",
      carrierType: existing.carrierType || candidate.carrierType || "",
      isSubjectPhone,
      source: Array.from(sourceSet).join(","),
      numSources,
      firstSeen,
      lastSeen,
    });
  };

  const mobilePhone = cleanString(data.mobile_phone);

  if (mobilePhone) {
    upsert({
      number: mobilePhone,
      type: "mobile",
      carrier: "",
      carrierType: "mobile",
      isSubjectPhone: true,
      source: "mobile_phone",
      numSources: 1,
      firstSeen: null,
      lastSeen: null,
    });
  }

  if (Array.isArray(data.phone_numbers)) {
    for (const raw of data.phone_numbers) {
      if (typeof raw !== "string") continue;
      upsert({
        number: raw,
        type: "unknown",
        carrier: "",
        carrierType: "",
        isSubjectPhone: false,
        source: "phone_numbers",
        numSources: 1,
        firstSeen: null,
        lastSeen: null,
      });
    }
  }

  if (isArrayOfObjects(data.phones)) {
    for (const row of data.phones) {
      const phone = cleanString(row.number);

      if (!phone) continue;
      upsert({
        number: phone,
        type: cleanString(row.type) || "unknown",
        carrier: "",
        carrierType: cleanString(row.carrier_type),
        isSubjectPhone: false,
        source: "phones",
        numSources: Number(row.num_sources || 0) || 1,
        firstSeen: cleanString(row.first_seen) || null,
        lastSeen: cleanString(row.last_seen) || null,
      });
    }
  }

  return Array.from(map.values()).map((item) => ({
    ...item,
    type: item.type || "unknown",
    source: item.source || "phones",
  }));
}

function extractEmails(data: Record<string, unknown>): string[] {
  const bag: string[] = [];

  const workEmail = cleanString(data.work_email);

  if (workEmail) bag.push(workEmail);

  const recommendedPersonalEmail = cleanString(data.recommended_personal_email);

  if (recommendedPersonalEmail) bag.push(recommendedPersonalEmail);

  if (Array.isArray(data.personal_emails)) {
    for (const email of data.personal_emails) {
      if (typeof email === "string" && email.trim()) bag.push(email);
    }
  }

  if (isArrayOfObjects(data.emails)) {
    for (const row of data.emails) {
      const email = cleanString(row.address);

      if (email) bag.push(email);
    }
  }

  return dedupeStrings(bag);
}

function maxSources(rows: unknown): number {
  if (!Array.isArray(rows)) return 0;
  let best = 0;

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const raw = Number((row as Record<string, unknown>).num_sources || 0);

    if (raw > best) best = raw;
  }

  return best;
}

function scorePhones(phones: PhoneCandidate[]): ScoredPhone[] {
  const scored = phones.map((phone) => {
    const mobileBonus = /mobile|wireless|cell/i.test(phone.type) ? 0.2 : 0;
    const subjectBonus = phone.isSubjectPhone ? 0.1 : 0;
    const sourceCount = phone.numSources || 1;

    const corroborationBonus =
      sourceCount >= 3 ? 0.2 : sourceCount === 2 ? 0.12 : 0.05;

    const recencyBonus = 0.13 * freshnessScore(phone.lastSeen || null);
    const sourceBonus = phone.source.includes("mobile_phone") ? 0.1 : 0;

    const confidence = clamp(
      0.35 + mobileBonus + subjectBonus + corroborationBonus + recencyBonus + sourceBonus,
      0,
      1
    );

    return {
      number: phone.number,
      confidence: round2(confidence),
      type: phone.type || "unknown",
      sources: phone.source.split(",").map((part) => part.trim()).filter(Boolean),
      isSubjectPhone: phone.isSubjectPhone,
    };
  });

  scored.sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    const aMobile = /mobile|wireless|cell/i.test(a.type) ? 1 : 0;
    const bMobile = /mobile|wireless|cell/i.test(b.type) ? 1 : 0;

    if (bMobile !== aMobile) return bMobile - aMobile;

    return Number(b.isSubjectPhone) - Number(a.isSubjectPhone);
  });

  return scored;
}

function collectRecentSignalDate(data: Record<string, unknown>): string | null {
  const dates: string[] = [];

  const directDateFields = [
    "job_last_verified",
    "job_last_changed",
    "location_last_updated",
  ];

  for (const field of directDateFields) {
    const value = cleanString(data[field]);

    if (value) dates.push(value);
  }

  for (const key of ["phones", "emails", "experience"]) {
    const rows = data[key];

    if (!Array.isArray(rows)) continue;

    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const obj = row as Record<string, unknown>;
      const lastSeen = cleanString(obj.last_seen);
      const firstSeen = cleanString(obj.first_seen);

      if (lastSeen) dates.push(lastSeen);
      else if (firstSeen) dates.push(firstSeen);
    }
  }

  let best: Date | null = null;

  for (const value of dates) {
    const candidate = parseDate(value);

    if (!candidate) continue;

    if (!best || candidate > best) best = candidate;
  }

  return best ? best.toISOString().slice(0, 10) : null;
}

function buildStrongSignals(params: {
  likelihood: number;
  matchedFields: string[];
  contactPresence: PDLEnrichmentSummary["contact_presence"];
  scoredPhones: ScoredPhone[];
  emails: string[];
  maxPhoneSources: number;
  maxEmailSources: number;
  recency: string | null;
  data: Record<string, unknown>;
}): PDLEnrichmentSignal[] {
  const signals: PDLEnrichmentSignal[] = [];

  if (params.likelihood >= 9) {
    signals.push({
      label: `PDL likelihood ${params.likelihood}/10`,
      strength: "high",
      weight: 1,
    });
  } else if (params.likelihood >= 7) {
    signals.push({
      label: `PDL likelihood ${params.likelihood}/10`,
      strength: "medium",
      weight: 0.75,
    });
  }

  if (params.matchedFields.includes("phone")) {
    signals.push({ label: "Input phone matched", strength: "high", weight: 0.95 });
  }

  if (params.matchedFields.includes("name")) {
    signals.push({ label: "Input name matched", strength: "high", weight: 0.9 });
  }

  if (params.matchedFields.includes("company")) {
    signals.push({ label: "Company context matched", strength: "high", weight: 0.88 });
  }

  if (params.scoredPhones.length > 0) {
    const top = params.scoredPhones[0];
    signals.push({
      label: `Direct phone returned (${Math.round(top.confidence * 100)}% phone confidence)`,
      strength: top.confidence >= 0.7 ? "high" : "medium",
      weight: 0.82 + top.confidence * 0.08,
    });
  } else if (params.contactPresence.mobile_phone || params.contactPresence.phone_numbers) {
    signals.push({
      label: "Phone presence indicated by PDL",
      strength: "medium",
      weight: 0.72,
    });
  }

  if (params.emails.length > 0) {
    signals.push({
      label: `${params.emails.length} email(s) returned`,
      strength: "medium",
      weight: 0.7,
    });
  } else if (
    params.contactPresence.emails ||
    params.contactPresence.personal_emails ||
    params.contactPresence.recommended_personal_email
  ) {
    signals.push({
      label: "Email presence indicated by PDL",
      strength: "medium",
      weight: 0.64,
    });
  }

  if (params.maxPhoneSources >= 2 || params.maxEmailSources >= 2) {
    signals.push({
      label: `Corroborated across ${Math.max(params.maxPhoneSources, params.maxEmailSources)}+ sources`,
      strength: "high",
      weight: 0.78,
    });
  }

  const linkedin = cleanString(params.data.linkedin_url);

  if (linkedin) {
    signals.push({
      label: "LinkedIn profile available",
      strength: "medium",
      weight: 0.58,
    });
  }

  if (params.recency) {
    const freshness = freshnessScore(params.recency);
    signals.push({
      label: `Recent signal (${params.recency})`,
      strength: freshness >= 0.85 ? "high" : freshness >= 0.55 ? "medium" : "low",
      weight: round2(0.45 + freshness * 0.25),
    });
  }

  signals.sort((a, b) => b.weight - a.weight);

  return signals.slice(0, 6);
}

function computeSummary(params: {
  attemptedStrategies: string[];
  selectedStrategy: string | null;
  likelihood: number;
  matchedFields: string[];
  inputFieldsUsed: string[];
  data: Record<string, unknown>;
  phones: PhoneCandidate[];
  emails: string[];
  scoredPhones: ScoredPhone[];
}): PDLEnrichmentSummary {
  const contactPresence: PDLEnrichmentSummary["contact_presence"] = {
    mobile_phone: boolOrData(params.data.mobile_phone),
    phone_numbers: boolOrData(params.data.phone_numbers),
    emails: boolOrData(params.data.emails),
    personal_emails: boolOrData(params.data.personal_emails),
    recommended_personal_email: boolOrData(params.data.recommended_personal_email),
    work_email: boolOrData(params.data.work_email),
    linkedin_url: boolOrData(params.data.linkedin_url),
  };

  const likelihoodNorm = clamp(params.likelihood / 10, 0, 1);

  const matchedCount = params.inputFieldsUsed.filter((field) =>
    params.matchedFields.includes(field)
  ).length;

  const matchedNorm = params.inputFieldsUsed.length
    ? matchedCount / params.inputFieldsUsed.length
    : 0;

  const maxPhoneSources = Math.max(
    maxSources(params.data.phones),
    ...params.phones.map((phone) => phone.numSources || 0)
  );

  const maxEmailSources = maxSources(params.data.emails);

  const corroborationNorm = clamp(
    Math.max(maxPhoneSources, maxEmailSources) / 5,
    0,
    1
  );

  const recentSignalDate = collectRecentSignalDate(params.data);
  const recencyNorm = freshnessScore(recentSignalDate);

  const hasActualContactValues = params.phones.length > 0 || params.emails.length > 0;

  const hasPresenceOnlySignal =
    contactPresence.mobile_phone ||
    contactPresence.phone_numbers ||
    contactPresence.emails ||
    contactPresence.personal_emails ||
    contactPresence.recommended_personal_email ||
    contactPresence.work_email;

  const availabilityNorm = hasActualContactValues ? 1 : hasPresenceOnlySignal ? 0.5 : 0;

  const confidence =
    0.5 * likelihoodNorm +
    0.2 * matchedNorm +
    0.15 * corroborationNorm +
    0.1 * recencyNorm +
    0.05 * availabilityNorm;

  const strongestSignals = buildStrongSignals({
    likelihood: params.likelihood,
    matchedFields: params.matchedFields,
    contactPresence,
    scoredPhones: params.scoredPhones,
    emails: params.emails,
    maxPhoneSources,
    maxEmailSources,
    recency: recentSignalDate,
    data: params.data,
  });

  return {
    provider: "peopledatalabs",
    status: "matched",
    attempted_strategies: params.attemptedStrategies,
    selected_strategy: params.selectedStrategy,
    likelihood: params.likelihood,
    matched_fields: params.matchedFields,
    confidence: round2(clamp(confidence, 0, 1)),
    confidence_breakdown: {
      likelihood: round2(likelihoodNorm),
      matched: round2(matchedNorm),
      corroboration: round2(corroborationNorm),
      recency: round2(recencyNorm),
      availability: round2(availabilityNorm),
    },
    strongest_signals: strongestSignals,
    contact_presence: contactPresence,
    availability_only: !hasActualContactValues && hasPresenceOnlySignal,
    diagnostics: {
      provider_outcome: "matched",
      contact_outcome: hasActualContactValues
        ? "direct_contact"
        : hasPresenceOnlySignal
        ? "availability_only"
        : "none",
      attempted_strategy_count: params.attemptedStrategies.length,
      matched_field_count: params.matchedFields.length,
    },
    person: {
      id: cleanString(params.data.id) || null,
      full_name: cleanString(params.data.full_name) || null,
      job_title: cleanString(params.data.job_title) || null,
      job_company_name: cleanString(params.data.job_company_name) || null,
      linkedin_url: cleanString(params.data.linkedin_url) || null,
      location_name: cleanString(params.data.location_name) || null,
      job_last_verified: cleanString(params.data.job_last_verified) || null,
      job_last_changed: cleanString(params.data.job_last_changed) || null,
    },
  };
}

function emptySummary(
  attemptedStrategies: string[],
  diagnostics?: Partial<NonNullable<PDLEnrichmentSummary["diagnostics"]>>
): PDLEnrichmentSummary {
  return {
    provider: "peopledatalabs",
    status: "not_found",
    attempted_strategies: attemptedStrategies,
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
      attempted_strategy_count: attemptedStrategies.length,
      matched_field_count: 0,
      decision: "no_provider_match",
      rejection_reason: null,
      response_200_count: 0,
      response_404_count: 0,
      selected_strategy_pass: null,
      selected_min_likelihood: null,
      ...diagnostics,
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

export async function callPeopleDataLabsEnrichment(params: {
  personName: string;
  phone?: string | null;
  company?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}): Promise<PDLEnrichmentResult> {
  const apiKey = cleanString(process.env.PEOPLEDATALABS_API_KEY);

  if (!apiKey) {
    throw new Error("People Data Labs API is not configured");
  }

  const normalizedPhone = normalizePhone(cleanString(params.phone || ""));

  const queries = buildQueries({
    ...params,
    phone: normalizedPhone || undefined,
  });

  if (queries.length === 0) {
    throw new Error("Insufficient data for PDL enrichment");
  }

  const attemptedStrategies: string[] = [];
  let response200Count = 0;
  let response404Count = 0;
  let rejectedCandidateCount = 0;
  let lastRejectionReason: string | null = null;

  let bestMatch:
    | {
        score: number;
        result: PDLEnrichmentResult;
      }
    | null = null;

  for (const query of queries) {
    attemptedStrategies.push(query.id);

    const searchParams = new URLSearchParams({
      ...query.params,
      include_if_matched: "true",
      titlecase: "true",
      min_likelihood: String(query.minLikelihood),
      data_include: PDL_DATA_INCLUDE,
      api_key: apiKey,
    });

    if (query.required) {
      searchParams.set("required", query.required);
    }

    const url = `${PDL_ENRICH_ENDPOINT}?${searchParams.toString()}`;

    const response = await fetch(url, { method: "GET" });
    const body = await response.json().catch(() => null);
    const status = Number(body?.status || response.status);

    if (status === 404) {
      response404Count += 1;
      continue;
    }

    if (status === 401) {
      throw new Error("People Data Labs authentication failed");
    }

    if (status === 429) {
      throw new Error("People Data Labs rate limit exceeded");
    }

    if (status !== 200 || !body?.data || typeof body.data !== "object") {
      const errorMessage = cleanString(body?.error?.message || body?.message);

      if (status >= 500) continue;

      if (status >= 400) continue;
      throw new Error(errorMessage || `People Data Labs request failed (${status})`);
    }

    response200Count += 1;

    const data = body.data as Record<string, unknown>;
    const matchedFields = extractMatchedFields(body?.matched);
    const likelihoodRaw = Number(body?.likelihood || 0);
    const likelihood = clamp(Number.isFinite(likelihoodRaw) ? likelihoodRaw : 0, 0, 10);

    const phones = extractPhones(data);
    const emails = extractEmails(data);

    const evaluation = evaluateCandidate({
      query,
      likelihood,
      matchedFields,
      phones,
      emails,
    });

    if (!evaluation.accepted) {
      rejectedCandidateCount += 1;
      lastRejectionReason = evaluation.reason || "candidate_rejected";
      continue;
    }

    const scoredPhones = scorePhones(phones);

    const summary: PDLEnrichmentSummary = computeSummary({
      attemptedStrategies: attemptedStrategies.slice(),
      selectedStrategy: query.id,
      likelihood,
      matchedFields,
      inputFieldsUsed: Object.keys(query.params),
      data,
      phones,
      emails,
      scoredPhones,
    });

    summary.diagnostics = {
      ...(summary.diagnostics || {
        provider_outcome: "matched",
        contact_outcome: phones.length > 0 || emails.length > 0 ? "direct_contact" : "none",
        attempted_strategy_count: attemptedStrategies.length,
        matched_field_count: matchedFields.length,
      }),
      attempted_strategy_count: attemptedStrategies.length,
      matched_field_count: matchedFields.length,
      decision: "accepted",
      rejection_reason: null,
      response_200_count: response200Count,
      response_404_count: response404Count,
      selected_strategy_pass: query.pass,
      selected_min_likelihood: query.minLikelihood,
    };

    const result: PDLEnrichmentResult = {
      provider: "peopledatalabs",
      phones: phones.map((phone) => ({
        number: phone.number,
        type: phone.type || "unknown",
        carrier_type: phone.carrierType || "",
        carrier: phone.carrier || "",
        is_subject_phone: phone.isSubjectPhone,
      })),
      emails,
      scored_phones: scoredPhones,
      summary,
    };

    const rankingScore = round2(0.65 * summary.confidence + 0.35 * evaluation.score);

    if (!bestMatch || rankingScore > bestMatch.score) {
      bestMatch = { score: rankingScore, result };
    }

    if (
      query.pass === "strict_contact" &&
      rankingScore >= 0.88 &&
      scoredPhones.length > 0
    ) {
      break;
    }
  }

  if (bestMatch) {
    bestMatch.result.summary.attempted_strategies = attemptedStrategies.slice();
    bestMatch.result.summary.diagnostics = {
      ...(bestMatch.result.summary.diagnostics || {
        provider_outcome: "matched",
        contact_outcome: "none",
        attempted_strategy_count: attemptedStrategies.length,
        matched_field_count: bestMatch.result.summary.matched_fields.length,
      }),
      attempted_strategy_count: attemptedStrategies.length,
      response_200_count: response200Count,
      response_404_count: response404Count,
    };

    return bestMatch.result;
  }

  const rejectedOnly = response200Count > 0 && rejectedCandidateCount > 0;

  return {
    provider: "peopledatalabs",
    phones: [],
    emails: [],
    scored_phones: [],
    summary: emptySummary(attemptedStrategies.slice(), {
      decision: rejectedOnly ? "rejected_by_quality" : "no_provider_match",
      rejection_reason: rejectedOnly
        ? lastRejectionReason || "all_candidates_rejected"
        : null,
      response_200_count: response200Count,
      response_404_count: response404Count,
    }),
  };
}

/* ------------------------------------------------------------------ */
/*  PDL Person Identify — fallback when Enrichment returns no match   */
/* ------------------------------------------------------------------ */

const PDL_IDENTIFY_ENDPOINT =
  "https://api.peopledatalabs.com/v5/person/identify";

export interface PDLIdentifyCandidate {
  data: Record<string, unknown>;
  matchScore: number;
  phones: PhoneCandidate[];
  emails: string[];
  scoredPhones: ScoredPhone[];
}

export async function callPeopleDataLabsIdentify(params: {
  personName: string;
  phone?: string | null;
  company?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
}): Promise<PDLEnrichmentResult | null> {
  const apiKey = cleanString(process.env.PEOPLEDATALABS_API_KEY);

  if (!apiKey) return null;

  const name = cleanString(params.personName);
  const { firstName, lastName } = splitNameParts(name);
  const locality = cleanString(params.city || "");
  const region = cleanString(params.state || "");
  const company = cleanString(params.company || "");
  const phone = normalizePhone(cleanString(params.phone || ""));

  const searchParams = new URLSearchParams({ api_key: apiKey, titlecase: "true" });

  if (name) searchParams.set("name", name);

  if (firstName && lastName) {
    searchParams.set("first_name", firstName);
    searchParams.set("last_name", lastName);
  }

  if (phone) searchParams.set("phone", phone);

  if (company) searchParams.set("company", company);

  if (locality) searchParams.set("locality", locality);

  if (region) searchParams.set("region", region);

  if (params.postalCode) searchParams.set("postal_code", cleanString(params.postalCode));

  const url = `${PDL_IDENTIFY_ENDPOINT}?${searchParams.toString()}`;
  const response = await fetch(url, { method: "GET" });

  if (!response.ok) return null;

  const body = await response.json().catch(() => null);
  const matches = Array.isArray(body?.matches) ? body.matches : [];

  if (matches.length === 0) return null;

  // Find the best candidate that has contact data and a matching name
  for (const match of matches) {
    const data = match?.data;

    if (!data || typeof data !== "object") continue;

    const candidateName = cleanString(data.full_name);

    if (name && candidateName) {
      const normA = name.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
      const normB = candidateName.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();

      if (normA !== normB) {
        const aTokens = normA.split(" ").filter(Boolean);
        const bTokens = normB.split(" ").filter(Boolean);

        if (aTokens.length >= 2 && bTokens.length >= 2) {
          const firstMatch = aTokens[0] === bTokens[0] || aTokens[0][0] === bTokens[0][0];
          const lastMatch = aTokens[aTokens.length - 1] === bTokens[bTokens.length - 1];

          if (!firstMatch || !lastMatch) continue;
        } else {
          continue;
        }
      }
    }

    const phones = extractPhones(data as Record<string, unknown>);
    const emails = extractEmails(data as Record<string, unknown>);

    if (phones.length === 0 && emails.length === 0) continue;

    const scoredPhones = scorePhones(phones);
    const matchScore = Number(match?.match_score || 0);
    const likelihood = clamp(Math.round(matchScore * 10), 1, 10);

    const summary = computeSummary({
      attemptedStrategies: ["identify_fallback"],
      selectedStrategy: "identify_fallback",
      likelihood,
      matchedFields: [],
      inputFieldsUsed: [],
      data: data as Record<string, unknown>,
      phones,
      emails,
      scoredPhones,
    });

    summary.diagnostics = {
      ...(summary.diagnostics || {
        provider_outcome: "matched",
        contact_outcome: "direct_contact",
        attempted_strategy_count: 1,
        matched_field_count: 0,
      }),
      decision: "accepted",
      rejection_reason: null,
      selected_strategy_pass: "identity_recall",
      selected_min_likelihood: null,
    };

    return {
      provider: "peopledatalabs",
      phones: phones.map((p) => ({
        number: p.number,
        type: p.type || "unknown",
        carrier_type: p.carrierType || "",
        carrier: p.carrier || "",
        is_subject_phone: p.isSubjectPhone,
      })),
      emails,
      scored_phones: scoredPhones,
      summary,
    };
  }

  return null;
}

/* ------------------------------------------------------------------ */
/*  Trestle APIs — phone validation and person verification           */
/* ------------------------------------------------------------------ */

const TRESTLE_BASE = "https://api.trestleiq.com";

export interface TrestlePhoneValidation {
  is_valid: boolean;
  phone_type: string;
  carrier: string;
  is_prepaid: boolean;
  is_commercial: boolean;
  activity_score: number;
  line_type: string;
  error: string | null;
  latency_ms: number;
}

export async function validatePhoneWithTrestle(
  phone: string
): Promise<TrestlePhoneValidation> {
  const apiKey = cleanString(process.env.TRESTLE_API_KEY);
  const startMs = Date.now();

  if (!apiKey) {
    return {
      is_valid: true, // assume valid when not configured
      phone_type: "unknown",
      carrier: "",
      is_prepaid: false,
      is_commercial: false,
      activity_score: -1,
      line_type: "unknown",
      error: "Trestle API not configured",
      latency_ms: 0,
    };
  }

  const normalized = normalizePhone(phone);

  if (!normalized) {
    return {
      is_valid: false,
      phone_type: "unknown",
      carrier: "",
      is_prepaid: false,
      is_commercial: false,
      activity_score: 0,
      line_type: "unknown",
      error: "Invalid phone format",
      latency_ms: 0,
    };
  }

  try {
    const url = `${TRESTLE_BASE}/3.0/phone_intel?phone=${encodeURIComponent(normalized)}&api_key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url, { method: "GET" });
    const elapsed = Date.now() - startMs;

    if (!response.ok) {
      return {
        is_valid: true, // assume valid on error
        phone_type: "unknown",
        carrier: "",
        is_prepaid: false,
        is_commercial: false,
        activity_score: -1,
        line_type: "unknown",
        error: `Trestle HTTP ${response.status}`,
        latency_ms: elapsed,
      };
    }

    const data = await response.json().catch(() => null);

    if (!data) {
      return {
        is_valid: true,
        phone_type: "unknown",
        carrier: "",
        is_prepaid: false,
        is_commercial: false,
        activity_score: -1,
        line_type: "unknown",
        error: "Trestle returned unparseable response",
        latency_ms: elapsed,
      };
    }

    return {
      is_valid: data.is_valid !== false,
      phone_type: cleanString(data.phone_type) || cleanString(data.line_type) || "unknown",
      carrier: cleanString(data.carrier) || "",
      is_prepaid: data.is_prepaid === true,
      is_commercial: data.is_commercial === true,
      activity_score: typeof data.activity_score === "number" ? data.activity_score : -1,
      line_type: cleanString(data.line_type) || "unknown",
      error: null,
      latency_ms: elapsed,
    };
  } catch (err) {
    return {
      is_valid: true,
      phone_type: "unknown",
      carrier: "",
      is_prepaid: false,
      is_commercial: false,
      activity_score: -1,
      line_type: "unknown",
      error: err instanceof Error ? err.message : "Trestle phone validation failed",
      latency_ms: Date.now() - startMs,
    };
  }
}

export type TrestleContactGrade = "A" | "B" | "C" | "D" | "F" | "unknown";

export interface TrestleRealContactResult {
  grade: TrestleContactGrade;
  activity_score: number;
  /** Trestle's phone-to-name check; null when Trestle gave no answer. */
  phone_name_match: boolean | null;
  line_type: string;
  is_connected: boolean;
  carrier: string;
  error: string | null;
  latency_ms: number;
}

export async function verifyWithTrestleRealContact(params: {
  phone: string;
  firstName: string;
  lastName: string;
}): Promise<TrestleRealContactResult> {
  const apiKey = cleanString(process.env.TRESTLE_API_KEY);
  const startMs = Date.now();

  if (!apiKey) {
    return {
      grade: "unknown",
      activity_score: -1,
      phone_name_match: false,
      line_type: "unknown",
      is_connected: true,
      carrier: "",
      error: "Trestle API not configured",
      latency_ms: 0,
    };
  }

  const normalized = normalizePhone(params.phone);

  if (!normalized || !params.firstName || !params.lastName) {
    return {
      grade: "unknown",
      activity_score: -1,
      phone_name_match: false,
      line_type: "unknown",
      is_connected: true,
      carrier: "",
      error: "Missing required fields for Real Contact",
      latency_ms: 0,
    };
  }

  try {
    // Real Contact is v1.1 for this key: /3.2/ never existed (403 on every
    // call until Nov 2026) and /2.0/ is not licensed for it. v1.1 takes
    // `name` + `phone` + `api_key` and answers with flat dotted keys.
    const searchParams = new URLSearchParams({
      name: `${cleanString(params.firstName)} ${cleanString(params.lastName)}`.trim(),
      phone: normalized,
      api_key: apiKey,
    });

    const url = `${TRESTLE_BASE}/1.1/real_contact?${searchParams.toString()}`;
    const response = await fetch(url, { method: "GET" });
    const elapsed = Date.now() - startMs;

    if (!response.ok) {
      return {
        grade: "unknown",
        activity_score: -1,
        phone_name_match: false,
        line_type: "unknown",
        is_connected: true,
        carrier: "",
        error: `Trestle Real Contact HTTP ${response.status}: ${(await response.text().catch(() => "")).slice(0, 160)}`,
        latency_ms: elapsed,
      };
    }

    const data = await response.json().catch(() => null);

    if (!data) {
      return {
        grade: "unknown",
        activity_score: -1,
        phone_name_match: false,
        line_type: "unknown",
        is_connected: true,
        carrier: "",
        error: "Trestle Real Contact returned unparseable response",
        latency_ms: elapsed,
      };
    }

    const parsed = parseTrestleRealContact(data);

    return { ...parsed, latency_ms: elapsed };
  } catch (err) {
    return {
      grade: "unknown",
      activity_score: -1,
      phone_name_match: false,
      line_type: "unknown",
      is_connected: true,
      carrier: "",
      error: err instanceof Error ? err.message : "Trestle Real Contact failed",
      latency_ms: Date.now() - startMs,
    };
  }
}

/** Confidence adjustment based on Trestle Real Contact grade */
/**
 * Read a Real Contact response. v1.1 is flat with dotted keys
 * (`phone.contact_grade`, `phone.name_match`, `phone.activity_score`,
 * `phone.linetype`, `phone.is_valid`); v2.0 nests them under `phone`.
 */
export function parseTrestleRealContact(
  data: Record<string, unknown>
): Omit<TrestleRealContactResult, "latency_ms"> {
  const nested =
    data.phone && typeof data.phone === "object" ? (data.phone as Record<string, unknown>) : {};

  const field = (key: string): unknown => data[`phone.${key}`] ?? nested[key];
  const rawGrade = cleanString(field("contact_grade") ?? data.contact_grade ?? data.grade).toUpperCase();

  const grade: TrestleContactGrade =
    rawGrade === "A" || rawGrade === "B" || rawGrade === "C" ||
    rawGrade === "D" || rawGrade === "F"
      ? rawGrade
      : "unknown";

  const activity = field("activity_score") ?? data.activity_score;
  const nameMatch = field("name_match") ?? data.phone_name_match ?? data.name_match;
  const errors = data.errors ?? data.error;

  const errorText =
    errors && typeof errors === "object"
      ? cleanString((errors as Record<string, unknown>).message) || JSON.stringify(errors)
      : cleanString(errors) || null;

  return {
    grade,
    activity_score: typeof activity === "number" ? activity : -1,
    phone_name_match: typeof nameMatch === "boolean" ? nameMatch : null,
    line_type: cleanString(field("linetype") ?? field("line_type") ?? data.line_type) || "unknown",
    is_connected: field("is_valid") !== false && data.is_connected !== false,
    carrier: cleanString(data.carrier) || "",
    error: grade === "unknown" ? errorText : null,
  };
}

export function trestleGradeConfidenceAdjustment(
  grade: TrestleContactGrade
): number {
  switch (grade) {
    case "A": return 0.20;
    case "B": return 0.10;
    case "C": return 0;
    case "D": return -0.10;
    case "F": return -0.25;
    default: return 0;
  }
}
