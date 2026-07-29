/**
 * Captures referral email + referrer UI screenshots for PR review.
 * Writes to /opt/cursor/artifacts/referral-screenshots and docs/pr-screenshots/referrals.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const { render } = require("@react-email/components");
const React = require("react");

const root = path.resolve(import.meta.dirname, "..");
const artifactDir = "/opt/cursor/artifacts/referral-screenshots";
const docsDir = path.resolve(root, "../docs/pr-screenshots/referrals");

async function loadReferralInvite() {
  // Compile the TSX email module through tsx register.
  const mod = await import(
    pathToFileURL(path.join(root, "src/emails/referral-invite.tsx")).href
  );
  return mod.default;
}

function referralsUiHtml() {
  const rows = [
    ["jane@acme.com", "Sent", "slate", "Jul 20, 2026"],
    ["sam@northside.io", "Opened", "amber", "Jul 21, 2026"],
    ["alex@kitchen.co", "Account created", "sky", "Jul 22, 2026"],
    ["priya@bevdist.com", "Free trial", "violet", "Jul 23, 2026"],
    ["chris@poslabs.com", "Active subscription", "emerald", "Jul 24, 2026 · 50% reward applied"],
  ];

  const colorMap = {
    slate: { bg: "#f8fafc", text: "#334155", ring: "#e2e8f0" },
    amber: { bg: "#fffbeb", text: "#b45309", ring: "#fde68a" },
    sky: { bg: "#f0f9ff", text: "#0369a1", ring: "#bae6fd" },
    violet: { bg: "#f5f3ff", text: "#6d28d9", ring: "#ddd6fe" },
    emerald: { bg: "#ecfdf5", text: "#047857", ring: "#a7f3d0" },
  };

  const list = rows
    .map(([email, label, color, meta]) => {
      const c = colorMap[color];
      return `
        <li style="display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-bottom:1px solid #e2e8f0;">
          <div style="min-width:0;">
            <p style="margin:0;font-size:14px;font-weight:600;color:#020617;">${email}</p>
            <p style="margin:4px 0 0;font-size:12px;color:#94a3b8;">${meta}</p>
          </div>
          <span style="display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;background:${c.bg};color:${c.text};box-shadow:inset 0 0 0 1px ${c.ring};white-space:nowrap;">
            ${label}
          </span>
        </li>`;
    })
    .join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>OpeningSignal Referrals</title>
  <style>
    body { margin:0; font-family: Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; background:#fff; color:#0f172a; }
    .wrap { max-width: 58rem; margin: 0 auto; padding: 56px 32px 80px; }
    h1 { text-align:center; font-size:30px; letter-spacing:-0.02em; margin:0; }
    .sub { text-align:center; max-width:42rem; margin:16px auto 0; color:#475569; line-height:1.7; font-size:16px; }
    .card { max-width:36rem; margin:40px auto 0; border:1px solid #e2e8f0; border-radius:8px; padding:24px; }
    .card h2 { text-align:center; font-size:18px; font-weight:500; margin:0; }
    .field { margin-top:20px; }
    label { display:block; font-size:12px; font-weight:500; color:#64748b; margin-bottom:6px; }
    .input-row { position:relative; height:48px; border:1px solid #e2e8f0; border-radius:8px; display:flex; align-items:center; }
    .input-row input { border:0; outline:0; width:100%; height:100%; padding:0 140px 0 12px; font-size:14px; border-radius:8px; }
    .send { position:absolute; right:6px; height:36px; border:0; border-radius:999px; background:#0f172a; color:#fff; padding:0 14px; font-size:14px; font-weight:500; }
    .list-wrap { max-width:36rem; margin:64px auto 0; border-top:1px solid #e2e8f0; padding-top:24px; }
    .list-head { display:flex; justify-content:space-between; align-items:center; }
    .list-head h2 { margin:0; font-size:16px; font-weight:500; }
    .hint { margin:8px 0 0; font-size:12px; color:#94a3b8; line-height:1.5; }
    ul { list-style:none; margin:12px 0 0; padding:0; border-top:1px solid #e2e8f0; border-bottom:1px solid #e2e8f0; }
    .nav { display:flex; justify-content:space-between; align-items:center; padding:16px 32px; border-bottom:1px solid #e2e8f0; }
    .brand { font-weight:700; letter-spacing:-0.02em; }
  </style>
</head>
<body>
  <div class="nav">
    <div class="brand">OpeningSignal</div>
    <div style="font-size:14px;color:#64748b;">Referrals</div>
  </div>
  <div class="wrap">
    <h1>Referrals</h1>
    <p class="sub">Invite someone who might find OpeningSignal useful. When they finish their free trial and become a paying subscriber, you get 50% off your next month.</p>
    <section class="card">
      <h2>Send invite</h2>
      <div class="field">
        <label>Work email</label>
        <div class="input-row">
          <input value="jordan@restaurantgroup.com" readonly />
          <button class="send">Send invite</button>
        </div>
      </div>
    </section>
    <section class="list-wrap">
      <div class="list-head">
        <h2>Sent invites</h2>
        <span style="font-size:12px;color:#94a3b8;">5 sent</span>
      </div>
      <p class="hint">Status updates as sent → opened → account created → free trial → active subscription.</p>
      <ul>${list}</ul>
    </section>
  </div>
</body>
</html>`;
}

function signupBannerHtml() {
  // Mirrors the real SignUpForm on /sign-up?ref=... (same UI, Sign in hidden).
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>https://www.openingsignal.com/sign-up?ref=...</title>
  <style>
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; background:#f4f1ea; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
    .shell { width:100%; max-width:28rem; padding:24px; }
    .url { margin:0 0 14px; text-align:center; font-size:12px; color:#64748b; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; word-break:break-all; }
    .banner { margin-bottom:16px; border:1px solid #e2e8f0; background:#f8fafc; color:#334155; border-radius:10px; padding:12px 16px; text-align:center; font-size:14px; }
    .card { background:#fffdf8; border:1px solid #e7e0d4; border-radius:12px; padding:24px; box-shadow:0 8px 24px rgba(24,33,28,.06); }
    h1 { margin:0; font-size:20px; font-weight:600; color:#17211c; text-align:center; letter-spacing:-0.015em; }
    .sub { margin:6px 0 0; color:#747b70; font-size:14px; text-align:center; }
    .google { margin-top:20px; width:100%; height:40px; border:1px solid #e7e0d4; border-radius:8px; background:#fff; display:flex; align-items:center; justify-content:center; gap:8px; font-size:14px; color:#17211c; }
    .g { width:16px; height:16px; border-radius:2px; background:conic-gradient(#ea4335 0 25%, #fbbc05 0 50%, #34a853 0 75%, #4285f4 0); }
    .divider { margin:18px 0; display:flex; align-items:center; gap:12px; color:#94a3b8; font-size:13px; }
    .divider:before, .divider:after { content:""; flex:1; height:1px; background:#e7e0d4; }
    label { display:block; font-size:14px; color:#17211c; margin:0 0 6px; font-weight:500; }
    input { width:100%; height:40px; border:1px solid #e7e0d4; border-radius:8px; padding:0 12px; margin-bottom:16px; box-sizing:border-box; background:#fff; }
    .primary { width:100%; height:40px; border:0; border-radius:8px; background:#059669; color:#fff; font-weight:600; font-size:14px; }
    .legal { margin-top:16px; text-align:center; font-size:12px; color:#94a3b8; line-height:1.5; }
  </style>
</head>
<body>
  <div class="shell">
    <div class="url">https://www.openingsignal.com/sign-up?ref=abcd1234abcd1234</div>
    <div class="banner">Referred by matt@openingsignal.com</div>
    <div class="card">
      <h1>Create an account</h1>
      <p class="sub">Start finding restaurant openings in your territory</p>
      <div class="google"><span class="g"></span> Sign up with Google</div>
      <div class="divider">Or continue with</div>
      <label>Email</label>
      <input placeholder="m@example.com" readonly />
      <label>Password</label>
      <input type="password" readonly />
      <button class="primary">Sign up</button>
    </div>
    <div class="legal">By continuing, you agree to our Terms of Service and Privacy Policy.</div>
  </div>
</body>
</html>`;
}

function flowDiagramHtml() {
  const steps = [
    ["1. Send", "Referrer emails an invite linking to /sign-up?ref=token"],
    ["2. Open", "Pixel/click on the default signup page marks the invite opened"],
    ["3. Account created", "Any email can sign up; page shows “Referred by ___”"],
    ["4. Free trial", "Normal onboarding + free trial (same as non-referred users)"],
    ["5. Active + reward", "When trial converts, referrer gets 50% off next month"],
  ];
  const cards = steps
    .map(
      ([title, body]) => `
      <div style="border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px;background:#fff;">
        <div style="font-size:13px;font-weight:700;color:#047857;margin-bottom:6px;">${title}</div>
        <div style="font-size:14px;color:#334155;line-height:1.5;">${body}</div>
      </div>`
    )
    .join("");

  return `<!doctype html>
<html><head><meta charset="utf-8" /><title>Referral flow</title>
<style>
  body{margin:0;font-family:Inter,ui-sans-serif,system-ui,sans-serif;background:#f8fafc;color:#0f172a;}
  .wrap{max-width:720px;margin:0 auto;padding:48px 24px;}
  h1{margin:0 0 8px;font-size:28px;}
  .sub{color:#64748b;margin:0 0 24px;line-height:1.6;}
  .grid{display:grid;gap:12px;}
</style></head>
<body><div class="wrap">
  <h1>Referral flow (referrer-only benefit)</h1>
  <p class="sub">The invited person keeps the normal free trial. Only the referrer receives the one-month 50% discount after the referred account becomes a paying subscriber.</p>
  <div class="grid">${cards}</div>
</div></body></html>`;
}

async function screenshotHtml(browser, html, outPath, opts = {}) {
  const page = await browser.newPage({
    viewport: opts.viewport || { width: 1200, height: 900 },
  });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.screenshot({
    path: outPath,
    fullPage: Boolean(opts.fullPage ?? true),
  });
  await page.close();
}

async function main() {
  await mkdir(artifactDir, { recursive: true });
  await mkdir(docsDir, { recursive: true });

  // Ensure TSX email can be imported.
  await import("tsx/esm");

  const ReferralInvite = await loadReferralInvite();
  const emailHtml = await render(
    React.createElement(ReferralInvite, {
      referrerEmail: "matt@openingsignal.com",
      referralUrl:
        "https://www.openingsignal.com/sign-up?ref=abcd1234abcd1234",
      openPixelUrl:
        "https://www.openingsignal.com/api/referrals/track?t=abcd1234abcd1234",
    })
  );

  const emailPage = `<!doctype html><html><head><meta charset="utf-8" />
    <title>Referral email</title>
    <style>body{margin:0;background:#e2e8f0;}</style>
    </head><body>${emailHtml}</body></html>`;

  await writeFile(path.join(artifactDir, "referral-email.html"), emailPage);
  await writeFile(path.join(docsDir, "referral-email.html"), emailPage);

  const uiHtml = referralsUiHtml();
  const signupHtml = signupBannerHtml();
  const flowHtml = flowDiagramHtml();

  await writeFile(path.join(artifactDir, "referrals-ui.html"), uiHtml);
  await writeFile(path.join(artifactDir, "signup-referred.html"), signupHtml);
  await writeFile(path.join(artifactDir, "referral-flow.html"), flowHtml);

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const shots = [
    ["01-referral-email.png", emailPage, { viewport: { width: 720, height: 900 } }],
    ["02-referrals-ui-send-and-status.png", uiHtml, { viewport: { width: 1280, height: 1100 } }],
    ["03-signup-with-attribution.png", signupHtml, { viewport: { width: 900, height: 700 } }],
    ["04-referral-flow-overview.png", flowHtml, { viewport: { width: 900, height: 900 } }],
  ];

  for (const [name, html, opts] of shots) {
    const artifactPath = path.join(artifactDir, name);
    const docsPath = path.join(docsDir, name);
    await screenshotHtml(browser, html, artifactPath, opts);
    await screenshotHtml(browser, html, docsPath, opts);
    console.log("wrote", artifactPath);
  }

  await browser.close();
  console.log("done");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
