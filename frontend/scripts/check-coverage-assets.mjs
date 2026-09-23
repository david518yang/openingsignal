/**
 * Coverage-asset drift check: committed coverage assets vs eligible production geography.
 *
 * Run with `npm run coverage:check` (node --import tsx so the committed
 * `coverage-data.ts` and the pure comparison module can be imported directly).
 *
 *   --snapshot=<file>   Use a snapshot written by coverage-production-snapshot.mjs
 *                       instead of reading Supabase (offline / reproducible).
 *   --receipt-dir=<dir> Write coverage-check-<UTC date>.json + .md receipts.
 *   --report=<file>     Write the markdown drift table to a file.
 *
 * Exit codes: 0 no drift, 1 drift in a production-derived state (ND/SD),
 * 2 configuration or read failure.
 *
 * Non-Dakota areas are Census-geography-derived, so their rows in the table are
 * informational (coverage gaps) and never fail the check.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { coverageAreas } from "../src/components/landing/coverage-data.ts";
import {
  compareCoverage,
  formatDriftTable,
  summarizeCommittedCoverage,
  summarizeProductionGeography,
} from "../src/lib/coverage-drift.ts";
import { buildSnapshot, fetchEligibleRows } from "./coverage-production-snapshot.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const EXCLUSIONS_PATH = path.join(here, "coverage-zip-exclusions.json");

function argValue(name) {
  const arg = process.argv.find((value) => value.startsWith(`--${name}=`));
  return arg ? arg.slice(name.length + 3) : null;
}

async function loadSnapshot() {
  const file = argValue("snapshot");
  if (file) return JSON.parse(await fs.readFile(file, "utf8"));
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new Error("Pass --snapshot=<file> or set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  const client = createClient(url, key, { auth: { persistSession: false } });
  return buildSnapshot(await fetchEligibleRows(client), { states: null, verified: false });
}

async function loadExclusions() {
  const raw = JSON.parse(await fs.readFile(EXCLUSIONS_PATH, "utf8"));
  return Object.fromEntries(
    Object.entries(raw.zips ?? {}).map(([zip, entry]) => [zip, entry.reason ?? String(entry)]),
  );
}

async function main() {
  const snapshot = await loadSnapshot();
  if (!Array.isArray(snapshot.rows)) throw new Error("Snapshot has no rows array");
  const exclusions = await loadExclusions();

  const committed = summarizeCommittedCoverage(coverageAreas);
  const production = summarizeProductionGeography(snapshot.rows);
  const report = compareCoverage(committed, production, { excludedZips: exclusions });
  const table = formatDriftTable(report);
  const checkedAt = new Date().toISOString();

  const summary = report.states
    .filter((entry) => entry.productionDerived)
    .map(
      (entry) =>
        `${entry.state}: committed ${entry.committed.zips.length} ZIPs/${entry.committed.cities.length} cities, eligible ${entry.production.zips.length} ZIPs/${entry.production.cities.length} cities (${entry.production.rows} rows)` +
        (entry.excludedZips.length
          ? `, excluded ${entry.excludedZips.map((item) => item.zip).join(",")}`
          : "") +
        (entry.drift ? " DRIFT" : " ok"),
    );

  const markdown = [
    `# Coverage asset check ${checkedAt}`,
    "",
    `Snapshot: ${snapshot.source ?? "unknown"} (${snapshot.rows.length} rows, reviewed_at ${snapshot.reviewed_at ?? "n/a"})`,
    "",
    ...summary.map((line) => `- ${line}`),
    "",
    table,
    "",
    report.drift
      ? `DRIFT in ${report.driftStates.join(", ")}: regenerate with npm run coverage:generate`
      : "No drift in production-derived states.",
    "",
  ].join("\n");

  console.log(markdown);

  const reportPath = argValue("report");
  if (reportPath) await fs.writeFile(reportPath, markdown);

  const receiptDir = argValue("receipt-dir");
  if (receiptDir) {
    await fs.mkdir(receiptDir, { recursive: true });
    const stamp = checkedAt.slice(0, 10);
    const receipt = {
      schema: "coverage-check-receipt/1",
      checked_at: checkedAt,
      snapshot_reviewed_at: snapshot.reviewed_at ?? null,
      snapshot_rows: snapshot.rows.length,
      drift: report.drift,
      drift_states: report.driftStates,
      states: report.states,
    };
    await fs.writeFile(
      path.join(receiptDir, `coverage-check-${stamp}.json`),
      JSON.stringify(receipt, null, 2),
    );
    await fs.writeFile(path.join(receiptDir, `coverage-check-${stamp}.md`), markdown);
    await fs.writeFile(path.join(receiptDir, "latest.json"), JSON.stringify(receipt, null, 2));
  }

  process.exit(report.drift ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(2);
});
