import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildToastMigrationProfileUpdates,
  escapeIlikeExact,
  isToastMigrationSourceEmail,
  normalizeToastMigrationEmail,
  pickToastMigrationSourceProfile,
  toastTransferAlreadyApplied,
  toastTransferGrantsMapAccess,
  TOAST_MIGRATION_TRANSFER_ERROR,
} from "./toast-migration-transfer";

const ALLOWLISTED = [
  "ann.keenan@toasttab.com",
  "jake.valeri@toasttab.com",
  "ryan.cicchiello@toasttab.com",
  "keith.trigg@toasttab.com",
  "bradley.cline@toasttab.com",
  "carly.jimenez@toasttab.com",
  "david518yang@gmail.com",
];

describe("toast migration transfer helpers", () => {
  it("trims and lower-cases submitted emails before matching", () => {
    assert.equal(
      normalizeToastMigrationEmail("  Ann.Keenan@ToastTab.com  "),
      "ann.keenan@toasttab.com"
    );
    assert.equal(isToastMigrationSourceEmail("  JAKE.VALERI@TOASTTAB.COM "), true);
    assert.equal(isToastMigrationSourceEmail("  DAVID518YANG@GMAIL.COM "), true);
    assert.equal(isToastMigrationSourceEmail("not-on-the-list@toasttab.com"), false);
    assert.equal(isToastMigrationSourceEmail("ann.keenan@gmail.com"), false);
    assert.equal(isToastMigrationSourceEmail(""), false);
    assert.equal(isToastMigrationSourceEmail(null), false);
  });

  it("accepts each allowlisted Toast Tab email", () => {
    for (const email of ALLOWLISTED) {
      assert.equal(isToastMigrationSourceEmail(email), true, email);
    }
  });

  it("keeps the no-match error generic and list-free", () => {
    const error = TOAST_MIGRATION_TRANSFER_ERROR.toLowerCase();
    assert.match(error, /couldn't find a matching account/);
    assert.equal(error.includes("toasttab"), false);
    for (const email of ALLOWLISTED) {
      assert.equal(error.includes(email), false);
      assert.equal(error.includes(email.split("@")[0] ?? ""), false);
    }
  });

  it("escapes ilike wildcards so the lookup stays exact", () => {
    assert.equal(escapeIlikeExact("ann.keenan@toasttab.com"), "ann.keenan@toasttab.com");
    assert.equal(escapeIlikeExact("a_b%c\\d"), "a\\_b\\%c\\\\d");
  });

  it("prefers the old paid profile over the logged-in new account", () => {
    const picked = pickToastMigrationSourceProfile(
      [
        { user_id: "new-user", subscription_status: "inactive" },
        {
          user_id: "old-user",
          stripe_customer_id: "cus_123",
          stripe_subscription_id: "sub_123",
          subscription_status: "active",
        },
      ],
      "new-user"
    );
    assert.equal(picked?.user_id, "old-user");
  });

  it("copies subscription fields and grants map access now", () => {
    const now = "2026-08-31T21:00:00.000Z";
    const updates = buildToastMigrationProfileUpdates(
      {
        user_id: "old-user",
        email: "ann.keenan@toasttab.com",
        tier: "max",
        team_id: "team-1",
        subscription_status: "active",
        subscription_cancel_at: null,
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        billing_cycle: "annual",
        trial_end_at: null,
        zipcodes: ["10001"],
        unlimited_zipcodes: true,
        map_access_granted_at: "2026-01-15T00:00:00.000Z",
      },
      now
    );

    assert.equal(updates.tier, "max");
    assert.equal(updates.subscription_status, "active");
    assert.equal(updates.stripe_customer_id, "cus_123");
    assert.equal(updates.stripe_subscription_id, "sub_123");
    assert.equal(updates.team_id, "team-1");
    assert.equal(updates.billing_cycle, "annual");
    assert.deepEqual(updates.zipcodes, ["10001"]);
    assert.equal(updates.unlimited_zipcodes, true);
    assert.equal(updates.map_access_granted_at, now);
    assert.equal(updates.utm_source, "migration");
    assert.equal("user_id" in updates, false);
    assert.equal("email" in updates, false);
    assert.equal(toastTransferGrantsMapAccess(updates), true);
  });

  it("does not treat a free old profile as enough to unlock the map", () => {
    const updates = buildToastMigrationProfileUpdates(
      { tier: "free", subscription_status: "inactive" },
      "2026-08-31T21:00:00.000Z"
    );
    assert.equal(toastTransferGrantsMapAccess(updates), false);
  });

  it("copies Stripe ids onto the new profile without clearing the source", () => {
    const updates = buildToastMigrationProfileUpdates(
      {
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        subscription_status: "active",
        tier: "max",
      },
      "2026-08-31T21:00:00.000Z"
    );
    assert.equal(updates.stripe_customer_id, "cus_123");
    assert.equal(updates.stripe_subscription_id, "sub_123");
    assert.equal(updates.subscription_status, "active");
  });

  it("treats a second submit as already transferred when Stripe ids are shared", () => {
    assert.equal(
      toastTransferAlreadyApplied(
        { user_id: "new", stripe_customer_id: "cus_123" },
        {
          user_id: "old",
          stripe_customer_id: "cus_123",
          stripe_subscription_id: "sub_123",
          subscription_status: "active",
        }
      ),
      true
    );
    assert.equal(
      toastTransferAlreadyApplied(
        { user_id: "new", stripe_customer_id: "cus_123" },
        {
          user_id: "old",
          stripe_customer_id: null,
          subscription_status: "inactive",
        }
      ),
      true
    );
    assert.equal(
      toastTransferAlreadyApplied(
        { user_id: "same", stripe_customer_id: "cus_123" },
        { user_id: "same", stripe_customer_id: "cus_123" }
      ),
      true
    );
  });
});
