/**
 * Check every /coverage badge (Live / Expanding / Early) against production.
 *
 *   node --import tsx scripts/coverage-area-counts.mjs --sql
 *       Prints one read-only SELECT that counts visible restaurants_prod rows
 *       inside each area's page ZIPs. Run it in the Supabase SQL editor (or any
 *       read-only connection) and save the result rows as JSON.
 *
 *       The query also counts every expansion metro
 *       (scripts/coverage-expansion-metros.mjs) by its backend ZIP allowlist;
 *       pass the saved rows to `generate-coverage-data.mjs --counts=` to
 *       relabel every area and promote metros that crossed the threshold.
 *
 *   node --import tsx scripts/coverage-area-counts.mjs --check=<rows.json>
 *       Compares the committed labels with those counts. Exit 1 when an area
 *       claims more than its counts support, or a listed area has under 10
 *       visible leads.
 *
 * Status rule (2026-10-06 coverage review):
 *   Live       >= 100 visible, >= 30 newly visible in 30 days, and new rows
 *              still being created (created30 > 0).
 *   Expanding  >= 10 visible and real fresh flow: >= 10 newly visible in 30
 *              days (about two a week). The review's list called Nashville
 *              (7), Sacramento (6) and Cincinnati (9) stale, so a handful a
 *              month is not enough to say "Expanding".
 *   Early      >= 10 visible (thin or stale).
 *   under 10   fold into a neighbouring area; do not list.
 * A label may be more conservative than the counts allow (e.g. Sacramento is
 * held at Early until its lanes are fixed); it may never claim more.
 */

import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";

const STATUS_RANK = { Early: 0, Expanding: 1, Live: 2 };

export function earnedStatus({ vis, new30, created30 }) {
  if (vis >= 100 && new30 >= 30 && created30 > 0) return "Live";
  if (vis >= 10 && new30 >= 10) return "Expanding";
  if (vis >= 10) return "Early";
  return null;
}

// Held on the map as Early below the 10-lead bar by explicit decision
// (alwaysListed in coverage-expansion-metros.mjs).
const ALWAYS_LISTED_EARLY = new Set(["ma-boston"]);

export function checkAreaStatuses(areas, rows) {
  const byId = new Map(rows.map((row) => [row.area_id, row]));
  return areas.map((area) => {
    const row = byId.get(area.id);
    const counts = {
      vis: Number(row?.vis ?? 0),
      new30: Number(row?.new30 ?? 0),
      created30: Number(row?.created30 ?? 0),
    };
    const earned = earnedStatus(counts);
    const ok =
      earned !== null
        ? STATUS_RANK[area.status] <= STATUS_RANK[earned]
        : ALWAYS_LISTED_EARLY.has(area.id) && area.status === "Early";
    return { id: area.id, name: area.name, status: area.status, earned, ok, ...counts };
  });
}

export function areaCountsSql(areas) {
  // One compact literal per area keeps the statement small (3,000+ ZIPs).
  const values = areas
    .map((area) => `('${area.id}','${area.zipPoints.map((point) => point.zip).join("")}')`)
    .join(",\n");
  return `with pa0(area_id, zs) as (values
${values}),
pa as (select area_id, substr(zs, g * 5 + 1, 5) z from pa0, generate_series(0, length(zs) / 5 - 1) g),
r as (
  select left(regexp_replace(coalesce(zip_code, ''), '[^0-9]', '', 'g'), 5) z,
         operational_status os, first_display_eligible_at fde, created_at
  from restaurants_prod where display_eligible
)
select pa.area_id,
       count(distinct pa.z) zips,
       count(r.z) vis,
       count(r.z) filter (where r.os = 'pre_open') pre,
       count(r.z) filter (where r.fde > now() - interval '30 days') new30,
       count(r.z) filter (where r.created_at > now() - interval '30 days') created30,
       count(r.z) filter (where r.created_at > now() - interval '7 days') created7,
       count(distinct pa.z) filter (where r.z is null) zips_empty
from pa left join r on r.z = pa.z
group by pa.area_id
order by vis desc;`;
}

function argValue(name) {
  const arg = process.argv.find((value) => value.startsWith(`--${name}=`));
  return arg ? arg.slice(name.length + 3) : null;
}

async function main() {
  const { coverageAreas } = await import("../src/components/landing/coverage-data.ts");
  if (process.argv.includes("--sql")) {
    // Listed areas by their page ZIPs, plus every expansion metro by its
    // backend ZIP allowlist, so one result file drives
    // `generate-coverage-data.mjs --counts=<rows.json>`.
    const { countTargets } = await import("./generate-coverage-data.mjs");
    console.log(areaCountsSql(countTargets(coverageAreas)));
    return;
  }
  const file = argValue("check");
  if (!file) throw new Error("Pass --sql or --check=<rows.json>");
  const parsed = JSON.parse(await fs.readFile(file, "utf8"));
  const results = checkAreaStatuses(coverageAreas, Array.isArray(parsed) ? parsed : parsed.rows);
  console.log("| Area | Label | Earned | Visible | New 30d | Created 30d | OK |");
  console.log("|---|---|---|---|---|---|---|");
  for (const r of results)
    console.log(`| ${r.name} | ${r.status} | ${r.earned ?? "fold"} | ${r.vis} | ${r.new30} | ${r.created30} | ${r.ok ? "yes" : "NO"} |`);
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(2);
  });
}
