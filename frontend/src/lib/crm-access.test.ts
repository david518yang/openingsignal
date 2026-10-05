import assert from "node:assert/strict";
import test from "node:test";
import { isCrmCandidate } from "./crm-access";

test("CRM chrome is offered to admins, Team plan owners and teammates", () => {
  assert.equal(isCrmCandidate({ tier: "admin" }), true);
  assert.equal(isCrmCandidate({ tier: " ADMIN " }), true);
  assert.equal(isCrmCandidate({ tier: "team" }), true);
  assert.equal(isCrmCandidate({ tier: "free", team_id: "663e0ef0" }), true);
});

test("CRM chrome stays hidden for solo non-team plans", () => {
  for (const tier of ["max", "pro", "trial", "free", null, undefined])
    assert.equal(isCrmCandidate({ tier, team_id: null }), false);
  assert.equal(isCrmCandidate({ tier: "pro", team_id: "  " }), false);
  assert.equal(isCrmCandidate(null), false);
});
