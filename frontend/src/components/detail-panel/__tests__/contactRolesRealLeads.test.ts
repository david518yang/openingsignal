/**
 * Contact roles, provenance, held people and Instagram verification against
 * REAL leads.
 *
 * `contactRolesRealLeads.fixture.json` holds the rows ops asked about (Ironwood
 * LA, Ask Jeeves, AVO & OCHA as stored on 2026-09-24, Karen Keshishyan's lead
 * at 1428 W Glenoaks, LA Pizza, the Rambla Sushi address now Ezo Omakase) plus
 * random displayed pre-open leads, captured read-only from restaurants_prod and
 * restaurant_evidence_prod on 2026-10-04. `lead` is the row as stored today
 * (no backend role labels yet); `labelled` is the same row after the backend
 * contact_roles labeller (openingsignal_backend PR #1093) ran over it in a dry
 * run. Names, phone subscriber digits and personal mailboxes are pseudonymized.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describeContactPanel } from "@/components/detail-panel/contactPanelModel";
import { collectAllPeople } from "@/components/detail-panel/helpers";
import { collectHeldPersonContacts, collectNormalizedPersonContacts, safeJsonArray } from "@/lib/person-contacts";
import { normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { getContactEnrichmentEligibility } from "@/lib/contact-enrichment-eligibility";
import { instagramVerification } from "@/lib/instagram-verification";
import { hubspotContactFields } from "@/lib/hubspot/fields";

const here = dirname(fileURLToPath(import.meta.url));

type Columns = { people?: unknown; phone_numbers?: unknown; emails?: unknown };

type Lead = {
  key: string;
  lead: Columns & { id: string; restaurant_name: string; instagram_handle?: string | null; instagram_handle_source?: string | null };
  labelled: Columns;
  /** Trimmed, in the shape the detail API serves (single rows unwrapped). */
  evidence: Record<string, unknown>;
};

const LEADS: Lead[] = JSON.parse(readFileSync(join(here, "contactRolesRealLeads.fixture.json"), "utf8")).leads;

const lead = (key: string) => {
  const found = LEADS.find(item => item.key === key);
  assert.ok(found, `fixture lead ${key}`);

  return found;
};

/** The contact fields as the detail API serves them (restaurant-evidence-server normalizeRestaurantRow). */
function served(item: Lead, variant: "stored" | "labelled") {
  const row = { ...item.lead, ...(variant === "labelled" ? item.labelled : {}), evidence: item.evidence };

  return {
    ...row,
    phone_numbers: normalizePhoneNumbers(row.phone_numbers),
    emails: safeJsonArray(row.emails),
    people: collectNormalizedPersonContacts({ people: row.people, emails: row.emails, phone_numbers: row.phone_numbers, evidence: row.evidence }),
    held_people: collectHeldPersonContacts({ people: row.people }),
  };
}

function panel(item: Lead, variant: "stored" | "labelled") {
  const restaurant = served(item, variant);

  return describeContactPanel(restaurant, collectAllPeople(restaurant));
}

const line = (model: ReturnType<typeof panel>, value: string) => {
  const found = model.lines.find(item => item.value.replace(/\D/g, "").endsWith(value.replace(/\D/g, "")) || item.value === value);
  assert.ok(found, `line ${value}`);

  return found;
};

describe("rows written before the backend labels them", () => {
  it("carry no role class, so every card keeps its previous wording", () => {
    for (const item of LEADS) {
      for (const entry of [...safeJsonArray(item.lead.people), ...safeJsonArray(item.lead.phone_numbers), ...safeJsonArray(item.lead.emails)]) {
        assert.equal(entry.role_class, undefined, `${item.key} is a pre-label row`);
      }
    }

    // The Maps line at the old Rambla Sushi address still reads as before.
    assert.equal(line(panel(lead("ezo_omakase_rambla"), "stored"), "4085550104").title, "Business phone");
    // Michael Backlinder-style legacy owner wording is untouched and still enrichable.
    const pizza = panel(lead("la_pizza"), "stored");
    assert.ok(pizza.people.every(person => person.mayEnrich));
    assert.ok(pizza.people.some(person => /Owner/.test(person.label)));
  });

  it("already-held people still show instead of vanishing", () => {
    const model = panel(lead("rounders_coffee"), "stored");
    assert.equal(model.people.length, 0);
    assert.equal(model.heldPeople.length, 2);
    // A held "ABC primary owner" is listed with the contacts under the record's
    // own words: no "Owner" class label, and no "not confirmed" hedge.
    const abc = model.heldPeople.find(person => /ABC primary owner/i.test(`${person.label} ${person.listedAs ?? ""}`));
    assert.ok(abc && abc.label !== "Owner", JSON.stringify(model.heldPeople));
    assert.ok(abc, JSON.stringify(model.heldPeople));
    assert.equal(abc.thirdParty, false);
    assert.equal(abc.note, "");
    assert.equal(abc.from?.label, "Liquor license");
  });
});

describe("rows the backend labelled (post-deploy shape)", () => {
  it("an unprovable Maps number reads Unverified, never Business (AVO & OCHA 09-24, Rambla address)", () => {
    for (const [key, digits] of [["avo_ocha_20260924", "6195550101"], ["ezo_omakase_rambla", "4085550104"]] as const) {
      const before = line(panel(lead(key), "stored"), digits);
      const after = line(panel(lead(key), "labelled"), digits);
      assert.equal(before.title, "Business phone", key);
      assert.equal(after.title, "Phone", key);
      assert.equal(after.from?.label, "Google Maps", key);
    }
  });

  it("Karen Keshishyan's lead: the permit owner is a landlord on file, the design firm is not a contact", () => {
    const item = lead("glenoaks_1428");
    const before = panel(item, "stored");
    const after = panel(item, "labelled");
    const landlordName = safeJsonArray(item.labelled.people).find(person => person.role_class === "landlord")?.name;
    assert.ok(typeof landlordName === "string");
    // Today: the landlord is an enrichable contact card.
    assert.ok(before.people.some(person => person.name.toLowerCase() === landlordName.toLowerCase() && person.mayEnrich));
    // After: not a contact, but still on the card, labelled, with where it came from.
    assert.ok(!after.people.some(person => person.name.toLowerCase() === landlordName.toLowerCase()));
    const held = after.heldPeople.find(person => person.name.toLowerCase() === landlordName.toLowerCase());
    assert.ok(held);
    assert.equal(held.label, "Landlord");
    assert.equal(held.from?.label, "Building permit");
    // Today the design firm that filed the TI permit is an enrichable card; after, it is on file as the designer.
    assert.ok(before.people.some(person => /space concepts/i.test(person.name) && person.mayEnrich));
    assert.ok(!after.people.some(person => /space concepts/i.test(person.name)));
    assert.equal(after.heldPeople.find(person => /space concepts/i.test(person.name))?.label, "Architect / designer");
    const firmPhone = line(after, "2135550102");
    assert.equal(firmPhone.title, "Architect / designer phone");
    assert.equal(firmPhone.group, "project_and_filing");
  });

  it("Ironwood LA: the SOS signatory moves to other people on file; the managers stay enrichable owners", () => {
    const after = panel(lead("ironwood_la"), "labelled");
    assert.deepEqual(after.heldPeople.map(person => [person.label, person.listedAs, person.from?.label]),
      [["Filing signer", "Signatory", "Secretary of State filing"]]);
    assert.ok(after.people.length >= 2);
    assert.ok(after.people.every(person => person.label === "Owner" && person.mayEnrich));
  });

  it("a held permit applicant does not come back as a contact through its own phone's person_name", () => {
    const item = lead("magnolia_bakery");
    const applicant = safeJsonArray(item.labelled.people).find(person => person.role_class === "applicant");
    assert.ok(applicant && applicant.is_outreach_contact === false);
    const after = panel(item, "labelled");
    const name = String(applicant.name).toLowerCase();
    assert.ok(!after.people.some(person => person.name.toLowerCase() === name));
    assert.equal(after.heldPeople.find(person => person.name.toLowerCase() === name)?.label, "Permit applicant");
    // The owner's own line and the applicant's line are told apart.
    assert.ok(after.lines.some(item => item.title === "Owner phone" && item.group === "business"));
    assert.ok(after.lines.some(item => item.title === "Permit applicant phone" && item.group === "project_and_filing"));
  });

  it("the enrich API refuses a clear non-owner even when a stale copy lost its hold flag", () => {
    const applicant = safeJsonArray(lead("magnolia_bakery").labelled.people).find(person => person.role_class === "applicant")!;
    const { is_outreach_contact: _held, ...unheld } = applicant;
    void _held;
    const [normalized] = collectNormalizedPersonContacts({ people: [unheld] });
    assert.deepEqual(getContactEnrichmentEligibility(normalized),
      { allowed: false, code: "CONTACT_ENRICHMENT_NON_OWNER_ROLE", roleClass: "applicant" });
    const owner = collectNormalizedPersonContacts({ people: lead("ironwood_la").labelled.people })[0];
    assert.deepEqual(getContactEnrichmentEligibility(owner), { allowed: true });
  });
});

describe("Instagram accounts", () => {
  const verification = (item: Lead) => instagramVerification({ ...item.lead, evidence: item.evidence });

  it("Ironwood LA: the column handle is the lead's; the Ohio resolver pick (verdict true, no strength) is unverified", () => {
    const ver = verification(lead("ironwood_la"));
    assert.equal(ver.isVerified(lead("ironwood_la").lead.instagram_handle), true);
    assert.equal(ver.isVerified("ironwoodcafe"), false);
  });

  it("Ask Jeeves: a handle ops cleared stays unverified although its evidence row says resolver_verdict true", () => {
    const item = lead("ask_jeeves");
    assert.equal(item.lead.instagram_handle, null);
    assert.equal((item.evidence.instagram_analysis as { resolver_verdict?: unknown }).resolver_verdict, true);
    assert.equal(verification(item).isVerified("askjeeves_esq"), false);
  });

  it("an account the verifier attached by street address is verified by its evidence alone", () => {
    const item = lead("wellas_soul_food");
    // The same real row with the column empty (a writer cleared it without saying it was wrong).
    assert.equal(instagramVerification({ instagram_handle: null, evidence: item.evidence }).isVerified("wellassoulfood"), true);
    // An operator clear revokes that.
    assert.equal(instagramVerification({ instagram_handle: null, instagram_handle_source: "user_cleared", evidence: item.evidence })
      .isVerified("wellassoulfood"), false);
  });

  it("HubSpot export marks a web-search Instagram candidate unverified and keeps the lead's own handle", () => {
    const donita = hubspotContactFields({ ...lead("la_donita").lead, evidence: lead("la_donita").evidence });
    assert.match(donita.fields.openingsignal_instagram_accounts ?? "", /^Instagram \(unverified\) · https:\/\/www\.instagram\.com\/ladonita20\//);
    const ironwood = hubspotContactFields({ ...lead("ironwood_la").lead, evidence: lead("ironwood_la").evidence });
    assert.match(ironwood.fields.openingsignal_instagram_accounts ?? "", /^Instagram · https:\/\/www\.instagram\.com\/ironwoodlagunahills\//m);
  });

  it("HubSpot lines name the backend role class of a labelled line", () => {
    const item = lead("avo_ocha_20260924");
    const fields = hubspotContactFields({ ...item.lead, ...item.labelled, evidence: item.evidence }).fields;
    assert.match(fields.openingsignal_phone_numbers ?? "", /^Phone · \(619\) 555-0101/);
    const stored = hubspotContactFields({ ...item.lead, evidence: item.evidence }).fields;
    assert.doesNotMatch(stored.openingsignal_phone_numbers ?? "", /Unverified phone/);
  });
});
