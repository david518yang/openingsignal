import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!supabaseUrl || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const args = new Set(process.argv.slice(2));
const isDryRun = args.has("--dry-run");
const overwrite = args.has("--overwrite");
const pageSizeArg = Number(Array.from(args).find((arg) => arg.startsWith("--page-size="))?.split("=")[1]);
const maxRowsArg = Number(Array.from(args).find((arg) => arg.startsWith("--max-rows="))?.split("=")[1]);

const PAGE_SIZE = Number.isFinite(pageSizeArg) && pageSizeArg > 0 ? pageSizeArg : 500;
const MAX_ROWS = Number.isFinite(maxRowsArg) && maxRowsArg > 0 ? maxRowsArg : Infinity;

const supabase = createClient(supabaseUrl, serviceRoleKey);

const SIGNAL_COLUMNS = [
  "signal_web_presence",
  "signal_instagram",
  "signal_facebook",
  "signal_yelp",
  "signal_website",
];

function parseMaybeJson(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function isTruthyFlag(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return ["true", "1", "yes", "y", "on", "present", "exists", "available"].includes(normalized);
  }
  return false;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function parseInstagramFromEvidence(evidence) {
  if (!evidence || typeof evidence !== "object") return false;
  const webPresence = evidence.web_presence ?? evidence;
  const social = webPresence?.social_media;
  if (!social || typeof social !== "object") return false;
  const instagram = social.instagram;
  return !!(
    (instagram && typeof instagram === "object"
      ? isNonEmptyString(instagram.url) || isNonEmptyString(instagram.handle)
      : isNonEmptyString(instagram))
  );
}

function parseFacebookFromEvidence(evidence) {
  if (!evidence || typeof evidence !== "object") return false;
  const webPresence = evidence.web_presence ?? evidence;
  const social = webPresence?.social_media;
  if (!social || typeof social !== "object") return false;
  const facebook = social.facebook;
  return !!(
    (facebook && typeof facebook === "object"
      ? isNonEmptyString(facebook.url) || isNonEmptyString(facebook.handle)
      : isNonEmptyString(facebook))
  );
}

function parseYelpFromEvidence(evidence) {
  if (!evidence || typeof evidence !== "object") return false;
  const webPresence = evidence.web_presence ?? evidence;
  const social = webPresence?.social_media;
  if (!social || typeof social !== "object") return false;
  const yelp = social.yelp;
  return !!(
    (yelp && typeof yelp === "object"
      ? isNonEmptyString(yelp.url) || isNonEmptyString(yelp.handle)
      : isNonEmptyString(yelp))
  );
}

function parseWebsiteFromEvidence(evidence) {
  if (!evidence || typeof evidence !== "object") return false;
  const webPresence = evidence.web_presence ?? evidence;
  const official = webPresence?.official_website;
  const url = official?.url || webPresence?.website_url || webPresence?.website;
  return isNonEmptyString(url);
}

async function getAvailableSignalColumns() {
  const { data, error } = await supabase
    .from("information_schema.columns")
    .select("column_name")
    .eq("table_schema", "public")
    .eq("table_name", "restaurants")
    .in("column_name", SIGNAL_COLUMNS);

  if (error) {
    throw new Error(`Failed to inspect restaurants columns: ${error.message}`);
  }

  return new Set((data || []).map((row) => row.column_name));
}

function buildMissingUpdates(row, supportedCols, leadAnalysis, evidence) {
  const updates = {};

  const leadInstagram = isNonEmptyString(leadAnalysis?.instagram);
  const leadFacebook = isNonEmptyString(leadAnalysis?.facebook);
  const leadYelp = isNonEmptyString(leadAnalysis?.yelp);
  const leadWebsite =
    isNonEmptyString(leadAnalysis?.website) ||
    isNonEmptyString(leadAnalysis?.official_website);

  const evidenceInstagram = parseInstagramFromEvidence(evidence);
  const evidenceFacebook = parseFacebookFromEvidence(evidence);
  const evidenceYelp = parseYelpFromEvidence(evidence);
  const evidenceWebsite = parseWebsiteFromEvidence(evidence);

  const sourceWebPresence = isTruthyFlag(leadAnalysis?.web_presence) || evidenceWebsite || leadWebsite;
  const shouldSet = (column, value) =>
    supportedCols.has(column) &&
    ((overwrite && row[column] !== value) || (!overwrite && (row[column] === null || row[column] === undefined)));

  if (shouldSet("signal_instagram", !!(leadInstagram || evidenceInstagram))) {
    updates.signal_instagram = !!(leadInstagram || evidenceInstagram);
  }

  if (shouldSet("signal_facebook", !!(leadFacebook || evidenceFacebook))) {
    updates.signal_facebook = !!(leadFacebook || evidenceFacebook);
  }

  if (shouldSet("signal_yelp", !!(leadYelp || evidenceYelp))) {
    updates.signal_yelp = !!(leadYelp || evidenceYelp);
  }

  if (shouldSet("signal_web_presence", !!sourceWebPresence)) {
    updates.signal_web_presence = !!sourceWebPresence;
  }

  if (shouldSet("signal_website", !!(leadWebsite || evidenceWebsite || sourceWebPresence))) {
    updates.signal_website = !!(leadWebsite || evidenceWebsite || sourceWebPresence);
  }

  return updates;
}

async function main() {
  const supportedCols = await getAvailableSignalColumns();
  console.log("Available signal columns:", Array.from(supportedCols).join(", ") || "none");

  if (supportedCols.size === 0) {
    console.log("No signal columns found in restaurants. Run the SQL block first.");
    return;
  }

  const selectColumns = ["id", "lead_analysis_json", "evidence", ...supportedCols];
  const allUpdates = [];
  let offset = 0;
  let scanned = 0;
  let changed = 0;
  let unchanged = 0;

  while (scanned < MAX_ROWS) {
    const { data: rows, error } = await supabase
      .from("restaurants")
      .select(selectColumns.join(","))
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to load restaurants: ${error.message}`);
    }

    if (!rows || rows.length === 0) break;
    for (const row of rows) {
      if (scanned >= MAX_ROWS) break;
      scanned += 1;

      const leadAnalysis = parseMaybeJson(row.lead_analysis_json);
      const evidence = parseMaybeJson(row.evidence);
      const updates = buildMissingUpdates(row, supportedCols, leadAnalysis, evidence);

      if (Object.keys(updates).length === 0) {
        unchanged += 1;
        continue;
      }

      allUpdates.push({ id: row.id, updates });
      if (isDryRun) continue;

      const { error: updateError } = await supabase
        .from("restaurants")
        .update(updates)
        .eq("id", row.id);

      if (updateError) {
        throw new Error(`Update failed for ${row.id}: ${updateError.message}`);
      }

      changed += 1;
    }

    if (rows.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  if (isDryRun) {
    console.log(`Dry run complete: scanned=${scanned}, would-update=${allUpdates.length}, unchanged=${unchanged}`);
    return;
  }

  console.log(`Backfill complete: scanned=${scanned}, updated=${changed}, unchanged=${unchanged}`);
  if (allUpdates.length !== changed) {
    console.log(
      "Note: updates were already skipped if no new signal flags were required."
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
