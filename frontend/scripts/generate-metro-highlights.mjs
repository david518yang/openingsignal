/**
 * Writes src/lib/metro-highlights.generated.json: metros ordered by lead
 * density (most visible leads first) and each metro's main ZIPs (most visible
 * leads first). The metro picker lists metros in this order and shows the
 * main ZIPs under each name.
 *
 *   node scripts/generate-metro-highlights.mjs <zip-counts.json>
 *
 * <zip-counts.json> is {"90069": 32, ...}: visible leads per ZIP from the
 * prod RPC coverage_zip_lead_counts().
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAIN_ZIPS = 10;
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const countsPath = process.argv[2];

if (!countsPath) throw new Error("Usage: generate-metro-highlights.mjs <zip-counts.json>");

const counts = JSON.parse(readFileSync(countsPath, "utf8"));
const metros = JSON.parse(readFileSync(join(root, "src/lib/metros.generated.json"), "utf8"));
const leadsIn = (zip) => counts[zip] ?? 0;

const highlights = metros
  .map((metro, index) => ({
    id: metro.id,
    index,
    leads: metro.zips.reduce((sum, zip) => sum + leadsIn(zip), 0),
    mainZips: [...metro.zips]
      .sort((a, b) => leadsIn(b) - leadsIn(a) || a.localeCompare(b))
      .slice(0, MAIN_ZIPS),
  }))
  .sort((a, b) => b.leads - a.leads || a.index - b.index)
  .map(({ id, mainZips }) => ({ id, mainZips }));

const out = join(root, "src/lib/metro-highlights.generated.json");

writeFileSync(out, `[\n${highlights.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n`);

console.log(`wrote ${highlights.length} metros to ${out}`);
