import React from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEvidenceFeed } from "../src/components/detail-panel/EvidenceFeed";
import { attachEvidenceRecord } from "../src/lib/evidence-record";
import { bucketForSource, departmentLabelForSource, portalLabel } from "../src/components/detail-panel/evidenceSourceBuckets";
import { consolidationFixture } from "./fixtures/evidence-consolidation";
import type { Restaurant } from "../src/lib/api";

// Actual Colorado SOS payload shape, independently reviewed in production.
const coloradoFiling = {
  found: true, agency: "Secretary of State", status: "success",
  address: "2555 W Alamo Ave", entityid: "20251291175", entitytype: "DLLC",
  legal_name: "outlanes pinball lounge llc", entitystatus: "Good Standing",
  source_url: "https://data.colorado.gov/resource/4ykn-tg5h.json",
  source_portal: "co_sos", entityformdate: "2025-03-12",
  principal_city: "Littleton", principal_zip: "80120",
  permit_or_license_number: "20251291175",
};

test("canonical state filings keep their identity and issuing state", () => {
  assert.equal(bucketForSource("business_filings"), "business_entity");
  assert.equal(departmentLabelForSource("business_filings"), "Secretary of State filing");
  assert.equal(portalLabel("business_filings", coloradoFiling, coloradoFiling.source_url), "Colorado Secretary of State");
});

test("Colorado filing renders source, legal name, date and actual entity status without inventing owners", () => {
  const record = attachEvidenceRecord(coloradoFiling, {
    id: "481ba55f-2226-4183-9c7b-2c8f33014e8f", source: "business_filings",
    collected_at: "2026-09-16T23:28:45.450894+00:00",
  });

  const restaurant = { ...consolidationFixture, evidence: { business_filings: record } } as unknown as Restaurant;
  const cards = buildEvidenceFeed(restaurant);
  assert.equal(cards.filter((card) => card.type === "bucket:business_entity").length, 1);
  const html = cards.map((card) => renderToStaticMarkup(<>{card.render()}</>)).join("");

  for (const text of ["Secretary of State filing", "Colorado Secretary of State", "outlanes pinball lounge llc", "20251291175", "2555 W Alamo Ave", "2025", "Good Standing"]) {
    assert.ok(html.toLowerCase().includes(text.toLowerCase()), text);
  }

  // Preserve the existing public-link guard: a machine JSON endpoint is not
  // a usable filing page. The issuing agency and entity number remain shown.
  assert.ok(!html.includes(`href="${coloradoFiling.source_url}"`));
  assert.ok(!html.includes("California"));
  assert.ok(!html.includes("CA SOS"));
  assert.ok(!html.includes("Owner:"));
  assert.ok(!html.includes(">success<"));
});

test("a failed SOS lookup does not become a filing card", () => {
  const restaurant = { ...consolidationFixture, evidence: { business_filings: { ...coloradoFiling, found: false } } } as unknown as Restaurant;
  assert.equal(buildEvidenceFeed(restaurant).filter((card) => card.type === "bucket:business_entity").length, 0);
});

test("a recorded public Colorado entity detail page stays clickable", () => {
  // Captured official URL on the live Becker's filing, not constructed by UI.
  const url = "https://www.coloradosos.gov/biz/BusinessEntityDetail.do?masterFileId=20261344904";

  const record = { ...coloradoFiling, source_url: url, legal_name: "Becker's F&B LLC",
    entityid: "20261344904", permit_or_license_number: "20261344904", address: "3563 S Monaco Pkwy" };

  const restaurant = { ...consolidationFixture, evidence: { business_filings: record } } as unknown as Restaurant;
  const html = buildEvidenceFeed(restaurant).map((card) => renderToStaticMarkup(<>{card.render()}</>)).join("");
  assert.ok(html.includes(`href="${url}"`));
  assert.ok(html.includes("Colorado Secretary of State"));
  assert.ok(!html.includes("CA SOS"));
});

test("Colorado trade-name clickable header identifies the SOS rather than the legacy county stamp", () => {
  const url = "https://www.coloradosos.gov/biz/TradeNameSummary.do?masterFileId=20268112167";

  const record = {found: true, source_portal: "co_sos_html", catalog_key: "co_sos_trade_names",
    agency: "County Clerk (DBA)", source_url: url, trade_name: "Becker's",
    legal_name: "Beckers Denver LLC", mastertradenameid: "20268112167", effectivedate: "2026-09-02"};

  const restaurant = { ...consolidationFixture, evidence: {fbn_filing: record} } as unknown as Restaurant;
  const html = buildEvidenceFeed(restaurant).map((card) => renderToStaticMarkup(<>{card.render()}</>)).join("");
  assert.ok(html.includes("Colorado Trade Name Filing"));
  assert.ok(html.includes('aria-label="View on Colorado Secretary of State"'));
  assert.ok(html.includes(`href="${url}"`));
  assert.ok(!html.includes("County Clerk"));
});
