import assert from "node:assert/strict";
import test from "node:test";
import { plainContactSource } from "@/lib/contact-presentation";
import { contactLineParts, contactTypeLabel } from "@/lib/contact-type";
import { contactQuality, contactTier, leadContactStatus } from "@/lib/contact-quality";
import { normalizePhoneNumbers } from "@/lib/restaurant-contacts";
import { attributeContacts } from "@/lib/contact-attribution";

test("stored source slugs map to one plain-word source", () => {
  const cases: [string, string][] = [
    ["google_maps", "Google Maps"],
    ["web_presence", "Business website"],
    ["ca_sos:statement_of_information", "Secretary of State filing"],
    ["contact_enrichment_v1:ca_sos", "Secretary of State filing"],
    ["abc_licenses", "Liquor license"],
    ["tx_tabc_license", "Liquor license"],
    ["health_plan_check:fl_state_dbpr_plan_review", "Health permit"],
    ["san_diego_county_dehq_food_plan_check:cpra", "Health permit"],
    ["building_permits:glendale_energov", "Building permit"],
    ["nashville_building_permit", "Building permit"],
    ["business_license:business_license", "Business filing"],
    ["fountainvalley_hdl", "Business filing"],
    ["tx_sales_tax", "Business filing"],
    ["fbn_filing", "Business filing"],
    ["instagram_analysis:profile_bio", "Instagram"],
    ["press_coverage:sf_chronicle", "Press"],
    ["media_feed:whatnow_la", "Press"],
    ["agentic_contact_search_v1", "Web search"],
    ["contact_enrichment_v1:web_research", "Web search"],
    ["web_presence_serper", "Business website"],
    ["searchbug", "Contact lookup"],
    ["seattle_preopen_sources_v1", "Public web"],
    ["manual_audit", "Public web"],
  ];
  for (const [slug, expected] of cases) assert.equal(plainContactSource([], [slug]), expected, slug);
});

test("recorded links decide the source before stored slugs", () => {
  assert.equal(plainContactSource([{ label: "google.com", url: "https://www.google.com/maps/place/x" }], ["web_research"]), "Google Maps");
  assert.equal(plainContactSource([{ label: "thelocolemon", url: "https://instagram.com/thelocolemon" }]), "Instagram");
  assert.equal(plainContactSource([{ label: "Fountain Valley business license", url: "https://data.fountainvalley.gov/bl/1" }]), "Business filing");
  assert.equal(plainContactSource([{ label: "data.city.gov", url: "https://data.city.gov/x" }], ["business_license"]), "Business filing");
  assert.equal(plainContactSource([{ label: "data.city.gov", url: "https://data.city.gov/x" }]), "Public record");
  // A restaurant page title never picks the source category.
  assert.equal(plainContactSource([{ label: "Building 21 Press Bar", url: "https://building21.example/contact" }]), "Public web");
  assert.equal(plainContactSource([{ label: "ABC license", url: null }]), "Liquor license");
  assert.equal(plainContactSource([]), null);
});

test("website sources need a verified site and directories never pass as one", () => {
  const page = { label: "Sweetwaters", url: "https://www.sweetwaters.example/contact" };
  assert.equal(plainContactSource([page], ["official_website"], ["https://sweetwaters.example/"]), "Business website");
  assert.equal(plainContactSource([page], ["official_website"], []), "Public web");
  assert.equal(plainContactSource([{ label: "Official website", url: "https://business.glaaacc.org/list/member/love-notes-1160" }], ["official_website"], ["https://business.glaaacc.org/"]), "Public web");
  assert.equal(plainContactSource([{ label: "Official website", url: null }], ["official_website"]), "Business website");
});

test("recorded roles map to a contact type, and unknown stays unknown", () => {
  assert.equal(contactTypeLabel(["owner"]), "Owner");
  assert.equal(contactTypeLabel(["business"]), "Business");
  assert.equal(contactTypeLabel(["contractor"]), "Contractor");
  assert.equal(contactTypeLabel(["General Contractor / Applicant"]), "Contractor");
  assert.equal(contactTypeLabel(["Agent for Service of Process"]), "Registered agent");
  assert.equal(contactTypeLabel(["registered_agent"]), "Registered agent");
  assert.equal(contactTypeLabel(["filing_contact"]), "Filing contact");
  assert.equal(contactTypeLabel(["permit contact"]), "Filing contact");
  assert.equal(contactTypeLabel(["licensee alternate"]), "Filing contact");
  assert.equal(contactTypeLabel(["applicant_unverified"]), "Unverified");
  assert.equal(contactTypeLabel(["likely owner"]), "Unverified");
  assert.equal(contactTypeLabel([]), null);
  assert.equal(contactTypeLabel(["founder"]), null);
});

test("every phone and email line names a type and a source", () => {
  assert.deepEqual(contactLineParts({ kind: "phone", roles: [], sources: [], origins: ["google_maps"] }),
    { type: "Business", title: "Business phone", source: "Google Maps" });
  assert.deepEqual(contactLineParts({ kind: "email", roles: [], names: ["Maria Garcia"], sources: [], origins: ["ca_sos"], ownerNames: ["Maria Garcia"] }),
    { type: "Owner", title: "Owner email", source: "Secretary of State filing" });
  assert.deepEqual(contactLineParts({ kind: "phone", roles: [], sources: [], origins: ["agentic_contact_search_v1"] }),
    { type: null, title: "Phone · contact type not confirmed", source: "Web search" });
  assert.deepEqual(contactLineParts({ kind: "phone", roles: ["applicant_unverified"], sources: [], origins: ["building_permits"] }),
    { type: "Unverified", title: "Phone · role not verified", source: "Building permit" });
  assert.equal(contactLineParts({ kind: "email", roles: ["city planner"], sources: [] }).title, "City planner email");
  assert.equal(contactLineParts({ kind: "phone", roles: [], sources: [] }).source, null);
});

test("attributed channels keep their stored source slug for the line label", () => {
  const [line] = attributeContacts({ phone_numbers: normalizePhoneNumbers([{ number: "7145550100", source: "google_maps", source_type: "google_maps" }]) });
  assert.deepEqual(line.origins, ["google_maps"]);
  assert.equal(contactLineParts({ ...line, kind: "phone" }).title, "Business phone");
});

test("cards collapse contact quality into three tiers", () => {
  assert.equal(contactTier({ ownerIdentified: true, hasPhoneEmail: false }).tier, "owner");
  assert.equal(contactTier({ ownerIdentified: true, hasPhoneEmail: false }).label, "Owner identified");
  assert.equal(contactTier({ ownerIdentified: false, hasPhoneEmail: true }).label, "Business contact only");
  assert.equal(contactTier({ ownerIdentified: false, hasPhoneEmail: false }).label, "No direct contact yet");
  assert.equal(contactTier(contactQuality({ phone_numbers: [{ number: "4155551212", source: "google_maps" }] })).tier, "business");
  assert.equal(contactTier(contactQuality({})).tier, "none");
  const owner = contactQuality({ people: [{ name: "Maria Garcia", role: "owner", sources: ["business_license"], source_url: "https://state.example/license/1" }] });
  assert.equal(contactTier(owner).tier, "owner");
});

test("lead status names the owner and source, or says the filing has none yet", () => {
  const owner = contactQuality({ people: [{ name: "Maria Garcia", role: "owner", source: "ca_sos", source_url: "https://bizfileonline.sos.ca.gov/search/business/1" }] });
  assert.deepEqual(leadContactStatus(owner), { owner: "Owner identified: Maria Garcia · Source: Secretary of State filing", reach: null });

  // The Loco Lemon: a business-license filing with no owner, and no phone or email.
  const locoLemon = contactQuality({ latest_official_filing_date: "2025-12-01", people: [], phone_numbers: [], emails: [], evidence: { business_license: {}, web_presence: {} } });
  assert.deepEqual(leadContactStatus(locoLemon), { owner: "Owner: not found in filing yet", reach: "No direct contact yet" });
  assert.deepEqual(leadContactStatus(contactQuality({ evidence: { business_license: {} } })).owner, "Owner: not found in filing yet");

  const business = contactQuality({ phone_numbers: [{ number: "4155551212", source: "google_maps" }] });
  assert.deepEqual(leadContactStatus(business), { owner: null, reach: "Business contact only" });
  assert.deepEqual(leadContactStatus(contactQuality({})), { owner: null, reach: "No direct contact yet" });
});
