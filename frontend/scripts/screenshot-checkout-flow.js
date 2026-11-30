const puppeteer = require("puppeteer");
const fs = require("fs");
const path = require("path");

const OUTPUT_DIR = path.join(__dirname, "../../artifacts/checkout-flow");
const BASE_URL = process.env.SCREENSHOT_BASE_URL || "http://localhost:3000";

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

async function clickContinue(page) {
  const buttons = await page.$$("button");

  for (const button of buttons) {
    const text = await page.evaluate((el) => el.textContent, button);

    if (text?.includes("Continue") && !text.includes("checkout")) {
      await button.click();

      return true;
    }
  }

  return false;
}

async function run() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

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

    await page.goto(`${BASE_URL}/checkout/activate?session_id=cs_test_demo`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    await wait(2000);
    await screenshotPage(page, "01-checkout-activate");

    await page.goto(`${BASE_URL}/onboarding/survey?intent=paid&plan=max`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    await wait(2000);
    await screenshotPage(page, "02-survey-step-1-company");

    await clickContinue(page);
    await wait(1000);
    await screenshotPage(page, "03-survey-step-2-territory");

    await clickContinue(page);
    await wait(1000);
    await screenshotPage(page, "04-survey-step-3-industry");

    await page.goto(`${BASE_URL}/welcome`, {
      waitUntil: "networkidle0",
      timeout: 30000,
    });
    await wait(2000);
    await screenshotPage(page, "05-welcome");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
