import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);

test("CSP img-src allows Cloudflare R2 media.openingsignal.com", async () => {
  const nextConfig = require("../next.config.js");
  const headerRules = await nextConfig.headers();
  const rootRule = headerRules.find((rule) => rule.source === "/:path*");
  assert.ok(rootRule, "expected /:path* header rule");

  const cspHeader = rootRule.headers.find((h) => h.key === "Content-Security-Policy");
  assert.ok(cspHeader, "expected Content-Security-Policy header");

  const imgSrc = cspHeader.value
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("img-src "));

  assert.ok(imgSrc, "expected img-src directive");
  assert.match(imgSrc, /\bhttps:\/\/media\.openingsignal\.com\b/);
});
