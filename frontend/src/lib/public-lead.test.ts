import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { isPublicEvidenceField, toPublicLead } from "./public-lead";

const SECRET = "internal words";

/** Internal fields of the kinds the backend writes today, and one it does not write yet. */
const INTERNAL = {
  lead_status_reason: SECRET,
  manual_edit: { actor: SECRET, note: SECRET },
  manual_audit: [{ reviewer: SECRET }],
  qa_notes: SECRET,
  _internal_notes: { analysis_input: SECRET },
  llm_model: SECRET,
  run_id: SECRET,
  search_queries: [SECRET],
  a_field_written_next_month: { deep: [{ value: SECRET }] },
};

const leadOf = (lead_kind: string) => ({
  ...INTERNAL,
  id: "1",
  lead_kind,
  restaurant_name: "Corner Place",
  zip_code: "90001",
  tags: ["cuisine:thai", `batch:${SECRET}`, `edited_by_${SECRET}`],
  opening_estimate_json: {
    ...INTERNAL,
    lead_status: "pre_open",
    opening_date: "2027-03-01",
    opening_date_kind: "stated_opening",
    opening_date_source: SECRET,
    opening_window: { ...INTERNAL, estimate_range_start: "2027-03-01" },
    primary_basis: "some_tool:batch_7",
  },
  lead_analysis_json: {
    ...INTERNAL,
    brief: "A new cafe.",
    concept: { ...INTERNAL, cuisine: "thai" },
    operator_profile: { ...INTERNAL, operator_scale: "independent" },
  },
  address_details: { ...INTERNAL, zoning: { ...INTERNAL, classification: "C-2" } },
  people: [{ ...INTERNAL, name: "Ana Example", source: "lead_ops:batch_7" }],
  evidence: {
    building_permits: {
      ...INTERNAL,
      records: [{ ...INTERNAL, "Permit Number": "B-1", issueDate: "2026-11-01" }],
      rejected_reason: SECRET,
    },
  },
});

describe("toPublicLead", () => {
  for (const kind of ["food", "retail"]) {
    it(`keeps internal and unknown fields of a ${kind} lead on the server`, () => {
      const lead = toPublicLead(leadOf(kind));
      const sent = JSON.stringify(lead);

      assert.ok(!sent.includes(SECRET), sent);
      assert.ok(!sent.includes("batch_7"), sent);

      for (const field of Object.keys(INTERNAL)) assert.ok(!sent.includes(`"${field}"`), field);
    });

    it(`keeps what the site shows for a ${kind} lead`, () => {
      const lead = toPublicLead(leadOf(kind));

      assert.deepEqual(JSON.parse(JSON.stringify(lead)), {
        id: "1",
        lead_kind: kind,
        restaurant_name: "Corner Place",
        zip_code: "90001",
        tags: ["cuisine:thai"],
        opening_estimate_json: {
          lead_status: "pre_open",
          opening_date: "2027-03-01",
          opening_date_kind: "stated_opening",
          opening_window: { estimate_range_start: "2027-03-01" },
          primary_basis: "other",
        },
        lead_analysis_json: {
          brief: "A new cafe.",
          concept: { cuisine: "thai" },
          operator_profile: { operator_scale: "independent" },
        },
        address_details: { zoning: { classification: "C-2" } },
        people: [{ name: "Ana Example", source: "OpeningSignal research" }],
        evidence: {
          building_permits: {
            records: [{ "Permit Number": "B-1", issueDate: "2026-11-01" }],
            rejected_reason: true,
          },
        },
      });
    });
  }

  it("sends the days that say how fresh a lead is", () => {
    const fresh = {
      id: "1",
      analysis_generated_at: "2026-12-20T08:00:00Z",
      signals_updated_at: "2026-12-22T08:00:00Z",
      latest_official_filing_date: "2026-12-18",
    };

    assert.deepEqual(toPublicLead(fresh), fresh);
  });

  it("drops an object under a plain column", () => {
    assert.deepEqual(toPublicLead({ id: "1", city: { note: SECRET } }), { id: "1" });
  });

  it("says whose date a stated window is, and never sends the quote", () => {
    const window = { primary_basis: "unknown", estimate_range_start: "2027-03", estimate_range_end: "2027-05" };

    const estimateOf = (opening_window_quote: string, opening_window_source_url: string) =>
      toPublicLead({
        id: "1",
        operational_status: "pre_open",
        opening_estimate_json: {
          ...window,
          opening_window_quote,
          opening_window_basis: "stated_season",
          opening_window_source: SECRET,
          opening_window_source_url,
          opening_window_stated: "source",
        },
      }).opening_estimate_json;

    const spring = "Ana Example opens at 12 Home St in spring 2027";
    const story = { opening_window_source_url: "https://example.com/story" };
    const model = { opening_window_source_url: "https://pourwire.com/ana" };

    assert.deepEqual(estimateOf(spring, story.opening_window_source_url), { ...window, ...story, opening_window_stated: "source" });
    assert.deepEqual(estimateOf(spring, model.opening_window_source_url), { ...window, ...model, opening_window_stated: "estimate" });
    assert.deepEqual(estimateOf("coming soon", story.opening_window_source_url), { ...window, ...story });
    assert.deepEqual(estimateOf(spring, "press_coverage"), window);
    // No page day is stored here, so a quote without a year states nothing.
    assert.deepEqual(estimateOf("opens in spring", story.opening_window_source_url), { ...window, ...story });
  });

  it("sends the Instagram handle source only as far as the panel acts on it", () => {
    const sourceOf = (instagram_handle_source: string) =>
      toPublicLead({ id: "1", instagram_handle_source }).instagram_handle_source;

    assert.equal(sourceOf("user_set"), "user_set");
    assert.equal(sourceOf("user_cleared"), "cleared");
    assert.equal(sourceOf("some_tool_batch_20260101"), "other");
  });

  it("never exposes lead_analysis_json.web_presence or _internal_notes links to the browser", () => {
    // Tazo Taco (480543a5): hijacked domain tazotacoflorida.com stored in internal web_presence note.
    const raw = {
      id: "480543a5-97c4-41a0-b41e-3fc5e17d8bc1",
      lead_analysis_json: {
        brief: "Tazo Taco is opening on S Military Trl.",
        web_presence: "Brand website at tazotacoflorida.com (other location)",
        _internal_notes: {
          canonical_projection: {
            lead_analysis_json: {
              web_presence: "Brand website at tazotacoflorida.com (other location)",
            },
          },
        },
      },
    };

    const pub = toPublicLead(raw);

    assert.deepEqual(pub.lead_analysis_json, { brief: "Tazo Taco is opening on S Military Trl." });
    assert.equal(JSON.stringify(pub).includes("tazotacoflorida"), false);
  });
});

/** Every quoted name in the tables that tell the cards which fields to read. */
function cardFields(file: string, tables: RegExp): string[] {
  const text = readFileSync(new URL(`../components/detail-panel/${file}`, import.meta.url), "utf8");

  return Array.from(text.matchAll(tables)).flatMap(([table]) =>
    Array.from(table.matchAll(/"([A-Za-z][\w ]*)"/g), ([, name]) => name)
  );
}

it("lets every field through that a card table names", () => {
  const TABLES = /^(?:export )?const [A-Z_]*(?:_ALIASES|_KEYS)\b[^=]*= [[{][\s\S]*?^[\]}]/gm;
  const names = [...cardFields("officialFacts.ts", TABLES), ...cardFields("evidenceSourceBuckets.ts", TABLES)];

  assert.ok(names.length > 200, String(names.length));
  assert.deepEqual(names.filter((name) => !isPublicEvidenceField(name)), []);
});
