/**
 * Screenshot each panel on /detail-panel-preview, one PNG per lead.
 *
 * Used to produce the before/after images attached to panel redesign PRs, so
 * a reviewer compares real renders of real leads rather than mockups.
 *
 * Usage:
 *   npm run dev -- --port 3100
 *   DETAIL_PANEL_PHASE=before node scripts/capture-detail-panel.mjs
 */

import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import puppeteer from "puppeteer";

const baseUrl = process.env.DETAIL_PANEL_BASE_URL ?? "http://127.0.0.1:3100";
const phase = process.env.DETAIL_PANEL_PHASE ?? "before";

// "retail" captures the retail_leads_prod fixture set.
const previewSet = process.env.DETAIL_PANEL_SET ?? "food";

const outDir = path.resolve(
  process.cwd(),
  process.env.DETAIL_PANEL_OUTPUT ?? `../docs/detail-panel/${phase}`
);

await fs.mkdir(outDir, { recursive: true });

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
  protocolTimeout: 120_000,
});

const page = await browser.newPage();

await page.setViewport({ width: 1600, height: 1200, deviceScaleFactor: 2 });

const response = await page.goto(`${baseUrl}/detail-panel-preview?set=${previewSet}`, {
  waitUntil: "networkidle0",
  timeout: 90_000,
});

if (!response?.ok()) {
  throw new Error(`preview route returned ${response?.status()}`);
}

// Photo heroes load from Supabase Storage; without waiting the hero renders as
// an empty letterbox in the screenshot.
await page.evaluate(async () => {
  const images = Array.from(document.images);
  // A stalled favicon or logo must not hang the capture.
  const settle = new Promise((resolve) => setTimeout(resolve, 10_000));
  await Promise.race([settle, Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          })
    )
  )]);
});

await new Promise((resolve) => setTimeout(resolve, 1500));

const panels = await page.$$("main > div > section");

const names = await page.$$eval("main > div > section > header h2", (nodes) =>
  nodes.map((node) =>
    (node.textContent ?? "panel")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
  )
);

let index = 0;

for (const panel of panels) {
  const name = names[index] ?? `panel-${index + 1}`;
  const file = path.join(outDir, `${String(index + 1).padStart(2, "0")}-${name}.png`);
  await panel.screenshot({ path: file });
  const { width, height } = await panel.boundingBox();
  console.log(`${file}  ${Math.round(width)}x${Math.round(height)}`);
  index += 1;
}

await browser.close();

console.log(`\nWrote ${index} ${phase} screenshots to ${outDir}`);
