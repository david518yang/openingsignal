import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { canReadLeads, hasDirectCurrentPlanAccess, withTeamAccess } from "./plan-access";

const PAST = "2020-01-01T00:00:00Z";
const FUTURE = "2999-01-01T00:00:00Z";

/** A real client whose database answers `can_read_leads()` with `answer`. */
function database(answer: Response | Error) {
  const calls: string[] = [];

  const client = createClient("https://db.example.test", "key", {
    global: {
      fetch: async (url) => {
        calls.push(String(url));

        if (answer instanceof Error) throw answer;

        return answer.clone();
      },
    },
  });

  return { client, calls };
}

const yes = () => database(Response.json(true));
const member = { tier: "free", subscription_status: "inactive", team_id: "team-1" };

describe("hasDirectCurrentPlanAccess", () => {
  it("opens for each plan while it is current", () => {
    for (const tier of ["pro", "max", "local", "regional", "national", "team", " Pro "]) {
      for (const subscription_status of ["active", "trialing", "past_due"]) {
        assert.equal(hasDirectCurrentPlanAccess({ tier, subscription_status }), true, `${tier} ${subscription_status}`);
        assert.equal(hasDirectCurrentPlanAccess({ tier, subscription_status, subscription_cancel_at: FUTURE }), true, tier);
        assert.equal(hasDirectCurrentPlanAccess({ tier, subscription_status, subscription_cancel_at: PAST }), false, tier);
      }

      for (const subscription_status of ["inactive", "canceled", "unpaid", "incomplete", "", null]) {
        assert.equal(hasDirectCurrentPlanAccess({ tier, subscription_status }), false, `${tier} ${subscription_status}`);
      }
    }
  });

  it("opens for an admin without a subscription", () => {
    assert.equal(hasDirectCurrentPlanAccess({ tier: "admin" }), true);
    assert.equal(hasDirectCurrentPlanAccess({ tier: "admin", subscription_status: "canceled", subscription_cancel_at: PAST }), true);
  });

  it("stays closed for every other tier, also with an active status", () => {
    for (const tier of ["free", "basic", "trial", "newsletter_advocate", "advocate", "", null]) {
      assert.equal(hasDirectCurrentPlanAccess({ tier, subscription_status: "active" }), false, String(tier));
    }

    assert.equal(hasDirectCurrentPlanAccess(null), false);
  });
});

describe("canReadLeads", () => {
  it("decides an account with its own plan, or without a team, with no database call", async () => {
    const { client, calls } = yes();

    assert.equal(await canReadLeads(client, { tier: "team", subscription_status: "active", team_id: "team-1" }), true);
    assert.equal(await canReadLeads(client, { tier: "free", subscription_status: "inactive", team_id: null }), false);
    assert.equal(await canReadLeads(client, null), false);
    assert.deepEqual(calls, []);
  });

  it("asks the database for a team member", async () => {
    const { client, calls } = yes();

    assert.equal(await canReadLeads(client, member), true);
    assert.deepEqual(calls, ["https://db.example.test/rest/v1/rpc/can_read_leads"]);
    assert.equal((await withTeamAccess(client, member))?.team_access, true);
  });

  it("refuses a team member when the database says no, or fails", async () => {
    const answers = [
      Response.json(false),
      Response.json(null),
      Response.json({ message: "function does not exist" }, { status: 404 }),
      Response.json({ message: "down" }, { status: 500 }),
      new Error("network"),
    ];

    for (const answer of answers) {
      const { client } = database(answer);

      assert.equal(await canReadLeads(client, member), false);
      assert.equal((await withTeamAccess(client, member))?.team_access, false);
    }
  });
});
