import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  OPERATOR_TYPE_CHOICES,
  choicesForOperatorTypes,
  isMissingColumnError,
  normalizeLeadTiming,
  normalizeOperatorTypes,
  normalizeServiceStyles,
  operatorTypesForChoices,
  SERVICE_STYLE_CHOICES,
  toggleAllChoices,
} from "./lead-preferences";

// lead_timing values as stored on real profiles (read 2026-10-06).
const LEGACY_TOAST = ["concept", "permitting", "systems", "buildout", "prelaunch", "newly-opened"];
const SYSCO = ["hiring"];
const CURRENT_ECOLAB = ["pre-open", "permitting", "initial-filing", "buildout", "newly-operational"];

describe("normalizeLeadTiming", () => {
  it("maps the legacy survey vocabulary onto the current one", () => {
    assert.deepEqual(normalizeLeadTiming(LEGACY_TOAST), [
      "initial-filing",
      "permitting",
      "buildout",
      "pre-open",
      "newly-operational",
    ]);
    assert.deepEqual(normalizeLeadTiming(SYSCO), ["pre-open"]);
  });

  it("keeps current values, in lifecycle order, deduped", () => {
    assert.deepEqual(normalizeLeadTiming(CURRENT_ECOLAB), [
      "initial-filing",
      "permitting",
      "buildout",
      "pre-open",
      "newly-operational",
    ]);
    assert.deepEqual(normalizeLeadTiming(["pre_open", "Pre-Open", "prelaunch"]), ["pre-open"]);
  });

  it("drops unknown values and non-arrays", () => {
    assert.deepEqual(normalizeLeadTiming(["whenever"]), []);
    assert.deepEqual(normalizeLeadTiming(null), []);
    assert.deepEqual(normalizeLeadTiming('["prelaunch"]'), ["pre-open"]);
  });
});

describe("operator type choices", () => {
  it("expands survey choices to stored operator types", () => {
    assert.deepEqual(operatorTypesForChoices(["first-time-independents", "changes"]), [
      "independent_first",
      "relocation",
      "reopening",
      "ownership_change",
      "concept_swap",
    ]);
    assert.deepEqual(operatorTypesForChoices(["chains", "franchise-units"]), [
      "regional_group",
      "franchise_unit",
      "national_chain",
    ]);
    assert.deepEqual(operatorTypesForChoices([]), []);
  });

  it("round-trips stored types back to choices", () => {
    for (const choice of OPERATOR_TYPE_CHOICES) {
      assert.deepEqual(choicesForOperatorTypes(operatorTypesForChoices([choice.id])), [choice.id]);
    }

    // A choice is on when any of its types is stored (e.g. set by Matt in admin).
    assert.deepEqual(choicesForOperatorTypes(["national_chain"]), ["chains"]);
    assert.deepEqual(choicesForOperatorTypes(null), []);
  });

  it("validates stored operator types", () => {
    assert.deepEqual(normalizeOperatorTypes(["franchise-unit", "nope", "independent_first"]), [
      "independent_first",
      "franchise_unit",
    ]);
  });
});

describe("normalizeServiceStyles", () => {
  it("keeps known styles in choice order", () => {
    assert.deepEqual(normalizeServiceStyles(["qsr", "full-service", "x"]), ["full_service", "qsr"]);
  });
});

describe("isMissingColumnError", () => {
  it("recognises a column the migration has not added yet", () => {
    assert.equal(
      isMissingColumnError({
        code: "PGRST204",
        message: "Could not find the 'operator_types_wanted' column of 'profiles' in the schema cache",
      }),
      true,
    );
    assert.equal(
      isMissingColumnError({ code: "42703", message: "column profiles.operator_types_wanted does not exist" }),
      true,
    );
    assert.equal(isMissingColumnError({ code: "23505", message: "duplicate key" }), false);
    assert.equal(isMissingColumnError(null), false);
  });
});

describe("toggleAllChoices", () => {
  it("selects every format in one click, and clears them on the next", () => {
    const all = SERVICE_STYLE_CHOICES.map((choice) => choice.id);
    assert.deepEqual(toggleAllChoices([], SERVICE_STYLE_CHOICES), all);
    assert.deepEqual(toggleAllChoices(["qsr"], SERVICE_STYLE_CHOICES), all);
    assert.deepEqual(toggleAllChoices(all, SERVICE_STYLE_CHOICES), []);
    // Every chip maps onto a stored service style.
    assert.equal(normalizeServiceStyles(all).length, all.length);
  });
});
