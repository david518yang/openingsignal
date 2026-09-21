import test from "node:test";
import assert from "node:assert/strict";
import { contactChannelLabel, contactRolePresentation, contactSourceLabel } from "./contact-presentation";

test("Love Notes directory does not become an official website or a person", () => {
  const source = {label: "Love Notes Coffee, LLC dba Love Notes Coffee & Wine", url: "https://business.glaaacc.org/list/member/love-notes-coffee-llc-dba-love-notes-coffee-wine-1160"};
  assert.equal(contactChannelLabel("phone", [source]), "Number from directory");
  assert.equal(contactSourceLabel(source), "Business directory");
  assert.equal(contactChannelLabel("phone", [{...source, label: "Official website"}]), "Number from directory");
});

test("source-based labels do not invent a role or first-party relationship", () => {
  assert.equal(contactChannelLabel("phone", [{label:"Example",url:"https://example.com/story"}]), "Number listed in source");
  assert.equal(contactChannelLabel("phone", [{label:"Venue",url:"https://venue.com/contact"}], "https://www.venue.com/"), "Number from website");
  assert.equal(contactChannelLabel("email", [{label:"Permit",url:"https://city.gov/permit/42"}]), "Email from public record");
  assert.equal(contactChannelLabel("phone", []), "Number · source not recorded");
  assert.equal(contactChannelLabel("phone", [{label:"Official website",url:"https://bizapedia.com/ca/example.html"}]), "Number listed in source");
  assert.equal(contactSourceLabel({label:"Official website",url:"https://bizapedia.com/ca/example.html"}), "bizapedia.com");
  assert.equal(contactRolePresentation(["unknown", "contact"]).label, "");
});

test("operator roles remain specific and external project roles are conspicuous", () => {
  assert.equal(contactRolePresentation(["managing_member"]).label, "Managing member");
  assert.equal(contactRolePresentation(["chef", "owner"]).label, "Chef · Owner");
  for (const role of ["city planner", "Plan review contact", "Filing contact", "contractor", "architect", "registered_agent", "property_owner", "agent"]) {
    const result = contactRolePresentation([role]);
    assert.equal(result.external, true, role);
    assert.equal(result.note, "Operator relationship not confirmed");
    assert.notEqual(result.label, "Contact type unknown");
  }
  assert.equal(contactRolePresentation(["owner"]).external, false);
  assert.equal(contactRolePresentation(["registered_agent", "founder"]).external, false);
  assert.equal(contactRolePresentation(["Registered Agent / Managing Member"]).external, false);
  assert.equal(contactRolePresentation(["contractor", "likely owner"]).external, true);
  assert.equal(contactRolePresentation(["contractor", "Owner/Operator (inferred from email and plan review contact)"]).external, true);
  assert.equal(contactRolePresentation(["registered agent", "possible owner/operator"]).external, true);
  assert.equal(contactRolePresentation(["pipeline:abc"]).label, "");
});


test("DBPR business channels state the source and filing contacts remain qualified", () => {
  const source = {label:"www2.myfloridalicense.com", url:"https://www2.myfloridalicense.com/sto/file_download/extracts/HR_plan_review.csv"};
  assert.equal(contactRolePresentation(["business"]).label, "");
  assert.equal(contactChannelLabel("phone", [source]), "Number from public record");
  assert.equal(contactChannelLabel("email", [source]), "Email from public record");
  assert.equal(contactSourceLabel(source), "Florida DBPR plan review");
  assert.equal(contactRolePresentation(["filing_contact"]).external, true);
});


test("specific contact roles avoid repeated generic labels", () => {
  assert.equal(contactRolePresentation(["General Contractor / Applicant", "contractor"]).label,"General Contractor · Applicant");
  assert.equal(contactRolePresentation(["Permit filing contact", "filing_contact"]).label,"Permit filing contact");
  assert.equal(contactRolePresentation(["MEMBER", "Member"]).label,"Member");
});
