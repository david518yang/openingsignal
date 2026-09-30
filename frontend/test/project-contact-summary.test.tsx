import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { TooltipProvider } from "../src/components/ui/tooltip";
import { RestaurantCardCompact } from "../src/components/RestaurantCardCompact";
import { DetailPanelContacts } from "../src/components/detail-panel/DetailPanelContacts";
import { collectNormalizedPersonContacts } from "../src/lib/person-contacts";
import type { Restaurant } from "../src/lib/api";
import type { Person } from "../src/components/detail-panel/helpers";
import retained from "./fixtures/watershed-project-contacts.json";

const restaurant = {...retained, operational_status:"pre_open", city:"Austin", state:"TX", phone_numbers:[], emails:[]} as unknown as Restaurant;
function wrap(children: React.ReactNode) {
  return renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}><TooltipProvider>{children}</TooltipProvider></AppRouterContext.Provider>);
}

test("retained Watershed list summary does not turn development partners into owners", () => {
  const html = wrap(<RestaurantCardCompact restaurant={restaurant} />);
  assert.match(html, /Development partner \(Verified Hospitality\)/);
  assert.doesNotMatch(html, /Project or filing contact/);
  assert.doesNotMatch(html, /Owner identified/);
});

test("retained Watershed detail preserves all names, exact roles and source links", () => {
  const people = collectNormalizedPersonContacts(restaurant) as Person[];
  const html = wrap(<DetailPanelContacts restaurant={restaurant} allPeople={people} userContactEnrichments={new Map()} contactEnrichmentTier="pro" />);
  for (const name of ["Patrick Gartner", "Austin Pfiester", "Austin Berry", "Walter Long"]) assert.match(html, new RegExp(name));
  assert.match(html, /Development partner \(Verified Hospitality\)/);
  assert.match(html, /Development partner \(Lost Herd Enterprises\)/);
  assert.match(html, /Property owner · Landlord/);
  assert.match(html, /Operator relationship not confirmed/);
  assert.match(html, /href="https:\/\/austin.culturemap.com\/news\/restaurants-bars\/watershed-opening-muy-yum-thoroughbread\/"/);
  assert.doesNotMatch(html, /Owner identified/);
});

test("a real restaurant owner keeps the owner summary alongside project contacts", () => {
  const html = wrap(<RestaurantCardCompact restaurant={{...restaurant, people:[...retained.people, {name:"Maya Chen",role:"Owner / operator",source_url:"https://example.com/team"}]}} />);
  assert.match(html, /Owner identified/);
});
