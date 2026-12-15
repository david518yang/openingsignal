import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isOnboardingPreviewer,
  previewMetroPlan,
  previewSubmitSummary,
} from "@/lib/onboarding-preview";

test("only admin tier previews onboarding", () => {
  assert.equal(isOnboardingPreviewer("admin"), true);
  assert.equal(isOnboardingPreviewer(" Admin "), true);
  assert.equal(isOnboardingPreviewer("local"), false);
  assert.equal(isOnboardingPreviewer("max"), false);
  assert.equal(isOnboardingPreviewer(null), false);
  assert.equal(isOnboardingPreviewer(undefined), false);
});

test("preview choice maps to a metro plan or the typed-ZIP flow", () => {
  assert.equal(previewMetroPlan("local"), "local");
  assert.equal(previewMetroPlan("regional"), "regional");
  assert.equal(previewMetroPlan("national"), "national");
  assert.equal(previewMetroPlan("zips"), null);
});

test("preview summary says nothing was saved", () => {
  assert.equal(
    previewSubmitSummary({ plan: "local", metroCount: 1, zipCount: 42 }),
    "1 metro, 42 ZIPs. Nothing was saved.",
  );
  assert.equal(
    previewSubmitSummary({ plan: "regional", metroCount: 3, zipCount: 120 }),
    "3 metros, 120 ZIPs. Nothing was saved.",
  );
  assert.equal(
    previewSubmitSummary({ plan: "national", metroCount: 0, zipCount: 0 }),
    "National: every ZIP, no territory saved.",
  );
  assert.equal(
    previewSubmitSummary({ plan: null, metroCount: 0, zipCount: 3 }),
    "3 typed ZIPs. Nothing was saved.",
  );
});
