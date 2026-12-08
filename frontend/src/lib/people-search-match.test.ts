import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  assessPeopleSearchMatch,
  parsePersonNameForSearch,
  parseSearchbugPeople,
  readSearchbugError,
  type LeadIdentityContext,
} from "./people-search-match";

// Lead shapes below are captured from prod restaurants_prod rows of leads that
// were enriched with SearchBug (Sep 2026); personal phone/email values are
// replaced with placeholders.

/** Bakersfield sushi lead: the owner is on a Kern County health permit with an email. */
const bakersfieldPermitLead: LeadIdentityContext = {
  requestedName: "Antonio Jimenez",
  personOnLead: true,
  leadCity: "Bakersfield",
  leadState: "CA",
  leadZip: "93309",
  leadAddress: "5600 California Ave, Bakersfield, CA 93309",
  personAddresses: [],
  knownPhones: [],
  knownEmails: ["owner-permit@example.com", "restaurant@example.com"],
};

/** LA bagel lead: member's CA SOS Statement of Information address is in Santa Monica. */
const sosMemberLead: LeadIdentityContext = {
  requestedName: "Sadie Newman",
  personOnLead: true,
  leadCity: "Los Angeles",
  leadState: "CA",
  leadZip: "90039",
  leadAddress: "3175 Glendale Blvd, Los Angeles, CA 90039",
  personAddresses: ["3130 WILSHIRE BLVD., SUITE 600, SANTA MONICA, CA 90403"],
  knownPhones: ["4242097595"],
  knownEmails: [],
};

function searchbugResponse(people: unknown[]) {
  return { rows: String(people.length), people: { person: people.length === 1 ? people[0] : people } };
}

function sbPerson(opts: {
  first: string;
  last: string;
  addresses: Array<{ fullStreet?: string; city: string; state: string; zip?: string }>;
  phones?: string[];
  emails?: string[];
}) {
  return {
    names: { name: { firstName: opts.first, lastName: opts.last } },
    addresses: { address: opts.addresses },
    phones: { phone: (opts.phones || []).map((phoneNumber) => ({ phoneNumber, phoneType: "Mobile" })) },
    emailRecords: {
      emailRecord: (opts.emails || []).map((emailAddress) => ({ email: { emailAddress } })),
    },
  };
}

describe("parseSearchbugPeople", () => {
  it("reads every returned person, not only the first", () => {
    const parsed = parseSearchbugPeople(
      searchbugResponse([
        sbPerson({ first: "Sadie", last: "Newman", addresses: [{ city: "Fresno", state: "CA" }], phones: ["5595550100"] }),
        sbPerson({ first: "Sadie", last: "Newman", addresses: [{ fullStreet: "3130 Wilshire Blvd Ste 600", city: "Santa Monica", state: "CA", zip: "90403" }] }),
      ])
    );

    assert.equal(parsed.length, 2);
    assert.equal(parsed[1].addresses[0].city, "santa monica");
    assert.equal(parsed[1].addresses[0].zip, "90403");
    assert.deepEqual(parsed[0].phones, ["5595550100"]);
  });
});

describe("assessPeopleSearchMatch", () => {
  it("accepts a hit whose address is the person's filing address, even in another city", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Sadie", last: "Newman", addresses: [{ fullStreet: "3130 Wilshire Blvd #600", city: "Santa Monica", state: "CA", zip: "90403" }] }),
      ])),
      sosMemberLead
    );

    assert.equal(result.status, "verified");
    assert.ok(result.basis.includes("person_address_match"));
  });

  it("downgrades a same-name hit in the lead city when the filing address does not match", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Sadie", last: "Newman", addresses: [{ fullStreet: "1200 N Vermont Ave", city: "Los Angeles", state: "CA", zip: "90029" }], phones: ["3235550100"] }),
      ])),
      sosMemberLead
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["person_address_on_lead_not_matched"]);
  });

  it("accepts a city/state hit whose email is already on the lead's permit", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Antonio", last: "Jimenez", addresses: [{ city: "Bakersfield", state: "CA" }], emails: ["Owner-Permit@example.com"] }),
        sbPerson({ first: "Antonio", last: "Jimenez", addresses: [{ city: "Bakersfield", state: "CA" }], emails: ["someone-else@example.com"] }),
      ])),
      bakersfieldPermitLead
    );

    assert.equal(result.status, "verified");
    assert.equal(result.candidateIndex, 0);
    assert.ok(result.basis.includes("known_email_match"));
  });

  it("downgrades several same-name people in the lead city with nothing to tell them apart", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Antonio", last: "Jimenez", addresses: [{ city: "Bakersfield", state: "CA" }], phones: ["6615550100"] }),
        sbPerson({ first: "Antonio", last: "Jimenez", addresses: [{ city: "Bakersfield", state: "CA" }], phones: ["6615550101"] }),
      ])),
      bakersfieldPermitLead
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.ok(result.reasons.includes("ambiguous_multiple_candidates"));
  });

  it("accepts a single in-city hit when the lead holds no address for the person", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Antonio", last: "Jimenez", addresses: [{ city: "Bakersfield", state: "CA" }], phones: ["6615550100"] }),
      ])),
      { ...bakersfieldPermitLead, knownEmails: [] }
    );

    assert.equal(result.status, "verified");
    assert.ok(result.basis.includes("no_person_address_on_lead"));
  });

  it("downgrades a hit that lives outside the lead's city/state", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Antonio", last: "Jimenez", addresses: [{ city: "Phoenix", state: "AZ" }], phones: ["6025550100"] }),
      ])),
      { ...bakersfieldPermitLead, knownEmails: [] }
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["candidate_not_in_lead_city_state"]);
  });

  it("never accepts a hit with no address to check (fails closed)", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        { names: { name: { firstName: "Antonio", lastName: "Jimenez" } }, phones: { phone: { phoneNumber: "6615550100" } } },
      ])),
      { ...bakersfieldPermitLead, knownEmails: [] }
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["candidate_has_no_address"]);
  });

  // Zim's Cafe (Bakersfield, 2026-12-07): a relative sharing middle + last name
  // ("Emad Tamer Fahel") or sharing only the first initial ("Thomas Fahel")
  // must never be marked verified for "Tamer Emad Fahel".
  it("never verifies a candidate whose first name disagrees even if middle and last names match", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        {
          names: { name: { firstName: "EMAD", middleName: "TAMER", lastName: "FAHEL" } },
          addresses: { address: [{ city: "Bakersfield", state: "CA" }] },
          phones: { phone: [{ phoneNumber: "6615550100", phoneType: "Mobile" }] },
        },
      ])),
      {
        ...bakersfieldPermitLead,
        requestedName: "Tamer Emad Fahel",
        knownEmails: [],
      }
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["candidate_name_mismatch"]);
  });

  it("never verifies a candidate who shares only a full first name's initial", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Thomas", last: "Fahel", addresses: [{ city: "Bakersfield", state: "CA" }], phones: ["6615550100"] }),
      ])),
      {
        ...bakersfieldPermitLead,
        requestedName: "Tamer Fahel",
        knownEmails: [],
      }
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["candidate_name_mismatch"]);
  });

  it("never verifies a candidate with swapped first and last names", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "Fahel", last: "Tamer", addresses: [{ city: "Bakersfield", state: "CA" }], phones: ["6615550100"] }),
      ])),
      {
        ...bakersfieldPermitLead,
        requestedName: "Tamer Fahel",
        knownEmails: [],
      }
    );

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["candidate_name_mismatch"]);
  });

  it("never verifies a single in-city candidate with no name at all", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        {
          addresses: { address: [{ city: "Bakersfield", state: "CA" }] },
          phones: { phone: [{ phoneNumber: "6615550100", phoneType: "Mobile" }] },
        },
      ])),
      {
        ...bakersfieldPermitLead,
        requestedName: "Tamer Emad Fahel",
        knownEmails: [],
      }
    );

    assert.equal(result.status, "unverified_possible_match");
  });

  it("still verifies a single-letter initial match against a full first name", () => {
    const result = assessPeopleSearchMatch(
      parseSearchbugPeople(searchbugResponse([
        sbPerson({ first: "T", last: "Fahel", addresses: [{ city: "Bakersfield", state: "CA" }], phones: ["6615550100"] }),
      ])),
      {
        ...bakersfieldPermitLead,
        requestedName: "Tamer Fahel",
        knownEmails: [],
      }
    );

    assert.equal(result.status, "verified");
  });
});

describe("parsePersonNameForSearch", () => {
  it("un-reverses 'Last, First' names from county exports", () => {
    // Prod: "Chen, Liang" was searched 5 times as FNAME="Chen," LNAME="Liang".
    assert.deepEqual(parsePersonNameForSearch("Chen, Liang"), {
      fname: "Liang", mname: "", lname: "Chen", display: "Liang Chen",
    });
  });

  it("un-reverses CA ABC double-spaced 'LAST  FIRST MIDDLE' names", () => {
    assert.deepEqual(parsePersonNameForSearch("FAHEL  TAMER EMAD"), {
      fname: "TAMER", mname: "EMAD", lname: "FAHEL", display: "TAMER EMAD FAHEL",
    });
    assert.deepEqual(parsePersonNameForSearch("MENA  JOSE ALBERTO"), {
      fname: "JOSE", mname: "ALBERTO", lname: "MENA", display: "JOSE ALBERTO MENA",
    });
    assert.deepEqual(parsePersonNameForSearch("HERNANDEZ  RAFAEL"), {
      fname: "RAFAEL", mname: "", lname: "HERNANDEZ", display: "RAFAEL HERNANDEZ",
    });
    assert.deepEqual(parsePersonNameForSearch("DE LA CRUZ  JOSE"), {
      fname: "JOSE", mname: "", lname: "DE LA CRUZ", display: "JOSE DE LA CRUZ",
    });
  });

  it("un-reverses single-spaced all-caps ABC primary owner 'LAST FIRST MIDDLE' when flagged, without flipping corporate officers", () => {
    assert.deepEqual(
      parsePersonNameForSearch("FAHEL TAMER EMAD", { lastFirstAbcPrimary: true }),
      { fname: "TAMER", mname: "EMAD", lname: "FAHEL", display: "TAMER EMAD FAHEL" }
    );
    assert.deepEqual(parsePersonNameForSearch("ADAM TAYLER RYMER"), {
      fname: "ADAM", mname: "TAYLER", lname: "RYMER", display: "ADAM TAYLER RYMER",
    });
  });

  it("searches the first person of a joint name", () => {
    assert.equal(parsePersonNameForSearch("Brittany & Cesar Narciso").display, "Brittany Narciso");
    assert.equal(
      parsePersonNameForSearch("Ignacio Roberto Herrera & Patty Ochoa Diaz Roberto Herrera").display,
      "Ignacio Roberto Herrera"
    );
  });

  it("drops generational suffixes instead of using them as the last name", () => {
    assert.equal(parsePersonNameForSearch("Charles Franklin Mikell Jr").lname, "Mikell");
  });
});

describe("SearchBug response errors", () => {
  it("reads the HTTP-200 error body SearchBug sends for a suspended account", () => {
    assert.equal(
      readSearchbugError({ Status: "Error", Data: null, Error: "Account is suspended." }),
      "Account is suspended.",
    );
    assert.equal(readSearchbugError({ Status: "Error" }), "SearchBug returned Status=Error");
    assert.equal(readSearchbugError(null), "SearchBug returned a non-JSON response");
  });

  it("treats a hit and a no-hit as normal answers", () => {
    assert.equal(readSearchbugError({ rows: "0" }), null);
    assert.equal(readSearchbugError({ rows: "1", people: { person: {} } }), null);
  });
});

describe("deceased SearchBug candidates", () => {
  it("parses the deceased flag and never picks a deceased person", () => {
    const candidates = parseSearchbugPeople({
      rows: "1",
      people: {
        person: {
          deceased: "Yes",
          names: { name: { firstName: "ANA", lastName: "RUIZ" } },
          addresses: { address: { fullStreet: "1 MAIN ST", city: "FRESNO", state: "CA", zip: "93721" } },
          phones: { phone: { phoneNumber: "5595550100", phoneType: "Residential" } },
        },
      },
    });

    assert.equal(candidates[0].deceased, true);

    const result = assessPeopleSearchMatch(candidates, {
      requestedName: "Ana Ruiz",
      personOnLead: true,
      leadCity: "Fresno",
      leadState: "CA",
      leadZip: "93721",
      leadAddress: "1 Main St, Fresno, CA 93721",
      personAddresses: [],
      knownPhones: [],
      knownEmails: [],
    });

    assert.equal(result.status, "unverified_possible_match");
    assert.deepEqual(result.reasons, ["candidate_deceased"]);
    assert.equal(result.candidateIndex, null);
  });
});
