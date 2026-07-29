/**
 * Regenerate src/app/evidence-gallery/examples.json from real prod evidence.
 *
 * The gallery renders EvidenceFeed against one real payload per source so a
 * card change can be reviewed against production shapes instead of fixtures
 * someone hand-wrote. Sources are grouped by their display bucket, so the
 * long tail of per-jurisdiction scrapers (`*_hdl`, `*_food_plan_check`,
 * `nashville_*`) is represented without one entry per city.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/build-evidence-gallery.mjs [--limit-per-bucket 3]
 */

import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
import path from "node:path";

const OUT = path.resolve(
  import.meta.dirname,
  "..",
  "src/app/evidence-gallery/examples.json"
);

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  process.exit(1);
}
const sb = createClient(url, key);

const limitArgIndex = process.argv.indexOf("--limit-per-bucket");
const LIMIT_PER_BUCKET =
  limitArgIndex > -1 ? Number(process.argv[limitArgIndex + 1]) : 3;

// Kept in step with components/detail-panel/evidenceSourceBuckets.ts. The
// gallery only needs the grouping, not the full alias tables, so the rules are
// duplicated here rather than importing TypeScript into a plain-node script.
const BUCKET_RULES = [
  ["plan_check", /plan.?check|plan.?review|food.?plan/],
  ["alcohol_license", /(^|_)abc(_|$)|abc_licen|liquor|tabc|rlps|beer.?(permit|board)|alcohol/],
  ["health_permit", /health.?inspection|health.?permit|(^|_)deh(q)?(_|$)|environmental.?health|(^|_)ehd?(_|$)|county.?health|food.?facility/],
  ["planning", /sign.?permit|(^|_)planning(_|$)/],
  ["building_permit", /building.?permit|trade.?permit|dev.?permit|permits?.?(issued|applications)|energov|dsd_permit|(^|_)permits?(_|$)/],
  ["planning", /planning|entitlement|ceqa|discretionary|(^|_)cup(_|$)|(^|_)cub(_|$)|land.?use|hearing|decision_letter|zoning/],
  ["business_license", /business.?licen|bizlic|(^|_)hdl(_|$)|primeweb|business.?portal|new.?business/],
  ["business_entity", /(^|_)sos(_|$)|secretary|(^|_)fbn(_|$)|fictitious|business.?(filings|registration)/],
  ["economic_program", /grant|econdev|award|storefront/],
  ["tenant_directory", /directory|commercial_real_estate|retail_tenant|leasing|(^|_)locations(_|$)/],
  ["press_media", /media_feed|press|substack|news|blog|whatnow|guru|scene|lifestyles|journal|patch/],
  ["social", /instagram|tiktok|facebook|social|apify|brightdata|bio_link/],
  ["web_presence", /web_research|web_presence|web_search|web_enrich|website|serper|tavily|firecrawl|delivery_menu|ordering|google_maps|yelp|maps/],
];

const NON_DISPLAY = new Set([
  "zoning",
  "google_maps_reviews_tenure",
  "osm_newly_added",
  "scout_v1",
]);
const OPERATOR_OVERLAY_RE =
  /_nathalia_|^keep_|^gt_vis_|^tier\d+_agent_|^scc_|^la_\d+zip_|^conejo_|_reapply_|^kiri_/i;

const BUCKET_GROUP = {
  plan_check: "regulatory",
  building_permit: "regulatory",
  health_permit: "regulatory",
  alcohol_license: "regulatory",
  planning: "planning",
  business_license: "business-records",
  business_entity: "business-records",
  economic_program: "business-records",
  tenant_directory: "web-listings",
  web_presence: "web-listings",
  social: "social-media",
  press_media: "press-media",
  other: "operations",
};

const baseSource = (s) => (s || "").trim().toLowerCase().split(":")[0];

const ACRONYMS = { la: "LA", sd: "SD", sf: "SF", oc: "OC", tn: "TN", ca: "CA",
  hdl: "HdL", dph: "DPH", deh: "DEH", dehq: "DEHQ", ehd: "EHD", ehs: "EHS",
  eh: "EH", abc: "ABC", tabc: "TABC", ceqa: "CEQA", sos: "SOS", fbn: "FBN" };

const humanize = (value) =>
  value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((token) => ACRONYMS[token] ?? token.charAt(0).toUpperCase() + token.slice(1))
    .join(" ");

function bucketFor(source) {
  const base = baseSource(source);
  for (const [bucket, pattern] of BUCKET_RULES) {
    if (pattern.test(base)) return bucket;
  }
  return "other";
}

async function scanAll(table, columns, apply) {
  const out = [];
  for (let page = 0; page < 500; page += 1) {
    let query = sb.from(table).select(columns);
    if (apply) query = apply(query);
    const { data, error } = await query.range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}

/** A payload is worth showing when it carries something a card can print. */
function payloadScore(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return 0;
  const flat = { ...raw, ...(raw.record ?? {}) };
  const filled = Object.values(flat).filter(
    (value) => value !== null && value !== undefined && value !== ""
  ).length;
  return raw.found === false ? 0 : filled;
}

const visible = new Set(
  (
    await scanAll("restaurants_prod", "id", (q) => q.eq("display_eligible", true))
  ).map((row) => row.id)
);

const evidence = await scanAll(
  "restaurant_evidence_prod",
  "id,restaurant_id,source,raw_data,collected_at"
);

const byBucket = new Map();
for (const row of evidence) {
  if (!visible.has(row.restaurant_id)) continue;
  const source = row.source ?? "";
  const base = baseSource(source);
  if (NON_DISPLAY.has(base) || OPERATOR_OVERLAY_RE.test(base)) continue;
  const score = payloadScore(row.raw_data);
  if (score === 0) continue;
  const bucket = bucketFor(source);
  const list = byBucket.get(bucket) ?? [];
  list.push({ ...row, score, bucket });
  byBucket.set(bucket, list);
}

const picked = [];
for (const [bucket, rows] of byBucket) {
  // One example per distinct source, richest payload first, capped so the
  // gallery stays reviewable.
  const seen = new Set();
  rows.sort((a, b) => b.score - a.score);
  for (const row of rows) {
    const base = baseSource(row.source);
    if (seen.has(base)) continue;
    seen.add(base);
    picked.push(row);
    if (seen.size >= LIMIT_PER_BUCKET) break;
  }
  console.log(`${bucket}: ${seen.size} example(s) from ${rows.length} rows`);
}

const leadIds = [...new Set(picked.map((row) => row.restaurant_id))];
const leads = new Map();
for (let i = 0; i < leadIds.length; i += 100) {
  const { data, error } = await sb
    .from("restaurants_prod")
    .select(
      "id,restaurant_name,business_entity_name,address,city,state,zip_code,restaurant_type"
    )
    .in("id", leadIds.slice(i, i + 100));
  if (error) throw new Error(`restaurants_prod: ${error.message}`);
  for (const lead of data) leads.set(lead.id, lead);
}

const examples = picked
  .map((row) => {
    const lead = leads.get(row.restaurant_id);
    if (!lead) return null;
    return {
      key: baseSource(row.source),
      label: humanize(baseSource(row.source)),
      group: BUCKET_GROUP[row.bucket] ?? "operations",
      bucket: row.bucket,
      dbSource: row.source,
      rowId: row.id,
      restaurantId: row.restaurant_id,
      restaurantName: lead.restaurant_name,
      collectedAt: row.collected_at,
      score: row.score,
      restaurant: {
        ...lead,
        alcohol_license_details: [],
        photos: [],
        evidence: { [row.source]: row.raw_data },
      },
    };
  })
  .filter(Boolean);

writeFileSync(
  OUT,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      table: "restaurant_evidence_prod",
      examples,
      missing: [],
    },
    null,
    2
  )}\n`
);
console.log(`\nwrote ${examples.length} examples to ${OUT}`);
