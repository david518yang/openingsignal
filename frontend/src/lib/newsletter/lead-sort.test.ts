import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_LEAD_SORT,
  compareLeadsBySort,
  compareTimestampDesc,
  formatPickerDate,
  latestOfficialLicenseAt,
  latestOfficialLicenseFact,
  officialFactKindLabel,
  parseLeadSortKey,
  persistLeadSort,
  readStoredLeadSort,
  sortKeyForView,
  sortLeads,
  timestampMs,
  type OfficialFact,
  type SortableLead,
} from "./lead-sort";

function lead(partial: SortableLead): SortableLead {
  return partial;
}

describe("parseLeadSortKey", () => {
  it("keeps score as the default for junk or missing values", () => {
    assert.equal(parseLeadSortKey(null), DEFAULT_LEAD_SORT);
    assert.equal(parseLeadSortKey("officialDate"), "officialDate");
    assert.equal(parseLeadSortKey("location_start_date"), "score");
  });
});

describe("session persistence", () => {
  it("reads and writes the last sort choice", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    assert.equal(readStoredLeadSort(storage), "score");
    persistLeadSort("createdAt", storage);
    assert.equal(readStoredLeadSort(storage), "createdAt");
  });
});

describe("sortKeyForView", () => {
  it("makes the activity tab use the pipeline clock, not score", () => {
    assert.equal(sortKeyForView("activity", "score"), "latestActivityAt");
    assert.equal(sortKeyForView("picks", "createdAt"), "createdAt");
    assert.equal(sortKeyForView("all", "officialDate"), "officialDate");
  });
});

describe("compareTimestampDesc", () => {
  it("sorts newest first and keeps nulls last", () => {
    assert.ok(compareTimestampDesc(200, 100) < 0);
    assert.equal(compareTimestampDesc(null, 100), 1);
    assert.equal(compareTimestampDesc(100, null), -1);
    assert.equal(compareTimestampDesc(null, null), 0);
  });
});

describe("latestOfficialLicenseFact", () => {
  const abc: OfficialFact = {
    kind: "abc",
    label: "ABC Type 47 · pending",
    date: "2026-08-20",
  };
  const permit: OfficialFact = {
    kind: "permit",
    label: "Permit 123",
    date: "2026-07-01",
  };
  const sos: OfficialFact = {
    kind: "sos",
    label: "SOS Active",
    date: "2026-08-28",
  };
  const press: OfficialFact = {
    kind: "press",
    label: "Eater",
    date: "2026-08-30",
  };

  it("prefers license/permit/ABC/health over newer generic chips", () => {
    const fact = latestOfficialLicenseFact([press, sos, permit, abc]);
    assert.equal(fact?.kind, "abc");
    assert.equal(latestOfficialLicenseAt([press, sos, permit, abc]), "2026-08-20");
  });

  it("uses the newest preferred date when several licenses exist", () => {
    const olderAbc: OfficialFact = { ...abc, date: "2025-01-01" };
    assert.equal(latestOfficialLicenseFact([olderAbc, permit])?.kind, "permit");
  });

  it("falls back to any dated chip only when no license/permit date exists", () => {
    assert.equal(latestOfficialLicenseFact([sos, press])?.kind, "press");
  });

  it("returns null when officialFacts is missing or date-less", () => {
    assert.equal(latestOfficialLicenseFact(undefined), null);
    assert.equal(latestOfficialLicenseFact([{ kind: "abc", label: "ABC" }]), null);
  });
});

describe("compareLeadsBySort", () => {
  const high = lead({
    smartScore: 80,
    createdAt: "2026-01-01T00:00:00Z",
    latestActivityAt: "2026-08-01T00:00:00Z",
    officialFacts: [{ kind: "abc", label: "ABC", date: "2026-06-01" }],
  });
  const low = lead({
    smartScore: 20,
    createdAt: "2026-08-20T00:00:00Z",
    latestActivityAt: "2026-08-21T00:00:00Z",
    officialFacts: [{ kind: "permit", label: "Permit", date: "2026-08-15" }],
  });
  const undated = lead({
    smartScore: 55,
    createdAt: null,
    latestActivityAt: null,
    officialFacts: [{ kind: "abc", label: "ABC pending" }],
  });

  it("keeps score as a numeric best-match sort", () => {
    assert.ok(compareLeadsBySort(high, low, "score") < 0);
  });

  it("sorts added-to-database by createdAt desc, nulls last", () => {
    assert.ok(compareLeadsBySort(low, high, "createdAt") < 0);
    assert.ok(compareLeadsBySort(high, undated, "createdAt") < 0);
  });

  it("sorts pipeline activity by latestActivityAt desc, nulls last", () => {
    assert.ok(compareLeadsBySort(low, high, "latestActivityAt") < 0);
    assert.ok(compareLeadsBySort(low, undated, "latestActivityAt") < 0);
  });

  it("sorts latest license/permit by officialFacts date, nulls last", () => {
    assert.ok(compareLeadsBySort(low, high, "officialDate") < 0);
    assert.ok(compareLeadsBySort(low, undated, "officialDate") < 0);
  });
});

describe("sortLeads", () => {
  it("does not mutate the input list", () => {
    const leads = [
      lead({ smartScore: 10, createdAt: "2026-01-01T00:00:00Z" }),
      lead({ smartScore: 90, createdAt: "2026-02-01T00:00:00Z" }),
    ];
    const sorted = sortLeads(leads, "score");
    assert.equal(sorted[0]?.smartScore, 90);
    assert.equal(leads[0]?.smartScore, 10);
  });
});

describe("formatters", () => {
  it("formats a picker date and official kind label", () => {
    const formatted = formatPickerDate("2026-08-20T12:00:00Z");
    assert.ok(formatted?.includes("Aug"));
    assert.ok(formatted?.includes("2026"));
    assert.equal(formatPickerDate(null), null);
    assert.equal(officialFactKindLabel("abc"), "ABC");
    assert.equal(officialFactKindLabel("license"), "License");
    assert.ok(timestampMs("2026-08-20") != null);
  });
});
