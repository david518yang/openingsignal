import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldShowProof, summarizePipelineProof } from "./pipeline-proof";

const now = new Date("2026-11-13T12:00:00Z");

test("counts worked, meeting and won leads; skips lost, new and internal users", () => {
  const proof = summarizePipelineProof(
    [
      { user_id: "a", pipeline_stage: "contacted" },
      { user_id: "a", pipeline_stage: "won" },
      { user_id: "b", pipeline_stage: "meeting_set" },
      { user_id: "b", pipeline_stage: "lost" },
      { user_id: "c", pipeline_stage: "lost" },
      { user_id: "staff", pipeline_stage: "won" },
    ],
    new Set(["staff"]),
    now,
  );

  assert.deepEqual(proof, { reps: 2, conversations: 3, meetings: 2, won: 1, asOf: "2026-11-13" });
});

test("hides the strip below the won threshold or when loading failed", () => {
  assert.equal(shouldShowProof(undefined), false);
  assert.equal(shouldShowProof({ reps: 1, conversations: 5, meetings: 2, won: 9, asOf: "x" }), false);
  assert.equal(shouldShowProof({ reps: 3, conversations: 50, meetings: 30, won: 10, asOf: "x" }), true);
});
