/**
 * Identity check for paid people-search hits (SearchBug) on the per-user
 * "Enrich" button.
 *
 * SearchBug is queried with first name + last name + the LEAD's city/state.
 * Before this check the handler took the first returned person and wrote their
 * phone/email into the shared `restaurants_prod.people` entry as the owner's
 * contact, with no check that the person found is the person on the lead's
 * filings. A people search on a common name in a big city routinely returns
 * somebody else.
 *
 * A hit is accepted as the owner's contact ("verified") only when it
 * corroborates the lead:
 *   - an address of the candidate matches an address we already hold for this
 *     person (their filing / license address) or the lead's own address; or
 *   - the candidate lives in the lead's city/state (or filing ZIP) AND one of
 *     the candidate's phones/emails is already on the lead's records; or
 *   - the candidate lives in the lead's city/state, the search returned exactly
 *     one person, the clicked name is on the lead, and the lead holds no
 *     address for this person to check against ("where available").
 * Anything else is kept as an "unverified_possible_match" and must not be
 * presented as the owner's contact.
 */

export type PeopleSearchMatchStatus = "verified" | "unverified_possible_match";

export type PeopleSearchMatchBasis =
  | "name_match"
  | "city_state_match"
  | "filing_zip_match"
  | "person_address_match"
  | "lead_address_match"
  | "known_phone_match"
  | "known_email_match"
  | "single_candidate"
  | "no_person_address_on_lead";

export interface PeopleSearchAddress {
  street: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
}

export interface PeopleSearchCandidateName {
  first: string | null;
  middle: string | null;
  last: string | null;
  full: string;
}

export interface PeopleSearchCandidate {
  names: string[];
  structuredNames?: PeopleSearchCandidateName[];
  addresses: PeopleSearchAddress[];
  phones: string[];
  emails: string[];
  /** SearchBug `deceased: "Yes"` or a deceased record. Never the lead's owner. */
  deceased: boolean;
}

export interface LeadIdentityContext {
  requestedName: string;
  /** True when the clicked name is a person already on the lead. */
  personOnLead: boolean;
  leadCity: string | null;
  leadState: string | null;
  leadZip: string | null;
  leadAddress: string | null;
  /** Free-text addresses held for THIS person (filings, licenses, permits). */
  personAddresses: string[];
  /** Phones / emails already on the lead's records. */
  knownPhones: string[];
  knownEmails: string[];
}

export interface PeopleSearchMatchAssessment {
  status: PeopleSearchMatchStatus;
  basis: PeopleSearchMatchBasis[];
  reasons: string[];
  candidateCount: number;
  /** Index into the candidates array of the person the assessment is about. */
  candidateIndex: number | null;
}

const STATE_NAMES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS",
  missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI",
  wyoming: "WY", "district of columbia": "DC",
};

const STATE_CODES = new Set(Object.values(STATE_NAMES));

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function str(value: unknown): string {
  return typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
}

/** SearchBug wraps lists as `{ phones: { phone: [...] | {...} } }`. */
function wrappedList(container: unknown, ...keys: string[]): unknown[] {
  let node: unknown = container;

  for (const key of keys) {
    const rec = asRecord(node);

    if (!rec) return [];
    node = rec[key];
  }

  if (Array.isArray(node)) return node;

  return node === undefined || node === null ? [] : [node];
}

export function normalizeState(value: unknown): string | null {
  const raw = str(value).toLowerCase().replace(/\./g, "").trim();

  if (!raw) return null;

  if (raw.length === 2 && STATE_CODES.has(raw.toUpperCase())) return raw.toUpperCase();

  return STATE_NAMES[raw] ?? null;
}

export function normalizeCity(value: unknown): string | null {
  const raw = str(value)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\bsaint\b/g, "st")
    .replace(/\bfort\b/g, "ft")
    .replace(/\s+/g, " ")
    .trim();

  return raw || null;
}

export function normalizeZip(value: unknown): string | null {
  const match = str(value).match(/\b(\d{5})(?:-\d{4})?\b/);

  return match ? match[1] : null;
}

function normalizeDigits(value: unknown): string {
  const digits = str(value).replace(/\D/g, "");

  return digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
}

const STREET_NOISE = new Set([
  "n", "s", "e", "w", "ne", "nw", "se", "sw", "north", "south", "east", "west",
]);

/** House number + first significant street word, e.g. "3130 wilshire". */
export function streetKey(value: unknown): string | null {
  const text = str(value).toLowerCase().replace(/[^a-z0-9 ]/g, " ");
  const tokens = text.split(/\s+/).filter(Boolean);
  const numberIndex = tokens.findIndex((token) => /^\d+[a-z]?$/.test(token));

  if (numberIndex === -1) return null;

  const word = tokens
    .slice(numberIndex + 1)
    .find((token) => !STREET_NOISE.has(token));

  return word ? `${tokens[numberIndex]} ${word}` : null;
}

/** Parse a free-text address like "3130 Wilshire Blvd, Santa Monica, CA 90403". */
export function parseFreeTextAddress(value: unknown): PeopleSearchAddress {
  const text = str(value);
  const zip = normalizeZip(text);
  const stateMatch = text.match(/(?:,|\s)\s*([A-Za-z]{2})\.?\s*(?:\d{5}(?:-\d{4})?)?\s*$/);
  const state = stateMatch ? normalizeState(stateMatch[1]) : null;
  const parts = text.split(",").map((part) => part.trim()).filter(Boolean);

  // "street, [suite,] city, ST zip" — the city is the part before "ST zip".
  const city =
    parts.length >= 3 ? normalizeCity(parts[parts.length - 2]) : null;

  return { street: text || null, city, state, zip };
}

function readCandidateAddress(raw: unknown): PeopleSearchAddress | null {
  const rec = asRecord(raw);

  if (!rec) {
    const text = str(raw);

    return text ? parseFreeTextAddress(text) : null;
  }

  const composedStreet = [
    rec.houseNumber ?? rec.streetNumber,
    rec.streetPreDirection ?? rec.preDirection,
    rec.streetName,
    rec.streetSuffix ?? rec.streetType,
  ]
    .flatMap((value) => str(value) || [])
    .join(" ");

  const street =
    str(rec.fullStreet) ||
    str(rec.street) ||
    str(rec.streetAddress) ||
    str(rec.address1) ||
    str(rec.addressLine1) ||
    str(rec.line1) ||
    composedStreet ||
    str(rec.fullAddress) ||
    str(rec.address);

  const address: PeopleSearchAddress = {
    street: street || null,
    city: normalizeCity(rec.city),
    state: normalizeState(rec.state),
    zip: normalizeZip(rec.zip ?? rec.zip5 ?? rec.zipCode ?? rec.postalCode),
  };

  if (!address.city && !address.state && !address.zip && address.street) {
    return parseFreeTextAddress(address.street);
  }

  return address.street || address.city || address.state || address.zip
    ? address
    : null;
}

function readCandidateNames(person: JsonRecord): {
  names: string[];
  structuredNames: PeopleSearchCandidateName[];
} {
  const names: string[] = [];
  const structuredNames: PeopleSearchCandidateName[] = [];

  const rows = [
    ...wrappedList(person, "names", "name"),
    ...(asRecord(person.name) ? [person.name] : []),
  ];

  for (const raw of rows) {
    const rec = asRecord(raw);

    if (!rec) continue;

    const first = str(rec.firstName) || null;
    const middle = str(rec.middleName) || null;
    const last = str(rec.lastName) || null;

    const full =
      str(rec.fullName) ||
      [first, middle, last].flatMap((value) => value || []).join(" ");

    if (full) {
      names.push(full);
      structuredNames.push({ first, middle, last, full });
    }
  }

  for (const key of ["fullName", "name"]) {
    const value = str(person[key]);

    if (value) {
      names.push(value);
      structuredNames.push({ first: null, middle: null, last: null, full: value });
    }
  }

  return { names: Array.from(new Set(names)), structuredNames };
}

/**
 * Parse every person in a SearchBug `api_ppl` JSON response. Shape (from
 * stored prod responses, Oct 2026): `people.person` is one object or a list;
 * each person has `names.name`, `addresses.address` (fullStreet, city, state,
 * zip, firstDate/lastDate "MM/DD/YYYY"), `phones.phone` (phoneNumber,
 * phoneType, carrier, firstDate/lastDate {year,month,day}),
 * `emailRecords.emailRecord[].email.emailAddress`, `DOBs`, `deceased`.
 */
export function parseSearchbugPeople(data: unknown): PeopleSearchCandidate[] {
  const root = asRecord(data);

  if (!root) return [];
  const people = wrappedList(root, "people", "person");
  const candidates: PeopleSearchCandidate[] = [];

  for (const raw of people) {
    const person = asRecord(raw);

    if (!person) continue;
    const phones: string[] = [];

    for (const row of wrappedList(person, "phones", "phone")) {
      const number = normalizeDigits(asRecord(row)?.phoneNumber ?? row);

      if (number && !phones.includes(number)) phones.push(number);
    }

    const emails: string[] = [];

    for (const row of wrappedList(person, "emailRecords", "emailRecord")) {
      const address = str(asRecord(asRecord(row)?.email)?.emailAddress).toLowerCase();

      if (address && !emails.includes(address)) emails.push(address);
    }

    const addresses = [
      ...wrappedList(person, "addresses", "address"),
      ...wrappedList(person, "addressRecords", "addressRecord"),
    ].flatMap((row) => readCandidateAddress(asRecord(row)?.address ?? row) ?? []);

    const deceased =
      str(person.deceased).toLowerCase() === "yes" ||
      wrappedList(person, "deceasedRecords", "deceasedRecord").length > 0;

    const candidateNames = readCandidateNames(person);
    candidates.push({
      names: candidateNames.names,
      structuredNames: candidateNames.structuredNames,
      addresses,
      phones,
      emails,
      deceased,
    });
  }

  return candidates;
}

/**
 * SearchBug reports account and request failures as HTTP 200 with
 * `{"Status":"Error","Data":null,"Error":"Account is suspended. ..."}`.
 * Returns the error text, or null for a normal (hit or no-hit) response.
 */
export function readSearchbugError(data: unknown): string | null {
  const root = asRecord(data);

  if (!root) return "SearchBug returned a non-JSON response";
  const message = str(root.Error) || str(root.error);

  if (message) return message;

  if (str(root.Status).toLowerCase() === "error") return "SearchBug returned Status=Error";

  return null;
}

const NAME_SUFFIX_RE = /^(jr|sr|ii|iii|iv|md|phd|esq)\.?$/i;

function nameTokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function stripTrailingNameSuffixes(tokens: string[]): string[] {
  const out = [...tokens];

  while (out.length > 2 && NAME_SUFFIX_RE.test(out[out.length - 1])) {
    out.pop();
  }

  return out;
}

function firstTokenMatches(gotFirst: string, reqFirst: string): boolean {
  if (!gotFirst || !reqFirst) return false;

  if (gotFirst === reqFirst) return true;

  // Initial-only matching is allowed only when at least one side is an initial.
  return (gotFirst.length === 1 || reqFirst.length === 1) && gotFirst[0] === reqFirst[0];
}

function structuredCandidateNameMatches(
  candidate: PeopleSearchCandidateName,
  reqFirst: string,
  reqLast: string
): boolean {
  if (candidate.first && candidate.last) {
    const gotFirstTokens = nameTokens(candidate.first);
    const gotLastTokens = stripTrailingNameSuffixes(nameTokens(candidate.last));

    if (gotFirstTokens.length === 0 || gotLastTokens.length === 0) return false;

    if (!reqLast) return firstTokenMatches(gotFirstTokens[0], reqFirst);

    return (
      gotLastTokens[gotLastTokens.length - 1] === reqLast &&
      firstTokenMatches(gotFirstTokens[0], reqFirst)
    );
  }

  const got = stripTrailingNameSuffixes(nameTokens(candidate.full));

  if (got.length === 0) return false;

  if (!reqLast) return firstTokenMatches(got[0], reqFirst);

  if (got.length < 2) return false;

  return got[got.length - 1] === reqLast && firstTokenMatches(got[0], reqFirst);
}

/** null when the candidate carries no name to compare. */
function candidateNameMatches(candidate: PeopleSearchCandidate, requested: string): boolean | null {
  const candidateEntries: PeopleSearchCandidateName[] = candidate.structuredNames?.length
    ? candidate.structuredNames
    : candidate.names.map((full) => ({ first: null, middle: null, last: null, full }));

  if (candidateEntries.length === 0) return null;

  const parsed = parsePersonNameForSearch(requested);
  const reqFirst = nameTokens(parsed.fname)[0] || "";
  const reqLastTokens = nameTokens(parsed.lname);
  const reqLast = reqLastTokens[reqLastTokens.length - 1] || "";

  if (!reqFirst) return null;

  return candidateEntries.some((entry) =>
    structuredCandidateNameMatches(entry, reqFirst, reqLast)
  );
}

function sameStreet(a: string | null, b: string | null): boolean {
  const ka = streetKey(a);

  return Boolean(ka && ka === streetKey(b));
}

function addressMatches(candidate: PeopleSearchAddress, known: PeopleSearchAddress): boolean {
  if (!sameStreet(candidate.street, known.street)) return false;

  if (candidate.zip && known.zip) return candidate.zip === known.zip;

  if (candidate.city && known.city) return candidate.city === known.city;

  if (candidate.state && known.state) return candidate.state === known.state;

  return false;
}

interface CandidateScore {
  index: number;
  nameMatch: boolean | null;
  basis: PeopleSearchMatchBasis[];
  strong: boolean;
  location: boolean;
}

function scoreCandidate(
  candidate: PeopleSearchCandidate,
  index: number,
  ctx: LeadIdentityContext,
): CandidateScore {
  const basis: PeopleSearchMatchBasis[] = [];
  const nameMatch = candidateNameMatches(candidate, ctx.requestedName);

  if (nameMatch) basis.push("name_match");

  const leadState = normalizeState(ctx.leadState);
  const leadCity = normalizeCity(ctx.leadCity);
  const leadZip = normalizeZip(ctx.leadZip);
  const personAddresses = ctx.personAddresses.map(parseFreeTextAddress);
  const filingZips = new Set(personAddresses.map((a) => a.zip).filter(Boolean));

  const cityState = candidate.addresses.some(
    (a) =>
      Boolean(leadState && a.state === leadState) &&
      Boolean((leadCity && a.city === leadCity) || (leadZip && a.zip === leadZip)),
  );

  if (cityState) basis.push("city_state_match");
  const filingZip = candidate.addresses.some((a) => Boolean(a.zip && filingZips.has(a.zip)));

  if (filingZip) basis.push("filing_zip_match");

  const personAddress = candidate.addresses.some((a) =>
    personAddresses.some((known) => addressMatches(a, known)),
  );

  if (personAddress) basis.push("person_address_match");

  const leadAddressParsed = ctx.leadAddress
    ? {
        ...parseFreeTextAddress(ctx.leadAddress),
        city: leadCity,
        state: leadState,
        zip: leadZip ?? normalizeZip(ctx.leadAddress),
      }
    : null;

  const leadAddress = Boolean(
    leadAddressParsed && candidate.addresses.some((a) => addressMatches(a, leadAddressParsed)),
  );

  if (leadAddress) basis.push("lead_address_match");

  const knownPhones = new Set(ctx.knownPhones.map(normalizeDigits).filter((d) => d.length === 10));
  const knownEmails = new Set(ctx.knownEmails.map((e) => e.trim().toLowerCase()).filter(Boolean));
  const phoneMatch = candidate.phones.some((p) => knownPhones.has(normalizeDigits(p)));

  if (phoneMatch) basis.push("known_phone_match");
  const emailMatch = candidate.emails.some((e) => knownEmails.has(e.toLowerCase()));

  if (emailMatch) basis.push("known_email_match");

  const location = cityState || filingZip;
  const strong = personAddress || leadAddress || (location && (phoneMatch || emailMatch));

  return { index, nameMatch, basis, strong, location };
}

export function assessPeopleSearchMatch(
  candidates: PeopleSearchCandidate[],
  ctx: LeadIdentityContext,
): PeopleSearchMatchAssessment {
  const usable = candidates.flatMap((candidate, index) => {
    const score = scoreCandidate(candidate, index, ctx);

    // A candidate whose name is present and different is never the person,
    // and a deceased person is never a lead's current owner.
    return score.nameMatch !== false && !candidates[score.index].deceased ? [score] : [];
  });

  const candidateCount = candidates.length;

  if (usable.length === 0) {
    const firstLivingIndex = candidates.findIndex((c) => !c.deceased);
    const allDeceased = candidateCount > 0 && firstLivingIndex === -1;

    return {
      status: "unverified_possible_match",
      basis: [],
      reasons: [
        candidateCount === 0
          ? "no_candidates"
          : allDeceased
            ? "candidate_deceased"
            : "candidate_name_mismatch",
      ],
      candidateCount,
      // A deceased person's phone is never offered, even as a possible match.
      candidateIndex: firstLivingIndex !== -1 ? firstLivingIndex : null,
    };
  }

  const strong = usable.filter((score) => score.strong);

  if (strong.length === 1) {
    return {
      status: "verified",
      basis: strong[0].basis,
      reasons: [],
      candidateCount,
      candidateIndex: strong[0].index,
    };
  }

  if (strong.length > 1) {
    return {
      status: "unverified_possible_match",
      basis: strong[0].basis,
      reasons: ["multiple_candidates_corroborated"],
      candidateCount,
      candidateIndex: strong[0].index,
    };
  }

  const located = usable.filter((score) => score.location);
  const hasPersonAddress = ctx.personAddresses.some((a) => streetKey(a));

  if (
    located.length === 1 &&
    located[0].nameMatch === true &&
    usable.length === 1 &&
    candidateCount === 1 &&
    ctx.personOnLead &&
    !hasPersonAddress
  ) {
    return {
      status: "verified",
      basis: [...located[0].basis, "single_candidate", "no_person_address_on_lead"],
      reasons: [],
      candidateCount,
      candidateIndex: located[0].index,
    };
  }

  const reasons: string[] = [];
  const best = located[0] ?? usable[0];

  if (located.length === 0) {
    reasons.push(
      candidates[best.index].addresses.length === 0
        ? "candidate_has_no_address"
        : "candidate_not_in_lead_city_state",
    );
  } else {
    if (located.length === 1 && located[0].nameMatch !== true) {
      reasons.push("candidate_name_missing");
    }

    if (hasPersonAddress) reasons.push("person_address_on_lead_not_matched");

    if (candidateCount > 1 || usable.length > 1 || located.length > 1) {
      reasons.push("ambiguous_multiple_candidates");
    }

    if (!ctx.personOnLead) reasons.push("person_not_on_lead");
  }

  return {
    status: "unverified_possible_match",
    basis: best.basis,
    reasons,
    candidateCount,
    candidateIndex: best.index,
  };
}

/** Provenance stored on a person entry by a provider lookup. */
export interface ContactMatchProvenance {
  status: PeopleSearchMatchStatus;
  provider: string;
  basis: PeopleSearchMatchBasis[];
  reasons: string[];
  candidate_count: number;
  checked_at: string;
}

/**
 * A people-search hit that did not corroborate the lead. Kept so the user who
 * paid for the lookup can still see it — clearly labelled — but never stored
 * as the person's phone/email.
 */
export interface UnverifiedPossibleMatch {
  phone: string | null;
  email: string | null;
  phone_type: string | null;
  carrier: string | null;
  carrier_type: string | null;
  provider: string;
  basis: PeopleSearchMatchBasis[];
  reasons: string[];
  candidate_count: number;
  retrieved_at: string;
}

function strList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(str).filter(Boolean) : [];
}

export function readContactMatchProvenance(value: unknown): ContactMatchProvenance | undefined {
  const rec = asRecord(value);

  if (!rec) return undefined;
  const status = rec.status;

  if (status !== "verified" && status !== "unverified_possible_match") return undefined;

  return {
    status,
    provider: str(rec.provider) || "unknown",
    basis: strList(rec.basis) as PeopleSearchMatchBasis[],
    reasons: strList(rec.reasons),
    candidate_count: Number(rec.candidate_count) || 0,
    checked_at: str(rec.checked_at),
  };
}

export function readUnverifiedPossibleMatch(value: unknown): UnverifiedPossibleMatch | undefined {
  const rec = asRecord(value);

  if (!rec) return undefined;
  const phone = str(rec.phone) || null;
  const email = str(rec.email) || null;

  if (!phone && !email) return undefined;

  return {
    phone,
    email,
    phone_type: str(rec.phone_type) || null,
    carrier: str(rec.carrier) || null,
    carrier_type: str(rec.carrier_type) || null,
    provider: str(rec.provider) || "unknown",
    basis: strList(rec.basis) as PeopleSearchMatchBasis[],
    reasons: strList(rec.reasons),
    candidate_count: Number(rec.candidate_count) || 0,
    retrieved_at: str(rec.retrieved_at),
  };
}

export interface ParsePersonNameOptions {
  /** True for CA ABC primary_owner records where ALL-CAPS `LAST FIRST MIDDLE`
   *  lost its double-space boundary upstream. */
  lastFirstAbcPrimary?: boolean;
}

function parseFirstRestWithLast(firstRest: string, lname: string): {
  fname: string;
  mname: string;
  lname: string;
  display: string;
} {
  const firstTokens = firstRest.replace(/,/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);

  while (firstTokens.length > 1 && NAME_SUFFIX_RE.test(firstTokens[firstTokens.length - 1])) {
    firstTokens.pop();
  }

  const cleanLast = lname.replace(/,/g, " ").replace(/\s+/g, " ").trim();

  if (firstTokens.length === 0) {
    return { fname: cleanLast, mname: "", lname: "", display: cleanLast };
  }

  const fname = firstTokens[0];
  const mname = firstTokens.slice(1).join(" ");
  const display = [fname, mname, cleanLast].filter(Boolean).join(" ");

  return { fname, mname, lname: cleanLast, display };
}

/**
 * Turn the clicked contact name into first/middle/last for a people search.
 *
 * Lead records carry "Last, First" (county permit / ABC exports),
 * "LAST  FIRST MIDDLE" (raw CA ABC daily export sole-proprietor format),
 * and joint names ("Brittany & Cesar Narciso"). Before this, "Chen, Liang"
 * was sent to SearchBug as FNAME="Chen," LNAME="Liang" — a paid search for a
 * different name (9 of the 130 historical SearchBug matches were reversed or joint).
 */
export function parsePersonNameForSearch(
  fullName: string,
  options: ParsePersonNameOptions = {}
): {
  fname: string;
  mname: string;
  lname: string;
  display: string;
} {
  const rawTrimmed = String(fullName || "").trim();
  let text = rawTrimmed.replace(/\s+/g, " ").trim();

  // Joint names: keep the first person. "A & B Last" -> "A Last";
  // "A Mid Last & B ..." -> "A Mid Last".
  const joint = text.split(/\s*(?:&|\band\b|\+)\s*/i).filter(Boolean);

  if (joint.length > 1) {
    const first = joint[0].trim();
    const lastSegmentTokens = joint[joint.length - 1].trim().split(" ");
    text =
      first.includes(" ") || first.includes(",")
        ? first
        : `${first} ${lastSegmentTokens[lastSegmentTokens.length - 1]}`;
  } else if (!rawTrimmed.includes(",")) {
    // CA ABC daily export CSV writes sole proprietors as "LAST  FIRST MIDDLE"
    // with 2+ spaces separating surname from given names.
    const doubleSpaceParts = rawTrimmed
      .split(/\s{2,}/)
      .map((part) => part.replace(/\s+/g, " ").trim())
      .filter(Boolean);

    if (doubleSpaceParts.length >= 2) {
      return parseFirstRestWithLast(
        doubleSpaceParts.slice(1).join(" "),
        doubleSpaceParts[0]
      );
    }
  }

  // "Last, First Middle" -> "First Middle Last" (but not "First Last, Jr").
  const comma = text.match(/^([^,]+),\s*([^,]+)$/);

  if (comma && !NAME_SUFFIX_RE.test(comma[2].trim())) {
    text = `${comma[2].trim()} ${comma[1].trim()}`;
  }

  text = text.replace(/,/g, " ").replace(/\s+/g, " ").trim();

  const parts = text.split(" ").filter(Boolean);

  // Generational / professional suffixes are not a last name.
  while (parts.length > 2 && NAME_SUFFIX_RE.test(parts[parts.length - 1])) {
    parts.pop();
  }

  if (
    options.lastFirstAbcPrimary &&
    !rawTrimmed.includes(",") &&
    joint.length === 1 &&
    parts.length >= 3 &&
    rawTrimmed === rawTrimmed.toUpperCase() &&
    /[A-Z]/.test(rawTrimmed)
  ) {
    return parseFirstRestWithLast(parts.slice(1).join(" "), parts[0]);
  }

  text = parts.join(" ");

  if (parts.length === 0) return { fname: "", mname: "", lname: "", display: "" };

  if (parts.length === 1) return { fname: parts[0], mname: "", lname: "", display: text };

  return {
    fname: parts[0],
    mname: parts.slice(1, -1).join(" "),
    lname: parts[parts.length - 1],
    display: text,
  };
}
