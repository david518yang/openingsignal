import assert from "node:assert/strict";
import test from "node:test";
import { contactQuality } from "@/lib/contact-quality";
import { withVerifiedWebsiteUrls } from "@/lib/list-website-provenance";
import { contactLineLabel, selectLeadPhone, selectedPhoneLabel, verifiedLeadWebsites } from "@/lib/lead-phone-selection";

/**
 * Sweetwaters (Fort Lauderdale) shape: the older DBPR filing phone is stored
 * first, the business number from the operator's contact page second, and the
 * contact page lives on a different domain than the Maps first-party site.
 */
const filingPhone = {
  label: "Filing contact (role not specified)", number: "(714) 998-7574", digits: "7149987574",
  source: "health_plan_check:fl_state_dbpr_plan_review", contact_type: "filing_contact",
  source_url: "https://www2.myfloridalicense.com/sto/file_download/extracts/newfood.csv",
  attribution_sources: [{ url: "https://www2.myfloridalicense.com/sto/file_download/extracts/HR_plan_review.csv", label: "www2.myfloridalicense.com" }],
};

const websitePhone = {
  label: "Number from website", number: "(954) 231-7777", digits: "9542317777",
  source: "official_website", source_type: "official_website", contact_type: "business",
  source_url: "https://www.sweetwatersrestaurant.com/contact", source_title: "Sweetwaters contact page",
  attribution_sources: [{ url: "https://www.sweetwatersrestaurant.com/contact", label: "Sweetwaters contact page" }],
};

const evidence = {
  google_maps: { found: true, website: "https://www.sweetwatersfl.com/", address_matched: true },
  web_research: {
    found: true, same_location: true, website: "https://www.sweetwatersrestaurant.com/contact",
    official_website: { url: "https://www.sweetwatersrestaurant.com/contact", title: "Official website" },
    verdict: { same_location: true, customer_ready: true },
    results: [{
      url: "https://www.sweetwatersrestaurant.com/contact", kind: "operator_site", source_type: "operator_website", same_location: true,
      adjudication: { disposition: "public_evidence", may_supply_contacts: true, relationship: "same_entity_same_location" },
    }],
  },
};

const hydrated = { phone_numbers: [filingPhone, websitePhone], emails: [], people: [], evidence };

test("hydrated Sweetwaters card selects the website phone and labels that phone", () => {
  const selection = selectLeadPhone(hydrated);
  assert.equal(selection.phone, "(954) 231-7777");
  assert.equal(selection.channel?.value, "(954) 231-7777");
  assert.equal(selectedPhoneLabel(selection), "Number from website");
  assert.equal(contactQuality(hydrated).label, "Number from website");
  // The label is exactly what the detail panel prints for the same line.
  assert.equal(contactLineLabel("phone", selection.channel!.roles, selection.channel!.sources, selection.verifiedWebsites), "Number from website");
});

test("list rows reach the same selection and label through the compact provenance fields", () => {
  const [listRow] = withVerifiedWebsiteUrls([{ id: "sweetwaters", phone_numbers: [filingPhone, websitePhone], emails: [], people: [] }], new Map([["sweetwaters", evidence]]));
  // The contact page is a second verified domain; the list must carry it, not just the first URL.
  assert.ok(listRow.verified_website_urls.includes("https://www.sweetwatersrestaurant.com/contact"));
  assert.equal(listRow.verified_website_url, listRow.verified_website_urls[0]);
  assert.equal("evidence" in listRow, false);
  assert.deepEqual(verifiedLeadWebsites(listRow), listRow.verified_website_urls);
  const selection = selectLeadPhone(listRow);
  assert.equal(selection.phone, "(954) 231-7777");
  assert.equal(selectedPhoneLabel(selection), "Number from website");
  assert.equal(contactQuality(listRow).label, contactQuality(hydrated).label);
});

test("without a verified site the filing phone keeps its filing label", () => {
  const input = { phone_numbers: [filingPhone, websitePhone], emails: [], people: [] };
  const selection = selectLeadPhone(input);
  assert.equal(selection.phone, "(714) 998-7574");
  assert.match(selectedPhoneLabel(selection) ?? "", /Filing contact/);
  // Same text the detail panel prints for that filing line.
  assert.equal(contactQuality(input).label, "Filing contact");
});

test("a person's own number yields no channel label and the summary stays generic", () => {
  const selection = selectLeadPhone({ people: [{ name: "Maya Chen", role: "owner", phone: "4045550199", confidence: 0.9 }], phone_numbers: [] });
  assert.equal(selection.phone, "4045550199");
  assert.equal(selection.channel, null);
  assert.equal(selectedPhoneLabel(selection), null);
});
