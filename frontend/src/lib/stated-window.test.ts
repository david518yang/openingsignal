import assert from "node:assert/strict";
import test from "node:test";
import { quoteStatesWindow } from "./stated-window";

type Case = readonly [quote: string, basis: string, start: string, end: string];

const states = ([quote, basis, start, end]: Case) =>
  quoteStatesWindow({ quote, basis, start, end });

test("a quote that names the window's own time states it", () => {
  const cases: Case[] = [
    ["Winter 2027 opening planned", "stated_season", "2027-01-01", "2027-02-28"],
    ["opening in spring 2027", "stated_season", "2027-03", "2027-05"],
    ["opens in late 2026", "stated_season", "2026-12", "2026-12"],
    ["December 2026–February 2027 (reported)", "stated_season", "2026-12", "2027-02"],
    ["set to debut in the April-June window of 2027", "lead_ops_quote", "2027-04", "2027-06"],
    ["late 2026 or early 2027", "lead_ops_quote", "2026-09", "2027-04"],
    ["Q1-Q2 2027", "stated_season", "2027-04", "2027-06"],
    ["first-quarter 2027 opening target", "lead_ops_quote", "2027-01", "2027-03"],
    ["targeting a December opening", "lead_ops_quote", "2026-12", "2026-12"],
    ["opening date is 12/28/26", "lead_ops_quote", "2026-12", "2026-12"],
    ["outlet_first_sales_date: 2027-03-01", "stated_date", "2027-03-01", "2027-03-01"],
    ["Opening 2027", "lead_ops_quote", "2027-01", "2027-12"],
    ["set to open on Dec. 22 at 2000 Chapel View Blvd.", "stated_date", "2026-12", "2026-12"],
    ["opening early next year", "lead_ops_quote", "2027-01", "2027-03"],
    ["plans to open in six weeks", "stated_relative", "2027-01", "2027-01"],
    ["opening this winter", "stated_relative", "2026-12", "2027-02"],
  ];

  for (const example of cases) assert.equal(states(example), true, example.join(" | "));
});

test("a quote that names no time, another time or a wider time does not state it", () => {
  const cases: Case[] = [
    ["Modern Middle Eastern Cuisine Coming Soon", "lead_ops_quote", "2027-01", "2027-12"],
    ["coming soon", "stated_month", "2027-03", "2027-03"],
    ["Opening 2027", "lead_ops_quote", "2027-03", "2027-03"],
    ["opening in fall 2027", "stated_season", "2027-03", "2027-05"],
    ["opening in March 2026", "stated_month", "2027-03", "2027-03"],
    ["it may open once the permit clears", "lead_ops_quote", "2027-05", "2027-05"],
    ["will march through plan check, seats 2027", "lead_ops_quote", "2027-03", "2027-03"],
    ["completion date of December 20, 2026", "lead_ops_quote", "2026-12", "2026-12"],
    ["construction is expected to finish in December 2026", "lead_ops_quote", "2026-12", "2026-12"],
    ["Interior renovations are planned for Q2 2027, and no opening date has been announced.", "stated_season", "2027-04", "2027-06"],
    ["signed new lease, store not open, with rent starting January 2027", "stated_month", "2027-01", "2027-01"],
    ["opening in spring 2027", "filing_prior", "2027-03", "2027-05"],
    ["", "stated_month", "2027-03", "2027-03"],
  ];

  for (const example of cases) assert.equal(states(example), false, example.join(" | "));
});

test("a window without a readable month is never stated", () => {
  const spring = { quote: "opening in spring 2027", basis: "stated_season" };
  assert.equal(quoteStatesWindow({ ...spring, start: null, end: null }), false);
  assert.equal(quoteStatesWindow({ ...spring, start: "soon", end: "2027-05" }), false);
});
