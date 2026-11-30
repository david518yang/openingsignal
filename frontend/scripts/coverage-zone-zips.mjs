/**
 * Writes scripts/coverage-expansion-zips.json: each expansion metro's ZIP
 * allowlist, derived from its backend zone (scripts/coverage-zones.json, a
 * snapshot of config/zones.yaml) and its Census counties and places.
 *
 *   node scripts/coverage-zone-zips.mjs [--only=<key,key>]
 *
 * Then rerun `npm run coverage:counts-sql` and the generator with --counts.
 */
import fs from "node:fs/promises";
import { expansionAreas } from "./coverage-expansion-metros.mjs";
import { zoneAllowlist } from "./generate-coverage-data.mjs";

const ZIPS_PATH = new URL("./coverage-expansion-zips.json", import.meta.url);

const zonesFile = JSON.parse(
  await fs.readFile(new URL("./coverage-zones.json", import.meta.url), "utf8"),
);

const only = process.argv.find((arg) => arg.startsWith("--only="))?.slice(7).split(",");
const existing = JSON.parse(await fs.readFile(ZIPS_PATH, "utf8"));

const output = {
  _comment: [
    "ZIPs each expansion metro claims on /coverage (counting and the promoted tile).",
    "Written by scripts/coverage-zone-zips.mjs: Census ZCTAs whose centroid is in the",
    "metro's counties or places and whose ZIP3 is in its backend zone",
    `(${zonesFile._source.split(" ")[0]}).`,
  ],
};

for (const config of expansionAreas) {
  if (only && !only.includes(config.key)) {
    output[config.key] = existing[config.key];
    continue;
  }

  const zip3 = zonesFile.zones[config.zone];

  if (!zip3) throw new Error(`${config.key}: unknown zone ${config.zone}`);
  const zips = await zoneAllowlist(config, zip3);

  if (!zips.length) throw new Error(`${config.key}: no ZIPs in zone ${config.zone}`);
  const before = existing[config.key]?.zips ?? [];
  console.log(
    `${config.key}: ${zips.length} ZIPs (was ${before.length}; +${zips.filter((zip) => !before.includes(zip)).length} -${before.filter((zip) => !zips.includes(zip)).length})`,
  );
  output[config.key] = { zone: config.zone, zips };
}

await fs.writeFile(ZIPS_PATH, `${JSON.stringify(output, null, 2)}\n`);
