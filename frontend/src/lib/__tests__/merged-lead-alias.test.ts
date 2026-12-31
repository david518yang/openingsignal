import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  resolveMergedLeadId,
  survivorFromLeadRow,
  survivorFromRegistryReason,
} from "@/lib/merged-lead-alias";

const A = "1d93094f-e18f-442d-816a-1be9b82e8f80";
const B = "880c5a77-5825-4313-872a-34e60ca3290d";
const C = "3e24b97c-9500-429f-8309-62d0bf8cdd27";
const GONE = "882ddc89-95ce-4e92-b499-60eaed2a7a5f";
const STARS = "f75851d3-b6d9-483d-bec4-9b6eed28d456";

type Tables = Record<string, Array<Record<string, unknown>>>;

const CUSTOMER_TABLES = ["restaurants_prod", "killed_leads_registry"];

// Minimal PostgREST stand-in: eq/like/order/limit/maybeSingle over rows. Any
// other table, such as the staging table `restaurants`, fails the test.
function fakeClient(tables: Tables): SupabaseClient {
  return {
    from(table: string) {
      assert.ok(CUSTOMER_TABLES.includes(table), `customer route read ${table}`);
      let rows = [...(tables[table] ?? [])];

      const builder = {
        select: () => builder,
        eq: (col: string, value: unknown) => {
          rows = rows.filter((r) => r[col] === value);

          return builder;
        },
        like: (col: string, pattern: string) => {
          const prefix = pattern.replace(/%$/, "");
          rows = rows.filter((r) => String(r[col] ?? "").startsWith(prefix));

          return builder;
        },
        order: () => builder,
        limit: (n: number) => Promise.resolve({ data: rows.slice(0, n), error: null }),
        maybeSingle: () => Promise.resolve({ data: rows[0] ?? null, error: null }),
      };

      return builder;
    },
  } as unknown as SupabaseClient;
}

test("reads the survivor from duplicate_of tags or the prod hide reason", () => {
  assert.equal(survivorFromLeadRow({ tags: ["casual", `duplicate_of:${B}`] }), B);
  assert.equal(
    survivorFromLeadRow({ tags: [], display_eligible_reason: `duplicate_suppressed:merged_into:${B}` }),
    B
  );
  assert.equal(survivorFromLeadRow({ tags: ["newsletter_featured"] }), null);
  assert.equal(survivorFromRegistryReason(`duplicate_merged_into:${STARS}`), STARS);
  assert.equal(survivorFromRegistryReason("established_long_term"), null);
});

test("follows a merged newsletter id to its survivor", async () => {
  const sb = fakeClient({
    restaurants_prod: [
      { id: A, tags: [`duplicate_of:${B}`], display_eligible_reason: "manual_deletion_tombstone" },
      { id: B, tags: ["newsletter_featured"], display_eligible_reason: null },
    ],
  });

  assert.equal(await resolveMergedLeadId(sb, A), B);
  assert.equal(await resolveMergedLeadId(sb, B), null);
});

test("uses the registry alias when the emailed row no longer exists", async () => {
  const sb = fakeClient({
    killed_leads_registry: [
      { restaurant_id: GONE, kill_reason: `duplicate_merged_into:${STARS}` },
    ],
    restaurants_prod: [{ id: STARS, tags: [] }],
  });

  assert.equal(await resolveMergedLeadId(sb, GONE), STARS);
});

test("reads both registry spellings, and only for a duplicate", async () => {
  for (const reason of [`duplicate_merged_into:${STARS}`, `duplicate_of_${STARS}`, `duplicate_of:${STARS}`, `duplicate_of_${STARS}: same door`]) {
    assert.equal(survivorFromRegistryReason(reason), STARS, reason);
  }

  for (const reason of [`not_duplicate_of_${STARS}`, "duplicate_of_unknown", `duplicate_of_${STARS.slice(0, 20)}`, null]) {
    assert.equal(survivorFromRegistryReason(reason), null, String(reason));
  }

  const sb = fakeClient({
    killed_leads_registry: [
      { restaurant_id: GONE, kill_reason: "duplicate_unknown" },
      { restaurant_id: GONE, kill_reason: `duplicate_of_${STARS}` },
    ],
    restaurants_prod: [{ id: STARS, tags: [], display_eligible: true }],
  });

  assert.equal(await resolveMergedLeadId(sb, GONE), STARS);
});

test("a hidden prod row without a pointer uses the registry; a live one never does", async () => {
  const killed_leads_registry = [{ restaurant_id: A, kill_reason: `duplicate_merged_into:${B}` }];
  const hidden = fakeClient({ killed_leads_registry, restaurants_prod: [{ id: A, tags: [], display_eligible: false }] });
  const live = fakeClient({ killed_leads_registry, restaurants_prod: [{ id: A, tags: [], display_eligible: true }] });

  assert.equal(await resolveMergedLeadId(hidden, A), B);
  assert.equal(await resolveMergedLeadId(live, A), null);
});

test("a pointer that only staging holds resolves to nothing", async () => {
  const sb = fakeClient({ restaurants: [{ id: A, tags: [`duplicate_of:${B}`] }] });

  assert.equal(await resolveMergedLeadId(sb, A), null);
});

test("stops on a pointer cycle instead of looping", async () => {
  const sb = fakeClient({
    restaurants_prod: [
      { id: A, tags: [`duplicate_of:${C}`] },
      { id: C, tags: [`duplicate_of:${A}`] },
    ],
  });

  assert.equal(await resolveMergedLeadId(sb, A), C);
  assert.equal(await resolveMergedLeadId(sb, "not-a-uuid"), null);
});
