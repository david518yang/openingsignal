import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { flattenObjectArrayField } from "@/lib/evidence-flatten";

/**
 * Real prod payload shape, sampled 2026-08-17 from restaurant_evidence_prod
 * (source=building_permits). The parent payload carries source_portal
 * (169 rows), source_url (179) and opening_signal (204) that the permits[]
 * children lack; flattening without parentMetaKeys dropped all three before
 * the card saw them.
 */
const SF_PERMIT_PAYLOAD = {
  source_portal: "sf_building_permits",
  source_url:
    "https://dbiweb02.sfgov.org/dbipts/default.aspx?page=PermitDetails&PermitNumber=202512081194",
  opening_signal:
    "San Francisco building permit 202512081194 for 5th fl unit 24 existing window",
  collected_at: "2026-08-01T00:00:00Z",
  permits: [
    {
      permit_number: "202512081194",
      filed_date: "2025-12-08",
      status: "issued",
      description: "infill with 6\" fully grouted concrete masonry units",
    },
  ],
};

describe("flattenObjectArrayField", () => {
  const PERMIT_META_KEYS = [
    "collected_at",
    "source_portal",
    "source_url",
    "opening_signal",
  ];

  test("parent portal attribution reaches each flattened permit", () => {
    const out = flattenObjectArrayField(
      [SF_PERMIT_PAYLOAD],
      "permits",
      PERMIT_META_KEYS
    ) as Array<Record<string, unknown>>;

    assert.equal(out.length, 1);
    assert.equal(out[0].source_portal, "sf_building_permits");
    assert.equal(out[0].source_url, SF_PERMIT_PAYLOAD.source_url);
    assert.equal(out[0].opening_signal, SF_PERMIT_PAYLOAD.opening_signal);
    assert.equal(out[0].collected_at, "2026-08-01T00:00:00Z");
    // The child's own fields survive untouched.
    assert.equal(out[0].permit_number, "202512081194");
    assert.equal(out[0].filed_date, "2025-12-08");
  });

  test("a child's own value always beats the parent's", () => {
    const out = flattenObjectArrayField(
      [
        {
          source_url: "https://portal.example/parent",
          permits: [{ permit_number: "X1", source_url: "https://portal.example/child" }],
        },
      ],
      "permits",
      ["source_url"]
    ) as Array<Record<string, unknown>>;

    assert.equal(out[0].source_url, "https://portal.example/child");
  });

  test("null/undefined parent meta keys are not planted on children", () => {
    const out = flattenObjectArrayField(
      [{ source_portal: null, permits: [{ permit_number: "X2" }] }],
      "permits",
      ["source_portal", "source_url"]
    ) as Array<Record<string, unknown>>;

    assert.equal("source_portal" in out[0], false);
    assert.equal("source_url" in out[0], false);
  });

  test("payloads without the nested field pass through as records", () => {
    const bare = { permit_number: "Y1", status: "filed" };
    const out = flattenObjectArrayField([bare], "permits", ["source_portal"]);
    assert.deepEqual(out, [bare]);
  });

  test("non-object entries and nested arrays flatten unchanged", () => {
    const out = flattenObjectArrayField(
      [[{ permits: ["oddball", { permit_number: "Z1" }] }]],
      "permits",
      ["source_portal"]
    );

    assert.deepEqual(out, ["oddball", { permit_number: "Z1" }]);
  });
});
