import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  alcoholProgramLabel,
  compactMoney,
  evidenceAge,
  filingHeadline,
} from "@/lib/evidence-phrasing";

const NOW = new Date("2026-08-11T12:00:00Z").getTime();

const daysAgo = (n: number) =>
  new Date(NOW - n * 86_400_000).toISOString();

describe("evidenceAge", () => {
  it("reads recent filings in days", () => {
    assert.equal(evidenceAge(daysAgo(0), NOW)?.short, "today");
    assert.equal(evidenceAge(daysAgo(1), NOW)?.short, "1d");
    assert.equal(evidenceAge(daysAgo(6), NOW)?.short, "6d");
  });

  it("switches to weeks, then months, then years", () => {
    assert.equal(evidenceAge(daysAgo(28), NOW)?.short, "4w");
    assert.equal(evidenceAge(daysAgo(150), NOW)?.short, "5mo");
    assert.equal(evidenceAge(daysAgo(1570), NOW)?.short, "4.3y");
  });

  it("marks the 90-day window as fresh and older filings as not", () => {
    assert.equal(evidenceAge(daysAgo(30), NOW)?.isFresh, true);
    assert.equal(evidenceAge(daysAgo(89), NOW)?.isFresh, true);
    assert.equal(evidenceAge(daysAgo(400), NOW)?.isFresh, false);
  });

  it("reads a scheduled hearing forward rather than as a negative age", () => {
    const future = new Date(NOW + 14 * 86_400_000).toISOString();
    assert.equal(evidenceAge(future, NOW)?.short, "in 14d");
  });

  it("returns null when there is no usable date", () => {
    assert.equal(evidenceAge(null, NOW), null);
    assert.equal(evidenceAge("", NOW), null);
    assert.equal(evidenceAge("not a date", NOW), null);
  });
});

describe("alcoholProgramLabel", () => {
  it("reads what the room will actually serve", () => {
    // Lovestory, 743 5th Ave — a Type 47 is a full bar.
    assert.equal(
      alcoholProgramLabel("47", "On-Sale General restaurant (Type 47)"),
      "Full bar"
    );
    assert.equal(alcoholProgramLabel("41"), "Beer & wine");
    assert.equal(alcoholProgramLabel("75"), "Brewpub");
    assert.equal(alcoholProgramLabel(21), "Off-sale liquor");
  });

  it("recovers the code from the label when the field is absent", () => {
    assert.equal(
      alcoholProgramLabel(null, "On-Sale Beer & Wine restaurant (Type 41)"),
      "Beer & wine"
    );
  });

  it("returns null for a code it does not know, rather than guessing", () => {
    assert.equal(alcoholProgramLabel("99"), null);
    assert.equal(alcoholProgramLabel(null, "Restaurant"), null);
    assert.equal(alcoholProgramLabel(undefined), null);
  });
});

describe("compactMoney", () => {
  it("formats a job value at readable precision", () => {
    assert.equal(compactMoney(450_000), "$450K");
    assert.equal(compactMoney(1_250_000), "$1.3M");
    assert.equal(compactMoney(12_000_000), "$12M");
    assert.equal(compactMoney("$85,000"), "$85K");
  });

  it("drops zero, negative and unparseable values", () => {
    assert.equal(compactMoney(0), null);
    assert.equal(compactMoney(-5), null);
    assert.equal(compactMoney("n/a"), null);
    assert.equal(compactMoney(null), null);
  });
});

describe("filingHeadline", () => {
  it("fuses a clean status into the department title", () => {
    assert.equal(
      filingHeadline("Building Permit", "ISSUED").text,
      "Building permit issued"
    );
    assert.equal(filingHeadline("Building Permit", "ISSUED").isMilestone, true);
    assert.equal(filingHeadline("Alcohol License", "Pending").text, "Alcohol license pending");
  });

  it("keeps a messy agency status as a residual instead of a bad verb", () => {
    const heading = filingHeadline("Food Plan Check", "EC Online Submission");
    assert.equal(heading.text, "Food plan check");
    assert.equal(heading.residualStatus, "EC Online Submission");
  });
});
