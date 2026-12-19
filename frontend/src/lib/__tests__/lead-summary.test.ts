import { test, describe } from "node:test";
import assert from "node:assert/strict";

import type { LeadAnalysisJson, OpeningEstimateJson, Restaurant } from "@/lib/api";
import { buildEvidenceBackedSummary, buildSummary, getEvidenceSignals } from "@/lib/lead-summary";

function lead(overrides: Partial<Restaurant> = {}): Restaurant {
  return {
    id: "test-lead",
    restaurant_name: "Test Kitchen",
    city: "San Jose",
    ...overrides,
  };
}

/** An ABC-style `DD-Mon-YYYY` date `daysAgo` days before today. */
function abcDate(daysAgo: number): string {
  const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const month = date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

  return `${String(date.getUTCDate()).padStart(2, "0")}-${month}-${date.getUTCFullYear()}`;
}

// Pending ABC copy needs a filing inside the last year, so fixtures stay recent.
const RECENT_ABC_DATE = abcDate(30);

function withBrief(brief: string, overrides: Partial<Restaurant> = {}): Restaurant {
  return lead({ lead_analysis_json: { brief } as LeadAnalysisJson, ...overrides });
}

function withReasoning(reasoning: string, overrides: Partial<Restaurant> = {}): Restaurant {
  return lead({
    opening_estimate_json: { reasoning } as OpeningEstimateJson,
    ...overrides,
  });
}

function summaryFor(restaurant: Restaurant, statusLabel = "Pre-open"): string {
  return buildSummary(restaurant, getEvidenceSignals(restaurant), statusLabel);
}

/** Pad well past the substantiality floor without changing meaning. */
function pad(text: string): string {
  let out = text;

  while (out.length < 260) out = `${out} ${text}`;

  return out;
}

/**
 * Verbatim strings measured in prod on 2026-07-28 across the 13 affected
 * Santa Clara leads. None of these may ever be returned by buildSummary,
 * from any field, at any length.
 */
const PROD_NEGATIVE_SAMPLES = [
  "No positive evidence confirms Joe & The Juice at this address. All evidence sections (SOS, business license, permits, health, web, job postings) return No data.",
  "No official filings, web presence, or any other evidence connect Iniburger to 2200 Eastridge Lp Fc2. Without a single positive signal, existence cannot be established.",
  "No concrete evidence of any kind was found for this lead.",
  "This could be a phantom concept or incorrect name/address.",
  "Given the above, this lead is assessed as non-viable.",
  "Unverified source record on record for Chicha San Chen at 1701 Lundy Avenue Ste 170, San Jose.",
];

const FORBIDDEN_FRAGMENTS = [
  "no positive evidence",
  "no concrete evidence",
  "no official filings",
  "without a single positive signal",
  "cannot be established",
  "non-viable",
  "phantom",
  "incorrect name/address",
  "unverified source record",
  "return no data",
];

function assertCustomerSafe(summary: string) {
  assert.ok(summary.trim().length > 0, "summary must never be empty");
  const lower = summary.toLowerCase();

  for (const fragment of FORBIDDEN_FRAGMENTS) {
    assert.ok(
      !lower.includes(fragment),
      `summary leaked forbidden fragment "${fragment}": ${summary}`
    );
  }
}

describe("buildSummary — negative text never reaches the customer", () => {
  for (const sample of PROD_NEGATIVE_SAMPLES) {
    test(`suppresses brief: ${sample.slice(0, 44)}…`, () => {
      const summary = summaryFor(withBrief(pad(sample)));
      assert.notEqual(summary, pad(sample));
      assertCustomerSafe(summary);
    });

    test(`suppresses reasoning: ${sample.slice(0, 44)}…`, () => {
      const summary = summaryFor(withReasoning(pad(sample)));
      assert.ok(!summary.includes(sample));
      assertCustomerSafe(summary);
    });
  }

  test("suppresses negative briefs even with rich evidence present", () => {
    const restaurant = withBrief(pad(PROD_NEGATIVE_SAMPLES[0]), {
      signal_abc_license: true,
      evidence: {
        abc_licenses: [
          {
            license_number: "123456",
            status: "PENDING",
            license_type_description: "On-Sale Beer & Wine",
            applied_date: RECENT_ABC_DATE,
          },
        ],
      },
    });

    const summary = summaryFor(restaurant);
    assertCustomerSafe(summary);
    assert.match(summary, /pending liquor application/);
  });
});

describe("buildSummary — opening_estimate_json.reasoning is never customer copy", () => {
  test("a clean, long reasoning paragraph is still not rendered", () => {
    const reasoning = pad(
      "The operator filed a tenant improvement permit in March and the buildout is progressing on schedule toward a summer opening."
    );

    const summary = summaryFor(withReasoning(reasoning));
    assert.notEqual(summary, reasoning);
    assert.ok(!summary.includes("buildout is progressing"));
    assertCustomerSafe(summary);
  });

  test("reasoning cannot win over an evidence-backed summary", () => {
    const restaurant = withReasoning(
      pad("Analyst notes on the estimate methodology and confidence banding."),
      {
        signal_business_license: true,
        evidence: { business_license: { issue_date: "2026-02-11" } },
      }
    );

    const summary = summaryFor(restaurant);
    assert.match(summary, /business license/);
    assertCustomerSafe(summary);
  });
});

describe("buildSummary — precedence", () => {
  const cleanBrief = pad(
    "Test Kitchen is a strong pre-open lead in San Jose with an issued tenant improvement permit covering a full commercial kitchen, plus a pending alcohol application. The operator runs two other locations, so this is an experienced buyer with a short evaluation cycle."
  );

  test("1. a substantial, clean brief is returned verbatim", () => {
    const summary = summaryFor(withBrief(cleanBrief));
    assert.equal(summary, cleanBrief);
  });

  test("1b. a clean brief carrying internal jargon is rejected", () => {
    const summary = summaryFor(withBrief(`${cleanBrief} FALSE KILL REVERSED on review.`));
    assert.ok(!summary.includes("FALSE KILL REVERSED"));
    assertCustomerSafe(summary);
  });

  test("2. falls through to the evidence-backed summary", () => {
    const restaurant = lead({
      signal_abc_license: true,
      evidence: {
        abc_licenses: [
          { license_number: "987654", status: "PENDING", applied_date: RECENT_ABC_DATE },
        ],
      },
    });

    assert.match(summaryFor(restaurant), /pending liquor application/);
  });

  test("3. falls through to a neutral line when there is nothing else", () => {
    const summary = summaryFor(lead({ restaurant_type: "cafe" }), "Pre-open");
    assert.equal(summary, "Pre-open cafe lead in San Jose.");
    assertCustomerSafe(summary);
  });

  test("never returns an empty string for a bare lead", () => {
    const summary = summaryFor(lead({ city: undefined, restaurant_name: undefined }), "Lead");
    assertCustomerSafe(summary);
  });

  test("a short but clean brief still reaches the customer", () => {
    // Regression: the old 220-char gate discarded 877 of 5,106 briefs on
    // display-eligible prod leads, including every deterministic single-filing
    // brief — the ones naming the permit, the record id and the filing date.
    const brief = "Coffee shop opening soon.";
    const summary = summaryFor(withBrief(brief));
    assert.ok(summary.startsWith(brief), `analyzer copy must lead: ${summary}`);
    assertCustomerSafe(summary);
  });

  test("a short brief is corroborated by, not replaced with, derived copy", () => {
    const brief = "Health plan check cleared for the kitchen build-out.";

    const summary = summaryFor(
      withBrief(brief, {
        signal_abc_license: true,
        evidence: {
          abc_licenses: [
            { license_number: "987654", status: "PENDING", applied_date: RECENT_ABC_DATE },
          ],
        },
      } as Partial<Restaurant>)
    );

    assert.ok(summary.startsWith(brief));
    assert.match(summary, /pending liquor application/);
  });

  test("a two-sentence brief under 140 chars is substantive on its own", () => {
    const brief = "Numb is a Sichuan concept on Valencia St. The build-out permit issued in June.";
    assert.ok(brief.length < 140);
    assert.equal(summaryFor(withBrief(brief)), brief);
  });
});

describe("buildSummary — the product never names itself", () => {
  // David, 2026-08-05: briefs read "… is an active OpeningSignal lead in …".
  // A card describes the restaurant; it never describes our pipeline.
  test("derived copy describes the lead, not OpeningSignal", () => {
    const summary = summaryFor(
      lead({
        signal_building_permit: true,
        signal_sos: true,
        evidence: { ca_sos: { entity_number: "C1234567" } },
      } as Partial<Restaurant>)
    );

    assert.ok(!/OpeningSignal/i.test(summary), `product name leaked: ${summary}`);
    assert.match(summary, /Permit and SOS mention it/);
  });

  test("no summary path can mention the product", () => {
    const cases: Restaurant[] = [
      lead(),
      lead({ restaurant_type: "cafe" }),
      lead({ signal_sos: true, evidence: { ca_sos: { entity_number: "C1" } } } as Partial<Restaurant>),
      withBrief("Short one."),
      withBrief(pad("A perfectly good write-up about a restaurant.")),
    ];

    for (const restaurant of cases) {
      assert.ok(!/OpeningSignal/i.test(summaryFor(restaurant)));
    }
  });
});

describe("buildEvidenceBackedSummary — facts only, no scoring", () => {
  test("usableSignals fallback does not contain scoring language", () => {
    const restaurant = lead({
      restaurant_name: "Smash'd Midwest Burgers",
      restaurant_type: "burger shop",
      city: "Beech Grove",
      signal_building_permit: true,
      signal_sos: true,
      evidence: { ca_sos: { entity_number: "C1234567" } },
    } as Partial<Restaurant>);

    const summary = buildEvidenceBackedSummary(
      restaurant,
      getEvidenceSignals(restaurant)
    );

    assert.ok(summary);
    assert.doesNotMatch(summary, /signal mix/i);
    assert.doesNotMatch(summary, /unqualified prospect/i);
    assert.doesNotMatch(summary, /justify a closer look/i);
    assert.doesNotMatch(summary, /OpeningSignal/i);
    assert.match(summary, /Smash'd Midwest Burgers is a burger shop in Beech Grove\./);
    assert.match(summary, /Permit and SOS mention it\./);
  });
});

describe("buildSummary — health plan check evidence", () => {
  const planCheck = (businessName: string) => ({
    evidence: {
      health_plan_check: {
        found: true,
        record: {
          business_name: businessName,
          record_id: "SR0883577",
          due_date: "2026-05-07T00:00:00.000",
          city: "SAN JOSE",
        },
      },
    },
  });

  test("a matching plan check produces real copy instead of a bare stub", () => {
    // Regression: 9 display-eligible leads in one territory rendered only
    // "Korean bakery chain lead in San Jose." while holding an approved county
    // plan check — the strongest pre-open signal we carry.
    const summary = summaryFor(
      lead({ restaurant_name: "Tous Les Jours", ...planCheck("E-TOUS LES JOURS TENANT IMPROVEMENT") })
    );

    assert.match(summary, /county health plan check/);
    assert.match(summary, /SR0883577/);
    assertCustomerSafe(summary);
  });

  test("a plan check for a different record is NOT used", () => {
    // Iniburger's address matched a "TANKLESS WATER HEATER" plan check. Using it
    // would describe a water heater as a restaurant.
    const summary = summaryFor(
      lead({ restaurant_name: "Iniburger", ...planCheck("TANKLESS WATER HEATER") })
    );

    assert.doesNotMatch(summary, /plan check/i);
    assertCustomerSafe(summary);
  });

  test("permit-form noise words alone do not count as a name match", () => {
    const summary = summaryFor(
      lead({ restaurant_name: "Cane Corner", ...planCheck("RTI TENANT IMPROVEMENT NEW RESTAURANT") })
    );

    assert.doesNotMatch(summary, /plan check/i);
  });
});

describe("establishment type sanitisation", () => {
  for (const label of [
    "Unknown - no evidence",
    "Unclear — no evidence of format",
    "N/A",
    "unspecified",
  ]) {
    test(`"${label}" never reaches the customer sentence`, () => {
      const summary = summaryFor(
        lead({
          lead_analysis_json: {
            establishment_type_label: label,
          } as LeadAnalysisJson,
        }),
        "Pre-open"
      );

      assert.doesNotMatch(summary, /unknown|unclear|no evidence|n\/a|unspecified/i);
      assertCustomerSafe(summary);
    });
  }

  test("a real concept label is preserved", () => {
    const summary = summaryFor(
      lead({
        lead_analysis_json: {
          establishment_type_label: "gelato shop",
        } as LeadAnalysisJson,
      }),
      "Pre-open"
    );

    assert.match(summary, /gelato shop/i);
  });
});

describe("buildSummary — a pending ABC filed over a year ago is not a near-term signal", () => {
  test("Lucky Angel Hotpot: PENDING since 2018 is not called a pending application", () => {
    // Type 41 #593345 has been PENDING since 26-APR-2018. The card dated the
    // sentence Apr 26, 2018 and called it a near-term opening signal.
    const summary = summaryFor(
      lead({
        restaurant_name: "Lucky Angel Hotpot",
        evidence: {
          abc_licenses: [
            {
              license_number: "593345",
              status: "PENDING",
              application_status_date: "26-APR-2018",
              status_date: "26-APR-2018",
            },
          ],
        },
      })
    );

    assert.doesNotMatch(summary, /2018/);
    assert.doesNotMatch(summary, /pending liquor application/);
    assertCustomerSafe(summary);
  });

  test("an export report date does not refresh a stale filing", () => {
    const summary = summaryFor(
      lead({
        evidence: {
          abc_licenses: [
            {
              license_number: "593345",
              status: "PENDING",
              application_status_date: "26-APR-2018",
              report_date: abcDate(5),
              abc_export_report_date: abcDate(5),
            },
          ],
        },
      })
    );

    assert.doesNotMatch(summary, /pending liquor application/);
  });

  test("one recent filing date keeps the row fresh", () => {
    const summary = summaryFor(
      lead({
        evidence: {
          abc_licenses: [
            {
              license_number: "593345",
              status: "PENDING",
              application_status_date: abcDate(20),
              status_date: "26-APR-2018",
            },
          ],
        },
      })
    );

    assert.match(summary, /pending liquor application/);
  });

  test("filed_date and file_date date the sentence", () => {
    for (const key of ["filed_date", "file_date"]) {
      const summary = summaryFor(
        lead({
          evidence: {
            abc_licenses: [{ license_number: "987654", status: "PENDING", [key]: abcDate(10) }],
          },
        })
      );

      assert.match(summary, /pending liquor application dated [A-Z][a-z]{2} \d{1,2}, \d{4}\./, key);
    }
  });

  test("a pending ABC with no dates stays a pending application", () => {
    const summary = summaryFor(
      lead({ evidence: { abc_licenses: [{ license_number: "987654", status: "PENDING" }] } })
    );

    assert.match(summary, /pending liquor application/);
  });
});

/**
 * The ABC signal must survive every way an agency numbers a pending
 * application. It previously required `license_number` or `file_number`, so a
 * NY SLA row — numbered `application_id` and never granted a licence number —
 * carried no ABC signal at all.
 */
describe("getEvidenceSignals — alcohol applications by every agency's numbering", () => {
  const cases: Array<[string, Record<string, unknown>]> = [
    ["granted CA ABC licence", { license_number: "660123", status: "ACTIVE" }],
    [
      "pending CA ABC application",
      { file_number: "00674164", lic_or_app: "APP", type_status: "PEND" },
    ],
    [
      "pending NY SLA application",
      { application_id: "NA-0240-26-113718", status: "IntakeComplete" },
    ],
  ];

  for (const [label, license] of cases) {
    test(`${label} raises the ABC signal`, () => {
      const signals = getEvidenceSignals(
        lead({ evidence: { abc_licenses: [license] } } as Partial<Restaurant>)
      );

      assert.ok(
        signals.includes("ABC"),
        `expected an ABC signal for the ${label}, got ${JSON.stringify(signals)}`
      );
    });
  }
});

describe("getEvidenceSignals — live TX/GA official sources", () => {
  test("tx_tabc_license and tx_tabc_pending raise ABC", () => {
    assert.ok(
      getEvidenceSignals(
        lead({ evidence: { tx_tabc_license: { permit_or_license_number: "MB1" } } })
      ).includes("ABC")
    );
    assert.ok(
      getEvidenceSignals(
        lead({ evidence: { tx_tabc_pending: { application_id: "APP-1" } } })
      ).includes("ABC")
    );
  });

  test("ga_healthspace_inspections, tx_sales_tax, and GA building portals raise signals", () => {
    const signals = getEvidenceSignals(
      lead({
        evidence: {
          ga_healthspace_inspections: { permit_number: "F-1" },
          tx_sales_tax: { taxpayer_number: "3208" },
          atlanta_accela: { record_number: "BLD-1" },
          dekalb_hansen_building_fs: { applicationNumber: "B-1" },
        },
      })
    );

    assert.ok(signals.includes("Health inspection"));
    assert.ok(signals.includes("Business license"));
    assert.ok(signals.includes("Permit"));
  });
});


test("permit tags and an analysis basis do not manufacture public permit proof", () => {
  const row = lead({ tags: ["permit_pending"], opening_estimate_json: { primary_basis: "permit-based" } as OpeningEstimateJson });
  assert.equal(getEvidenceSignals(row).includes("Permit"), false);
  assert.equal(getEvidenceSignals(lead({ signal_building_permit: "issued" })).includes("Permit"), true);
});

describe("buildSummary — retail leads", () => {
  const retail = (overrides: Partial<Restaurant> = {}): Restaurant =>
    lead({
      restaurant_name: "Atunus Furniture",
      city: "West Covina",
      address: "728 S Orange Ave",
      lead_kind: "retail",
      signal_web_presence: true,
      ...overrides,
    });

  test("never calls a retail lead food & beverage", () => {
    for (const row of [
      retail(),
      retail({ restaurant_type: "food_retail_unknown" }),
      retail({ restaurant_type: "restaurant" }),
    ]) {
      const summary = summaryFor(row);
      assert.doesNotMatch(summary, /food & beverage|restaurant/i, summary);
      assert.match(summary, /retail store/, summary);
    }
  });

  test("uses the retail category label", () => {
    const row = retail({
      lead_analysis_json: { retail_category: "home_furniture" } as unknown as LeadAnalysisJson,
    });

    assert.match(summaryFor(row), /^Atunus Furniture is a home & furniture store in West Covina\./);
  });

  test("an analyzer type label still wins", () => {
    const row = retail({
      lead_analysis_json: {
        retail_category: "home_furniture",
        establishment_type_label: "Furniture showroom",
      } as unknown as LeadAnalysisJson,
    });

    assert.match(summaryFor(row), /is a furniture showroom in West Covina/);
  });

  test("business_description stands in for an empty retail brief", () => {
    const description =
      "Furniture showroom in a former Sears building at Plaza West Covina. Lease signed May 2026 (CoStar); no opening date yet.";

    assert.equal(summaryFor(retail({ business_description: description })), description);
  });

  test("lead_analysis_json.brief still wins over business_description", () => {
    const brief = pad("Furniture showroom opening at Plaza West Covina.");

    const row = retail({
      business_description: "Old note.",
      lead_analysis_json: { brief } as LeadAnalysisJson,
    });

    assert.equal(summaryFor(row), brief);
  });

  test("food rows never show business_description (the SOS purpose)", () => {
    const row = lead({ business_description: "Any lawful purpose.", signal_web_presence: true });
    const summary = summaryFor(row);
    assert.doesNotMatch(summary, /lawful/);
    assert.match(summary, /food & beverage/);
  });
});
