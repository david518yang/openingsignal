import assert from "node:assert/strict";
import test from "node:test";
import { contactCompanyPayload, hubspotRecordUrl } from "./core";

test("HubSpot export maps restaurant fields onto Company and Contact", () => {
  const payload = contactCompanyPayload({
    restaurant_name: "Test Restaurant",
    business_entity_name: "Test LLC",
    address: "1 Main Street",
    city: "Oakland",
    state: "CA",
    zip_code: "94612",
    phone_numbers: [{ number: "5551234567" }],
    emails: [{ address: "hello@example.com" }],
    operational_status: "pre_open",
    people: [{ name: "Maria Garcia", role: "owner" }],
  });
  assert.equal(payload.company.name, "Test LLC");
  assert.equal(payload.company.city, "Oakland");
  assert.equal(payload.company.phone, "5551234567");
  assert.equal(payload.contact.email, "hello@example.com");
  assert.equal(payload.contact.company, "Test LLC");
  assert.ok(payload.contact.lastname);
  assert.match(payload.company.description || "", /Maria Garcia/);
});

test("HubSpot record links are portal-scoped contact URLs", () => {
  assert.equal(
    hubspotRecordUrl("123", "456"),
    "https://app.hubspot.com/contacts/123/contact/456",
  );
});
