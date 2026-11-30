import assert from "node:assert/strict";
import test from "node:test";
import { cardSourceLine, roleNotes } from "./contact-card-facts";
import { personDisplaySources } from "./customer-source-links";
import { collectNormalizedPersonContacts } from "./person-contacts";

const article = "https://atlantamagazine.com/dining-news/talat-market-owners/";

test("one article cited for name, role and phone collapses to a single citation", () => {
  const line = cardSourceLine(personDisplaySources(
    [{ label: "atlantamagazine.com", url: article }],
    [{ kind: "phone", sources: [{ label: "atlantamagazine.com", url: article }] }],
    [{ field: "Chef · Co-owner role", sources: [{ label: "atlantamagazine.com", url: article }] }],
  ));

  assert.equal(line.sources.length, 1);
  assert.deepEqual(line.sources[0].fields, ["Name", "Role", "Phone"]);
  assert.equal(line.showFields, false);
  assert.equal(line.linked, true);
});

test("fields are named only when sources prove different facts", () => {
  const line = cardSourceLine(personDisplaySources(
    [{ label: "atlantamagazine.com", url: article }],
    [{ kind: "phone", sources: [{ label: "Secretary of State filing", url: "https://ecorp.sos.ga.gov/BusinessSearch/BusinessInformation?businessId=123" }] }],
    [{ field: "Co-owner role", sources: [{ label: "atlantamagazine.com", url: article }] }],
  ));

  assert.equal(line.sources.length, 2);
  assert.equal(line.showFields, true);
  assert.deepEqual(line.sources.map(source => source.fields), [["Name", "Role"], ["Phone"]]);
});

test("label-only provenance shows only when nothing links, and says it has no link", () => {
  const unlinked = cardSourceLine([{ label: "CA Secretary of State", url: null, fields: ["Name"] }]);
  assert.equal(unlinked.linked, false);
  assert.deepEqual(unlinked.sources.map(source => source.label), ["CA Secretary of State"]);

  const mixed = cardSourceLine([
    { label: "Web lookup", url: null, fields: ["Email"] },
    { label: "facebook.com", url: "https://facebook.com/pacificpearlcafe", fields: ["Phone"] },
  ]);

  assert.equal(mixed.linked, true);
  // The email's only provenance is label-only, so it stays and both sources name their field.
  assert.deepEqual(mixed.sources.map(source => source.label), ["facebook.com", "Web lookup"]);
  assert.equal(mixed.showFields, true);

  const covered = cardSourceLine([
    { label: "Web lookup", url: null, fields: ["Phone"] },
    { label: "facebook.com", url: "https://facebook.com/pacificpearlcafe", fields: ["Phone"] },
  ]);

  assert.deepEqual(covered.sources.map(source => source.label), ["facebook.com"]);
});

test("label-only provenance stays when it is the only source for a fact", () => {
  const line = cardSourceLine([
    { label: "atlantamagazine.com", url: article, fields: ["Name", "Role"] },
    { label: "Secretary of State filing", url: null, fields: ["Phone"] },
  ]);

  assert.equal(line.linked, true);
  assert.deepEqual(line.sources.map(source => [source.label, source.fields]), [["atlantamagazine.com", ["Name", "Role"]], ["Secretary of State filing", ["Phone"]]]);
  assert.equal(line.showFields, true);
});

test("two links to the same service under one label merge into one citation", () => {
  const line = cardSourceLine([
    { label: "Google Maps", url: "https://maps.google.com/?cid=1", fields: ["Phone"] },
    { label: "Google Maps", url: "https://www.google.com/maps/place/?q=place_id:abc", fields: ["Phone"] },
  ]);

  assert.equal(line.sources.length, 1);
});

test("the Talat Market shape: a web-research person whose one article proves every role has no role notes", () => {
  const [person] = collectNormalizedPersonContacts({ people: [{
    name: "Parnass Savang",
    role: "Chef / Co-owner",
    roles: ["Chef", "Co-owner"],
    source: "web_research:talat_roles_20261004",
    source_url: article,
    attribution_sources: [{ role: "Co-owner / Chef", source: "web_research:talat_roles_20261004", source_url: article }],
  }] });

  assert.ok(person.role_evidence && person.role_evidence.length >= 2, "several claims derive from one record");

  const line = cardSourceLine(personDisplaySources(
    (person.attribution_sources || []).map(source => ({ label: source.label, url: source.url })),
    [],
    (person.role_evidence || []).map(claim => ({ field: "Role", sources: claim.sources.map(source => ({ label: source.label, url: source.url })) })),
  ));

  assert.equal(line.sources.length, 1);
  assert.equal(line.sources[0].url, article);
  assert.deepEqual(roleNotes(person.role_evidence, line.linked), []);
});

test("roles no citation supports are named once, beside the roles that are", () => {
  const notes = roleNotes([
    { roles: ["chef/operator"], sources: [{ label: "Press article", url: "https://whatnow.com/story" }], source_kind: "web", status: "" },
    { roles: ["PRESIDENT/SECRETARY", "STOCKHOLDER"], sources: [], source_kind: "filing", status: "" },
    { roles: ["Stockholder", "President"], sources: [], source_kind: "filing", status: "" },
  ], true);

  assert.deepEqual(notes, [{ label: "President · Secretary · Stockholder", kind: "unlinked" }]);
});

test("a card with no links at all gets no per-role 'unlinked' notes", () => {
  const notes = roleNotes([
    { roles: ["Chief Executive Officer", "Director"], sources: [], source_kind: "filing", status: "" },
  ], false);

  assert.deepEqual(notes, []);
});

test("a claim held for review is surfaced even when its link exists", () => {
  const notes = roleNotes([
    { roles: ["Owner"], sources: [{ label: "Press", url: "https://news.example/story/" }], source_kind: "web", status: "candidate" },
    { roles: ["Owner"], sources: [{ label: "Press", url: "https://news.example/story/" }], source_kind: "web", status: "candidate" },
  ], true);

  assert.deepEqual(notes, [{ label: "Owner", kind: "review" }]);
});
