import assert from "node:assert/strict";
import test from "node:test";
import type { Restaurant } from "@/lib/api";
import {
  CSV_CONTACT_COLUMNS,
  CSV_EXPORT_COLUMNS,
  SERVER_EXPORT_MAX_IDS,
  buildLeadsCsv,
  countCsvRecords,
  csvExportSearch,
  csvExportFilename,
  csvExportVertical,
  escapeCsvField,
  leadToCsvRow,
  neutralizeCsvFormula,
  parseCsvExportSearch,
  rowsToCsv,
} from "@/lib/csv-export";

const FOOD_LEAD: Restaurant = {
  id: "f7e90bd9-c4ca-4cad-8a20-a409382ceb83",
  lead_kind: "food",
  restaurant_name: "Wild Roots Kitchen",
  business_entity_name: "Wild Roots LLC",
  operational_status: "pre_open",
  estimated_opening_start: "2099-02-01",
  estimated_opening_end: "2099-04-30",
  opening_estimate_method: "permit_based",
  concept_type: "Fast Casual",
  address: "123 Main St, Oakland, CA, 94612",
  city: "Oakland",
  state: "CA",
  zip_code: "94612",
  people: [
    {
      name: "Maria Garcia",
      role: "owner",
      sources: ["business_license"],
      source_url: "https://state.example/license/1",
    },
  ],
  phone_numbers: [
    { number: "4155551212", contact_type: "business", source: "google_maps" },
    { number: "4155550000", is_outreach_contact: false },
  ],
  emails: [{ address: "hello@wildroots.example", contact_type: "business" }],
  lead_analysis_json: {
    establishment_type: "restaurant",
    establishment_type_label: "Restaurant",
    scale_scope: "",
    scale_scope_label: "",
    development_stage: "",
    investment_level: "",
    alcohol_program: "",
    alcohol_detail: null,
    prior_location_use: "",
    operator_experience: "",
    web_presence: "",
    entitlement_cases: [],
    notable_flags: [],
    brief: "A fast casual bowl shop, \"Wild Roots\", is building out the former bank.",
  },
  evidence: {
    press: [{ url: "https://news.example/wild-roots-opening", title: "Opening soon" }],
    permits: { items: [{ source_url: "https://permits.example/record/42" }] },
    bulk: { url: "https://data.example/api/views/abcd-1234/rows.json" },
  },
  created_at: "2026-11-01T10:00:00Z",
  updated_at: "2026-12-01T12:30:00Z",
};

const RETAIL_LEAD: Restaurant = {
  id: "r-555",
  lead_kind: "retail",
  source_table: "retail_leads_prod",
  restaurant_name: "=HYPERLINK(\"http://evil.example\",\"click\")",
  restaurant_type: "Boutique",
  city: "Denver",
  state: "CO",
  zip_code: "80202",
  operational_status: "opening_soon",
};

function parseCsv(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];

    if (quoted) {
      if (char === '"' && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\r" && csv[i + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else {
      field += char;
    }
  }

  return rows;
}

test("RFC 4180 quoting: commas, quotes, and line breaks round-trip", () => {
  assert.equal(escapeCsvField("plain"), "plain");
  assert.equal(escapeCsvField("a,b"), '"a,b"');
  assert.equal(escapeCsvField('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvField("line1\nline2"), '"line1\nline2"');
  assert.equal(escapeCsvField(""), "");

  const csv = rowsToCsv([{ ...leadToCsvRow(FOOD_LEAD, { includeContacts: false }), name: 'Tom\'s "Diner", Inc.\r\nNorth' }]);

  assert.ok(csv.endsWith("\r\n"));
  const parsed = parseCsv(csv);
  assert.equal(parsed.length, 2);
  assert.deepEqual(parsed[0], [...CSV_EXPORT_COLUMNS]);
  assert.equal(parsed[1].length, CSV_EXPORT_COLUMNS.length);
  assert.equal(parsed[1][CSV_EXPORT_COLUMNS.indexOf("name")], 'Tom\'s "Diner", Inc.\r\nNorth');
  assert.equal(countCsvRecords(csv), 1);
});

test("formula injection: every trigger character gets a leading apostrophe", () => {
  for (const value of ["=1+1", "+15555550100", "-2", "@SUM(A1)", "\tcmd", "\rcmd"]) {
    assert.equal(neutralizeCsvFormula(value), `'${value}`);
  }

  assert.equal(neutralizeCsvFormula("Main St"), "Main St");
  assert.equal(neutralizeCsvFormula("a=b"), "a=b");
  // Neutralize before quoting, so the apostrophe sits inside the quotes.
  assert.equal(escapeCsvField('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  assert.equal(escapeCsvField("\rcmd"), "\"'\rcmd\"");

  const parsed = parseCsv(buildLeadsCsv([RETAIL_LEAD], { includeContacts: true }));
  const name = parsed[1][CSV_EXPORT_COLUMNS.indexOf("name")];
  assert.equal(name, "'=HYPERLINK(\"http://evil.example\",\"click\")");
});

test("food lead row: Toast/CRM columns are filled from the list row", () => {
  const row = leadToCsvRow(FOOD_LEAD, { includeContacts: true, origin: "https://app.example.test" });

  assert.deepEqual(Object.keys(row), [...CSV_EXPORT_COLUMNS]);
  assert.equal(row.lead_id, "f7e90bd9-c4ca-4cad-8a20-a409382ceb83");
  assert.equal(row.vertical, "food");
  assert.equal(row.name, "Wild Roots Kitchen");
  assert.equal(row.business_entity_name, "Wild Roots LLC");
  assert.equal(row.operational_status, "pre_open");
  assert.equal(row.opening_window, "2099-02-01 to 2099-04-30");
  assert.equal(row.concept, "Fast Casual");
  assert.equal(row.address, "123 Main St");
  assert.equal(row.city, "Oakland");
  assert.equal(row.state, "CA");
  assert.equal(row.zip_code, "94612");
  assert.equal(row.owner_names, "Maria Garcia");
  // The held number (is_outreach_contact: false) is not exported.
  assert.equal(row.phone_numbers, "4155551212");
  assert.equal(row.emails, "hello@wildroots.example");
  assert.match(row.brief, /^A fast casual bowl shop/);
  // Bulk JSON feeds are not customer links.
  assert.equal(
    row.evidence_urls,
    "https://news.example/wild-roots-opening; https://permits.example/record/42",
  );
  assert.equal(
    row.openingsignal_url,
    "https://app.example.test/restaurantmap?id=f7e90bd9-c4ca-4cad-8a20-a409382ceb83",
  );
  assert.equal(row.created_at, "2026-11-01T10:00:00Z");
  assert.equal(row.updated_at, "2026-12-01T12:30:00Z");
});

test("retail lead row and missing fields export as blank cells, never 'undefined'", () => {
  const row = leadToCsvRow(RETAIL_LEAD, { includeContacts: true });

  assert.equal(row.vertical, "retail");
  assert.equal(row.concept, "Boutique");
  assert.equal(row.openingsignal_url, "https://www.openingsignal.com/restaurantmap?id=r-555");

  for (const column of ["business_entity_name", "address", "owner_names", "phone_numbers", "emails", "brief", "evidence_urls", "created_at", "updated_at"] as const) {
    assert.equal(row[column], "", column);
  }

  const bare = leadToCsvRow({ id: 7 }, { includeContacts: true });

  for (const value of Object.values(bare)) {
    assert.doesNotMatch(value, /undefined|null|NaN|\[object/);
  }

  assert.equal(bare.lead_id, "7");
  assert.equal(bare.vertical, "food");
});

test("unpaid export masks every contact column; the rest of the row is unchanged", () => {
  const paid = leadToCsvRow(FOOD_LEAD, { includeContacts: true });
  const unpaid = leadToCsvRow(FOOD_LEAD, { includeContacts: false });

  for (const column of CSV_CONTACT_COLUMNS) {
    assert.notEqual(paid[column], "", column);
    assert.equal(unpaid[column], "", column);
  }

  for (const column of CSV_EXPORT_COLUMNS) {
    if (!CSV_CONTACT_COLUMNS.includes(column)) assert.equal(unpaid[column], paid[column], column);
  }

  const csv = buildLeadsCsv([FOOD_LEAD], { includeContacts: false });
  assert.doesNotMatch(csv, /4155551212|hello@wildroots|Maria Garcia/);
});

test("file has one row per lead in list order", () => {
  const parsed = parseCsv(buildLeadsCsv([RETAIL_LEAD, FOOD_LEAD], { includeContacts: false }));

  assert.equal(parsed.length, 3);
  assert.equal(parsed[1][0], "r-555");
  assert.equal(parsed[2][0], FOOD_LEAD.id);
  assert.equal(parseCsv(buildLeadsCsv([], { includeContacts: false })).length, 1);
});

test("filename and vertical follow the list toggle", () => {
  const date = new Date(2026, 11, 7, 23, 59);

  assert.equal(csvExportFilename("food", date), "openingsignal_food_2026-12-07.csv");
  assert.equal(csvExportFilename("retail", new Date(2027, 0, 3)), "openingsignal_retail_2027-01-03.csv");
  assert.equal(csvExportVertical(undefined), "food");
  assert.equal(csvExportVertical("retail"), "retail");
  assert.equal(csvExportVertical("all"), "all");
  assert.equal(csvExportVertical("anything"), "food");
});

test("server query: exact ids only, capped so the URL stays short", () => {
  const search = csvExportSearch({ vertical: "retail", leadIds: ["a-1", "b_2"] });

  assert.equal(search, "vertical=retail&lead_id=a-1&lead_id=b_2");
  assert.deepEqual(parseCsvExportSearch(new URLSearchParams(search ?? "")), {
    vertical: "retail",
    leadIds: ["a-1", "b_2"],
  });

  const tooMany = Array.from({ length: SERVER_EXPORT_MAX_IDS + 1 }, (_, i) => `id${i}`);

  assert.equal(csvExportSearch({ vertical: "food", leadIds: tooMany }), null);
  assert.equal(csvExportSearch({ vertical: "food", leadIds: [] }), null);
  assert.equal(csvExportSearch({ vertical: "food", leadIds: ["a&vertical=all"] }), null);
  assert.equal(parseCsvExportSearch(new URLSearchParams("vertical=evil&lead_id=a")), null);
  assert.equal(parseCsvExportSearch(new URLSearchParams("vertical=food")), null);
  assert.deepEqual(parseCsvExportSearch(new URLSearchParams("lead_id=a&lead_id=a")), {
    vertical: "food",
    leadIds: ["a"],
  });
});

test("record count ignores line breaks inside quoted cells", () => {
  assert.equal(countCsvRecords(""), 0);
  assert.equal(countCsvRecords("lead_id\r\n"), 0);
  assert.equal(countCsvRecords('lead_id,name\r\n1,"a\r\nb"\r\n2,c\r\n'), 2);
  assert.equal(countCsvRecords("lead_id\n1\n2"), 2);
});

test("a business registration day is not exported as the opening window", () => {
  const { estimated_opening_start: _start, estimated_opening_end: _end, ...lead } = FOOD_LEAD;
  const registered = { ...lead, location_start_date: "2025-08-07", start_date: "2025-08-07" };
  const options = { includeContacts: false, origin: "https://app.example.test" };
  assert.equal(leadToCsvRow(registered, options).opening_window, "");

  const estimate = {
    estimate_range_start: null,
    estimate_range_end: null,
    confidence: "high",
    primary_basis: "direct_source",
    reasoning: "",
    risk_factors: [],
    already_open: true,
    opening_date: "2026-11-20",
  };

  type OpenDayProof = { opening_date_kind?: string; opening_date_stated?: boolean };

  const exported = (kind: OpenDayProof) => leadToCsvRow(
    { ...registered, operational_status: "newly_operational", opening_estimate_json: { ...estimate, ...kind } }, options
  ).opening_window;

  // An open lead exports the day its card shows, or nothing.
  assert.equal(exported({ opening_date_kind: "stated_opening", opening_date_stated: true }), "2026-11-20");
  assert.equal(exported({ opening_date_kind: "first_review" }), "by 2026-11");
  assert.equal(exported({ opening_date_kind: "stated_opening" }), "");
  assert.equal(exported({ opening_date_kind: "inspection" }), "");
  assert.equal(exported({}), "");
});

test("a window of one whole year exports as the year", () => {
  for (const [start, end] of [["2099-01", "2099-12"], ["2099-01-01", "2099-12-31"]] as const) {
    const lead = { ...FOOD_LEAD, estimated_opening_start: start, estimated_opening_end: end };

    assert.equal(leadToCsvRow(lead, { includeContacts: true, origin: "https://app.example.test" }).opening_window, "2099");
  }
});

test("a pre-open lead exports only a window that its card shows", () => {
  const windowOf = (fields: Partial<Restaurant>) => leadToCsvRow({ ...FOOD_LEAD, ...fields }, { includeContacts: false }).opening_window;

  assert.equal(windowOf({ estimated_opening_start: "2026-03-01", estimated_opening_end: "2026-05-31" }), "");
  assert.equal(windowOf({ opening_estimate_method: "review_based" }), "");
  assert.equal(windowOf({}), "2099-02-01 to 2099-04-30");
});
