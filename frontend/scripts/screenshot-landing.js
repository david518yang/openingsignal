// Captures the landing hero at phone / tablet / desktop widths for PR review.
// Runs a real headed-equivalent headless Chrome so hydration, the phrase
// rotation, and the map all settle before the shutter — screenshots taken from
// a backgrounded/hidden browser tab freeze CSS transitions mid-flight and
// never hydrate, which produces misleading frames.
const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");

const OUTPUT_DIR =
  process.env.SCREENSHOT_OUT_DIR ||
  path.join(__dirname, "../../artifacts/landing");

const BASE_URL = process.env.SCREENSHOT_BASE_URL || "http://localhost:3000";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844, scale: 2 },
  { name: "tablet", width: 834, height: 1112, scale: 2 },
  { name: "desktop", width: 1440, height: 900, scale: 2 },
];

const PAGES = [
  { name: "landing", path: "/" },
  { name: "industry-pos", path: "/industry/point-of-sale" },
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function settle(page) {
  // Wait for hydration: React attaches internal keys to host nodes.
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll("button")].some((el) =>
          Object.keys(el).some((k) => k.startsWith("__react")),
        ),
      { timeout: 20000 },
    )
    .catch(() => console.warn("  ! hydration wait timed out"));

  await page.evaluate(() => document.fonts?.ready).catch(() => {});
  // Let the hero map tiles and the first phrase rotation land.
  await wait(6000);
}

(async () => {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const browser = await puppeteer.launch({
    headless: "new",
    // Mapbox GL needs a WebGL context. Plain headless Chrome (especially with
    // --disable-gpu) has none, and the hero silently renders as an empty
    // frame; SwiftShader gives a software GL implementation so the map paints.
    args: [
      "--no-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--force-device-scale-factor=2",
    ],
  });

  try {
    for (const target of PAGES) {
      for (const vp of VIEWPORTS) {
        const page = await browser.newPage();
        await page.setViewport({
          width: vp.width,
          height: vp.height,
          deviceScaleFactor: vp.scale,
          isMobile: vp.name === "mobile",
          hasTouch: vp.name === "mobile",
        });

        await page.goto(`${BASE_URL}${target.path}`, {
          waitUntil: "networkidle2",
          timeout: 60000,
        });
        await settle(page);

        // The newsletter toast covers the lower hero; dismiss it so the
        // screenshot shows the page, not the popup.
        await page
          .evaluate(() => {
            const btns = [...document.querySelectorAll("button")];

            const close = btns.find(
              (b) =>
                /close|dismiss/i.test(b.getAttribute("aria-label") || "") ||
                /newsletter/i.test(
                  b.closest("[class*=fixed]")?.textContent || "",
                ),
            );

            close?.click();
          })
          .catch(() => {});
        await wait(600);

        const file = path.join(OUTPUT_DIR, `${target.name}-${vp.name}.png`);
        await page.screenshot({ path: file, fullPage: false });
        console.log(`Saved ${file}`);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})();
