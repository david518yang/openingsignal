import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildToastTransferProfileUpdates,
  matchToastTransferEmail,
  normalizeTransferEmail,
  pickToastTransferSourceProfile,
  TOAST_TRANSFER_EMAILS,
  toastTransferGrantsPaidAccess,
} from "./migrate-toast-transfer";

describe("Toast migrate allowlist", () => {
  it("matches the six Toast Tab emails after trim and case-insensitive normalize", () => {
    assert.equal(TOAST_TRANSFER_EMAILS.length, 6);
    assert.equal(
      matchToastTransferEmail("  Ann.Keenan@ToastTab.com  "),
      "ann.keenan@toasttab.com"
    );
    assert.equal(
      matchToastTransferEmail("JAKE.VALERI@TOASTTAB.COM"),
      "jake.valeri@toasttab.com"
    );
    assert.equal(
      matchToastTransferEmail(" ryan.cicchiello@toasttab.com"),
      "ryan.cicchiello@toasttab.com"
    );
    assert.equal(
      matchToastTransferEmail("keith.trigg@toasttab.com"),
      "keith.trigg@toasttab.com"
    );
    assert.equal(
      matchToastTransferEmail("Bradley.Cline@toasttab.com"),
      "bradley.cline@toasttab.com"
    );
    assert.equal(
      matchToastTransferEmail("carly.jimenez@toasttab.com"),
      "carly.jimenez@toasttab.com"
    );
  });

  it("denies unknown emails without leaking the allowlist", () => {
    assert.equal(matchToastTransferEmail("nobody@toasttab.com"), null);
    assert.equal(matchToastTransferEmail("david@openingsignal.com"), null);
    assert.equal(matchToastTransferEmail("ann.keenan@gmail.com"), null);
    assert.equal(matchToastTransferEmail("not-an-email"), null);
    assert.equal(matchToastTransferEmail(""), null);
    assert.equal(matchToastTransferEmail("   "), null);
    assert.equal(matchToastTransferEmail(null), null);
    assert.equal(normalizeTransferEmail("  Foo@Bar.COM "), "foo@bar.com");
  });

  it("prefers the old profile, not the currently logged-in new account", () => {
    const newUserId = "new-user";
    const picked = pickToastTransferSourceProfile(
      [
        {
          user_id: newUserId,
          stripe_customer_id: null,
          stripe_subscription_id: null,
        },
        {
          user_id: "old-user",
          stripe_customer_id: "cus_123",
          stripe_subscription_id: "sub_123",
        },
      ],
      newUserId
    );
    assert.equal(picked?.user_id, "old-user");
  });

  it("copies Stripe and subscription fields onto the new profile and grants map access", () => {
    const updates = buildToastTransferProfileUpdates(
      {
        user_id: "old-user",
        tier: "max",
        subscription_status: "active",
        stripe_customer_id: "cus_123",
        stripe_subscription_id: "sub_123",
        subscription_cancel_at: null,
        billing_cycle: "annual",
      },
      "2026-08-31T21:00:00.000Z"
    );

    assert.equal(updates.tier, "max");
    assert.equal(updates.subscription_status, "active");
    assert.equal(updates.stripe_customer_id, "cus_123");
    assert.equal(updates.stripe_subscription_id, "sub_123");
    assert.equal(updates.subscription_cancel_at, null);
    assert.equal(updates.billing_cycle, "annual");
    assert.equal(updates.map_access_granted_at, "2026-08-31T21:00:00.000Z");
    assert.equal(updates.utm_source, "migration");
    assert.equal(toastTransferGrantsPaidAccess(updates), true);
    assert.equal(
      toastTransferGrantsPaidAccess({
        tier: "free",
        subscription_status: "inactive",
      }),
      false
    );
  });
});
