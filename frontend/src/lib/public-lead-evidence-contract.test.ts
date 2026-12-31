import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { publicEvidenceRecords } from "./evidence-revocation";
import { normalizeInstagramEvidence } from "./instagram-evidence";
import { toPublicLead } from "./public-lead";
import { PUBLIC_EVIDENCE_FIELDS } from "./public-lead-evidence-fields";
import { resolveVerifiedLeadWebsite, resolvedWebsiteUrl, websitePresentationVetoed } from "./web-presence-resolved";

/** Our own work, unverified guesses, and the building's side of the deal. */
const BLOCKED_FIELDS = [
  "candidate", "candidates", "candidate_name", "candidate_urls", "instagram_candidates",
  "landlord", "landlord_name", "property_owner", "realtor", "broker", "listed_by",
  "reasoning", "relevance_score", "relevance_confidence", "resolver_verdict", "user_id",
  "scout_v1", "serper_address_predecessor", "tavily",
];

const PROOF_FIELDS = {
  source_url: "https://permits.example/123",
  title: "Building permit",
  filing_date: "2026-11-02",
  permit_number: "B-123",
  license_number: "47-998877",
  business_name: "Harbor Noodle",
  entity_name: "Harbor Noodle LLC",
  source_quote: "Tenant improvement for a new restaurant",
  case_manager: "City planner",
};

const camel = (name: string): string => name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase());

function publicEvidence(evidence: Record<string, unknown>) {
  return toPublicLead({ id: "lead-1", evidence }).evidence;
}

describe("public evidence contract", () => {
  for (const field of BLOCKED_FIELDS) {
    it(`never sends ${field}`, () => {
      const secret = `secret-${field}`;

      const sent = JSON.stringify(publicEvidence({
        building_permits: [{ permit_number: "B-1", [field]: secret, record: { [camel(field)]: { name: secret } } }],
        [`web_research:${field}`]: { results: [{ url: "https://a.example", [field.toUpperCase()]: [secret] }] },
      }));

      assert.doesNotMatch(sent, new RegExp(secret));
      assert.match(sent, /B-1/);
    });
  }

  it("allows no candidate, landlord, broker or verdict field by name, except the guarded website list", () => {
    const suspect = PUBLIC_EVIDENCE_FIELDS.filter((name) =>
      /candidate|landlord|broker|realtor$|property_owner|reasoning|resolver|user_id|relevance_/.test(name));

    assert.deepEqual(suspect, ["website_candidates"]);
  });

  it("keeps every proof field", () => {
    assert.deepEqual(publicEvidence({ building_permits: [PROOF_FIELDS] }), { building_permits: [PROOF_FIELDS] });
  });
});

describe("an Instagram record that the resolver rejected", () => {
  const own = { handle: "harbornoodle", profile_url: "https://www.instagram.com/harbornoodle/", resolver_verdict: true };
  const other = { handle: "otherplace", profile_url: "https://www.instagram.com/otherplace/", resolver_verdict: false };

  const rejectedPayloads = {
    "one record": { instagram_analysis: other },
    "a row list": { instagram_analysis: [own, other] },
    "a saved envelope": { instagram_handle_search: { raw_data: other } },
    "a mixed envelope": { instagram_analysis: { raw_data: [own, other] } },
    "a second row lane": { "instagram_analysis:manual_2": other },
  };

  for (const [name, evidence] of Object.entries(rejectedPayloads)) {
    it(`does not reach the browser as ${name}`, () => {
      const sent = publicEvidence({ google_maps: { found: true }, ...Object(publicEvidenceRecords(evidence)) });

      assert.doesNotMatch(JSON.stringify(sent), /otherplace|resolver_verdict/);
    });
  }

  it("leaves the matched account readable", () => {
    const sent = Object(publicEvidence(Object(publicEvidenceRecords({ instagram_analysis: [own, other] }))));

    assert.deepEqual(normalizeInstagramEvidence(sent.instagram_analysis).map((entry) => entry.handle), ["harbornoodle"]);
  });
});

describe("website candidates", () => {
  const official = {
    url: "https://harbornoodle.example/", kind: "operator_website", same_location: true,
    adjudication: { disposition: "public_evidence", may_supply_contacts: true },
  };

  const guess = { url: "https://unverified-guess.example/", from_query: "general", score: 3 };

  const narrowed = (record: Record<string, unknown>) =>
    Object(Object(publicEvidenceRecords({ web_presence: record })).web_presence);

  it("sends only the entries for the presented site, which stays verified", () => {
    const record = narrowed({ best_website_url: official.url, website_candidates: [guess, official] });

    assert.deepEqual(record.website_candidates, [official]);
    assert.equal(resolveVerifiedLeadWebsite({ evidence: { web_presence: record } }), official.url);
  });

  it("sends no list when every entry is a guess", () => {
    const record = narrowed({ official_website: null, website_candidates: [guess] });

    assert.equal("website_candidates" in record, false);
    assert.equal(resolvedWebsiteUrl(record), null);
  });

  it("keeps the rejection of a site", () => {
    const rejected = { ...official, same_location: false };

    assert.equal(websitePresentationVetoed(narrowed({ best_website_url: official.url, website_candidates: [rejected] })), true);
    assert.deepEqual(narrowed({ website_candidates: [{ ...guess, same_location: false }] }).website_candidates, [
      { url: guess.url, same_location: false },
    ]);
  });
});
