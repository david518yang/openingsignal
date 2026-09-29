import assert from "node:assert/strict";
import test from "node:test";
import { plainContactSource } from "@/lib/contact-presentation";
import { contactLineParts, contactTypeLabel } from "@/lib/contact-type";
import { contactQuality, leadContactStatus } from "@/lib/contact-quality";
import { selectLeadPhone } from "@/lib/lead-phone-selection";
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
    ["tn_abc_rlps_licenses", "Liquor license"],
    ["ca_abc", "Liquor license"],
    ["tx_franchise_tax_status", "Business filing"],
    ["business_entity", "Business filing"],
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
  assert.equal(plainContactSource([{ label: "TDLR Vecino project", url: "https://www.tdlr.texas.gov/TABS/Search/Project/TABS2026027562" }], ["web_research:alcove_contacts_batch2_20260929"]), "Public record");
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
  assert.equal(contactTypeLabel(["business"]), "Business");
  assert.equal(contactTypeLabel(["contractor"]), "Contractor");
  assert.equal(contactTypeLabel(["General Contractor / Applicant"]), "Contractor");
  assert.equal(contactTypeLabel(["Architect"]), "Permit expediter/designer");
  assert.equal(contactTypeLabel(["Agent for Service of Process"]), "Registered agent");
  assert.equal(contactTypeLabel(["registered_agent"]), "Registered agent");
  assert.equal(contactTypeLabel(["filing_contact"]), "Filing contact");
  assert.equal(contactTypeLabel(["permit contact"]), "Permit contact");
  assert.equal(contactTypeLabel(["licensee alternate"]), "Licensee");
  assert.equal(contactTypeLabel(["applicant_unverified"]), "Unverified");
  assert.equal(contactTypeLabel(["likely owner"]), "Unverified");
  assert.equal(contactTypeLabel([]), null);
  assert.equal(contactTypeLabel(["founder"]), null);
  // An owner role alone does not make the line the owner's; the name must match an owner.
  assert.equal(contactTypeLabel(["owner"]), null);
});

test("sources identify provenance without inventing a recipient role", () => {
  const title = (input: Partial<Parameters<typeof contactLineParts>[0]>) =>
    contactLineParts({ kind: "phone", roles: [], sources: [], ...input }).title;
  assert.equal(title({ value: "(714) 555-0100", origins: ["google_maps"] }), "Business phone");
  assert.equal(title({ value: "7145550100", origins: ["web_research:official_website"] }), "Business phone");
  assert.equal(title({ value: "1-800-555-0100", origins: ["google_maps"] }), "Business phone");
  assert.equal(title({ value: "7145550100", origins: ["google_maps"], sharedNumbers: new Set(["7145550100"]) }), "Business phone");
  assert.equal(title({ value: "6195550100", origins: ["san_diego_county_dehq_food_plan_check:cpra_san_diego_county_dehq_food_plan_check"] }), "Filing contact phone");
  assert.equal(title({ kind: "email", value: "jo@acme-permits.com", origins: ["business_license:cpra_la_county_dph_food_plan_check"] }), "Filing contact email");
  assert.equal(title({ kind: "email", value: "jo@gmail.com", origins: ["business_license:cpra_la_county_dph_food_plan_check"] }), "Filing contact email");
  assert.equal(title({ value: "6615550100", origins: ["health_inspection:kern_county_eh"] }), "Filing contact phone");
  assert.equal(title({ value: "6615550100", origins: ["business_license:bakersfield_pdf"] }), "Filing contact phone");
  assert.equal(title({ value: "6615550100", origins: ["contact_enrichment_v1:ca_sos"] }), "Filing contact phone");
  assert.equal(title({ value: "6615550100", roles: ["Agent for Service of Process"], origins: ["ca_sos"] }), "Registered agent phone");
  assert.equal(title({ value: "6615550100", names: ["Ruth Jang"], roles: ["Owner"], origins: ["agentic_contact_search_v1"], ownerNames: ["RUTH JANG"] }), "Owner phone");
  assert.equal(title({ value: "6615550100", names: ["Pat Lee"], origins: ["agentic_contact_search_v1"], ownerNames: ["Ruth Jang"] }), "Phone · contact type not confirmed");
  assert.equal(title({ value: "6615550100", origins: ["contact_enrichment_v1:web_research"] }), "Phone · contact type not confirmed");
  // A stored contact_type wins over the source.
  assert.equal(title({ value: "6615550100", contactTypes: ["filing_contact"], origins: ["google_maps"] }), "Filing contact phone");
  assert.equal(title({ value: "6615550100", roles: ["Other location"], origins: ["google_maps"] }), "Other location phone");
});

test("every phone and email line names a type and a source", () => {
  assert.deepEqual(contactLineParts({ kind: "phone", roles: [], sources: [], origins: ["google_maps"] }),
    { type: "Business", title: "Business phone", source: "Google Maps" });
  assert.deepEqual(contactLineParts({ kind: "email", roles: ["Owner"], names: ["Maria Garcia"], sources: [], origins: ["ca_sos"], ownerNames: ["Maria Garcia"] }),
    { type: "Owner", title: "Owner email", source: "Secretary of State filing" });
  assert.deepEqual(contactLineParts({ kind: "phone", roles: [], sources: [], origins: ["agentic_contact_search_v1"] }),
    { type: null, title: "Phone · contact type not confirmed", source: "Web search" });
  assert.deepEqual(contactLineParts({ kind: "phone", roles: ["applicant_unverified"], sources: [], origins: ["building_permits"] }),
    { type: "Unverified", title: "Phone · role not verified", source: "Building permit" });
  assert.equal(contactLineParts({ kind: "email", roles: ["city planner"], sources: [] }).title, "City planner email");
  assert.equal(contactLineParts({ kind: "phone", roles: [], sources: [] }).source, null);
});

test("attributed channels keep their stored source slug and contact type", () => {
  const [line] = attributeContacts({ phone_numbers: normalizePhoneNumbers([{ number: "7145550100", source: "google_maps", source_type: "google_maps" }]) });
  assert.deepEqual(line.origins, ["google_maps"]);
  assert.equal(contactLineParts({ ...line, kind: "phone" }).title, "Business phone");
  const [typed] = attributeContacts({ emails: [{ address: "a@b.com", contact_type: "permit contact", source: "building_permits:atlanta_accela" }] });
  assert.deepEqual(typed.contactTypes, ["permit contact"]);
  assert.equal(contactLineParts({ ...typed, kind: "email" }).title, "Permit contact email");
});

test("the contact filter counts every usable phone or email and nothing else", () => {
  const has = (lead: Parameters<typeof contactQuality>[0]) => contactQuality(lead).hasPhoneEmail;
  assert.equal(has({ phone_numbers: [{ number: "4155551212", source: "google_maps" }] }), true);
  assert.equal(has({ phone_numbers: ["(415) 555-1212"] }), true);
  assert.equal(has({ phone_numbers: '[{"number":"4155551212"}]' }), true);
  assert.equal(has({ emails: [{ address: "hi@taco.example" }], phone_numbers: null }), true);
  assert.equal(has({ emails: '["hi@taco.example"]' }), true);
  assert.equal(has({ people: [{ name: "Ruth Jang", role: "owner", phone: "2135550100" }] }), true);
  assert.equal(has({ phone_numbers: [], emails: null, people: [] }), false);
  assert.equal(has({ phone_numbers: [{ number: "N/A" }], emails: [{ address: "not an email" }] }), false);
  assert.equal(has({ people: [{ name: "Ruth Jang", role: "owner" }] }), false);
  // A number held back from outreach upstream is not a way to reach the lead.
  const held = { phone_numbers: [{ number: "5615550100", contact_type: "filing_contact", is_outreach_contact: false }] };
  assert.equal(has(held), false);
  assert.equal(selectLeadPhone(held).phone, null);
  assert.equal(has({ people: [{ name: "Adam Nguyen", role: "Agent for Service of Process", phone: "5615550100", is_outreach_contact: false }] }), false);
  const mixed = { phone_numbers: [{ number: "5615550100", is_outreach_contact: false }, { number: "5615550199", source: "google_maps" }] };
  assert.equal(has(mixed), true);
  assert.equal(selectLeadPhone(mixed).phone, "5615550199");
});

test("lead status names the owner and source, or says the filing has none yet", () => {
  const owner = contactQuality({ people: [{ name: "Maria Garcia", role: "owner", source: "ca_sos", source_url: "https://bizfileonline.sos.ca.gov/search/business/1" }] });
  assert.equal(leadContactStatus(owner).text, "Owner identified: Maria Garcia · Source: Secretary of State filing");

  // The Loco Lemon: a business-license filing with no owner, and no phone or email.
  const locoLemon = contactQuality({ latest_official_filing_date: "2025-12-01", people: [], phone_numbers: [], emails: [], evidence: { business_license: {}, web_presence: {} } });
  assert.equal(leadContactStatus(locoLemon).text, "Owner not found in filing yet · No direct contact yet");

  const business = contactQuality({ phone_numbers: [{ number: "4155551212", source: "google_maps" }] });
  assert.equal(leadContactStatus(business).text, "Business contact only");
  assert.equal(leadContactStatus(contactQuality({})).text, "No direct contact yet");
  const contractorOnly = contactQuality({ phone_numbers: [{ number: "4155551212", role: "General Contractor", source: "building_permits" }] });
  assert.equal(leadContactStatus(contractorOnly).text, "Project contact only");
});

test("a filing that names an owner without a record link never says the owner is missing", () => {
  // CHOROK (75ee8ef7): LA City business license, sole proprietor, no detail URL.
  const chorok = contactQuality({
    latest_official_filing_date: "2025-11-04",
    people: [{ name: "RUTH JANG", role: "Owner (sole proprietor)", source: "business_license:la_city_naics" }],
  });
  assert.equal(chorok.ownerIdentified, false);
  assert.equal(leadContactStatus(chorok).text, "Owner listed: Ruth Jang · Source: Business filing (no record link)");
  assert.doesNotMatch(leadContactStatus(chorok).text, /not found/);
  // UPDOG CAFE (4711ee83): license owner and FBN registered owner.
  const updog = contactQuality({ evidence: { business_license: {} }, people: [
    { name: "JOSEPH SNIPES", role: "license owner", source: "business_license" },
    { name: "AUSTEN YOUNG", role: "FBN registered owner", source: "fbn" },
  ] });
  assert.match(leadContactStatus(updog).text, /^Owner listed: Joseph Snipes · Source: Business filing/);
  // A web-only owner claim with no link still does not count.
  const web = contactQuality({ latest_official_filing_date: "2025-11-04", people: [{ name: "Pat Lee", role: "owner", source: "agentic_contact_search_v1" }] });
  assert.equal(leadContactStatus(web).text, "Owner not found in filing yet · No direct contact yet");
  // The owner's phone line agrees with the status line.
  assert.equal(contactLineParts({ kind: "phone", value: "2135550100", roles: ["Owner"], names: ["RUTH JANG"], sources: [], origins: ["business_license:la_city_naics"], ownerNames: chorok.ownerNames }).title, "Owner phone");
});


test("owner names never override a channel's explicit scope or purpose", () => {
  const base = { kind: "email" as const, value: "hiring@example.com", names: ["Michelle Larson"], ownerNames: ["Michelle Larson"], sources: [], origins: ["ca_sos"] };
  assert.equal(contactLineParts({ ...base, roles: ["Hiring contact"] }).title, "Hiring email");
  assert.equal(contactLineParts({ ...base, roles: ["Owner", "Other location"] }).title, "Other location email");
  assert.equal(contactLineParts({ ...base, roles: ["Business"] }).title, "Business email");
  assert.equal(contactLineParts({ ...base, roles: ["Registered agent", "Owner"] }).title, "Registered agent email");
  assert.equal(contactLineParts({ ...base, roles: ["Owner", "Not an outreach contact"] }).type, "Unverified");
  assert.equal(contactLineParts({ ...base, roles: [] }).title, "Filing contact email");
  assert.equal(contactLineParts({ ...base, roles: ["Owner"] }).title, "Owner email");
  assert.equal(contactLineParts({ ...base, roles: ["Owner"], names: [] }).title, "Filing contact email");
  assert.equal(contactLineParts({ ...base, roles: [], contactTypes: ["corporate"] }).title, "Brand/HQ email");
});
