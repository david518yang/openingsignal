import { test } from "node:test";
import assert from "node:assert/strict";
import { ndFilingAgents } from "./nd-filing-agents";

const example = () => ({
  source_portal: "nd_sos_firststop", entity_status: "Active", entity_name: "The Fly Rail LLC",
  entity_id: 752897, control_number: "0007528971",
  legal_entity_match: { reviewed_control_number: "0007528971", official_legal_name: "The Fly Rail LLC",
    municipal_source_url: "https://download.fargond.gov/0/august_2026.pdf", municipal_source_key: "fargo:reviewed" },
  contacts: [{ name: "RICHARD LEWIS", role: "registered_agent", source_label: "Registered Agent",
    source_value: "RICHARD LEWIS\n1531 UNIVERSITY DR S", entity_id: 752897, control_number: "0007528971",
    source_url: "https://firststop.sos.nd.gov/api/FilingDetail/business/752897/false" }],
});

test("verified filing agents retain their literal name and official link", () => {
  assert.deepEqual(ndFilingAgents(example()), [{ name: "RICHARD LEWIS", sourceUrl: "https://firststop.sos.nd.gov/search/business", controlNumber: "0007528971" }]);
});

test("companies remain visible as registered agents without becoming person contacts", () => {
  const raw = example(); raw.contacts[0].name = "AGENT SERVICES LLC"; raw.contacts[0].source_value = "AGENT SERVICES LLC\nPO BOX 1";
  assert.equal(ndFilingAgents(raw)[0].name, "AGENT SERVICES LLC");
});

test("unreviewed, mismatched, revoked and rejected registry payloads do not produce filing contacts", () => {
  for (const patch of [{ legal_entity_match: null }, { entity_status: "Inactive" }, { revoked_at: "2026-09-22" },
    { evidence_gate: { relevance: "rejected" } }, { control_number: "wrong" }, { source_portal: "other" }]) {
    assert.deepEqual(ndFilingAgents({ ...example(), ...patch }), []);
  }

  for (const patch of [{ role: "owner" }, { source_label: "Owner" }, { name: "Rick Lewis" },
    { source_url: "https://example.com" }, { entity_id: 123 }, { control_number: "wrong" }]) {
    const raw = example(); Object.assign(raw.contacts[0], patch); assert.deepEqual(ndFilingAgents(raw), []);
  }
});

test("duplicate agent observations do not repeat names", () => {
  const raw = example(); raw.contacts.push({ ...raw.contacts[0] }); assert.equal(ndFilingAgents(raw).length, 1);
});

test("registry whitespace is preserved as provenance without hiding the same agent", () => {
  const raw = example(); raw.contacts[0].name = "DIWASH SHRESTHA";
  raw.contacts[0].source_value = "DIWASH  SHRESTHA\n2525 14TH ST S";
  assert.equal(ndFilingAgents(raw)[0].name, "DIWASH SHRESTHA");
  raw.contacts[0].name = "Diwash Sharma";
  assert.deepEqual(ndFilingAgents(raw), []);
});
