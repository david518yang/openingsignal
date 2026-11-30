/** Read-only comparison against the selectors from a prior revision.
 *
 * git show <base>:frontend/src/lib/restaurant-db.ts > /tmp/restaurant-db-before.ts
 * PIN_ESTIMATE_COLUMN=1 node --env-file=.env.local --import tsx --import ./test/register.mjs \
 *   scripts/benchmark-restaurantmap-reads.mts /tmp/restaurant-db-before.ts <user-id>
 *
 * Uses the existing service key. Prints timings, byte counts and parity only.
 * Does not print credentials, profiles, contacts or lead payloads.
 * Match PIN_ESTIMATE_COLUMN to the baseline deployment. Concurrent pipeline
 * changes can fail snapshot parity; rerun after checking the differing IDs.
 */
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import * as after from "../src/lib/restaurant-db";
import { collectPinPages, collectPinPagesByIdRange } from "../src/lib/pin-pagination";
import { filterRowsByZip, sortNewestFirst, type PinRow } from "../src/lib/restaurant-pins-filters";
import { filterRowsByLeadKind } from "../src/lib/lead-kind";
import { isResidentialLead } from "../src/lib/residential-zoning";
import { calculateSignalStrength } from "../src/lib/signal-strength";
import type { Restaurant } from "../src/lib/api";

const [baselinePath, userId] = process.argv.slice(2);

if (!baselinePath || !userId) throw new Error("Expected baseline module path and test user's ID");

const before = await import(pathToFileURL(baselinePath).href) as typeof after;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) throw new Error("Set the Supabase URL and existing service key in the environment");

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: profile, error: profileError } = await db.from("profiles").select("zipcodes").eq("user_id", userId).single();

if (profileError) throw profileError;

assert.ok(Array.isArray(profile.zipcodes), "Test user must have a ZIP territory");

const zips = profile.zipcodes as string[];
const measurements: Record<string, unknown>[] = [];
let canonicalPins: PinRow[] | undefined;
let ids: string[] = [];
let canonicalCards: Record<string, unknown>[] | undefined;

for (let run = 0; run < 3; run++) {
  // Alternate order to limit systematic warm-cache/network bias.
  const versions = run % 2 ? [["after", after], ["before", before]] as const : [["before", before], ["after", after]] as const;

  for (const [version, selectors] of versions) {
    let requests = 0;
    let bytes = 0;
    const started = performance.now();

    const rawPins = await collectPinPagesByIdRange<PinRow>(async (afterId, limit, range) => {
      let q = db.from("restaurants_prod")
        .select(`${selectors.RESTAURANT_PIN_SELECT}, tags, latest_official_filing_date`)
        .eq("display_eligible", true).order("id", { ascending: true }).limit(limit);

      if (afterId) q = q.gt("id", afterId);
      else if (range.gte) q = q.gte("id", range.gte);

      if (range.lt) q = q.lt("id", range.lt);
      const { data, error } = await q;

      if (error) throw error;
      requests++;
      bytes += Buffer.byteLength(JSON.stringify(data));

      return data as unknown as PinRow[];
    });

    const pins = rawPins.map(row => selectors.reassembleProjectedJson(row, selectors.PIN_JSON_PROJECTIONS));
    measurements.push({ kind: "cold_pin_scan", version, run, ms: Math.round(performance.now() - started), requests, rows: pins.length, jsonBytes: bytes });

    if (canonicalPins) assert.deepEqual(pins, canonicalPins, "Every pin and filter field must match");
    else canonicalPins = pins;
    const territory = sortNewestFirst(filterRowsByZip(filterRowsByLeadKind(pins, "food"), zips));
    ids = territory.slice(0, 200).map(row => row.id);
    const cardsStarted = performance.now();
    const { data, error } = await db.from("restaurants_prod").select(selectors.RESTAURANT_LIST_SELECT).in("id", ids).eq("display_eligible", true).order("id");

    if (error) throw error;
    const cards = (data as unknown as Record<string, unknown>[]).map(row => selectors.reassembleProjectedJson(row, selectors.LIST_JSON_PROJECTIONS));

    // Compare every retained field, plus the consumers of the narrowed address.
    const cardFacts = cards.map(row => {
      const { industry_opportunities_json: _opportunities, address_details: _address, ...retained } = row;

      return { ...retained, residential: isResidentialLead(row), signal: calculateSignalStrength(row as unknown as Restaurant) };
    });

    if (canonicalCards) assert.deepEqual(cardFacts, canonicalCards, "Card ranking, contacts, dates and filter facts must match");
    else canonicalCards = cardFacts;
    measurements.push({ kind: "territory_cards", version, run, ms: Math.round(performance.now() - cardsStarted), rows: cards.length, territoryRows: territory.length, jsonBytes: Buffer.byteLength(JSON.stringify(data)) });
    console.log(JSON.stringify(measurements.slice(-2)));
  }
}

for (let run = 0; run < 3; run++) {
  assert.ok(zips.length <= 100 && zips.every(zip => /^\d{5}$/.test(zip)), "Scoped benchmark needs at most 100 five-digit ZIPs");
  let requests = 0;
  let bytes = 0;
  const started = performance.now();

  const raw = await collectPinPages<PinRow>(async (afterId, limit) => {
    let q = db.from("restaurants_prod")
      .select(`${after.RESTAURANT_PIN_SELECT}, tags, latest_official_filing_date`)
      .eq("display_eligible", true)
      .or(zips.map(zip => `zip_code.like.*${zip}*`).join(","))
      .order("id", { ascending: true }).limit(limit);

    if (afterId) q = q.gt("id", afterId);
    const { data, error } = await q;

    if (error) throw error;
    requests++;
    bytes += Buffer.byteLength(JSON.stringify(data));

    return data as unknown as PinRow[];
  });

  const scoped = raw.map(row => after.reassembleProjectedJson(row, after.PIN_JSON_PROJECTIONS));
  assert.deepEqual(scoped, filterRowsByZip(canonicalPins!, zips), "ZIP-scoped scan must retain every matching pin and ranking/filter field");
  measurements.push({ kind: "scoped_cold_pin_scan", version: "after", run, ms: Math.round(performance.now() - started), requests, rows: scoped.length, jsonBytes: bytes });
}

console.log(JSON.stringify({ parity: "passed", comparedPins: canonicalPins?.length, comparedCards: ids.length, territoryZips: zips.length, measurements }));
