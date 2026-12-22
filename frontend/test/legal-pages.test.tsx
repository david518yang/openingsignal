import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import PrivacyPolicyPage from "../src/app/privacy-policy/page";
import TermsPage from "../src/app/terms/page";
import sitemap from "../src/app/sitemap";

const source = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

test("the Terms of Service link opens the terms, not the privacy policy", () => {
  for (const path of ["components/login-form.tsx", "components/signup-form.tsx"]) {
    assert.match(source(path), /<Link href="\/terms">Terms of Service<\/Link>/, path);
  }

  assert.match(renderToStaticMarkup(<TermsPage />), /href="\/terms"/, "the footer links the terms");
});

test("the privacy policy says we sell leads and shows how to be removed", () => {
  const html = renderToStaticMarkup(<PrivacyPolicyPage />);

  assert.match(html, /We sell access to leads/);
  assert.match(html, /id="remove-me"/);
  assert.match(html, /mailto:support@openingsignal\.com\?subject=Remove%20my%20information/);
  assert.doesNotMatch(html, /do not collect any information from third parties|not disclosed, sold, or shared/i);
});

test("the terms say no refunds and promise none", () => {
  const html = renderToStaticMarkup(<TermsPage />);

  assert.match(html, /We do not offer refunds<\/strong> unless the law requires one/);
  assert.doesNotMatch(html, /we will refund/i);
});

test("both pages name the same company and are in the sitemap", async () => {
  for (const page of [<PrivacyPolicyPage key="privacy" />, <TermsPage key="terms" />]) {
    const html = renderToStaticMarkup(page);
    assert.match(html, /OpeningSignal, Inc\./);
    assert.doesNotMatch(html, /<address|write to/i, "no postal address");
    assert.doesNotMatch(html, /OpeningSignal,? LLC|OpeningSignal Inc/);
  }

  const urls = (await sitemap()).map((entry) => entry.url);
  assert.ok(urls.includes("https://www.openingsignal.com/terms"));
  assert.ok(urls.includes("https://www.openingsignal.com/privacy-policy"));
});
