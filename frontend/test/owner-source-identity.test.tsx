import React from "react";
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {DetailPanelContacts} from "../src/components/detail-panel/DetailPanelContacts";
import {contactQuality, leadContactStatus} from "../src/lib/contact-quality";
import {collectNormalizedPersonContacts} from "../src/lib/person-contacts";
import type {Restaurant} from "../src/lib/api";

const actual = JSON.parse(readFileSync(new URL("./fixtures/chista-owner-source.json",import.meta.url),"utf8"));

test("actual Chistā owner summary names the saved article host", () => {
  const quality = contactQuality(actual);
  assert.equal(leadContactStatus(quality).text,"Owner identified: Paul Qui · Source: austinfoodmagazine.com");
  assert.equal(quality.ownerFromFiling,false);
});

test("actual Chistā rendered panel names the article host and keeps all six roles", () => {
  const original = JSON.stringify(actual);

  const html = renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={actual as Restaurant} allPeople={collectNormalizedPersonContacts(actual)} userContactEnrichments={new Map()} contactEnrichmentTier="pro"/>
  </AppRouterContext.Provider>);

  const text = html.replace(/<[^>]+>/g, "");
  assert.ok(text.includes("Source: austinfoodmagazine.com"));
  assert.ok(!text.includes("Source: Web search"));

  for (const person of actual.people) assert.ok(html.includes(person.name), person.name);

  for (const role of ["Co-owner", "consulting chef", "Executive chef", "Partner", "Beverage director"]) assert.ok(html.toLowerCase().includes(role.toLowerCase()),role);
  assert.ok(html.includes("https://austinfoodmagazine.com/chista-persian-restaurant-austin/"));
  assert.equal(JSON.stringify(actual),original);
});

test("specific known source labels retain their filing, permit, map, social, website and press meaning", () => {
  for (const [source_url,source,expected] of [
    ["https://whatnow.com/austin/story/","web_research","Press"],
    ["https://bizfileonline.sos.ca.gov/record/123","ca_sos","Secretary of State filing"],
    ["https://city.gov/permit/123","building_permit","Building permit"],
    ["https://maps.google.com/place?id=123","google_maps","Google Maps"],
    ["https://instagram.com/p/AbC/","web_research","Instagram"],
    ["https://venue.example/about/","web_research","Business website"],
  ]) {
    const quality=contactQuality({people:[{name:"Maya Chen",role:"Owner",source,source_url}],verified_website_url:"https://venue.example"});
    assert.equal(quality.owner?.source,expected,source_url);
  }
});

test("unsupported and unsafe role URLs do not create an owner or an official site claim", () => {
  for (const source_url of [undefined,"javascript:alert(1)","https://user:secret@news.example/story/","https://news.example/"]) {
    assert.equal(contactQuality({people:[{name:"Maya Chen",role:"Owner",source:"web_research",source_url}]}).owner,null);
  }

  const quality=contactQuality({people:[{name:"Maya Chen",role:"Owner",source:"web_research",source_url:"https://unrecognized.example/story/"}]});
  assert.equal(quality.owner?.source,"unrecognized.example");
  assert.equal(quality.ownerFromFiling,false);
  assert.equal(quality.hasOperatorChannel,false);
});

test("a linked named chef and an unlinked legacy filing preserve existing non-owner and filing fallbacks", () => {
  assert.equal(contactQuality({people:[{name:"Maya Chen",role:"Chef",source:"web_research",source_url:"https://news.example/story/"}]}).owner,null);
  const quality=contactQuality({people:[{name:"Maya Chen",role:"Owner",source:"business_license"}]});
  assert.equal(leadContactStatus(quality).text,"Owner listed: Maya Chen · Source: Business filing");
});

test("summary host comes from a supported role citation instead of an earlier generic homepage", () => {
  const quality=contactQuality({people:[{name:"Maya Chen",role:"Owner",source:"web_research",role_evidence:[{
    roles:["Owner"],source_kind:"web",status:"verified",sources:[
      {label:"Homepage",url:"https://homepage.example/"},
      {label:"Role interview",url:"https://publisher.example/owner-interview/"},
    ],
  }]}]});

  assert.equal(quality.owner?.source,"publisher.example");
});
