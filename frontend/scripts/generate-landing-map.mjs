/**
 * Writes src/components/landing/preOpenMap.generated.json, the dot map on the
 * landing page.
 *
 *   node scripts/generate-landing-map.mjs cells.csv 2026-12-30
 *
 * cells.csv holds one "x,y,n" row per grid cell, from this read on prod. The
 * grid is about 28 miles wide, so no dot gives away a lead's address.
 *
 *   select round((longitude*2)::numeric)::int x, round((latitude*2.5)::numeric)::int y, count(*) n
 *   from restaurants_prod
 *   where display_eligible and operational_status = 'pre_open'
 *     and longitude between -125 and -66.5 and latitude between 24.3 and 49.5
 *   group by 1, 2;
 *
 * METROS holds the same read, counted within 40 miles of each city center.
 * Refresh those counts on the same day as cells.csv.
 *
 * The outline in preOpenMapOutline.ts uses the same projection (us-atlas
 * states-albers-10m, 975 x 610), so the dots land on it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [csvPath, asOf] = process.argv.slice(2);

if (!csvPath || !/^\d{4}-\d{2}-\d{2}$/.test(asOf ?? "")) {
  console.error("usage: generate-landing-map.mjs <cells.csv> <YYYY-MM-DD>");
  process.exit(1);
}

const METROS = [
  { name: "Los Angeles", lon: -118.24, lat: 34.05, count: 1053 },
  { name: "New York", lon: -74.0, lat: 40.71, count: 665 },
  { name: "San Francisco", lon: -122.42, lat: 37.77, count: 536 },
  { name: "Dallas", lon: -96.8, lat: 32.78, count: 392 },
  { name: "Houston", lon: -95.37, lat: 29.76, count: 343 },
  { name: "San Diego", lon: -117.16, lat: 32.72, count: 341 },
  { name: "Chicago", lon: -87.63, lat: 41.88, count: 316 },
  { name: "Miami", lon: -80.19, lat: 25.76, count: 264 },
  { name: "Boston", lon: -71.06, lat: 42.36, count: 225 },
  { name: "Atlanta", lon: -84.39, lat: 33.75, count: 186 },
  { name: "Denver", lon: -104.99, lat: 39.74, count: 184 },
  { name: "Seattle", lon: -122.33, lat: 47.61, count: 161 },
];

const RAD = Math.PI / 180;
const SCALE = 1300;

// Albers equal-area conic for the lower 48: parallels 29.5 and 45.5, centered
// on 96W with the d3 geoAlbersUsa offsets.
const n = (Math.sin(29.5 * RAD) + Math.sin(45.5 * RAD)) / 2;
const c = Math.cos(29.5 * RAD) ** 2 + 2 * n * Math.sin(29.5 * RAD);

function raw(lon, lat) {
  const rho = Math.sqrt(c - 2 * n * Math.sin(lat * RAD)) / n;
  const theta = n * lon * RAD;

  return [rho * Math.sin(theta), -rho * Math.cos(theta)];
}

const [centerX, centerY] = raw(-0.6, 38.7);

function project(lon, lat) {
  const [x, y] = raw(lon + 96, lat);

  return [487.5 + SCALE * (x - centerX), 305 - SCALE * (y - centerY)];
}

const cells = readFileSync(csvPath, "utf8")
  .trim()
  .split("\n")
  .map((row) => row.split(",").map(Number))
  .map(([x, y, count]) => {
    const [px, py] = project(x / 2, y / 2.5);

    return [Math.round(px), Math.round(py), count];
  })
  .sort((a, b) => b[2] - a[2]);

const metros = METROS.map(({ name, lon, lat, count }) => {
  const [x, y] = project(lon, lat);

  return { name, count, x: Math.round(x), y: Math.round(y) };
});

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "src/components/landing/preOpenMap.generated.json");

writeFileSync(out, `${JSON.stringify({ asOf, metros, cells })}\n`);

console.log(`wrote ${cells.length} cells to ${out}`);
