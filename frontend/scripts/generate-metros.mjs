/**
 * Writes src/lib/metros.generated.json from the /coverage areas.
 *
 *   node --import tsx scripts/generate-metros.mjs   (npm run metros:generate)
 *
 * One metro = one coverage area. Each entry keeps the area's ZIPs, sorted and
 * deduped, so API routes can check plan limits without loading the 1 MB
 * coverage-data.ts. src/lib/metros.test.ts fails when the two drift.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { coverageAreas } = await import("../src/components/landing/coverage-data.ts");
const { metroRecordsFromAreas } = await import("../src/lib/metro-records.ts");

const metros = metroRecordsFromAreas(coverageAreas);
const out = join(root, "src/lib/metros.generated.json");

// One metro per line keeps diffs readable.
writeFileSync(out, `[\n${metros.map((metro) => JSON.stringify(metro)).join(",\n")}\n]\n`);

const zipCount = new Set(metros.flatMap((metro) => metro.zips)).size;

console.log(`wrote ${metros.length} metros, ${zipCount} ZIPs to ${out}`);
