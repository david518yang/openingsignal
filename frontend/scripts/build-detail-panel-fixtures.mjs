/**
 * Regenerate src/app/detail-panel-preview/fixtures.json from real prod leads.
 *
 * The preview route renders the real detail-panel components against these
 * payloads, so a panel change can be reviewed against production shapes —
 * including the photo hero, Instagram module, and evidence cards — without an
 * authed session. Leads are hand-picked so every panel state is represented:
 * a rich lead, a listings-heavy lead, a filings-only lead, and the two shapes
 * that previously rendered badly (no contacts, duplicated web presence).
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/build-detail-panel-fixtures.mjs
 */

import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";
import path from "node:path";

const OUT = path.resolve(
  import.meta.dirname,
  "..",
  "src/app/detail-panel-preview/fixtures.json"
);

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  process.exit(1);
}
const sb = createClient(url, key);

const LEADS = [
  {
    id: "f5c54a92-7d3f-45bb-a9eb-79a21ebdac60",
    label: "Rich lead — photos, Instagram, 7 contacts, pending ABC",
    note: "Every section renders: hero, analysis facts, links, contacts, Instagram, activity, evidence.",
  },
  {
    id: "ec25556a-a161-4f15-92d7-70bcbcd4e2ac",
    label: "Listings lead — Google Maps, press, LoopNet, website scan",
    note: "The branded evidence cards: Maps, WhatNow press, commercial listing, web presence.",
  },
  {
    id: "67d56365-f81a-4791-905c-247eec216249",
    label: "Thin lead — SOS officers, no Instagram, no photos",
    note: "Panel without a hero; contacts come from a Statement of Information.",
  },
  {
    id: "0fb35137-e0a7-461f-ae50-e99dd9ffdd22",
    label: "Filings-only lead — no contacts at all",
    note: "Contacts empty state, and a pre-open status with no announced date.",
  },
  {
    id: "709e4502-2392-4632-a407-0071c8347f85",
    label: "Flat building-permit payload, no SOS row",
    note: "The permit arrives as a single object rather than a {permits:[…]} array, and business_description holds the permit text.",
  },
  {
    id: "d0a31ded-e54e-47fe-bd26-5af383e2a20c",
    label: "Duplicated web presence — raw scraped payload",
    note: "Five web_presence rows whose raw_data is search-pipeline internals.",
  },
];

const RESTAURANT_COLUMNS = [
  "id",
  "restaurant_name",
  "business_entity_name",
  "address",
  "city",
  "state",
  "zip_code",
  "phone_numbers",
  "emails",
  "people",
  "restaurant_type",
  "vertical",
  "operational_status",
  "business_description",
  "created_at",
  "updated_at",
  "opening_detected_at",
  "location_start_date",
  "address_details",
  "tags",
  "opening_estimate_json",
  "lead_analysis_json",
  "industry_opportunities_json",
  "analysis_generated_at",
  "signal_sos",
  "signal_business_license",
  "signal_health_inspection",
  "signal_abc_license",
  "signal_building_permit",
  "signal_grand_opening",
  "signal_web_presence",
  "signal_instagram",
  "signal_facebook",
  "signal_yelp",
  "signal_website",
  "signals_updated_at",
  "instagram_handle",
  "instagram_url",
  "instagram_handle_source",
  "instagram_handle_verified_at",
  "display_badges",
  "display_tier",
  "lead_status",
  "latitude",
  "longitude",
].join(",");

const fixtures = [];

for (const lead of LEADS) {
  const { data: row, error } = await sb
    .from("restaurants_prod")
    .select(RESTAURANT_COLUMNS)
    .eq("id", lead.id)
    .single();
  if (error) throw new Error(`${lead.id}: ${error.message}`);

  const { data: evidenceRows, error: evidenceError } = await sb
    .from("restaurant_evidence_prod")
    .select("source, raw_data, collected_at, event_date, event_type, department")
    .eq("restaurant_id", lead.id);
  if (evidenceError) throw new Error(`${lead.id}: ${evidenceError.message}`);

  const { data: photos, error: photoError } = await sb
    .from("lead_photos_prod")
    .select(
      "id, source, public_url, photo_type, is_primary, caption, source_url, collected_at, width, height"
    )
    .eq("restaurant_id", lead.id)
    .order("is_primary", { ascending: false })
    .order("collected_at", { ascending: false })
    .limit(8);
  if (photoError) throw new Error(`${lead.id}: ${photoError.message}`);

  // The API layer hands the panel one `evidence` object keyed by source, with
  // the raw row payload as the value. Duplicate-merged sources keep their
  // suffix so the panel's dedupe path is exercised by the fixture.
  const evidence = {};
  for (const record of evidenceRows ?? []) {
    evidence[record.source] = record.raw_data;
  }

  fixtures.push({
    key: lead.id.slice(0, 8),
    label: lead.label,
    note: lead.note,
    restaurant: {
      ...row,
      evidence,
      photos: photos ?? [],
      pipeline_stage: "new",
    },
    evidenceSourceCount: Object.keys(evidence).length,
    photoCount: (photos ?? []).length,
  });
}

writeFileSync(
  OUT,
  `${JSON.stringify(
    { generatedAt: new Date().toISOString(), table: "restaurants_prod", fixtures },
    null,
    2
  )}\n`
);

console.log(`Wrote ${fixtures.length} fixtures to ${OUT}`);
for (const fixture of fixtures) {
  console.log(
    `  ${fixture.restaurant.restaurant_name} — ${fixture.evidenceSourceCount} sources, ${fixture.photoCount} photos`
  );
}
