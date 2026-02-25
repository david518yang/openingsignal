import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const PAGE_SIZE = 1000;
const MAX_PAGES = 20;
const BASE_SELECT_COLUMNS = [
  "id",
  "restaurant_name",
  "dba_name",
  "business_entity_name",
  "llc_name",
  "people",
  "sos_organizers",
  "authorized_employees",
];

function toArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function getRestaurantLabel(r) {
  return (
    r.restaurant_name ||
    r.dba_name ||
    r.business_entity_name ||
    r.llc_name ||
    r.id
  );
}

function hasDirectContact(person) {
  const phones = Array.isArray(person?.pdl_phones) ? person.pdl_phones.length : 0;
  const emails = Array.isArray(person?.pdl_emails) ? person.pdl_emails.length : 0;
  return (
    phones > 0 ||
    emails > 0 ||
    Boolean(person?.phone_number) ||
    Boolean(person?.contact_info?.phone) ||
    Boolean(person?.contact_info?.email)
  );
}

function groupCount(rows, keyFn) {
  return rows.reduce((acc, row) => {
    const key = keyFn(row) ?? "unknown";
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

async function loadRestaurants() {
  let selectColumns = [...BASE_SELECT_COLUMNS];
  const allRows = [];

  while (true) {
    const testQuery = await supabase
      .from("restaurants")
      .select(selectColumns.join(","))
      .range(0, 0);

    if (!testQuery.error) break;

    const error = testQuery.error;
    const missingMatch = String(error.message || "").match(
      /column restaurants\.([a-zA-Z0-9_]+) does not exist/
    );
    if (error.code === "42703" && missingMatch?.[1]) {
      const missingColumn = missingMatch[1];
      selectColumns = selectColumns.filter((c) => c !== missingColumn);
      if (!selectColumns.includes("id")) {
        selectColumns.unshift("id");
      }
      if (
        !selectColumns.includes("people") &&
        !selectColumns.includes("sos_organizers") &&
        !selectColumns.includes("authorized_employees")
      ) {
        console.error(
          "No contact columns available after schema fallback. Last error:",
          error
        );
        process.exit(1);
      }
      console.warn(
        `Audit fallback: dropped missing column '${missingColumn}', retrying...`
      );
      continue;
    }

    console.error("Supabase query error:", error);
    process.exit(1);
  }

  const selectClause = selectColumns.join(",");

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from("restaurants")
      .select(selectClause)
      .range(from, to);

    if (error) {
      console.error("Supabase paged query error:", error);
      process.exit(1);
    }

    const rows = data || [];
    allRows.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }

  console.log(`Audit using columns: ${selectClause}`);
  return allRows;
}

function flattenEnrichments(restaurants) {
  const buckets = ["people", "sos_organizers", "authorized_employees"];
  const output = [];

  for (const r of restaurants) {
    const restaurantLabel = getRestaurantLabel(r);
    for (const bucket of buckets) {
      for (const person of toArray(r[bucket])) {
        if (!person || typeof person !== "object") continue;
        const summary = person.pdl_enrichment;
        if (!summary || typeof summary !== "object") continue;

        const diagnostics = summary.diagnostics || {};
        const direct = hasDirectContact(person);
        const inferredContactOutcome = direct
          ? "direct_contact"
          : summary.availability_only
          ? "availability_only"
          : "none";

        output.push({
          restaurant_id: r.id,
          restaurant: restaurantLabel,
          bucket,
          name: person.name || "",
          lookup_at: person.pdl_lookup_at || null,
          status: summary.status || null,
          likelihood:
            typeof summary.likelihood === "number" ? summary.likelihood : null,
          confidence:
            typeof summary.confidence === "number" ? summary.confidence : null,
          matched_fields: Array.isArray(summary.matched_fields)
            ? summary.matched_fields
            : [],
          attempted_strategies: Array.isArray(summary.attempted_strategies)
            ? summary.attempted_strategies
            : [],
          selected_strategy: summary.selected_strategy || null,
          availability_only: Boolean(summary.availability_only),
          local_match_mode: diagnostics.local_match_mode || "unknown",
          local_source: diagnostics.local_source || bucket,
          contact_outcome: diagnostics.contact_outcome || inferredContactOutcome,
          provider_outcome:
            diagnostics.provider_outcome || (summary.status === "matched" ? "matched" : "not_found"),
          decision: diagnostics.decision || "unknown",
          rejection_reason: diagnostics.rejection_reason || null,
          direct_contact: direct,
        });
      }
    }
  }

  return output;
}

function printExamples(title, rows, limit = 12) {
  console.log(`\n${title} (${rows.length})`);
  for (const row of rows.slice(0, limit)) {
    console.log(
      `- ${row.restaurant} | ${row.name} | status=${row.status} | local_match=${row.local_match_mode} | contact=${row.contact_outcome} | likelihood=${row.likelihood ?? "n/a"} | strategy=${row.selected_strategy ?? "n/a"}`
    );
  }
}

async function main() {
  const restaurants = await loadRestaurants();
  const enrichments = flattenEnrichments(restaurants);

  const summary = {
    restaurants_scanned: restaurants.length,
    enrichments_found: enrichments.length,
    by_status: groupCount(enrichments, (x) => x.status || "null"),
    by_local_match_mode: groupCount(enrichments, (x) => x.local_match_mode),
    by_contact_outcome: groupCount(enrichments, (x) => x.contact_outcome),
    by_provider_outcome: groupCount(enrichments, (x) => x.provider_outcome),
    by_decision: groupCount(enrichments, (x) => x.decision || "unknown"),
    by_rejection_reason: groupCount(enrichments, (x) => x.rejection_reason || "none"),
  };

  console.log("=== PDL Enrichment Audit ===");
  console.log(JSON.stringify(summary, null, 2));

  const trueNoMatch = enrichments.filter(
    (x) => x.status === "not_found" && x.local_match_mode !== "no_local_record"
  );
  const localRecordMiss = enrichments.filter(
    (x) => x.local_match_mode === "no_local_record"
  );
  const matchedNoDirect = enrichments.filter(
    (x) => x.status === "matched" && !x.direct_contact
  );
  const lowLikelihood = enrichments.filter(
    (x) => x.status === "matched" && typeof x.likelihood === "number" && x.likelihood <= 3
  );

  printExamples("Likely True No-Match (provider returned not_found)", trueNoMatch);
  printExamples("Local Person/Name Mismatch Cases", localRecordMiss);
  printExamples("Matched But No Direct Contact Returned", matchedNoDirect);
  printExamples("Low-Likelihood Matched Cases", lowLikelihood);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
