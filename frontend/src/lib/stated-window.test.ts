import assert from "node:assert/strict";
import test from "node:test";
import { quoteStatesWindow, statedWindow } from "./stated-window";

type Case = readonly [quote: string, basis: string, start: string, end: string];

const states = ([quote, basis, start, end]: Case, pageDay: string | null = "2026-12-10") =>
  quoteStatesWindow({ quote, basis, start, end, pageDay });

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
    ["This spring, the Park Board selected them to open a new restaurant in the pavilion", "stated_season", "2027-03", "2027-05"],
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

test("an estimate is known by its site, by our own note or by a data file, never by the word alone", () => {
  const winter = { basis: "stated_month", start: "2027-01-01", end: "2027-03-31" };
  const news = "https://example.com/story";

  const cases: (readonly [quote: string, url: string, expected: ReturnType<typeof statedWindow>])[] = [
    ["likely Jan–Mar 2027", "https://bloomfinch.com/o/the-breakfast-club-at-midtown-san-ramon-120662", "estimate"],
    ["likely Jan–Mar 2027", "https://www.bloomfinch.com/discover?loc=sf-bay-area&category=Bar", "estimate"],
    ["Opening ~Jan 2027 to Mar 2027", "https://www.zabalist.com/projects/TABS2027005257", "estimate"],
    ["planned opening from January to March 2027", "https://mypermitleads.com/for/pos-resellers", "estimate"],
    ["January 15 to March 2027", "https://texasnewopenings.com/openings/b/bonjuk-381128", "estimate"],
    ["estimated opening Q1 2027", "https://celinawatch.com/projects/gyro-haus/", "estimate"],
    // This tracker names the newspaper behind each date.
    ["Expected Q1 2027", "https://www.whatsopening.com/opening/kunafa-factory-richardson-tx", "source"],

    // A bare window with "(estimated)" is our own note, whatever page it hangs on.
    ["Jan–Mar 2027 (estimated)", "https://www.wilcosun.com/story", "estimate"],
    ["Winter 2027 (estimated)", news, "estimate"],
    ["2027-01 to 2027-03 (estimated)", news, "estimate"],
    ["Opening Date: Q1 2027 (estimated)", "https://www.coloradobrewerylist.com/brewery/the-barque/", "source"],
    ["WhatNow's permit-based estimate puts a possible opening in Q1 2027", news, "estimate"],

    // The source's own words may say "estimated", "projected" or "expected".
    ["projected to open in the first quarter of 2027", news, "source"],
    ["the owner estimated an opening between January and March 2027", news, "source"],
    ["Q1 2027 (projected by city quarterly report)", news, "source"],

    ["Jan 2027 – Mar 2027", "https://data.ny.gov/api/views/f8i8-k2gm/rows.csv?accessType=DOWNLOAD", "estimate"],
    ["opening Q1 2027", "https://data.example.gov/resource/abcd-1234.json", "estimate"],
    ["opening Q1 2027", "https://city.example.gov/files/licences.csv", "estimate"],
    ["Opens Q1 2027", "https://www.google.com/maps/?cid=9908055653231560702", "source"],

    // A search redirect dies after some days: no page that a customer can check.
    ["opening Q1 2027", "https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQ", null],
  ];

  for (const [quote, url, expected] of cases) {
    assert.equal(statedWindow({ ...winter, quote }, url), expected, `${quote} | ${url}`);
  }

  const lateYear = { quote: "projected to open in late 2027", basis: "stated_season", start: "2027-09-01", end: "2027-12-31" };
  assert.equal(statedWindow(lateYear, news), "source");
});

test("a quote without a year is stated only when the window follows from the day of its page", () => {
  const fiestaBonita = "Fiesta Bonita Mexican Bar & Grill is slated to open this fall with authentic Mexican cuisine and a lineup of live entertainment.";
  const hometownSubs = "Hometown Subs is set to open this fall at 11 S.E.";

  const cases: (readonly [example: Case, pageDay: string | null, expected: boolean])[] = [
    // Two live cards of 2026-12-24: the page says fall 2026, the stored window was a year late.
    [[fiestaBonita, "stated_relative", "2027-09-01", "2027-11-30"], "2026-12-14", false],
    [[hometownSubs, "stated_relative", "2027-09-01", "2027-11-30"], "2026-12-11", false],
    [[hometownSubs, "stated_relative", "2026-09-01", "2026-11-30"], "2026-08-11", true],
    [["plans to open in six weeks", "stated_relative", "2027-01", "2027-01"], "2026-11-28", true],
    [["opening early next year", "lead_ops_quote", "2027-01", "2027-03"], "2026-03-02", true],
    [["targeting a December opening", "lead_ops_quote", "2027-12", "2027-12"], "2026-12-10", false],
    // No page day: the card stays as it is.
    [["targeting a December opening", "lead_ops_quote", "2026-12", "2026-12"], null, false],
    [["opening this winter", "stated_relative", "2026-12", "2027-02"], "undated", false],
    // A year in the quote needs no page day.
    [["opening in spring 2027", "stated_season", "2027-03", "2027-05"], null, true],
  ];

  for (const [example, pageDay, expected] of cases) {
    assert.equal(states(example, pageDay), expected, `${example.join(" | ")} | ${pageDay}`);
  }
});

test("the day of a filings list is not the source's opening day", () => {
  const quote = "2026-12-16 Pre-Opening Hospitality Plan Review, Status: In process";
  const window = { quote, basis: "stated_date", start: "2026-12-16", end: "2026-12-31" };

  assert.equal(statedWindow(window, "https://sunshinefilings.com/florida/tampa"), "estimate");
});

test("only a quote that speaks of an opening is the source's statement; the rest is our estimate", () => {
  const kind = (quote: string) =>
    statedWindow({ quote, basis: "stated_season", start: "2027-01", end: "2027-03" }, "https://example.com/news");

  const statements = [
    "expected to open in early 2027", "Coming early 2027", "slated for the first quarter of 2027",
    "hoping to welcome customers in early 2027", "expected in February 2027", "moving to 727 Kingsley Ave. in early 2027",
    "set to open in February 2027 at 111 E. First St., pending final inspections",
    "An alcohol license application was filed in November 2026, with an estimated opening in early 2027.",
  ];

  const estimates = [
    "early 2027", "Kindred · Sebastopol, California · Early 2027",
    "2027-02-16 | Pre-Opening Hospitality Plan Review New / Remodel | Status: In process",
    "Permit type: new restaurant opening, February 2027",
  ];

  for (const quote of statements) assert.equal(kind(quote), "source", quote);

  for (const quote of estimates) assert.equal(kind(quote), "estimate", quote);
});
