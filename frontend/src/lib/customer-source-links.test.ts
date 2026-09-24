import test from "node:test";
import assert from "node:assert/strict";
import { customerSourceUrl, personDisplaySources, uniqueDisplaySources } from "@/lib/customer-source-links";

test("source links keep readable records and suppress raw JSON endpoints", () => {
  assert.equal(customerSourceUrl("https://data.colorado.gov/resource/u7sb-g482.json"), null);
  assert.equal(customerSourceUrl("https://data.colorado.gov/resource/u7sb-g482"), null);
  assert.equal(customerSourceUrl("https://data.colorado.gov/api/views/u7sb-g482"), null);
  assert.equal(customerSourceUrl("https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/123"),
    "https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/123");
  assert.equal(customerSourceUrl("https://city.gov/records?format=json"), null);
  assert.equal(customerSourceUrl("https://city.gov/records/123"), "https://city.gov/records/123");
});

test("person citations appear once with every supported field", () => {
  const citation = { label: "City filing", url: "https://city.gov/records/123" };
  const sources = personDisplaySources([citation, citation], [
    { kind: "phone", sources: [citation] },
    { kind: "email", sources: [citation] },
  ], [{ field: "Filing agent role", sources: [citation] }]);
  assert.deepEqual(sources, [{ ...citation, fields: ["Name", "Phone", "Email", "Filing agent role"] }]);
  assert.deepEqual(uniqueDisplaySources([citation, citation]), [citation]);
});
