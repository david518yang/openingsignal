import assert from "node:assert/strict";
import { test } from "node:test";
import { skipsTerritoryStep, surveyStepsFor, territoryTitle } from "@/lib/onboarding-steps";

const STEPS = [{ id: "profile" }, { id: "territory" }, { id: "industry" }];
const ZIP_TITLE = "What ZIP codes do you want us to monitor?";

test("National skips the territory step; other plans keep it", () => {
  assert.equal(skipsTerritoryStep("national"), true);
  assert.deepEqual(surveyStepsFor(STEPS, "national").map((step) => step.id), ["profile", "industry"]);

  for (const plan of ["local", "regional", null] as const) {
    assert.equal(skipsTerritoryStep(plan), false);
    assert.deepEqual(surveyStepsFor(STEPS, plan).map((step) => step.id), ["profile", "territory", "industry"]);
  }
});

test("territory heading follows the plan", () => {
  assert.equal(territoryTitle("local", ZIP_TITLE), "Search for your metro");
  assert.equal(territoryTitle("regional", ZIP_TITLE), "Enter your sales areas");
  assert.equal(territoryTitle(null, ZIP_TITLE), ZIP_TITLE);
});
