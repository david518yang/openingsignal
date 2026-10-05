import assert from "node:assert/strict";
import test from "node:test";
import { contactQuality, leadContactStatus } from "@/lib/contact-quality";
import { contactSourceLabel, sourceWord } from "@/lib/contact-presentation";
import { contactFrom } from "@/lib/contact-roles";
import { personRoleDisplay } from "../contactPanelModel";
import type { Person } from "../helpers";

// The Loco Lemon owner as stored on 2026-10-05: reviewed owner/founder, verified
// for the brand, which the backend labeller holds back as role_class "unknown".
const reviewed = {
  name: "Anabelle Lockwood", role: "Founder / Owner", roles: ["Founder / Owner"],
  role_verified: true, owner_verified: true, location_scope: "brand_group", contact_type: "brand_group",
  role_class: "unknown", role_basis: "historical_or_scope_limited_owner_role",
  provenance: { source: "web_research:locolemon_operator_review_20261005", source_url: "https://thelocolemon.godaddysites.com/", source_type: "web_research", source_label: "Web search" },
  source_url: "https://thelocolemon.godaddysites.com/",
  notes: "Role verified for the brand; exact-door activity is pending verification.",
  role_evidence: [{ roles: ["Founder / Owner"], status: "supported", source_kind: "web",
    sources: [{ url: "https://thelocolemon.godaddysites.com/", label: "The Loco Lemon operator website — checked October 5, 2026" }] }],
};

test("a reviewed owner shows as the owner with no scope caveats, on any lead", () => {
  for (const person of [reviewed, { ...reviewed, location_scope: null, contact_type: null, role: "Owner", roles: ["Owner"] }, { ...reviewed, role_class: undefined }]) {
    const role = personRoleDisplay(person as unknown as Person);
    assert.equal(role.external, false);
    assert.equal(role.note, "");
    assert.match(role.label, /Owner/);
    assert.doesNotMatch(role.label, /Unverified/);
    const status = leadContactStatus(contactQuality({ people: [person], phone_numbers: [{ number: "(714) 277-2458", role_class: "business_line" }] })).text;
    assert.match(status, /^Owner identified: Anabelle Lockwood · Source: thelocolemon\.godaddysites\.com$/);
  }
});

test("unreviewed or historical brand roles keep their caveat", () => {
  for (const limit of [{ owner_verified: false }, { role_verified: undefined, owner_verified: undefined }, { role: "Former owner", roles: ["Former owner"] }]) {
    const role = personRoleDisplay({ ...reviewed, ...limit } as unknown as Person);
    assert.notEqual(role.note, "");
  }
});

test("generic web sources and page titles show the site they link to", () => {
  assert.equal(sourceWord("Public web", "https://www.example-cafe.com/about"), "example-cafe.com");
  assert.equal(sourceWord("Web search", "https://news.site.org/a"), "news.site.org");
  assert.equal(sourceWord("Public web", null), "Public web");
  assert.equal(sourceWord("Health permit", "https://ph.lacounty.gov/x"), "Health permit");
  assert.equal(contactSourceLabel({ url: "https://thelocolemon.godaddysites.com/", label: "The Loco Lemon operator website — checked October 5, 2026" }), "thelocolemon.godaddysites.com");
  assert.equal(contactSourceLabel({ url: "https://maps.google.com/?cid=1", label: "Google Maps listing" }), "Google Maps");
  assert.equal(contactFrom({ sourceLabel: "Public web", url: "https://www.example-cafe.com/" } as never)?.label, "example-cafe.com");
});
