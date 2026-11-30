import assert from "node:assert/strict";
import test from "node:test";
import {normalizeEmails} from "./restaurant-contacts";
import {attributeContacts} from "./contact-attribution";
import {contactLineParts} from "./contact-type";
import {contactQuality} from "./contact-quality";
import {contactCompanyPayload} from "./hubspot/core";
import {leadPayload} from "./salesforce/core";
import {collectNormalizedPersonContacts} from "./person-contacts";

// Persisted Loveland shape: the mailbox name alone proves no branch identity.
const listed = {address:"castlerock@ramirezhg.com", notes:"website", source:"web_presence",
 source_url:"https://losdospotrillos.com/", source_type:"official_website", contact_type:"business",
 source_title:"Home - Los Dos Potrillos - Mexican Restaurant in CO", location_proof:"name_domain",
 attribution_sources:[{url:"https://losdospotrillos.com/", source:"web_presence", source_url:"https://losdospotrillos.com/"}]};

const lead = (emails: unknown) => ({restaurant_name:"Los Dos Potrillos",address:"6015 Sky Pond Drive",city:"Loveland",emails});

for (const metadata of [{is_outreach_contact:false}, {location_scope:"other_location"},
 {verification_status:"held"}, {verification_status:"held_for_review"}, {verification_status:"rejected"},
 {verification_status:"revoked"}, {verification_status:"superseded"}, {verification_status:"candidate"}, {verification_status:"conflict"}]) {
 test(`explicit email exclusion reaches Contacts and both CRM payloads: ${JSON.stringify(metadata)}`,()=>{
  const row={...listed,...metadata};
  assert.deepEqual(attributeContacts(lead([row])),[]);
  assert.equal(contactQuality(lead([row])).hasPhoneEmail,false);
  assert.equal(leadPayload(lead([row])).Email,undefined);
  assert.doesNotMatch(JSON.stringify(contactCompanyPayload(lead([row]))),/castlerock@ramirezhg\.com/);
 });
}

test("normalization retains verification, scope, role, notes and all explicit source URLs",()=>{
 const row={...listed,role:"Business inquiries",roles:["Business inquiries"],verification_status:"unverified",
  location_scope:"brand_wide",is_outreach_contact:true,
  source_urls:["https://losdospotrillos.com/about"], source_record_url:"https://state.example/record/1",
  attribution_sources:[{source_url:"https://losdospotrillos.com/contact",label:"Contact page",role:"Business inquiries",notes:"Group inbox"}]};

 const [email]=normalizeEmails([row]);
 assert.equal(email.verification_status,"unverified");
 assert.equal(email.source_type,"official_website");
 assert.equal(email.location_scope,"brand_wide");
 assert.equal(email.is_outreach_contact,true);
 assert.equal(email.role,"Business inquiries");
 assert.deepEqual(email.roles,["Business inquiries"]);
 assert.equal(email.notes,"website");
 assert.equal(email.attribution_sources?.[0].url,"https://losdospotrillos.com/contact");
 assert.equal(email.attribution_sources?.[0].role,"Business inquiries");
 assert.equal(email.attribution_sources?.[0].notes,"Group inbox");
 const [contact]=attributeContacts(lead(normalizeEmails([row])));
 assert.ok(contact.sources.some(s=>s.url==="https://losdospotrillos.com/contact"));
 assert.ok(contact.sources.some(s=>s.url==="https://losdospotrillos.com/about"));
 assert.ok(contact.sources.some(s=>s.url==="https://state.example/record/1"));
 assert.equal(contactLineParts(contact).type,"Unverified");
});

for (const metadata of [{},{verification_status:"unknown"},{verification_status:"unverified"},
 {location_scope:"brand_wide",contact_type:"brand_hq"}]) {
 test(`legacy, uncertain or brand emails remain usable without guessed names: ${JSON.stringify(metadata)}`,()=>{
  const value=lead([{...listed,...metadata}]);
  const [contact]=attributeContacts(value);
  assert.equal(contact.value,listed.address);
  assert.deepEqual(contact.names,[]);
  assert.equal(contactQuality(value).hasPhoneEmail,true);
  assert.equal(leadPayload(value).Email,listed.address);
  assert.match(JSON.stringify(contactCompanyPayload(value)),/castlerock@ramirezhg\.com/);
 });
}

test("unflagged duplicate cannot revive a held email in either order",()=>{
 for (const emails of [[listed,{...listed,is_outreach_contact:false}],[{...listed,is_outreach_contact:false},listed]]) {
  assert.deepEqual(attributeContacts(lead(emails)),[]);
  assert.equal(leadPayload(lead(emails)).Email,undefined);
  assert.doesNotMatch(JSON.stringify(contactCompanyPayload(lead(emails))),/castlerock@ramirezhg\.com/);
 }
});

test("a separate verified business inbox survives an unrelated rejected person association",()=>{
 const verified={...listed,source_url:"https://losdospotrillos.com/contact",verification_status:"verified",is_outreach_contact:true};
 const rejected={...listed,person_name:"Unrelated Person",role:"Owner",verification_status:"rejected",source_url:"https://state.example/person/1"};

 for (const emails of [[verified,rejected],[rejected,verified]]) {
  const [contact]=attributeContacts(lead(emails));
  assert.equal(contact.value,listed.address);
  assert.deepEqual(contact.names,[]);
  assert.deepEqual(contact.roles,["business"]);
  assert.equal(contact.sources.some(s=>s.url==="https://state.example/person/1"),false);
  assert.equal(leadPayload(lead(emails)).Email,listed.address);
  assert.match(JSON.stringify(contactCompanyPayload(lead(emails))),/castlerock@ramirezhg\.com/);
 }
});

test("verified flags cannot override the same rejected business proof or same-page person proof",()=>{
 const verified={...listed,verification_status:"verified",is_outreach_contact:true};

 for (const rejected of [{...listed,verification_status:"rejected"},{...listed,person_name:"Person",verification_status:"rejected"}]) {
  assert.deepEqual(attributeContacts(lead([verified,rejected])),[]);
 }
});

test("held named email cannot create an active person channel",()=>{
 assert.equal(collectNormalizedPersonContacts(lead([{...listed,person_name:"Contact Name",verification_status:"held"}])).length,0);
});

test("held nested email is not usable while the named person remains",()=>{
 const value={restaurant_name:"Los Dos Potrillos",people:[{name:"Contact Name",role:"Business contact",emails:[{...listed,is_outreach_contact:false}]}]};
 const [person]=collectNormalizedPersonContacts(value);
 assert.equal(person.emails?.length,0);
 assert.doesNotMatch(JSON.stringify(contactCompanyPayload(value)),/castlerock@ramirezhg\.com/);
});


test("a copied person scalar cannot revive a held nested email",()=>{
 const value={restaurant_name:"Los Dos Potrillos",people:[{name:"Contact Name",role:"Business contact",
  email:listed.address,emails:[{...listed,is_outreach_contact:false}]}]};

 const [person]=collectNormalizedPersonContacts(value);
 assert.equal(person.email,null);
 assert.equal(person.emails?.length,0);
 assert.doesNotMatch(JSON.stringify(contactCompanyPayload(value)),/castlerock@ramirezhg\.com/);
});


test("URL fragments and trailing slashes cannot manufacture independent clearance",()=>{
 const verified={...listed,is_outreach_contact:true,verification_status:"verified",source_url:"https://losdospotrillos.com/contact/#business",attribution_sources:[]};
 const rejected={...listed,person_name:"Person",verification_status:"rejected",source_url:"https://losdospotrillos.com/contact#person",attribution_sources:[]};
 assert.deepEqual(attributeContacts(lead([verified,rejected])),[]);
});


test("scheme and tracking aliases cannot manufacture independent clearance",()=>{
 const verified={...listed,is_outreach_contact:true,verification_status:"verified",source_url:"http://www.losdospotrillos.com/contact/?utm_source=email#business",attribution_sources:[]};
 const rejected={...listed,person_name:"Person",verification_status:"rejected",source_url:"https://losdospotrillos.com/contact",attribution_sources:[]};
 assert.deepEqual(attributeContacts(lead([verified,rejected])),[]);
});
