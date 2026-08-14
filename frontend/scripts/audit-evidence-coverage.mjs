/**
 * Which evidence actually reaches a card?
 *
 * `buildEvidenceFeed` is a long chain of hand-written branches plus a bucketed
 * fallback. A payload can fail to render for reasons that are invisible from
 * the code — a portal nests its records under an unexpected key, a pipeline
 * revision flattens an array into a single object, a jurisdiction ships a
 * field name nothing looks for. The only reliable way to know is to run every
 * shape in the table through the real function and count the cards.
 *
 * This samples every distinct source in `restaurant_evidence_prod`, groups the
 * payloads by their key signature so pipeline revisions are treated as
 * separate variants, and reports the variants that produce no card.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/audit-evidence-coverage.mjs [--per-variant 2]
 */

import { createClient } from "@supabase/supabase-js";
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// EvidenceFeed is TSX, which Node cannot execute directly. Bundle it to plain
// ESM first so the audit exercises the real card builder rather than a
// reimplementation of it that could drift.
const workDir = await mkdtemp(path.join(tmpdir(), "evidence-audit-"));
const bundlePath = path.join(workDir, "evidence-feed.mjs");
await build({
  entryPoints: [path.resolve("src/components/detail-panel/EvidenceFeed.tsx")],
  outfile: bundlePath,
  bundle: true,
  format: "esm",
  platform: "node",
  jsx: "automatic",
  logLevel: "error",
  // Bundle everything; the card builder is pure and never touches the DOM.
  // Next's image/link modules are stubbed so the bundle stays runnable in Node.
  plugins: [
    {
      name: "stub-next",
      setup(pluginBuild) {
        pluginBuild.onResolve({ filter: /^next\// }, (args) => ({
          path: args.path,
          namespace: "next-stub",
        }));
        pluginBuild.onLoad({ filter: /.*/, namespace: "next-stub" }, () => ({
          contents: "export default function Stub(){return null}\nexport const Image = Stub;\nexport const Link = Stub;",
          loader: "js",
        }));
      },
    },
  ],
  alias: { "@": path.resolve("src") },
});
const { buildEvidenceFeed } = await import(bundlePath);

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
  process.exit(1);
}
const sb = createClient(url, key);

const perVariantIndex = process.argv.indexOf("--per-variant");
const PER_VARIANT =
  perVariantIndex > -1 ? Number(process.argv[perVariantIndex + 1]) || 2 : 2;

/** Pipeline revisions differ by which top-level keys they write. */
function variantSignature(payload) {
  if (Array.isArray(payload)) return "[array]";
  if (!payload || typeof payload !== "object") return `[${typeof payload}]`;
  return Object.keys(payload).sort().join(",") || "[empty]";
}

function baseSource(source) {
  return String(source).split(":")[0];
}

const PAGE = 1000;
const rows = [];
for (let from = 0; ; from += PAGE) {
  const { data, error } = await sb
    .from("restaurant_evidence_prod")
    .select("restaurant_id, source, raw_data")
    .range(from, from + PAGE - 1);
  if (error) throw new Error(error.message);
  if (!data?.length) break;
  rows.push(...data);
  if (data.length < PAGE) break;
}
console.log(`Scanned ${rows.length.toLocaleString()} evidence rows\n`);

// source → signature → sample rows
const variants = new Map();
for (const row of rows) {
  const source = baseSource(row.source);
  const signature = variantSignature(row.raw_data);
  if (!variants.has(source)) variants.set(source, new Map());
  const bySignature = variants.get(source);
  if (!bySignature.has(signature)) bySignature.set(signature, { count: 0, samples: [] });
  const entry = bySignature.get(signature);
  entry.count += 1;
  if (entry.samples.length < PER_VARIANT) entry.samples.push(row);
}

/**
 * Sources the panel renders somewhere other than the evidence feed. They are
 * not gaps, and counting them as such hides the real ones.
 */
const RENDERED_ELSEWHERE = new Map([
  ["zoning", "header land-use chip"],
  ["instagram_analysis", "Instagram module"],
  ["instagram_community_feed", "Instagram module + photo hero"],
  ["lead_photos", "photo hero"],
  // web_presence's useful content — the resolved site and socials — surfaces in
  // the analysis card's links row. Its `results[]` are raw search hits whose
  // snippets are scraped page markdown, deliberately never carded.
  ["web_presence", "analysis links row"],
]);

const gaps = [];
let variantCount = 0;
let renderedCount = 0;
let elsewhere = 0;

for (const [source, bySignature] of [...variants].sort()) {
  for (const [signature, entry] of [...bySignature].sort((a, b) => b[1].count - a[1].count)) {
    variantCount += 1;
    // Render each sample on its own so one source's card cannot be credited to
    // another, using the real evidence-keyed shape the panel receives.
    let rendered = 0;
    for (const sample of entry.samples) {
      const restaurant = {
        id: sample.restaurant_id,
        restaurant_name: "Audit Lead",
        evidence: { [sample.source]: sample.raw_data },
      };
      let cards = [];
      try {
        cards = buildEvidenceFeed(restaurant) ?? [];
      } catch (error) {
        gaps.push({
          source,
          signature,
          count: entry.count,
          reason: `threw: ${error.message}`,
        });
        rendered = -1;
        break;
      }
      if (cards.length > 0) rendered += 1;
    }
    if (rendered > 0) {
      renderedCount += 1;
    } else if (rendered === 0) {
      if (RENDERED_ELSEWHERE.has(source)) {
        elsewhere += entry.count;
        continue;
      }
      gaps.push({ source, signature, count: entry.count, reason: "no card" });
    }
  }
}

console.log(
  `${variantCount} payload variants across ${variants.size} sources — ` +
    `${renderedCount} render a card, ${variantCount - renderedCount} do not\n` +
    (elsewhere
      ? `${elsewhere.toLocaleString()} rows belong to sources the panel renders outside the feed (${[...RENDERED_ELSEWHERE.values()].join(", ")})\n`
      : "")
);

if (gaps.length === 0) {
  console.log("Every variant renders at least one card.");
} else {
  const byRows = gaps.sort((a, b) => b.count - a.count);
  const droppedRows = byRows.reduce((sum, gap) => sum + gap.count, 0);
  console.log(`Unrendered evidence — ${droppedRows.toLocaleString()} rows:\n`);
  for (const gap of byRows) {
    console.log(
      `  ${String(gap.count).padStart(5)}  ${gap.source}  (${gap.reason})\n` +
        `         keys: ${gap.signature.slice(0, 150)}`
    );
  }
}
