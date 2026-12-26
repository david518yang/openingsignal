/**
 * The street of a company filing, a licence or a tax row leaves the server only when it is the lead's
 * own door. All names and addresses here are made up.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildLeadsCsv } from "@/lib/csv-export";
import { withoutCompanyStreets } from "@/lib/company-record-street";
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

const LICENCES = [
  "abc_licenses",
  "tx_tabc_license",
  "ma_abcc_on_premise_licenses",
  "nashville_beer_permit_locations",
  "tx_sales_tax",
  "business_license",
  "phl_li_business_licenses",
  "la_city_business_tax",
];

describe("a licence or tax row's street", () => {
  const licence = (address: string): JsonObject => ({
    business_name: "Example Tacos",
    license_type: "On-premises beer and wine",
    license_number: "L-2026-0001",
    status: "Active",
    issue_date: "2026-11-02",
    address,
  });

  for (const source of LICENCES) {
    it(`${source}: a private apartment goes, the rest of the row stays`, () => {
      assert.deepEqual(sentRecord(source, licence(HOME)), { ...licence(HOME), address: "Shelbyville, IL" });
    });

    it(`${source}: the lead's own door stays`, () => {
      assert.deepEqual(sentRecord(source, licence(DOOR)), licence(DOOR));
    });
  }

  it("the second row of one source is cleaned too", () => {
    const sent = toPublicLead(leadOf({ abc_licenses: { license_rows: [licence(DOOR), licence(HOME)] } }));
    assert.match(JSON.stringify(sent), /418 Alder Street/);
    assert.doesNotMatch(JSON.stringify(sent), HOME_WORDS);
  });

  it("a health permit keeps the address of the shop's own street", () => {
    const permit: JsonObject = { facility_name: "Example Tacos", address: "412 Alder Street, Springfield, IL 62704" };
    assert.deepEqual(sentRecord("health_permit", permit), permit);
  });
});

describe("the lead's own door in another spelling", () => {
  const sentAddress = (door: string, address: string): Json => {
    const { evidence } = toPublicLead(leadOf({ tx_sales_tax: { address } }, { address: door }));

    // SAFETY: the lead above holds this one record.
    return (evidence as { tx_sales_tax: JsonObject }).tx_sales_tax.address;
  };

  for (const [door, address] of [
    ["12680 W Us Highway 290 Ste 110", "12680 US-290 suite 110"],
    ["13735 I-10 W", "13735 W INTERSTATE 10"],
    ["14300 Ronald Reagan Blvd, #106", "14300 RONALD W REAGAN BLVD STE 106"],
    ["2055 Union St Unit B", "2055B UNION ST, SPRINGFIELD, IL"],
    ["149 S Market St", "149-55 S MARKET ST"],
    ["1819 Grand Blvd", "1819 Grand"],
    ["1048 3rd Ave", "1048 Third Ave"],
    ["16393 NW 67 Ave", "16393 NW 67TH AVE"],
    ["3958 05th Ave", "3958 5TH AVE"],
    ["15424 Fm 1825 Ste 280", "15424 FM1825 Ste 280"],
  ]) {
    it(`"${address}" stays on "${door}"`, () => assert.equal(sentAddress(door, address), address));
  }

  for (const [door, address] of [
    ["1625 Alder St", "1625 COURT PLACE"],
    ["418 Alder St", "420 Alder St"],
    ["160 W Alder Ave", "160 West Birch Street"],
    ["418 Alder St, Springfield", "418 Birch St, Springfield"],
    ["418 Alder St Ste 35", "418 Birch St Ste 35"],
    ["1740 E 17th Ave", "1740 36TH STREET"],
    ["149 W 55th St", "149-55 S MARKET ST"],
  ]) {
    it(`"${address}" goes on "${door}"`, () => assert.equal(sentAddress(door, address), undefined));
  }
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

  it("a permit keeps the address of the shop's own street", () => {
    const permit: JsonObject = { permit_number: "B-1", address: "412 Alder Street, Springfield, IL 62704", zip_code: "62704" };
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

/** The row as the cleaner leaves it, before the list of allowed fields drops more. */
const cleanedRow = (source: string, row: JsonObject): Json => {
  const { evidence } = withoutCompanyStreets(leadOf({ [source]: row }));

  return evidence !== null && typeof evidence === "object" && !Array.isArray(evidence) ? evidence[source] : null;
};

describe("the ways a street hides in a filing", () => {
  for (const street of ["77 birch lane", "77 BIRCH LOOP", "77 Birch Trace", "77 birch ridge", "77 Birch Hollow", "77 birch path", "77 Avenida Birch"]) {
    it(`in the text of a filing: ${street}`, () => {
      const row = sentRecord("ca_sos", { notes: `Agent: Ana Example, ${street}, Shelbyville, IL 62565. Filed 2026-05-01.` });
      assert.deepEqual(row, { notes: "Agent: Ana Example, a company address, Shelbyville, IL. Filed 2026-05-01." });
    });
  }

  it("a field named location", () => {
    assert.deepEqual(cleanedRow("business_license", { location: HOME, business_location: "77 birch", status: "ACTIVE" }), {
      location: "Shelbyville, IL",
      status: "ACTIVE",
    });
    assert.deepEqual(cleanedRow("business_license", { location: DOOR, premises: "Springfield" }), { location: DOOR, premises: "Springfield" });
  });

  it("the liquor licence column of the lead", () => {
    const { alcohol_license_details } = withoutCompanyStreets(
      leadOf({}, { alcohol_license_details: { license_number: "47-1", address: DOOR, mailing_address: HOME, owner: `Ana Example, ${HOME}` } })
    );

    assert.deepEqual(alcohol_license_details, {
      license_number: "47-1",
      address: DOOR,
      mailing_address: "Shelbyville, IL",
      owner: "Ana Example, a company address, Shelbyville, IL",
    });
  });

  for (const source of ["bizapedia", "opencorporates", "ny_dos_active_corporations", "CA SOS", "FBN filing", "b2bhint_ca_sos_lookup", "operator_identity", "chicago_bacp_license_applications"]) {
    it(`a company directory: ${source}`, () => {
      assert.deepEqual(sentRecord(source, { name: "Example Tacos LLC", address: HOME }), { name: "Example Tacos LLC", address: "Shelbyville, IL" });
    });
  }

  for (const key of ["raw", "text", "value", "display", "formatted", "full", "line1", "line_1", "street1"]) {
    it(`an address object with the key ${key}`, () => {
      const row = cleanedRow("ca_sos", { address: { [key]: HOME, zip: "62565", latitude: 39.4064, checked_at: "2026-12-01" } });
      assert.deepEqual(row, { address: { [key]: "Shelbyville, IL", checked_at: "2026-12-01" } });
      const own: JsonObject = { address: { [key]: DOOR, line2: "Ste 4", zip: "62704" } };
      assert.deepEqual(cleanedRow("ca_sos", own), own);
    });
  }

  it("keeps words with a number that are no street", () => {
    const row: JsonObject = {
      business_name: "5 Points Row Cafe",
      description: "2,400 square feet with 40 seats and 2 trucks in place; 3 owners on the way",
      status: "Active since 2026",
      license_type: "41 On-Sale Beer and Wine - Eating Place",
    };

    assert.deepEqual(sentRecord("alcohol_license", row), row);
  });
});

describe("the owner's own address in a permit", () => {
  const permit = (more: JsonObject): JsonObject => ({ permit_number: "B-1", address: DOOR, zip_code: "62704", ...more });

  for (const source of ["health_inspection", "building_permits", "health_plan_check", "planning_entitlement"]) {
    it(`${source}: the text after "Owner:" loses it, the rest stays`, () => {
      const text = (tail: string): JsonObject => permit({ project_description: `EXAMPLE TACOS FOOD FACILITY PLAN REVIEW${tail}` });
      assert.deepEqual(cleanedRow(source, text(" Owner: * 77 BIRCH LN APT 5 SHELBYVILLE IL 62565")), text(""));
      assert.deepEqual(cleanedRow(source, text(" Owner: EXAMPLE ANA * 77 BIRCH LN SHELBYVILLE IL 62565 1) 9 BIRCH LN")), text(" Owner: EXAMPLE ANA"));
    });
  }

  it("the shop's phone after the owner's address stays", () => {
    const row = permit({ project_description: "Owner: EXAMPLE LLC * 77 BIRCH LN SHELBYVILLE IL 62565 Phone: 555-0100" });
    assert.deepEqual(cleanedRow("martin_county_aca", row), permit({ project_description: "Owner: EXAMPLE LLC Phone: 555-0100" }));
  });

  it("an owner line without a star, and a mailing address between two fields", () => {
    const sent = JSON.stringify(cleanedRow("building_permits", permit({
      description: "RETAIL SHELL, STE 132 Owner: EXAMPLE HOLDING LLC 77 BIRCH LN # 5 SHELBYVILLE IL 62565-5066",
      note: "Applicant=Ana Example; Mailing Address=77 Birch Ln. #114 Shelbyville IL 62565; Status=Open",
    })));

    assert.doesNotMatch(sent, HOME_WORDS);
    assert.match(sent, /STE 132 Owner: EXAMPLE HOLDING LLC/);
    assert.match(sent, /Applicant=Ana Example; .*; Status=Open/);
  });

  it("a person whose name is a street loses the name; a company named after one keeps it", () => {
    const row = permit({
      owner_name: "77 BIRCH LANE",
      people: [{ name: "77 BIRCH LANE", role: "property_owner" }, { name: "Ana Example", company: "77 Birch Lane NE" }, { name: "77 BIRCH LANE LLC" }],
    });

    assert.deepEqual(cleanedRow("atlanta_accela", row), permit({
      people: [{ role: "property_owner" }, { name: "Ana Example" }, { name: "77 BIRCH LANE LLC" }],
    }));
  });

  it("a permit filed under the owner's address says so, without the street and the pin", () => {
    const row = permit({ address: "77 Birch Ln, Shelbyville, IL 62565", zip_code: "62565", lat: "39.4064", permits: [{ address: "77 Birch Ln", status: "Issued" }], summary: "Certificate issued for 77 BIRCH LN on 2 May" });

    for (const source of ["building_permits", "health_inspection"]) {
      assert.deepEqual(cleanedRow(source, row), {
        permit_number: "B-1",
        address: "another address, Shelbyville, IL",
        permits: [{ address: "another address", status: "Issued" }],
        summary: "Certificate issued for another address on 2 May",
      });
    }
  });

  it("the shop's own ZIP, pin and parcel stay when only the owner's address is cut", () => {
    const row = permit({ lat: "39.78", parcel_number: "14-33 A", owner_address: "77 Birch Ln, Shelbyville, IL 62565" });
    assert.deepEqual(cleanedRow("building_permits", row), { ...row, owner_address: "Shelbyville, IL" });
    const pinOnly = { latitude: "39.78", zip: "62704", contractor_address: "77 Birch Ln" };
    assert.deepEqual(cleanedRow("building_permits", pinOnly), { latitude: "39.78", zip: "62704" });
  });

  it("the shop's door in the city's own spelling stays: a neighbour number, a misspelt street, a street without a number", () => {
    for (const address of ["420 Alder St", "418 Alderr St Ste 101", "ALDER STREET", "7 AVENUE", "414-422 Alder St"]) {
      assert.deepEqual(cleanedRow("building_permits", permit({ address })), permit({ address }));
    }
  });

  it("the address of an inspector or a project team keeps only the town", () => {
    const row = permit({ ras_address: "77 Birch Ln, Shelbyville, IL 62565", project_team: [{ name: "Ana Example", address: "77 Birch Ln" }] });
    assert.deepEqual(cleanedRow("tx_tdlr_tabs", row), permit({ ras_address: "Shelbyville, IL", project_team: [{ name: "Ana Example" }] }));
  });

  it("a listing at the door named by its street, and the shops the door probe found, stay", () => {
    const listing = permit({ door_listings: [{ name: "77 Birch Ln" }] });
    assert.deepEqual(cleanedRow("building_permits", listing), listing);
    const probe = { places: [{ name: "Example Books", address: "77 Birch Ln, Shelbyville, IL 62565" }] };
    assert.deepEqual(cleanedRow("door_occupancy_probe", probe), probe);
  });

  it("words that are no owner line stay", () => {
    const row = permit({ project_description: "New owner. 40 seats, 2 trucks in place; suite 12 next to 420 Alder St", name: "5 Points Loop Cafe", location_name: "1953 EXAMPLE KITCHEN", raw_row: "Applicant=; Business Owner=; Status=Open" });
    assert.deepEqual(cleanedRow("building_permits", row), row);
  });
});
