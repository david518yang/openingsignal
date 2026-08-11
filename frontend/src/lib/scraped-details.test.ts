import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { scrapedDetailRows } from "@/lib/scraped-details";
import { unwrapRecordEnvelope } from "@/lib/evidence-envelope";

/** Verbatim `restaurant_evidence_prod` payloads, read 2026-08-11. */
const LOVESTORY_ABC = {
  dba_name: "LOVESTORY",
  lic_or_app: "APP",
  file_number: "00674164",
  premise_zip: "92101",
  type_status: "PEND",
  license_type: "47",
  premise_city: "SAN DIEGO",
  primary_name: "SAN DIEGO BEVERAGE MANAGEMENT LLC",
  discovered_via: "abc_daily_export_csv",
  premise_county: "SAN DIEGO",
  premise_address: "743 5TH AVE",
  license_type_label: "On-Sale General restaurant (Type 47)",
};

function labels(rows: ReturnType<typeof scrapedDetailRows>): string[] {
  return rows.map((row) => row.key);
}

describe("scrapedDetailRows", () => {
  it("returns the fields the card did not print", () => {
    const rows = scrapedDetailRows(LOVESTORY_ABC, [], [
      "00674164",
      "On-Sale General restaurant (Type 47)",
      "SAN DIEGO BEVERAGE MANAGEMENT LLC",
    ]);
    assert.deepEqual(labels(rows), [
      "dba_name",
      "lic_or_app",
      "premise_zip",
      "type_status",
      "license_type",
      "premise_city",
      "premise_address",
    ]);
  });

  it("suppresses a value the card already printed, under any key name", () => {
    const rows = scrapedDetailRows(LOVESTORY_ABC, [], ["00674164"]);
    assert.equal(labels(rows).includes("file_number"), false);
  });

  it("suppresses fetch bookkeeping", () => {
    const rows = scrapedDetailRows(LOVESTORY_ABC);
    assert.equal(labels(rows).includes("discovered_via"), false);
    assert.equal(
      labels(scrapedDetailRows({ _method: "x", collected_at: "2026-01-01" })).length,
      0
    );
  });

  it("collapses the same fact stored under two spellings", () => {
    // premise_city and premise_county are both "SAN DIEGO".
    const rows = scrapedDetailRows(LOVESTORY_ABC);
    const cityish = labels(rows).filter((key) => key.startsWith("premise_c"));
    assert.deepEqual(cityish, ["premise_city"]);
  });

  it("honours an explicit key suppression list", () => {
    const rows = scrapedDetailRows(LOVESTORY_ABC, ["dba_name", "premise_zip"]);
    assert.equal(labels(rows).includes("dba_name"), false);
    assert.equal(labels(rows).includes("premise_zip"), false);
  });

  it("reads through a record envelope once it is unwrapped", () => {
    const flat = unwrapRecordEnvelope({
      found: true,
      record: { application_id: "NA-0340-26-120382", city: "New York" },
      opening_signal: "NYS SLA application received 2026-07-17",
      quality_gate: { pipeline: "new_york_city_preopen_sources_v1" },
    });
    const keys = labels(scrapedDetailRows(flat, [], ["NA-0340-26-120382"]));
    assert.deepEqual(keys, ["opening_signal", "city"]);
    // `found` and `quality_gate` are plumbing, not facts about the business.
    assert.equal(keys.includes("quality_gate"), false);
    assert.equal(keys.includes("found"), false);
  });

  it("formats scalars the way a reader expects", () => {
    const rows = scrapedDetailRows({
      valuation: 1250000,
      has_alcohol: true,
      issued: "2026-07-17T13:12:00.000",
      tags: ["a", "b"],
    });
    const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    assert.equal(byKey.valuation, "1,250,000");
    assert.equal(byKey.has_alcohol, "Yes");
    assert.equal(byKey.issued, "Jul 17, 2026");
    assert.equal(byKey.tags, "a, b");
  });

  it("marks an http value as a link", () => {
    const [row] = scrapedDetailRows({ detail_url: "https://example.gov/rec/1" });
    assert.equal(row.url, "https://example.gov/rec/1");
  });

  it("drops empty and placeholder values rather than printing a blank row", () => {
    const rows = scrapedDetailRows({
      a: "",
      b: "   ",
      c: null,
      d: undefined,
      e: "none",
      f: "real value",
    });
    assert.deepEqual(labels(rows), ["f"]);
  });

  it("returns nothing for a non-record", () => {
    assert.deepEqual(scrapedDetailRows(null), []);
    assert.deepEqual(scrapedDetailRows("text"), []);
    assert.deepEqual(scrapedDetailRows([1, 2]), []);
  });
});
