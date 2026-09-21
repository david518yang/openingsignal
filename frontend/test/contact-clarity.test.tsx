import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import type { Restaurant } from "../src/lib/api";
import type { Person } from "../src/components/detail-panel/helpers";

function render(phone_numbers: unknown[], people: Person[] = []) {
  const restaurant = {id: "contact-fixture", restaurant_name: "Love Notes Coffee & Wine", phone_numbers, people} as Restaurant;
  return renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
    <DetailPanelContacts restaurant={restaurant} allPeople={people} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />
  </AppRouterContext.Provider>);
}

test("directory number has usable provenance without an unknown-role label", () => {
  const html = render([{number:"9175017567", source_url:"https://business.glaaacc.org/list/member/love-notes-1160", source_title:"Love Notes Coffee, LLC dba Love Notes Coffee & Wine"}]);
  assert.match(html, /Number from directory/);
  assert.match(html, /Business directory/);
  assert.match(html, /tel:\+19175017567/);
  assert.doesNotMatch(html, /Contact type unknown|Owner not yet identified|323.*292/);
});

test("specific operator roles render before clearly qualified project contacts", () => {
  const html = render([{number:"2125550100", role:"city planner", source:"permit", source_url:"https://city.gov/permit/10"}], [
    {name:"Pat Planner", role:"city planner", attribution_sources:[{label:"City permit",url:"https://city.gov/permit/10"}]},
    {name:"Montrese Chandler", role:"founder", attribution_sources:[{label:"WhatNow LA",url:"https://whatnow.com/story"}]},
    {name:"Jo Member", role:"managing_member", attribution_sources:[{label:"Business filing",url:"https://state.gov/filing"}]},
  ]);
  assert.ok(html.indexOf("Montrese Chandler") < html.indexOf("Pat Planner"));
  assert.match(html, /Founder/);
  assert.match(html, /Managing member/);
  assert.match(html, /City planner/);
  assert.match(html, /Operator relationship not confirmed/);
  assert.match(html, /Project &amp; filing contacts/);
  assert.match(html, /Person source:/);
});

test("display changes do not reveal another user's provider lookup", () => {
  const html = render([], [{name:"Private Person",role:"owner",phone:"2125550199",email:"private@example.com",retrieved_at:"2026-09-20",sources:["searchbug"]}]);
  assert.doesNotMatch(html, /2125550199|private@example.com/);
  assert.match(html, /Enrich/);
});
