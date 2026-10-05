import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {DetailPanelContacts} from "../src/components/detail-panel/DetailPanelContacts";
import {RestaurantEmails} from "../src/components/RestaurantEmails";
import type {Restaurant} from "../src/lib/api";
import {collectNormalizedPersonContacts} from "../src/lib/person-contacts";

const inbox={address:"castlerock@ramirezhg.com",source:"web_presence",source_type:"official_website",
 contact_type:"business",source_url:"https://losdospotrillos.com/",notes:"website"};
function render(emails: unknown[]) {
 const restaurant={id:"fc4ec9b5-20be-432f-89b1-e6691357b288",restaurant_name:"Los Dos Potrillos",emails} as Restaurant;
 const allPeople=collectNormalizedPersonContacts(restaurant);
 return renderToStaticMarkup(<AppRouterContext.Provider value={{back(){},forward(){},refresh(){},push(){},replace(){},prefetch(){}}}>
  <DetailPanelContacts restaurant={restaurant} allPeople={allPeople} userContactEnrichments={new Map()} contactEnrichmentTier="pro"/>
 </AppRouterContext.Provider>);
}

for (const flags of [{is_outreach_contact:false},{verification_status:"held"},{verification_status:"rejected"},{location_scope:"other_location"}]) {
 test(`saved exclusion has no active mail link or positive summary: ${JSON.stringify(flags)}`,()=>{
  const email={...inbox,...flags};
  const html=render([email]);
  assert.doesNotMatch(html,/mailto:castlerock@ramirezhg.com|Business contact only/);
  assert.match(html,/No direct contact yet/);
  assert.doesNotMatch(renderToStaticMarkup(<RestaurantEmails value={[email]}/>),/mailto:/);
 });
}

test("actual unflagged Loveland mailbox remains a business email with its original source",()=>{
 const html=render([inbox]);
 assert.match(html,/mailto:castlerock@ramirezhg.com/);
 assert.match(html,/Business email/);
 assert.match(html,/https:\/\/losdospotrillos.com\//);
 assert.doesNotMatch(html,/Owner email|Castle Rock (?:location|owner)/);
});

test("unverified metadata qualifies the role without hiding an otherwise usable inbox",()=>{
 const html=render([{...inbox,verification_status:"unverified"}]);
 assert.match(html,/mailto:castlerock@ramirezhg.com/);
 assert.doesNotMatch(html,/Business email|Unverified|role not verified/);
 assert.match(html,/Contact type not confirmed/);
});

test("independent verified business proof does not borrow rejected person names or sources",()=>{
 const html=render([{...inbox,is_outreach_contact:true,verification_status:"verified",source_url:"https://losdospotrillos.com/contact"},
  {...inbox,is_outreach_contact:false,person_name:"Rejected Person",role:"Owner",source_url:"https://state.example/person/1"}]);
 assert.match(html,/mailto:castlerock@ramirezhg.com/);
 assert.match(html,/https:\/\/losdospotrillos.com\/contact/);
 assert.doesNotMatch(html,/Rejected Person|state.example|Owner email/);
});
