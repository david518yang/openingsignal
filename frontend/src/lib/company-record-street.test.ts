/**
 * The street of a company filing leaves the server only when it is the lead's
 * own door. All names and addresses here are made up.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLeadsCsv } from "@/lib/csv-export";
import type { Json, JsonObject } from "@/lib/public-lead";
import { toPublicLead } from "@/lib/public-lead";

const DOOR = "418 Alder Street, Springfield, IL 62704";

const HOME = "77 Birch Ln Apt 5, Shelbyville, IL 62565";

/** Every way the fixtures write the private home. */
const HOME_WORDS = /birch|\bapt\b|62565|39\.4064/i;

const REGISTERS = [
  "ca_sos",
  "business_entity",
  "business_entity:fl_sunbiz_corporate_bulk",
  "tn_sos_business_entities",
  "bizprofile_sos_filing",
  "business_filings",
  "fbn_filing",
  "tx_franchise_tax_status",
];

const leadOf = (evidence: JsonObject, more: JsonObject = {}): JsonObject & { id: string } => ({
  id: "10000000-0000-0000-0000-000000000001",
  restaurant_name: "Example Tacos",
  address: "418 Alder St",
  city: "Springfield",
  state: "IL",
  zip_code: "62704",
  tags: [],
  evidence,
  ...more,
});

/** The saved record of one source, as the browser gets it. */
function sentRecord(source: string, record: Json): Json {
  const { evidence } = toPublicLead(leadOf({ [source]: record }));

  return evidence && typeof evidence === "object" && !Array.isArray(evidence) ? evidence[source] : undefined;
}

const filing = (address: string): JsonObject => ({
  entity_name: "Example Tacos LLC",
  entity_number: "B20260000001",
  status: "Active",
  principal_address: address,
  registered_agent: { name: "Ana Example", address },
  officers: [{ name: "Ben Example", title: "Manager", address: { street: address.split(",")[0], city: "Shelbyville", state: "IL", zip: "62565" } }],
  people_from_documents: [{ name: "Cleo Example", role: "CEO", address }],
  documents: [{ principal_address: address }],
});

describe("a company record's street", () => {
  for (const source of REGISTERS) {
    it(`${source}: a private apartment goes, the city and every name stay`, () => {
      const text = JSON.stringify(sentRecord(source, filing(HOME)));
      assert.doesNotMatch(text, HOME_WORDS);
      assert.match(text, /"principal_address":"Shelbyville, IL"/);

      for (const kept of ["Example Tacos LLC", "B20260000001", "Active", "Ana Example", "Ben Example", "Manager", "Cleo Example"]) {
        assert.ok(text.includes(kept), kept);
      }
    });

    it(`${source}: the lead's own door stays`, () => {
      assert.deepEqual(sentRecord(source, { entity_name: "Example Tacos LLC", principal_address: DOOR }), {
        entity_name: "Example Tacos LLC",
        principal_address: DOOR,
      });
    });
  }

  it("the same street with another number goes", () => {
    assert.deepEqual(sentRecord("ca_sos", { principal_address: "420 Alder Street, Springfield, IL 62704" }), {
      principal_address: "Springfield, IL",
    });
  });

  it("a list of records is cleaned like one record", () => {
    assert.deepEqual(sentRecord("ca_sos", [{ principal_address: HOME }, { principal_address: DOOR }]), [
      { principal_address: "Shelbyville, IL" },
      { principal_address: DOOR },
    ]);
  });

  it("a record without an address, or with none we can read, does not break", () => {
    assert.deepEqual(sentRecord("ca_sos", { status: "Active", principal_address: null, officers: [] }), {
      status: "Active",
      principal_address: null,
      officers: [],
    });
    assert.deepEqual(sentRecord("ca_sos", { status: "Active", principal_address: "77 Birch" }), { status: "Active" });

    assert.equal(sentRecord("ca_sos", null), null);
  });

  it("a lead without an address keeps no register street", () => {
    const sent = toPublicLead(leadOf({ ca_sos: filing(DOOR) }, { address: null }));
    assert.doesNotMatch(JSON.stringify(sent), /alder/i);
  });

  it("the city is read with or without a comma after the street", () => {
    const cityOf = (principal_address: string): Json => sentRecord("ca_sos", { principal_address });
    assert.deepEqual(cityOf("77 BIRCH LANE SHELBYVILLE, IL 62565"), { principal_address: "SHELBYVILLE, IL" });
    assert.deepEqual(cityOf("77 Birch Ln Unit 5\nShelbyville, IL 62565 - 1234"), { principal_address: "Shelbyville, IL" });
    assert.deepEqual(cityOf("77 Birch Ln, Shelbyville, IL 62565, United States"), { principal_address: "Shelbyville, IL" });
    assert.deepEqual(cityOf("P.O. Box 77, Shelbyville, IL 62565"), { principal_address: "Shelbyville, IL" });
  });

  it("a cut street takes its ZIP and pin along", () => {
    assert.deepEqual(
      sentRecord("business_entity", {
        officers: [{ name: "Ana Example", address: { street: "77 Birch Ln", city: "Shelbyville", state: "IL", zip_code: "62565", lat: 39.4064, lon: -88.7901 } }],
      }),
      { officers: [{ name: "Ana Example", address: { city: "Shelbyville", state: "IL" } }] }
    );
  });

  it("an address kept as raw text is cut like any other", () => {
    assert.deepEqual(sentRecord("business_filings", { principal_address: { raw: "77 Birch, Shelbyville, IL 62565" } }), {
      principal_address: { raw: "Shelbyville, IL" },
    });
  });

  it("an agent line loses its street; a company named after a street keeps its name", () => {
    assert.deepEqual(
      sentRecord("ca_sos", { entity_name: "77 Birch Lane LLC", filing_agent: "Ana Example, 77 Birch Ln Apt 5, Shelbyville, IL" }),
      { entity_name: "77 Birch Lane LLC", filing_agent: "Ana Example, a company address, Shelbyville, IL" }
    );
  });
});

describe("an agent line", () => {
  const agentOf = (registered_agent: string): Json => sentRecord("gov_record", { registered_agent });

  it("loses its street in any spelling, and the ZIP with it", () => {
    for (const street of ["77 birch ln", "77 Birch", "77 BIRCH LANE APT 5"]) {
      assert.deepEqual(agentOf(`Ana Example, ${street}, Shelbyville, IL 62565`), {
        registered_agent: "Ana Example, a company address, Shelbyville, IL",
      });
    }
  });

  it("keeps a name with a number in it, and the lead's own door", () => {
    for (const line of ["1505 Corporation", "Example 1234, LLC", `Ana Example, ${DOOR}`]) {
      assert.deepEqual(agentOf(line), { registered_agent: line });
    }
  });
});

describe("the same filing copied elsewhere on the lead", () => {
  const person: JsonObject = {
    name: "Ana Example",
    role: "Manager",
    source: "press_coverage",
    address: HOME,
    emails: [{ address: "ana@tacos.example.test" }],
    source_quote: "Ana Example opens Example Tacos at 12 Cedar Street this winter",
  };

  it("a person keeps the name, role, e-mail and quote, without the street", () => {
    const { people } = toPublicLead(leadOf({}, { people: [person] }));
    assert.deepEqual(people, [{ ...person, address: "Shelbyville, IL" }]);
  });

  it("a filing's own text on a person loses the street", () => {
    const { people } = toPublicLead(
      leadOf({}, { people: [{ name: "Ana Example", source: "business_entity", source_quote: "Ana Example\n77 Birch Ln Apt 5\nShelbyville, IL" }] })
    );

    assert.deepEqual(people, [
      { name: "Ana Example", source: "business_entity", source_quote: "Ana Example\na company address\nShelbyville, IL" },
    ]);
  });

  it("a web row's copy of a filing is cleaned; the row's own shop address stays", () => {
    const shop = "12 Cedar Street, Springfield, IL 62704";
    assert.deepEqual(sentRecord("web_research", { address: shop, principal_address: HOME, people: [{ name: "Ana Example", address: HOME }] }), {
      address: shop,
      principal_address: "Shelbyville, IL",
      people: [{ name: "Ana Example", address: "Shelbyville, IL" }],
    });
  });

  it("a permit keeps its address", () => {
    const permit: JsonObject = { permit_number: "B-1", address: "12 Cedar Street, Springfield, IL 62704", zip_code: "62704" };
    assert.deepEqual(sentRecord("building_permits", permit), permit);
  });

  it("the CSV has no such street", () => {
    const lead = toPublicLead(leadOf({ ca_sos: filing(HOME) }, { people: [person] }));
    // SAFETY: the export reads the same public lead that the browser holds.
    const csv = buildLeadsCsv([lead as never], { includeContacts: true });
    assert.match(csv, /418 Alder St/);
    assert.doesNotMatch(csv, HOME_WORDS);
  });
});
