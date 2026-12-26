import test from "node:test";
import assert from "node:assert/strict";
import { customerSourceUrl, isNoLinkUrl, NO_LINK_HOSTS, personDisplaySources, uniqueDisplaySources } from "@/lib/customer-source-links";
import filingEchoHosts from "@/lib/filing-echo-hosts.json";
import { presentPressArticles } from "@/lib/press-coverage";
import { isFilingRecordLink } from "@/lib/contact-quality";
import { sourceRecordUrl } from "@/components/detail-panel/sourceUrls";

test("exact Texas taxpayer/outlet citation is clickable without widening filing proof", () => {
  const url = "https://data.texas.gov/resource/jrea-zgmq.json?taxpayer_number=32106777736&outlet_number=1";
  assert.equal(customerSourceUrl(url), url);
  assert.equal(isFilingRecordLink(url), false);
  assert.deepEqual(personDisplaySources([{ label: "Government record", url }], [], [
    { field: "Taxpayer / outlet registrant role", sources: [{ label: "Government record", url }] },
  ]), [{ label: "Government record", url, fields: ["Name", "Taxpayer / outlet registrant role"] }]);

  for (const invalid of [
    url.replace("https:", "http:"), url.replace("data.texas.gov", "data.texas.gov.evil.test"),
    url.replace("data.texas.gov", "data.texas.gov:443"), url.replace("data.texas.gov", "user@data.texas.gov"),
    url.replace("jrea-zgmq", "aaaa-bbbb"), url.split("?")[0],
    url.replace("&outlet_number=1", ""), url.replace("32106777736", "3210677773"),
    url.replace("outlet_number=1", "outlet_number=one"), url.replace("outlet_number=1", "outlet_number="),
    `${url}&outlet_number=2`, `${url}&taxpayer_number=32106777736`,
    `${url}&$limit=100`, `${url}#record`, `${url}&format=json`,
  ]) assert.equal(customerSourceUrl(invalid), null, invalid);
});

test("source links keep readable records and suppress raw JSON endpoints", () => {
  assert.equal(customerSourceUrl("https://data.colorado.gov/resource/u7sb-g482.json"), null);
  assert.equal(customerSourceUrl("https://data.colorado.gov/resource/u7sb-g482"), null);
  assert.equal(customerSourceUrl("https://data.colorado.gov/api/views/u7sb-g482"), null);
  assert.equal(customerSourceUrl("https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/123"),
    "https://bizfileonline.sos.ca.gov/api/report/GetImageByNum/123");
  assert.equal(customerSourceUrl("https://city.gov/records?format=json"), null);
  assert.equal(customerSourceUrl("https://city.gov/records/123"), "https://city.gov/records/123");
});

test("CA ABC links open the licence page, never the daily export zip", () => {
  const zip = "https://www.abc.ca.gov/wp-content/uploads/DailyExport-CSV.zip";
  const page = "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=677099";
  assert.equal(customerSourceUrl(zip), null);
  const license = { file_number: "00677099", license_number: "677099", details_url: page };
  assert.equal(sourceRecordUrl("abc_licenses", license), page);
  assert.equal(sourceRecordUrl("abc_licenses", { source_url: zip, source_record_url: page, licenses: [license] }), page);
  // Not on the public lookup yet: no link rather than the zip.
  assert.equal(sourceRecordUrl("abc_licenses", { source_url: zip, source_record_url: zip, licenses: [{ file_number: "00681531" }] }), null);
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

test("comingsoonproject.com is never a customer link", () => {
  for (const url of ["https://comingsoonproject.com/la/some-cafe", "https://www.comingsoonproject.com/x", "comingsoonproject.com/x"]) {
    assert.equal(isNoLinkUrl(url), true, url);
    assert.equal(customerSourceUrl(url), null, url);
  }

  assert.equal(isNoLinkUrl("https://notcomingsoonproject.com/x"), false);
  assert.equal(customerSourceUrl("https://eater.com/x"), "https://eater.com/x");
});

test("hide-list filing mirrors and lead sellers are never a link or a press card", () => {
  for (const url of [
    "https://www.hyperlikely.com/location/x/region/sac/", "https://akuso.us/en/soon/x",
    "https://626food.com/arcadia/coming-soon/", "https://liquorlicensefeed.com/states/ca/counties/humboldt-county",
    "https://ribbonleads.com/venue/bts-yoojung-hawaiian-gardens-ca-683791", "https://www.zabalist.com/projects/TABS1",
    "https://texasnewopenings.com/openings/b/bonjuk-381128",
    "https://pourwire.com/tx/houston/x", "https://floridanewopenings.com/openings/x",
    "https://kitchenchecked.com/fl/miami/x", "https://data.tallahassee.com/restaurant-inspections/x",
    "https://barcomps.com/tx/x", "https://boozereports.com/tx/x",
    "https://permitcore.io/permits/x", "https://txlicense-leads.quietworklabs.workers.dev/x",
  ]) {
    assert.equal(isNoLinkUrl(url), true, url);
    assert.equal(customerSourceUrl(url), null, url);
  }

  // whatnow.com sells leads but is real local press: it stays.
  assert.equal(isNoLinkUrl("https://whatnow.com/sacramento/restaurants/x/"), false);
  // Official government permit/licensing portals are never echo hosts.
  assert.equal(isNoLinkUrl("https://mybuildingpermit.com/permit/123"), false);
  assert.equal(isNoLinkUrl("https://www.myfloridalicense.com/LicenseDetail.asp?SID=&id=123"), false);

  const rows = presentPressArticles([
    { url: "https://ribbonleads.com/venue/bts-yoojung-hawaiian-gardens-ca-683791", title: "BTS Yoojung" },
    { url: "https://www.sacbee.com/food/der-biergarten.html", title: "Der Biergarten opens on the waterfront" },
  ], "BTS Yoojung");

  assert.deepEqual(rows.map(r => r.host), ["sacbee.com"]);
});

test("NO_LINK_HOSTS is the backend filing-echo list", () => {
  assert.deepEqual([...NO_LINK_HOSTS], filingEchoHosts.hosts);
  assert.ok(NO_LINK_HOSTS.includes("comingsoonproject.com"));
});
