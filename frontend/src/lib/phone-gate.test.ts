import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { attributeContacts } from "./contact-attribution";
import { selectLeadPhone } from "./lead-phone-selection";
import { collectNormalizedPersonContacts } from "./person-contacts";
import { toPublicLead } from "./public-lead";
import { normalizePhoneNumberText, normalizePhoneNumbers } from "./restaurant-contacts";

const LOCAL = "(310) 274-8811";
const TOLL_FREE = "(888) 818-9344";

type Phone = { number: string; [field: string]: string | string[] | boolean | null | undefined };

const numbers = (phones: Phone[]): string[] => normalizePhoneNumbers(phones).map((phone) => phone.number);

describe("a number nobody can call", () => {
  const fabricated = {
    "seven digits": "274-8811",
    "a foreign length": "+44 20 7946 0958",
    "an area code that starts with 1": "1234567890",
    "an exchange that starts with 0": "3100748811",
    "a service code as area code": "911-274-8811",
    "area code 555": "(555) 274-8811",
    "a repeated digit": "2222222222",
    "a 555 placeholder": "(310) 555-1234",
    "a known junk line": "+1 916-657-5448",
    "a Google Maps placeholder": "8888888888",
    "a 2024 filing number": "2024088047",
    "a 2026 filing number": "2026030636",
  };

  for (const [name, number] of Object.entries(fabricated)) {
    it(`drops ${name}`, () => {
      assert.equal(normalizePhoneNumberText(number), null);
      assert.deepEqual(numbers([{ number, source: "official_website" }]), []);

      const [person] = collectNormalizedPersonContacts({ people: [{ name: "Maya Chen", role: "owner", phone: number }] });
      assert.equal(person?.phone ?? null, null);
    });
  }

  for (const number of [LOCAL, "3102748811", "13102748811", "+1 310.274.8811", "310-274-8811 ext. 204", "(202) 408-8047", "+12024088047"]) {
    it(`keeps ${number}`, () => assert.equal(normalizePhoneNumberText(number), number));
  }
});

describe("a rejected observation", () => {
  const rejections: Omit<Phone, "number">[] = [
    ...["held", "rejected", "revoked", "superseded", "candidate", "conflict", "rejected_wrong_business"].map((verification_status) => ({ verification_status })),
    { revoked_at: "2026-12-01" },
    { rejected_at: "2026-12-01" },
    { rejected_reason: "other business" },
    { accepted: false },
    { candidate: true },
  ];

  for (const rejection of rejections) {
    it(`blocks the number: ${JSON.stringify(rejection)}`, () => {
      const phones: Phone[] = [{ number: LOCAL, source: "web_research", ...rejection }, { number: "+1 310-274-8811", source: "web_search" }];

      assert.deepEqual(numbers(phones), []);
      assert.deepEqual(attributeContacts({ phone_numbers: phones }), []);
      assert.equal(selectLeadPhone({ phone_numbers: phones }).phone, null);
    });
  }

  it("is cleared by the business's own site, a person's entry or a lead role", () => {
    const rejected = { number: LOCAL, source: "web_search", verification_status: "rejected" };

    for (const clean of [{ source: "official_website" }, { source_type: "google_maps" }, { source: "lead_ops:call" }, { role_class: "business_line" }]) {
      assert.deepEqual(numbers([rejected, { number: LOCAL, ...clean }]), [LOCAL], JSON.stringify(clean));
    }
  });

  it("does not come back through a person who shares the number", () => {
    const [person] = collectNormalizedPersonContacts({
      people: [{ name: "Maya Chen", role: "owner", phone: LOCAL }],
      phone_numbers: [{ number: LOCAL, verification_status: "rejected" }],
    });

    assert.equal(person.name, "Maya Chen");
    assert.equal(person.phone, null);
  });
});

describe("a line of the building's owner or broker", () => {
  const lines: Omit<Phone, "number">[] = [
    { role_class: "landlord" }, { role_class: "realtor" }, { contact_type: "landlord" }, { contact_type: "property_owner" },
    { role: "Property manager" }, { roles: ["Leasing agent"] }, { contact_role: "listing broker" },
    { company_name: "Pacific Realty" }, { company_name: "CBRE" }, { label: "Real estate broker" }, { notes: "Landlord's office line" },
  ];

  for (const line of lines) {
    it(`is not shown: ${JSON.stringify(line)}`, () => {
      const phones: Phone[] = [{ number: LOCAL, source: "commercial_real_estate", ...line }];

      assert.deepEqual(numbers(phones), []);
      assert.equal(selectLeadPhone({ phone_numbers: phones }).phone, null);
    });
  }

  it("stays when a person entered it or the backend says it is the lead's", () => {
    assert.deepEqual(numbers([{ number: LOCAL, source: "lead_ops:call", role: "landlord" }]), [LOCAL]);
    assert.deepEqual(numbers([{ number: LOCAL, role_class: "owner", notes: "Also the landlord" }]), [LOCAL]);
    assert.deepEqual(numbers([{ number: LOCAL, source: "manual_audit_7", role: "landlord" }]), []);
  });
});

describe("a toll-free line", () => {
  it("is dropped unless the business itself or a person gave it", () => {
    assert.deepEqual(numbers([{ number: TOLL_FREE, source: "web_research" }]), []);
    assert.deepEqual(numbers([{ number: TOLL_FREE }]), []);
    assert.deepEqual(numbers([{ number: TOLL_FREE, source: "web_research:official_website", candidate: true }]), [TOLL_FREE]);
    assert.deepEqual(numbers([{ number: TOLL_FREE, source_type: "google_maps" }]), [TOLL_FREE]);
  });

  it("comes after local lines and never leads the card", () => {
    const tollFree = { number: TOLL_FREE, source: "official_website" };

    assert.deepEqual(numbers([tollFree, { number: LOCAL, source: "web_research" }]), [LOCAL, TOLL_FREE]);
    assert.equal(selectLeadPhone({ phone_numbers: [tollFree] }).phone, null);
    assert.equal(attributeContacts({ phone_numbers: [tollFree] }).length, 1);
  });
});

describe("the phone on the lead card", () => {
  const lines: Omit<Phone, "number">[] = [
    { role: "contractor" }, { contact_type: "architect" }, { role_class: "expediter" }, { role: "Registered agent" },
    { location_scope: "other_location" }, { is_outreach_contact: false }, { verification_status: "unverified" },
  ];

  for (const line of lines) {
    it(`is never ${JSON.stringify(line)}, which the detail panel still lists`, () => {
      const phones: Phone[] = [{ number: LOCAL, source: "building_permit", ...line }];

      assert.equal(selectLeadPhone({ phone_numbers: phones }).phone, null);
      assert.equal(attributeContacts({ phone_numbers: phones }).length, 1);
    });
  }

  it("skips a contractor for the next line", () => {
    const phones = [{ number: LOCAL, role: "contractor" }, { number: "(310) 274-8822", source: "web_research" }];

    assert.equal(selectLeadPhone({ phone_numbers: phones }).phone, "(310) 274-8822");
  });
});

it("gives the browser the same phones as the server", () => {
  const phone_numbers = normalizePhoneNumbers([
    { number: LOCAL, source: "lead_ops:call", role: "landlord" },
    { number: TOLL_FREE, source: "lead_ops:call" },
    { number: "(310) 274-8822", source: "web_research" },
    { number: "(310) 274-8833", source: "web_research", verification_status: "held" },
  ]);

  const sent = toPublicLead({ id: "lead-1", phone_numbers });

  assert.deepEqual(phone_numbers.map((phone) => phone.number), [LOCAL, "(310) 274-8822", TOLL_FREE]);
  assert.deepEqual(normalizePhoneNumbers(sent.phone_numbers).map((phone) => phone.number), phone_numbers.map((phone) => phone.number));
});
