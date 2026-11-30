#!/usr/bin/env node
// GEO + SEO visibility snapshot for rep-intent prompts and keywords.
// Asks ChatGPT, Google AI Mode and Gemini each prompt, and pulls the Google
// top 10 for each keyword, through the treg CLI (~$0.16 a run).
// Re-run after changes and compare the summaries. Answers vary run to run,
// so compare counts across several runs, not single prompts.
//
// Usage: node scripts/geo-track/run.mjs <out-dir> [--engines chatgpt,aimode,gemini,google]
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const here = path.dirname(new URL(import.meta.url).pathname);
const config = JSON.parse(await readFile(path.join(here, "prompts.json"), "utf8"));
const outDir = process.argv[2];

if (!outDir) {
  console.error("usage: run.mjs <out-dir> [--engines a,b]");
  process.exit(2);
}

const enginesArg = process.argv.indexOf("--engines");
const engines = (enginesArg > 0 ? process.argv[enginesArg + 1] : "chatgpt,aimode,gemini,google").split(",");
const OUR_DOMAIN = "openingsignal.com";

const ENGINES = {
  chatgpt: (prompt) => ["cloro.ai-search.chatgpt.scrape", { prompt, country: "US" }],
  aimode: (prompt) => ["cloro.google.serp.ai_mode", { prompt, gl: "US", include: { markdown: true } }],
  gemini: (prompt) => ["cloro.ai-search.gemini.scrape", { prompt, country: "US" }],
};

async function treg(tool, body) {
  try {
    const { stdout } = await run("treg", ["--json", "call", tool, "--data", JSON.stringify(body)], {
      maxBuffer: 64 * 1024 * 1024,
      timeout: 180_000,
    });

    return JSON.parse(stdout);
  } catch (error) {
    return { error: String(error?.message ?? error).slice(0, 300) };
  }
}

function collect(node, texts, urls) {
  if (typeof node === "string") {
    if (/^https?:\/\//.test(node)) urls.add(node);

    return;
  }

  if (Array.isArray(node)) {
    node.forEach((item) => collect(item, texts, urls));

    return;
  }

  if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === "string" && ["text", "markdown", "answer"].includes(key) && value.length > 80) texts.push(value);
      collect(value, texts, urls);
    }
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function analyze(result) {
  const texts = [];
  const urls = new Set();
  collect(result?.result, texts, urls);
  const text = texts.sort((a, b) => b.length - a.length)[0] ?? "";
  const lower = text.toLowerCase();
  const mentions = {};

  for (const [brand, needles] of Object.entries(config.brands)) {
    const index = Math.min(
      ...needles.map((needle) => {
        const at = lower.indexOf(needle);

        return at < 0 ? Infinity : at;
      }),
    );

    if (index !== Infinity) mentions[brand] = index;
  }

  const order = Object.entries(mentions)
    .sort((a, b) => a[1] - b[1])
    .map(([brand]) => brand);

  const sourceUrls = [...urls].filter((url) => !/googleusercontent|gstatic|google\.com\/(search|url)/.test(url));

  return {
    ok: Boolean(text),
    mentioned: order,
    our_rank: order.indexOf("OpeningSignal") + 1 || null,
    cited_us: sourceUrls.filter((url) => url.includes(OUR_DOMAIN)),
    cited_domains: [...new Set(sourceUrls.flatMap((url) => hostOf(url) || []))],
    cost_micro: result?._treg?.charged_micro ?? 0,
  };
}

async function pool(items, size, worker) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await worker(items[index], index);
      }
    }),
  );

  return results;
}

await mkdir(path.join(outDir, "raw"), { recursive: true });

const summary = { at: new Date().toISOString(), engines: {}, google: [], cost_usd: 0 };

for (const engine of engines.filter((name) => ENGINES[name])) {
  const rows = await pool(config.prompts, 4, async (prompt, index) => {
    const [tool, body] = ENGINES[engine](prompt);
    const result = await treg(tool, body);
    await writeFile(path.join(outDir, "raw", `${engine}-${index + 1}.json`), JSON.stringify(result));

    return { prompt, ...analyze(result), error: result.error };
  });

  summary.engines[engine] = rows;
  summary.cost_usd += rows.reduce((sum, row) => sum + row.cost_micro, 0) / 1e6;
}

if (engines.includes("google")) {
  summary.google = await pool(config.keywords, 4, async (keyword, index) => {
    const result = await treg("treg.google.serp.organic", { q: keyword, limit: 10 });
    await writeFile(path.join(outDir, "raw", `google-${index + 1}.json`), JSON.stringify(result));
    const output = result?.result?.output ?? result?.result ?? {};
    const items = output.organic ?? output.results ?? [];
    const links = items.map((item) => (item.link ?? item.url ?? "").toLowerCase());
    const position = links.findIndex((link) => link.includes(OUR_DOMAIN));
    summary.cost_usd += (result?._treg?.charged_micro ?? 0) / 1e6;
    const competitors = {};

    for (const [brand, needles] of Object.entries(config.brands)) {
      const at = links.findIndex((link) => needles.some((needle) => link.includes(needle.replace(/ /g, ""))));

      if (at >= 0) competitors[brand] = at + 1;
    }

    return { keyword, our_position: position >= 0 ? position + 1 : null, competitors, ok: items.length > 0 };
  });
}

const lines = [`# GEO/SEO snapshot ${summary.at}`, ""];

for (const [engine, rows] of Object.entries(summary.engines)) {
  const answered = rows.filter((row) => row.ok);
  const count = (brand) => answered.filter((row) => row.mentioned.includes(brand)).length;
  const domains = {};
  answered.forEach((row) => row.cited_domains.forEach((domain) => {
    domains[domain] = (domains[domain] ?? 0) + 1;
  }));
  lines.push(`## ${engine}: ${answered.length}/${rows.length} answered`);
  lines.push(
    `- OpeningSignal mentioned: ${count("OpeningSignal")} | cited: ${answered.filter((row) => row.cited_us.length).length} | named first: ${answered.filter((row) => row.our_rank === 1).length}`,
  );
  lines.push(
    `- Competitors mentioned: ${Object.keys(config.brands)
      .filter((brand) => brand !== "OpeningSignal")
      .map((brand) => `${brand} ${count(brand)}`)
      .join(", ")}`,
  );
  lines.push(
    `- Top cited domains: ${Object.entries(domains)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([domain, n]) => `${domain} ${n}`)
      .join(", ")}`,
  );
  lines.push("");
}

if (summary.google.length) {
  lines.push("## Google top 10");

  for (const row of summary.google) {
    const others = Object.entries(row.competitors).map(([brand, at]) => `${brand} ${at}`).join(", ");
    lines.push(`- ${row.keyword}: us ${row.our_position ?? "-"}${others ? ` | ${others}` : ""}${row.ok ? "" : " (no results)"}`);
  }

  lines.push("");
}

lines.push(`Cost: $${summary.cost_usd.toFixed(4)}`);

await writeFile(path.join(outDir, "summary.json"), JSON.stringify(summary, null, 2));

await writeFile(path.join(outDir, "summary.md"), lines.join("\n"));

console.log(lines.join("\n"));
