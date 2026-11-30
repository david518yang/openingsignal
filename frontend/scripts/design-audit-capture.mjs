import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import puppeteer from "puppeteer";

const baseUrl = process.env.DESIGN_AUDIT_BASE_URL ?? "http://127.0.0.1:3100";
const phase = process.env.DESIGN_AUDIT_PHASE ?? "before";

const outputRoot = path.resolve(
  process.cwd(),
  process.env.DESIGN_AUDIT_OUTPUT ?? `artifacts/design-audit/${phase}`,
);

const routes = [
  { name: "landing", path: "/" },
  { name: "pricing", path: "/pricing" },
  { name: "coverage", path: "/coverage" },
  { name: "industry-pos", path: "/industry/point-of-sale" },
  { name: "signin", path: "/sign-in" },
  { name: "signup", path: "/sign-up" },
  { name: "onboarding-survey", path: "/onboarding/survey" },
  { name: "onboarding-territory", path: "/onboarding/territory" },
  { name: "design-preview", path: "/design-preview" },
  { name: "evidence-gallery", path: "/evidence-gallery" },
  { name: "restaurant-map", path: "/restaurantmap" },
];

const routeFilter = new Set(
  (process.env.DESIGN_AUDIT_ROUTES ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
);

const selectedRoutes = routeFilter.size
  ? routes.filter(
      (route) => routeFilter.has(route.name) || routeFilter.has(route.path),
    )
  : routes;

if (selectedRoutes.length === 0) {
  throw new Error(
    `DESIGN_AUDIT_ROUTES did not match a configured route: ${[
      ...routeFilter,
    ].join(", ")}`,
  );
}

const viewports = [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "mobile", width: 390, height: 844, isMobile: true },
];

await fs.mkdir(outputRoot, { recursive: true });

const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
});

const results = [];

try {
  for (const viewport of viewports) {
    for (const route of selectedRoutes) {
      const page = await browser.newPage();
      await page.setViewport(viewport);
      await page.emulateMediaFeatures([
        { name: "prefers-reduced-motion", value: "reduce" },
      ]);

      const consoleErrors = [];
      page.on("console", (message) => {
        if (message.type() === "error") consoleErrors.push(message.text());
      });
      page.on("pageerror", (error) => consoleErrors.push(error.message));

      let responseStatus = null;

      try {
        const response = await page.goto(`${baseUrl}${route.path}`, {
          waitUntil: "domcontentloaded",
          timeout: 30_000,
        });

        responseStatus = response?.status() ?? null;
        await new Promise((resolve) => setTimeout(resolve, 1_200));
      } catch (error) {
        consoleErrors.push(error instanceof Error ? error.message : String(error));
      }

      const audit = await page.evaluate(() => {
        const visible = (element) => {
          const style = window.getComputedStyle(element);
          const rect = element.getBoundingClientRect();

          return (
            style.visibility !== "hidden" &&
            style.display !== "none" &&
            rect.width > 0 &&
            rect.height > 0
          );
        };

        const controls = Array.from(
          document.querySelectorAll("button, input, select, textarea, [role='button']"),
        ).filter(visible);

        const smallControls = controls
          .map((element) => {
            const rect = element.getBoundingClientRect();

            return {
              label:
                element.getAttribute("aria-label") ||
                element.getAttribute("title") ||
                element.textContent?.trim().replace(/\s+/g, " ").slice(0, 80) ||
                element.tagName.toLowerCase(),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            };
          })
          .filter(({ width, height }) => width < 36 || height < 36);

        const unlabeledButtons = Array.from(document.querySelectorAll("button"))
          .filter(visible)
          .filter(
            (button) =>
              !button.getAttribute("aria-label") &&
              !button.getAttribute("aria-labelledby") &&
              !button.getAttribute("title") &&
              !button.textContent?.trim(),
          ).length;

        const ids = Array.from(document.querySelectorAll("[id]"))
          .map((element) => element.id)
          .filter(Boolean);

        const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);

        return {
          title: document.title,
          finalPath: `${location.pathname}${location.search}`,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          horizontalOverflow:
            document.documentElement.scrollWidth > window.innerWidth + 1,
          headingOutline: Array.from(
            document.querySelectorAll("h1, h2, h3, h4, h5, h6"),
          )
            .filter(visible)
            .slice(0, 40)
            .map((heading) => ({
              level: Number(heading.tagName.slice(1)),
              text: heading.textContent?.trim().replace(/\s+/g, " ").slice(0, 120),
            })),
          imageCount: document.querySelectorAll("img").length,
          imagesMissingAlt: Array.from(document.querySelectorAll("img")).filter(
            (image) => !image.hasAttribute("alt"),
          ).length,
          unlabeledButtons,
          smallControlCount: smallControls.length,
          smallControls: smallControls.slice(0, 30),
          duplicateIds: [...new Set(duplicateIds)],
          landmarks: {
            header: document.querySelectorAll("header").length,
            main: document.querySelectorAll("main").length,
            nav: document.querySelectorAll("nav").length,
            footer: document.querySelectorAll("footer").length,
          },
        };
      });

      const fileStem = `${route.name}-${viewport.name}`;
      await page.screenshot({
        path: path.join(outputRoot, `${fileStem}.png`),
        fullPage: false,
      });

      results.push({
        phase,
        route: route.path,
        viewport,
        responseStatus,
        consoleErrors: [...new Set(consoleErrors)].slice(0, 20),
        ...audit,
      });

      await page.close();
    }
  }
} finally {
  await browser.close();
}

await fs.writeFile(
  path.join(outputRoot, "audit.json"),
  `${JSON.stringify(results, null, 2)}\n`,
);

const summary = results.map((result) => ({
  route: result.route,
  viewport: result.viewport.name,
  status: result.responseStatus,
  finalPath: result.finalPath,
  overflow: result.horizontalOverflow,
  unlabeledButtons: result.unlabeledButtons,
  smallControls: result.smallControlCount,
  consoleErrors: result.consoleErrors.length,
}));

console.table(summary);
