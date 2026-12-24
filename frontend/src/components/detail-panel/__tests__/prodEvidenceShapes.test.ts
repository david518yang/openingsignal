/**
 * End-to-end shape coverage against REAL production payloads.
 *
 * `prodEvidenceShapes.fixture.json` holds one real `restaurant_evidence_prod`
 * payload per (base source, envelope family), sampled from 12,000 rows on
 * 2026-08-17 — 154 distinct shapes across 120 flat families plus `results`,
 * `record`, `licenses`, `pages`, `license_rows`, `account`, `permits`, `rows`,
 * `latest_inspection` and `business`.
 *
 * The question this answers is not "does the code run" but "would a reader see
 * anything". A payload renders when at least one alias group resolves to a
 * value, which is the same condition `normalizeBucketedRecord` gates its card
 * on before returning null.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import {
  aliasesForBucket,
  bucketForRecord,
  collectBucketRecords,
  isNonDisplaySource,
  lookupAliasRaw,
  lowercaseFieldIndex,
} from "@/components/detail-panel/evidenceSourceBuckets";
import { healthRowFacts } from "@/components/detail-panel/healthRowFacts";

const here = dirname(fileURLToPath(import.meta.url));

type Fixture = { source: string; envelopes: string[]; payload: Record<string, unknown> };

const FIXTURES: Fixture[] = JSON.parse(
  readFileSync(join(here, "prodEvidenceShapes.fixture.json"), "utf8")
);

/** Every alias group a bucketed card reads. */
function resolvedFields(source: string, payload: Record<string, unknown>): string[] {
  const found: string[] = [];

  for (const record of collectBucketRecords(payload)) {
    const bucket = bucketForRecord(source, null);
    const aliases = aliasesForBucket(bucket);
    const index = lowercaseFieldIndex(record);

    for (const [name, keys] of Object.entries({
      headline: aliases.headline,
      identifier: aliases.identifier,
      status: aliases.status,
      date: aliases.date,
      description: aliases.description,
      actor: aliases.actor,
      phone: aliases.phone,
      kind: aliases.kind,
      valuation: aliases.valuation,
    })) {
      const value = lookupAliasRaw(index, keys as string[]);

      if (value !== undefined && value !== null && String(value).trim() !== "") {
        if (!found.includes(name)) found.push(name);
      }
    }

    // `normalizeBucketedRecord` also keeps a record on a chip, an address or a
    // link alone — a status IS a fact even with no headline. Mirror that here,
    // or the check reports gaps the renderer does not have. `delivery_menu`
    // draws an "Ordering live" chip off `menu_live` and nothing else.
    for (const chip of ["permit_type", "license_type", "business_type", "record_type"]) {
      if (record[chip] && !found.includes("chip")) found.push("chip");
    }

    if ((record.menu_live === true || record.has_alcohol === true) && !found.includes("chip")) {
      found.push("chip");
    }

    for (const addr of ["address", "facility_address", "street_address", "site_location", "formatted_address"]) {
      if (record[addr] && !found.includes("address")) found.push("address");
    }

    for (const link of ["url", "source_url", "detail_url", "permit_url", "profile_url", "link"]) {
      if (record[link] && !found.includes("link")) found.push("link");
    }
  }

  return found;
}

describe("production evidence shapes render", () => {
  it("covers every sampled shape family", () => {
    assert.ok(FIXTURES.length >= 150, `expected the full sample, got ${FIXTURES.length}`);
  });

  // Keys a hand-written card owns outright; the bucketed path never runs for
  // them, so a bucketed miss is not a rendering gap.
  const EDITORIAL = new Set([
    "opening_analysis", "manual_audit", "instagram_analysis",
    "instagram_community_feed", "web_presence",
  ]);

  it("every NESTED shape resolves at least one field", () => {
    // This is what the envelope change is responsible for. A payload that
    // hides its content in an envelope must still reach the card.
    const blank: string[] = [];

    for (const fixture of FIXTURES) {
      if (!fixture.envelopes.length) continue;

      if (EDITORIAL.has(fixture.source) || isNonDisplaySource(fixture.source)) continue;

      if (fixture.payload.found === false) continue;

      if (resolvedFields(fixture.source, fixture.payload).length === 0) {
        blank.push(`${fixture.source} [${fixture.envelopes.join("+")}]`);
      }
    }

    assert.deepEqual(blank, [], `nested shapes rendering empty:\n  ${blank.join("\n  ")}`);
  });

  it("reports flat shapes that resolve nothing", () => {
    // Not an assertion of zero. Some are negative probes or pipeline telemetry
    // that SHOULD draw no card, and some are owned by a hand-written branch
    // that already drew. Recorded so the number cannot drift up unnoticed.
    const blank = FIXTURES.flatMap((f) =>
      !f.envelopes.length &&
      !EDITORIAL.has(f.source) &&
      !isNonDisplaySource(f.source) &&
      f.payload.found !== false &&
      resolvedFields(f.source, f.payload).length === 0
        ? [f.source]
        : [],
    );

    assert.ok(
      blank.length <= 9,
      `flat shapes resolving nothing rose to ${blank.length}:\n  ${blank.join("\n  ")}`
    );
  });

  it("unwraps object envelopes — Santa Clara County health inspection", () => {
    // The shape that prompted this: NOTHING a card reads sits at the top
    // level. Name/address/phone are in `business`, date/type/result are in
    // `latest_inspection`. Before unwrapping, the card drew one line.
    const scc = {
      found: true,
      opening_signal: "Santa Clara County food facility inspection",
      source_portal: "scc_food_facility_inspections",
      business: {
        name: "HACIENDA PARRILLA BAR",
        address: "1820 ALUM ROCK AV",
        city: "SAN JOSE",
        phone_number: "+14089371196",
        business_id: "PR0305310",
      },
      latest_inspection: {
        date: "20260814",
        type: "FOLLOW-UP INSPECTION",
        result: "R",
        source_event_date: "2026-08-14",
      },
    };

    const [record] = collectBucketRecords(scc);
    assert.equal(record.name, "HACIENDA PARRILLA BAR");
    assert.equal(record.phone_number, "+14089371196");
    assert.equal(record.source_event_date, "2026-08-14");
    assert.equal(record.result, "R");
    // The envelopes themselves are gone, so no alias can resolve to an object.
    assert.equal(record.business, undefined);
    assert.equal(record.latest_inspection, undefined);

    const fields = resolvedFields("health_inspection", scc);

    for (const expected of ["headline", "status", "date", "phone"]) {
      assert.ok(fields.includes(expected), `expected ${expected}, got ${fields.join(",")}`);
    }

    assert.equal(healthRowFacts(record), "Follow-up inspection on Aug 14, 2026");
  });

  it("reads ABC licences out of `licenses`, not just `license_rows`", () => {
    const abc = {
      found: true,
      licenses: [
        {
          license_number: "667910",
          business_name: "SOCIAL THYME",
          status: "active",
          status_detail: "issued and held under Rule 64(b) — premises under construction",
          issue_date: "2026-05-26",
        },
      ],
    };

    const [record] = collectBucketRecords(abc);
    assert.equal(record.license_number, "667910");
    assert.equal(record.business_name, "SOCIAL THYME");
    const fields = resolvedFields("abc_licenses", abc);
    assert.ok(fields.includes("identifier"));
    assert.ok(fields.includes("headline"));
  });

  it("keeps the child's value when parent and envelope disagree", () => {
    const [record] = collectBucketRecords({
      status: "envelope-parent",
      record: { status: "envelope-child" },
    });

    assert.equal(record.status, "envelope-child");
  });
});
