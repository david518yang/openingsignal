import assert from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import {
  RETIRE_REASON_LABELS,
  findInactiveLead,
  inactiveLeadFromProdRow,
  inactiveLeadHeadline,
  parseInactiveLeadNotice,
  retiredReason,
} from "@/lib/inactive-lead";

test("every lead_ops retire reason has a plain label", () => {
  // Backend RETIRE_REASONS (scripts/utils/lead_lock.py, PR #1167).
  for (const reason of [
    "already_operational",
    "non_restaurant",
    "closed",
    "abandoned",
    "duplicate",
    "residential_no_signal",
  ]) {
    const label = RETIRE_REASON_LABELS[reason];
    assert.ok(label, reason);
    assert.doesNotMatch(label, /\b(may|might|possibly|likely|unverified|appears|seems)\b/i, reason);
  }
});

test("reads the retire reason from the tag, the dated record, or the hide reason", () => {
  assert.equal(retiredReason({ tags: ["newsletter_featured", "retired:closed"] }), "closed");
  assert.equal(
    retiredReason({ tags: [], opening_estimate_json: { retired: { reason: "abandoned", at: "2026-10-06" } } }),
    "abandoned"
  );
  assert.equal(
    retiredReason({ opening_estimate_json: JSON.stringify({ retired: { reason: "non_restaurant" } }) }),
    "non_restaurant"
  );
  assert.equal(retiredReason({ display_eligible_reason: "retired:already_operational" }), "already_operational");
  assert.equal(retiredReason({ tags: ["newsletter_featured"], display_eligible_reason: "lead_status_hold" }), null);
});

test("a retired prod row becomes a name-and-reason notice only", () => {
  const notice = inactiveLeadFromProdRow({
    name: "  Kebab Corner ",
    tags: ["newsletter_featured", "retired:already_operational"],
    display_eligible: false,
    display_eligible_reason: "retired:already_operational",
    opening_estimate_json: {
      retired: { reason: "already_operational", actor: "matt", evidence_url: "https://example.com/x", note: "open since 2017" },
    },
  });

  assert.deepEqual(notice, {
    status: "retired",
    name: "Kebab Corner",
    reason_label: "It has been open for a while.",
  });
  assert.equal(inactiveLeadHeadline(notice!), "Kebab Corner is no longer an active opening");
});

test("hidden rows get a reason only when the hide reason is final", () => {
  assert.deepEqual(
    inactiveLeadFromProdRow({ name: "Shell Station", display_eligible: false, display_eligible_reason: "no_analysis|non_restaurant_brand" }),
    { status: "hidden", name: "Shell Station", reason_label: "It is not a restaurant." }
  );
  assert.deepEqual(
    inactiveLeadFromProdRow({ name: "Old Diner", display_eligible: false, operational_status: "established" }),
    { status: "hidden", name: "Old Diner", reason_label: "It has been open for a while." }
  );
  const held = inactiveLeadFromProdRow({ name: "Taco Spot", display_eligible: false, display_eligible_reason: "lead_status_hold" });
  assert.deepEqual(held, { status: "hidden", name: "Taco Spot", reason_label: null });
  // A held lead can come back, so the notice does not call it finished.
  assert.equal(inactiveLeadHeadline(held!), "Taco Spot is no longer on the map");
});

test("a hold for an unknown or young age is explained, and never called finished", () => {
  for (const [reason, label] of [
    ["maps_age_not_measured", "We are checking how long it has been open at this address."],
    ["no_analysis|maps_all_reviews_young", "It has opened. We are updating its status."],
  ]) {
    const held = inactiveLeadFromProdRow({ name: "Taco Spot", display_eligible: false, display_eligible_reason: reason });
    assert.deepEqual(held, { status: "hidden", name: "Taco Spot", reason_label: label });
    assert.equal(inactiveLeadHeadline(held!), "Taco Spot is no longer on the map");
  }

  // A final reason next to the hold wins.
  assert.equal(
    inactiveLeadFromProdRow({
      name: "Old Diner",
      display_eligible: false,
      display_eligible_reason: "maps_age_not_measured|established_maps_refiling",
    })?.reason_label,
    "It has been open for a while."
  );
});

test("visible or missing rows produce no notice; a blank name falls back", () => {
  assert.equal(inactiveLeadFromProdRow(null), null);
  assert.equal(inactiveLeadFromProdRow({ name: "Live", display_eligible: true, tags: ["retired:closed"] }), null);
  assert.equal(inactiveLeadFromProdRow({ name: " ", display_eligible: false, tags: ["retired:closed"] })?.name, "This lead");
});

test("parses only well-formed 410 bodies", () => {
  assert.deepEqual(parseInactiveLeadNotice({ status: "retired", name: "A", reason_label: "It has closed." }), {
    status: "retired",
    name: "A",
    reason_label: "It has closed.",
  });
  assert.deepEqual(parseInactiveLeadNotice({ status: "hidden", name: "B", reason_label: "" }), {
    status: "hidden",
    name: "B",
    reason_label: null,
  });
  assert.equal(parseInactiveLeadNotice({ error: "Not found" }), null);
  assert.equal(parseInactiveLeadNotice({ status: "retired" }), null);
  assert.equal(parseInactiveLeadNotice(null), null);
});

test("api.getRestaurant turns a 410 notice into InactiveLeadError", async () => {
  const { api } = await import("@/lib/api");
  const { InactiveLeadError } = await import("@/lib/inactive-lead");
  const realFetch = globalThis.fetch;

  const reply = (status: number, body: unknown) =>
    (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

  try {
    globalThis.fetch = reply(410, { status: "retired", name: "Kebab Corner", reason_label: "It has closed." });
    await assert.rejects(api.getRestaurant("x"), (err: unknown) => {
      assert.ok(err instanceof InactiveLeadError);
      assert.deepEqual(err.notice, { status: "retired", name: "Kebab Corner", reason_label: "It has closed." });

      return true;
    });

    globalThis.fetch = reply(404, { error: "Not found" });
    await assert.rejects(api.getRestaurant("x"), (err: unknown) => !(err instanceof InactiveLeadError));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the lookup reads columns that restaurants_prod has, and a failed read is not a missing lead", async () => {
  // The hidden row as the real table stores it: the name stands in `restaurant_name`.
  const stored = new Map<string, string | string[] | boolean | null>([
    ["id", "lead-1"],
    ["restaurant_name", "Old Diner"],
    ["tags", ["retired:closed"]],
    ["display_eligible", false],
    ["display_eligible_reason", null],
    ["operational_status", "closed"],
    ["opening_estimate_json", null],
  ]);

  // A real client; the database answers as PostgREST does, also for a column that is not there.
  const client = createClient("https://db.example.test", "key", {
    global: {
      fetch: async (url) => {
        const { searchParams } = new URL(String(url));
        const columns = (searchParams.get("select") ?? "").split(",").map((part) => part.split(":"));
        const missing = columns.map((part) => part.at(-1) ?? "").find((column) => !stored.has(column));

        if (missing) {
          return Response.json({ code: "42703", message: `column restaurants_prod.${missing} does not exist` }, { status: 400 });
        }

        if (searchParams.get("id") !== "eq.lead-1") return Response.json([]);

        return Response.json([Object.fromEntries(columns.map((part) => [part[0], stored.get(part.at(-1) ?? "")]))]);
      },
    },
  });

  assert.deepEqual(await findInactiveLead(client, "lead-1"), { status: "retired", name: "Old Diner", reason_label: "It has closed." });
  assert.equal(await findInactiveLead(client, "no-such-lead"), null);

  stored.delete("tags");
  await assert.rejects(findInactiveLead(client, "lead-1"), /restaurants_prod\.tags does not exist/);
});
