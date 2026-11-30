/**
 * Read-only smoke test against a deployed OpeningSignal URL. Entry point: `scripts/e2e`.
 *
 * Never clicks save, export, billing, delete or invite, and submits no form but login.
 * Each check gets one retry. Exits non-zero with one line per failed check.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

const baseUrl = (process.env.E2E_BASE_URL ?? "").replace(/\/+$/, "");
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "";
const email = process.env.E2E_EMAIL ?? "";
const password = process.env.E2E_PASSWORD ?? "";
const artifactDir = process.env.E2E_ARTIFACT_DIR ?? "";
const chromiumExecutable = process.env.CHROMIUM_EXECUTABLE ?? "";

const PAGE_TIMEOUT_MS = 30_000;
const LEADS_TIMEOUT_MS = 60_000;
const SETTLE_MS = 1_500;

interface Attempt {
  context: BrowserContext;
  page: Page;
  pageErrors: string[];
  consoleLines: string[];
}

type CheckFn = (attempt: Attempt) => Promise<void>;

async function openAttempt(browser: Browser): Promise<Attempt> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ...(bypassSecret
      ? {
          extraHTTPHeaders: {
            "x-vercel-protection-bypass": bypassSecret,
            "x-vercel-set-bypass-cookie": "true",
          },
        }
      : {}),
  });

  context.setDefaultTimeout(PAGE_TIMEOUT_MS);
  const page = await context.newPage();
  const pageErrors: string[] = [];
  const consoleLines: string[] = [];
  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
    consoleLines.push(`[pageerror] ${error.message}`);
  });
  page.on("console", (message) => consoleLines.push(`[${message.type()}] ${message.text()}`));

  return { context, page, pageErrors, consoleLines };
}

async function goto(page: Page, route: string): Promise<void> {
  const response = await page.goto(`${baseUrl}${route}`, { waitUntil: "domcontentloaded" });
  const status = response?.status() ?? 0;

  if (!response || status >= 400) throw new Error(`GET ${route} returned HTTP ${status || "no response"}`);
}

/** Let late client errors surface, then fail on any uncaught page error. */
async function expectNoPageErrors(attempt: Attempt): Promise<void> {
  await attempt.page.waitForLoadState("load").catch(() => undefined);
  await attempt.page.waitForTimeout(SETTLE_MS);

  if (attempt.pageErrors.length > 0) {
    throw new Error(`uncaught page error: ${attempt.pageErrors[0].slice(0, 200)}`);
  }
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function saveArtifacts(name: string, attempt: Attempt): Promise<void> {
  if (!artifactDir) return;
  fs.mkdirSync(artifactDir, { recursive: true });
  const base = path.join(artifactDir, slug(name));
  await attempt.page.screenshot({ path: `${base}.png`, fullPage: true }).catch(() => undefined);
  fs.writeFileSync(`${base}.console.log`, `${attempt.page.url()}\n${attempt.consoleLines.join("\n")}\n`);
}

async function runCheck(browser: Browser, name: string, fn: CheckFn): Promise<string | null> {
  let lastError = "";

  for (let attemptNumber = 1; attemptNumber <= 2; attemptNumber++) {
    const attempt = await openAttempt(browser);

    try {
      await fn(attempt);
      console.log(`PASS ${name}${attemptNumber > 1 ? " (on retry)" : ""}`);
      await attempt.context.close();

      return null;
    } catch (error) {
      lastError = (error instanceof Error ? error.message : String(error)).split("\n")[0];

      if (attemptNumber === 2) await saveArtifacts(name, attempt);
      else console.log(`RETRY ${name}: ${lastError}`);
      await attempt.context.close();
    }
  }

  console.log(`FAIL ${name}: ${lastError}`);

  return `${name}: ${lastError}`;
}

const publicChecks: Array<[string, CheckFn]> = [
  ["migration signup and rejected Google recovery", async (attempt) => {
    await goto(attempt.page, "/migrate");
    await attempt.page.getByRole("button", { name: "Create account", exact: true }).waitFor({ state: "visible" });
    await goto(attempt.page, "/sign-in?error=oauth_signup_blocked");
    await attempt.page.waitForURL((url) => url.pathname === "/migrate");
    await attempt.page.getByRole("button", { name: "Sign up with Google", exact: true }).waitFor({ state: "visible" });
    await attempt.page.getByRole("button", { name: "Create account", exact: true }).waitFor({ state: "visible" });

    if (await attempt.page.getByText("Book a demo", { exact: true }).count()) {
      throw new Error("migration signup shows a demo gate");
    }

    await expectNoPageErrors(attempt);
  }],
  ["landing /", async (attempt) => {
    await goto(attempt.page, "/");
    await attempt.page.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" });
    await expectNoPageErrors(attempt);
  }],
  ["sign-in /sign-in", async (attempt) => {
    await goto(attempt.page, "/sign-in");
    await attempt.page.locator("#email").waitFor({ state: "visible" });
    await attempt.page.locator("#password").waitFor({ state: "visible" });
    await attempt.page.getByRole("button", { name: "Sign in", exact: true }).waitFor({ state: "visible" });

    if (await attempt.page.getByRole("link", { name: "Create a new login", exact: true }).count()) {
      throw new Error("ordinary sign-in exposes account creation");
    }

    await attempt.page.getByRole("link", { name: "Book a demo", exact: true }).waitFor({ state: "visible" });
    await expectNoPageErrors(attempt);
  }],
  ["pricing /pricing", async (attempt) => {
    await goto(attempt.page, "/pricing");
    await attempt.page.getByRole("heading", { level: 1 }).first().waitFor({ state: "visible" });
    await expectNoPageErrors(attempt);
  }],
];

async function signIn(page: Page): Promise<void> {
  await goto(page, "/sign-in");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  // The login form shows a role="alert" inside the form on a rejected sign-in.
  const alert = page.locator("form [role=alert]");

  const outcome = await Promise.race([
    page.waitForURL((url) => !url.pathname.startsWith("/sign-in"))
      .then(() => "signed-in" as const, () => "timeout" as const),
    alert.waitFor({ state: "visible" }).then(() => "rejected" as const, () => "timeout" as const),
  ]);

  if (outcome === "rejected") {
    throw new Error(`sign-in rejected: ${(await alert.innerText()).trim().slice(0, 120)}`);
  }

  if (outcome === "timeout") throw new Error("sign-in did not leave /sign-in");
}

const loggedInChecks: Array<[string, CheckFn]> = [
  ["logged-in /restaurantmap lead list and detail panel", async ({ page }) => {
    await signIn(page);
    await goto(page, "/restaurantmap");
    // RestaurantCardCompact renders in both the desktop and the (hidden) mobile list.
    const firstLead = page.getByTestId("lead-list-item").filter({ visible: true }).first();

    try {
      await firstLead.waitFor({ state: "visible", timeout: LEADS_TIMEOUT_MS });
    } catch {
      // RestaurantMapGuard redirects accounts without map access (pricing, onboarding, welcome).
      throw new Error(`no lead rendered in the list within ${LEADS_TIMEOUT_MS / 1000}s (at ${new URL(page.url()).pathname})`);
    }

    // Click the name, not the card centre: the card holds nested save/CRM buttons.
    const leadName = firstLead.locator("h3").first();
    const name = (await leadName.innerText()).trim();
    await leadName.click();
    const panel = page.getByTestId("lead-detail-panel");
    await panel.waitFor({ state: "visible" });
    await panel.getByRole("button", { name: "Close detail panel" }).waitFor({ state: "visible" });
    const heading = (await panel.locator("h2").first().innerText()).trim();

    if (name && heading !== name) throw new Error(`detail panel shows "${heading}", expected "${name}"`);
  }],
];

async function main(): Promise<number> {
  if (!baseUrl) {
    console.error("E2E_BASE_URL is required");

    return 2;
  }

  const browser = await chromium.launch({
    headless: true,
    ...(chromiumExecutable ? { executablePath: chromiumExecutable } : {}),
  });

  const failures: string[] = [];

  try {
    for (const [name, fn] of publicChecks) {
      const failure = await runCheck(browser, name, fn);

      if (failure) failures.push(failure);
    }

    if (!email || !password) {
      console.log("SKIP logged-in checks (no E2E_EMAIL)");
    } else {
      for (const [name, fn] of loggedInChecks) {
        const failure = await runCheck(browser, name, fn);

        if (failure) failures.push(failure);
      }
    }
  } finally {
    await browser.close();
  }

  if (failures.length > 0) {
    console.error(`\ne2e failed (${failures.length}):`);

    for (const failure of failures) console.error(`- ${failure}`);

    return 1;
  }

  console.log("\ne2e passed");

  return 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`e2e crashed: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
