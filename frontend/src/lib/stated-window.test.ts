import assert from "node:assert/strict";
import test from "node:test";
import { quoteStatesWindow, statedWindow } from "./stated-window";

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

test("the day that someone looked is not an opening time", () => {
  const looks: Case[] = [
    ["The Beverly Hills Chamber of Commerce listed it as coming soon in December 2026; no public service has been observed.", "stated_month", "2026-12", "2026-12"],
    ["The Hollywood geek bar's Burbank storefront was still wrapped for construction and listed as coming soon in December 2026, with fundraising ongoing.", "stated_month", "2026-12", "2026-12"],
    ["announced as 'coming this month' / 'coming soon' as of late 2026; no confirmed date", "stated_relative", "2026-12", "2026-12"],
    ["seen on December 4, 2026", "stated_month", "2026-12", "2026-12"],
    ["still not open when checked in 2027", "lead_ops_quote", "2027-01", "2027-12"],
  ];

  const openings: Case[] = [
    ["Royal Feast Buffet is listed as coming summer 2027 at 4788 NW Loop 410.", "stated_season", "2027-06", "2027-08"],
    ["Tang is listed as opening December 2026, bringing private karaoke rooms and a nightlife experience to Tustin.", "stated_month", "2026-12", "2026-12"],
    ["Yummy Bowl Mongolian Stir Fry & Sushi is listed as coming to 17308 Chesterfield Airport Road in late 2026", "stated_season", "2026-09", "2026-12"],
    ["Swadesi Cafe is listed at 157 W 18th St. as expected early 2027.", "stated_season", "2027-01", "2027-04"],
    ["Public reporting through September 2026 still listed it as not open, with a planned late-2026 opening.", "stated_season", "2026-09", "2026-12"],
  ];

  for (const example of looks) assert.equal(states(example), false, example.join(" | "));

  for (const example of openings) assert.equal(states(example), true, example.join(" | "));
});

test("a date from an estimator site or a form is an estimate, and no link states nothing", () => {
  const january = { basis: "stated_date", start: "2027-01-01", end: "2027-01-01" };
  const news = "https://example.com/story";

  const cases: (readonly [quote: string, url: string, expected: ReturnType<typeof statedWindow>])[] = [
    ["opening in January 2027", news, "source"],
    // The three form rows of the 2026-12-24 review.
    ["commence_date: 2027-01-01", "https://www.altamontemall.com/en/directory/", "estimate"],
    ["outlet_first_sales_date: 2027-01-01", "https://data.texas.gov/resource/jrea-zgmq.json", "estimate"],
    ["gave January 1, 2027 as its first day of sales", "https://texasnewopenings.com/openings/b/la-patrona-pisto-bar", "estimate"],
    ["2027-01 or later", "https://www.tdlr.texas.gov/TABS/Projects/TABS2026026101", "estimate"],
    ["PourWire estimates Uptown Central will open Jan–Mar 2027", "https://pourwire.com/uptown-central", "estimate"],
    ["estimated to open January 2027", "https://www.comingsoonproject.com/forest-bar", "estimate"],
    ["opening in January 2027", "https://notpourwire.com/story", "source"],
    ["opening in January 2027", "", null],
    ["opening in January 2027", "press_coverage:whatnow", null],
    ["opening in January 2027", "javascript:alert(1)", null],
    ["coming soon", news, null],
    ["coming soon", "https://pourwire.com/uptown-central", null],
  ];

  for (const [quote, url, expected] of cases) {
    assert.equal(statedWindow({ ...january, quote }, url), expected, `${quote} | ${url}`);
  }
});
