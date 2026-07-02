const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const OUTPUT_DIR = path.join(__dirname, "../../artifacts/checkout-flow");
const BASE_URL = "http://localhost:3000";

const mockVerifyResponse = {
  checkout_session_id: "cs_test_demo",
  paid: true,
  active: true,
  tier: "max",
  billing_cycle: "monthly",
  customer_email: "client@example.com",
  customer_name: "Alex Client",
  claimed: false,
  claimed_by_user_id: null,
};

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function screenshotPage(page, name) {
  const filePath = path.join(OUTPUT_DIR, `${name}.png`);
  await page.screenshot({ path: filePath, fullPage: false });
  console.log(`Saved ${filePath}`);
  return filePath;
}

async function startDevServer() {
  const child = spawn("npm", ["run", "dev"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: "3000" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Dev server timeout")), 60000);
    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      if (text.includes("Ready") || text.includes("started server")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      if (text.includes("Ready") || text.includes("started server")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.on("error", reject);
  });

  await wait(1500);
  return child;
}

async function run() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const devServer = await startDevServer();

  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });

    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("/api/stripe/verify-checkout-session")) {
        request.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(mockVerifyResponse),
        });
        return;
      }
      request.continue();
    });

    await page.goto(
      `${BASE_URL}/checkout/activate?session_id=cs_test_demo`,
      { waitUntil: "networkidle0", timeout: 30000 }
    );
    await wait(1500);
    await screenshotPage(page, "01-checkout-activate");

    await page.goto(
      `${BASE_URL}/onboarding/survey?intent=paid&plan=max`,
      { waitUntil: "networkidle0", timeout: 30000 }
    );
    await wait(1500);
    await screenshotPage(page, "02-survey-step-1-company");

    await page.click('button[type="button"]:has-text("Continue")').catch(async () => {
      const buttons = await page.$$("button");
      for (const button of buttons) {
        const text = await page.evaluate((el) => el.textContent, button);
        if (text?.includes("Continue")) {
          await button.click();
          break;
        }
      }
    });
    await wait(800);
    await screenshotPage(page, "03-survey-step-2-territory");

    const continueButtons = await page.$$("button");
    for (const button of continueButtons) {
      const text = await page.evaluate((el) => el.textContent, button);
      if (text?.includes("Continue")) {
        await button.click();
        break;
      }
    }
    await wait(800);
    await screenshotPage(page, "04-survey-step-3-industry");

    await page.goto(`${BASE_URL}/welcome`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    await wait(1500);
    await screenshotPage(page, "05-welcome");
  } finally {
    await browser.close();
    devServer.kill("SIGTERM");
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
