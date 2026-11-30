import assert from "node:assert/strict";
import test from "node:test";
import {
  collectWebsiteEvidencePages,
  withVerifiedWebsiteUrls,
} from "@/lib/list-website-provenance";

test("list API contract preserves lead fields and returns only verified website provenance", () => {
  const rows = [{
    id: "chopshop",
    restaurant_name: "CHOPSHOP MEMORIAL CITY",
    phone_numbers: [{ number: "3466592059", source_url: "https://originalchopshop.com/locations/texas/memorialcity/" }],
  }];

  const response = withVerifiedWebsiteUrls(rows, new Map([["chopshop", {
    web_research: {
      found: true,
      best_website_url: "https://originalchopshop.com/",
      verdict: { same_location: true },
      results: [{
        url: "https://originalchopshop.com/locations/texas/memorialcity/",
        kind: "operator_site",
        same_location: true,
        adjudication: { disposition: "public_evidence", may_supply_contacts: true },
      }],
    },
  }]]));

  assert.deepEqual(response[0].phone_numbers, rows[0].phone_numbers);
  assert.equal(response[0].restaurant_name, rows[0].restaurant_name);
  assert.equal(response[0].verified_website_url, "https://originalchopshop.com/");
  assert.deepEqual(response[0].verified_website_urls, ["https://originalchopshop.com/"]);
  assert.equal("evidence" in response[0], false);
});

test("list API leaves foreign or absent evidence neutral", () => {
  const response = withVerifiedWebsiteUrls([{ id: "held", phone_numbers: [{ number: "2125550100" }] }], new Map([["held", {
    web_research: { best_website_url: "https://wrong.example/", verdict: { same_location: false } },
  }]]));

  assert.equal(response[0].verified_website_url, null);
  assert.deepEqual(response[0].verified_website_urls, []);
});

test("list provenance fetches complete PostgREST pages, not one query per lead", async () => {
  const calls: Array<[number, number]> = [];
  const firstPage = Array.from({ length: 1000 }, (_, id) => id);

  const rows = await collectWebsiteEvidencePages(async (from, to) => {
    calls.push([from, to]);

    return from === 0 ? firstPage : [1000];
  });

  assert.equal(rows.length, 1001);
  assert.deepEqual(calls, [[0, 999], [1000, 1999]]);
});
