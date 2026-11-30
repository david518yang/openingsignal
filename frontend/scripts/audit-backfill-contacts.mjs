import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

if (!supabaseUrl || !secretKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in frontend/.env.local");
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
const shouldApply = args.has("--apply");
const pageSizeArg = Number(Array.from(args).find((arg) => arg.startsWith("--page-size="))?.split("=")[1]);
const maxRowsArg = Number(Array.from(args).find((arg) => arg.startsWith("--max-rows="))?.split("=")[1]);
const PAGE_SIZE = Number.isFinite(pageSizeArg) && pageSizeArg > 0 ? pageSizeArg : 500;
const MAX_ROWS = Number.isFinite(maxRowsArg) && maxRowsArg > 0 ? maxRowsArg : Infinity;
const TABLE = "restaurants_prod";
const UNKNOWN_PERSON_NAME = "Unknown Person";
const OPTIONAL_SELECT_COLUMNS = ["restaurant_name", "business_entity_name", "phone_numbers", "emails", "evidence"];

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function compactString(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function safeArray(value) {
  if (Array.isArray(value)) return value.filter((item) => asRecord(item) || typeof item === "string");

  if (typeof value !== "string") return [];

  try {
    const parsed = JSON.parse(value);

    return Array.isArray(parsed) ? parsed.filter((item) => asRecord(item) || typeof item === "string") : [];
  } catch {
    return [];
  }
}

function safeRecord(value) {
  const record = asRecord(value);

  if (record) return record;

  if (typeof value !== "string") return null;

  try {
    return asRecord(JSON.parse(value));
  } catch {
    return null;
  }
}

function list(...values) {
  const seen = new Set();
  const output = [];

  for (const value of values) {
    const rows = Array.isArray(value) ? value : [value];

    for (const row of rows) {
      const item = compactString(row);

      if (!item) continue;
      const key = item.toLowerCase();

      if (seen.has(key)) continue;
      seen.add(key);
      output.push(item);
    }
  }

  return output;
}

function phoneNumber(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  const record = asRecord(value);

  return (
    compactString(record?.number) ||
    compactString(record?.phone) ||
    compactString(record?.phone_number) ||
    null
  );
}

function phoneKey(value) {
  return value.replace(/\D/g, "") || value.toLowerCase();
}

function stripRoleSuffix(name) {
  return name
    .replace(/\s+[-–—]\s*(owner|co-owner|member|manager|agent|organizer|trustee|signatory|applicant|licensee)\s*$/i, "")
    .replace(/\s*\((owner|co-owner|member|manager|agent|organizer|trustee|signatory|applicant|licensee)\)\s*$/i, "")
    .trim();
}

function displayName(name) {
  const cleaned = stripRoleSuffix(name).replace(/\s+/g, " ").trim();

  if (!cleaned) return cleaned;

  if (cleaned !== cleaned.toUpperCase()) return cleaned;

  return cleaned
    .toLowerCase()
    .replace(/\b([a-z])([a-z'’-]*)/g, (_, first, rest) => `${first.toUpperCase()}${rest}`);
}

function isEntityName(name) {
  const upper = name.toUpperCase().trim();

  const suffixes = [
    "LLC", "L.L.C.", "L.L.C", "INC", "INC.", "INCORPORATED", "CORP", "CORP.",
    "CORPORATION", "LP", "L.P.", "LLP", "L.L.P.", "PLLC", "P.L.L.C.", "TRUST",
    "GROUP", "HOLDINGS", "PARTNERS", "PARTNERSHIP", "VENTURES", "CAPITAL",
    "INVESTMENTS", "ENTERPRISES", "MANAGEMENT", "PROPERTIES", "ASSOCIATES",
    "COMPANY", "CO.", "CO", "LTD", "LTD.", "LIMITED",
  ];

  if (suffixes.some((suffix) => upper.endsWith(` ${suffix}`) || upper === suffix)) return true;

  return [
    /\bTRUST\b/, /\bMEMBER\s*$/i, /\bINVESTMENT\b/, /\bHOLDINGS?\b/, /\bGROUP\b/,
    /\bPROPERT(Y|IES)\b/, /\bREAL ESTATE\b/, /\bASSETS?\b/, /\bFUND\b/,
    /\bVENTURE\b/, /\bENTITY\b/, /\bFAMILY\s+(TRUST|LP|LLC)\b/, /\d{3,}/,
    /\s-\s(MEMBER|MANAGER|AGENT|ORGANIZER|SIGNATORY|TRUSTEE)$/i,
  ].some((pattern) => pattern.test(upper));
}

function nameIssue(rawName) {
  const name = stripRoleSuffix(rawName);
  const normalized = name.toLowerCase().trim();

  if (!normalized) return "empty_name";

  if (normalized === UNKNOWN_PERSON_NAME.toLowerCase()) return "unknown_person";

  if (/@|https?:\/\/|www\.|\.com\b/i.test(name)) return "contains_contact_text";

  if (/\d{3,}/.test(name)) return "non_name_text";

  if (isEntityName(name)) return "entity_name";
  const generic = new Set(["owner", "co owner", "manager", "member", "agent", "applicant", "licensee", "contact", "restaurant", "business", "company", "tenant", "unknown", "n a", "na"]);

  if (generic.has(normalized.replace(/[^a-z0-9]+/g, " ").trim())) return "generic_label";
  const tokens = name.split(/\s+/).map((part) => part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "")).filter(Boolean);

  if (tokens.length > 5) return "name_too_long";

  if (tokens.length < 2) return "non_name_text";

  if (tokens.some((token) => !/[A-Za-z]/.test(token))) return "non_name_text";

  return null;
}

function splitNames(rawName) {
  const stripped = stripRoleSuffix(rawName);

  if (!/\s(&|and)\s/i.test(stripped)) return null;
  const parts = stripped.split(/\s+(?:&|and)\s+/i).map((part) => part.trim()).filter(Boolean);

  if (parts.length < 2 || parts.length > 3) return null;

  return parts.every((part) => !nameIssue(part)) ? parts : null;
}

function rawName(raw) {
  return compactString(raw.name) || compactString(raw.person_name) || compactString(raw.full_name);
}

function normalizePerson(raw, normalizedAt) {
  const name = rawName(raw);
  const split = splitNames(name);

  if (split) {
    return split.flatMap((part) => normalizePerson({ ...raw, name: part }, normalizedAt)).filter(Boolean);
  }

  const issue = nameIssue(name);

  if (issue) return [];
  const roles = list(raw.roles, raw.role);

  return [{
    name: displayName(name),
    ...(roles.length ? { roles } : {}),
    role: compactString(raw.role) || undefined,
    address: compactString(raw.address) || undefined,
    phone: phoneNumber(raw.phone ?? raw.phone_number ?? raw.number),
    email: compactString(raw.email) || compactString(raw.email_address) || null,
    phone_type: compactString(raw.phone_type) || null,
    carrier: compactString(raw.carrier) || null,
    carrier_type: compactString(raw.carrier_type) || null,
    sources: list(raw.sources),
    confidence: typeof raw.confidence === "number" ? raw.confidence : undefined,
    retrieved_at: compactString(raw.retrieved_at) || compactString(raw.pdl_lookup_at) || null,
    verification_grade: ["A", "B", "C", "D", "F"].includes(raw.verification_grade) ? raw.verification_grade : null,
    provider_agreement: ["unanimous", "partial", "conflicting", "single_source"].includes(raw.provider_agreement) ? raw.provider_agreement : undefined,
    contact_sources: list(raw.contact_sources, raw.source, raw.provider),
    contact_name_quality: "person",
    contact_normalized_at: compactString(raw.contact_normalized_at) || normalizedAt,
    contact_updated_at: compactString(raw.contact_updated_at) || normalizedAt,
  }];
}

function mergePeople(people) {
  const merged = new Map();

  for (const person of people) {
    const key = person.name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const existing = merged.get(key);

    if (!existing) {
      merged.set(key, person);
      continue;
    }

    merged.set(key, {
      ...existing,
      ...((person.retrieved_at && !existing.retrieved_at) ? person : {}),
      phone: person.phone ?? existing.phone ?? null,
      email: person.email ?? existing.email ?? null,
      sources: list(existing.sources, person.sources),
      contact_sources: list(existing.contact_sources, person.contact_sources),
    });
  }

  return Array.from(merged.values());
}

function phoneRecord(raw, fallback = {}) {
  const record = asRecord(raw);
  const number = phoneNumber(raw);

  if (!number) return null;
  const sources = list(fallback.sources, fallback.source, record?.sources, record?.source);
  const personName = compactString(fallback.person_name) || compactString(record?.person_name) || compactString(record?.name) || compactString(record?.full_name);

  return {
    number,
    source: sources[0] || null,
    sources: sources.length ? sources : undefined,
    person_name: personName || null,
    notes: compactString(fallback.notes) || compactString(record?.notes) || null,
  };
}

function mergePhones(phones) {
  const merged = new Map();

  for (const phone of phones.filter(Boolean)) {
    const key = phoneKey(phone.number);
    const existing = merged.get(key);

    if (!existing) {
      merged.set(key, phone);
      continue;
    }

    const sources = list(existing.sources, existing.source, phone.sources, phone.source);
    merged.set(key, {
      number: existing.number || phone.number,
      source: sources[0] || null,
      sources: sources.length ? sources : undefined,
      person_name: existing.person_name || phone.person_name || null,
      notes: existing.notes || phone.notes || null,
    });
  }

  return Array.from(merged.values());
}

function normalizeRow(row, normalizedAt) {
  const rawPeople = safeArray(row.people).filter((item) => asRecord(item));
  const phoneInputs = safeArray(row.phone_numbers).map((raw) => phoneRecord(raw));
  const people = [];
  const removed = [];

  for (const raw of rawPeople) {
    const record = asRecord(raw);
    const name = rawName(record);
    const issue = splitNames(name) ? null : nameIssue(name);
    const sources = list(record.contact_sources, record.sources, record.source, record.provider);

    const phone = phoneRecord(record.phone ?? record.phone_number ?? record.number, {
      source: sources[0],
      sources,
      person_name: issue ? null : name,
      notes: issue ? rawName(record) : record.notes,
    });

    if (phone) phoneInputs.push(phone);

    if (issue) {
      removed.push({ raw_name: rawName(record), issue, had_phone: Boolean(phone) });
      continue;
    }

    people.push(...normalizePerson(record, normalizedAt));
  }

  return {
    people: mergePeople(people),
    phone_numbers: mergePhones(phoneInputs),
    removed,
    rawPeopleCount: rawPeople.length,
  };
}

function sortForCompare(value) {
  if (Array.isArray(value)) return value.map(sortForCompare);

  if (!value || typeof value !== "object") return value;

  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, sortForCompare(item)]));
}

function changed(a, b) {
  return JSON.stringify(sortForCompare(a)) !== JSON.stringify(sortForCompare(b));
}

function missingColumnFromError(error) {
  const message = String(error?.message || "");

  return message.match(/column\s+\w+\.([a-zA-Z0-9_]+)\s+does not exist/)?.[1] ||
    message.match(/Could not find the '([a-zA-Z0-9_]+)' column/)?.[1] ||
    null;
}

async function getSelectColumns() {
  let selectColumns = ["id", "people", ...OPTIONAL_SELECT_COLUMNS];

  while (true) {
    const { error } = await supabase.from(TABLE).select(selectColumns.join(",")).range(0, 0);

    if (!error) return selectColumns;
    const missing = missingColumnFromError(error);

    if (missing && OPTIONAL_SELECT_COLUMNS.includes(missing)) {
      selectColumns = selectColumns.filter((column) => column !== missing);
      continue;
    }

    throw new Error(`Failed to inspect ${TABLE} columns: ${error.message}`);
  }
}

function addExample(bucket, item, limit = 25) {
  if (bucket.length < limit) bucket.push(item);
}

async function main() {
  const normalizedAt = new Date().toISOString();
  const selectColumns = await getSelectColumns();

  const summary = {
    mode: shouldApply ? "apply" : "dry_run",
    table: TABLE,
    select_columns: selectColumns,
    rows_scanned: 0,
    rows_changed: 0,
    rows_updated: 0,
    raw_people_entries: 0,
    normalized_people_entries: 0,
    normalized_phone_numbers: 0,
    removed_people_entries: 0,
    removed_by_issue: {},
    examples: { removed_people: [], changed_rows: [] },
  };

  let offset = 0;

  while (summary.rows_scanned < MAX_ROWS) {
    const { data, error } = await supabase
      .from(TABLE)
      .select(selectColumns.join(","))
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) throw new Error(`Failed to load ${TABLE}: ${error.message}`);
    const rows = data || [];

    if (!rows.length) break;

    for (const row of rows) {
      if (summary.rows_scanned >= MAX_ROWS) break;
      summary.rows_scanned += 1;
      const label = row.restaurant_name || row.business_entity_name || row.id;
      const normalized = normalizeRow(row, normalizedAt);
      summary.raw_people_entries += normalized.rawPeopleCount;
      summary.normalized_people_entries += normalized.people.length;
      summary.normalized_phone_numbers += normalized.phone_numbers.length;
      summary.removed_people_entries += normalized.removed.length;

      for (const removed of normalized.removed) {
        summary.removed_by_issue[removed.issue] = (summary.removed_by_issue[removed.issue] || 0) + 1;
        addExample(summary.examples.removed_people, { id: row.id, restaurant: label, ...removed });
      }

      const peopleChanged = changed(safeArray(row.people).filter((item) => asRecord(item)), normalized.people);
      const phonesChanged = changed(safeArray(row.phone_numbers), normalized.phone_numbers);

      if (!peopleChanged && !phonesChanged) continue;
      summary.rows_changed += 1;
      addExample(summary.examples.changed_rows, {
        id: row.id,
        restaurant: label,
        people_before: normalized.rawPeopleCount,
        people_after: normalized.people.length,
        phones_after: normalized.phone_numbers.length,
      });

      if (shouldApply) {
        const { error: updateError } = await supabase
          .from(TABLE)
          .update({ people: normalized.people, phone_numbers: normalized.phone_numbers })
          .eq("id", row.id);

        if (updateError) throw new Error(`Update failed for ${row.id}: ${updateError.message}`);
        summary.rows_updated += 1;
      }
    }

    if (rows.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
