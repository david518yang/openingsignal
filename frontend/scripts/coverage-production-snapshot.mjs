/**
 * Read-only snapshot of eligible production geography for the coverage assets.
 *
 * Reads `restaurants_prod` rows with `display_eligible = true` and writes a
 * JSON snapshot that both `coverage:check` (all states, informational for
 * geography-derived areas) and `generate-coverage-data.mjs --dakota-production=`
 * (ND/SD, production-derived) consume.
 *
 * The generator refuses a snapshot unless `both_states_verified` is true. This
 * script only sets it when `--verified` is passed, so an unattended weekly run
 * can produce a comparison snapshot without ever satisfying the release gate.
 *
 *   node scripts/coverage-production-snapshot.mjs --out=/tmp/snapshot.json
 *   node scripts/coverage-production-snapshot.mjs --out=... --states=ND,SD --verified
 *
 * Env: SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY
 * (or SUPABASE_SECRET_KEY). No writes are performed.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const PAGE_SIZE = 1000;
const COLUMNS = "id,state,city,zip_code,address,latitude,longitude,display_eligible";

function argValue(name) {
  const arg = process.argv.find((value) => value.startsWith(`--${name}=`));
  return arg ? arg.slice(name.length + 3) : null;
}

function hasFlag(name) {
  return process.argv.includes(`--${name}`);
}

export async function fetchEligibleRows(client, states = null) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = client
      .from("restaurants_prod")
      .select(COLUMNS)
      .eq("display_eligible", true)
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (states?.length) query = query.in("state", states);
    const { data, error } = await query;
    if (error) throw new Error(`restaurants_prod read failed: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

export function buildSnapshot(rows, { states, verified, now = new Date() }) {
  return {
    schema: "coverage-production-snapshot/1",
    source: "restaurants_prod WHERE display_eligible IS TRUE",
    states: states ?? "all",
    reviewed_at: now.toISOString(),
    both_states_verified: verified === true,
    row_count: rows.length,
    rows: rows.map((row) => ({
      id: row.id,
      state: row.state,
      city: row.city,
      zip_code: row.zip_code,
      address: row.address,
      latitude: row.latitude,
      longitude: row.longitude,
      display_eligible: row.display_eligible === true,
    })),
  };
}

async function main() {
  const out = argValue("out");
  if (!out) throw new Error("--out=<file> is required");
  const states = argValue("states")
    ?.split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
  const verified = hasFlag("verified");

  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");

  const client = createClient(url, key, { auth: { persistSession: false } });
  const rows = await fetchEligibleRows(client, states?.length ? states : null);
  const snapshot = buildSnapshot(rows, { states: states?.length ? states : null, verified });
  await fs.mkdir(path.dirname(path.resolve(out)), { recursive: true });
  await fs.writeFile(out, JSON.stringify(snapshot, null, 1));
  console.log(`Wrote ${out}: ${rows.length} eligible rows (verified=${verified})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === new URL(import.meta.url).pathname) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
