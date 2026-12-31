import assert from "node:assert/strict";
import test from "node:test";
import { provesStatedOpenDay } from "@/lib/stated-open-day";
import { toPublicLead } from "@/lib/public-lead";

type StoredEstimate = {
  opening_date: string;
  opening_date_kind: string;
  opening_date_basis: string | null;
  opening_date_source: string;
  opening_date_evidence_url?: string;
  opening_date_precision?: string;
  opening_date_stated?: boolean;
};

/** Stored rows of visible open leads, read on 2026-12-24. */
const stated = (
  opening_date: string, opening_date_basis: string | null, more: Partial<StoredEstimate> = {}
): StoredEstimate => ({
  opening_date, opening_date_kind: "stated_opening", opening_date_basis, opening_date_source: "lead_ops", ...more,
});

const PROVEN = {
  "Saffron by Indian Delight: article of the next day": stated("2026-12-06",
    "https://www.wlox.com/2026/12/07/saffron-by-indian-delight-opens-diberville-bringing-unique-indian-flavors-coast/"),
  "District 7: article of the same day": stated("2026-11-04",
    "https://capitolhillcorner.org/2026/11/04/district-7-bar-and-grill-soft-opening-for-carryout-today-until-900pm-argentinian-american-bbq/"),
  "hi'Amba: page without a date": stated("2026-10-14",
    "https://patch.com/connecticut/westport/new-restaurant-hiamba-opens-westport"),
  "Rehab 2 Perform: retail keeps the page in another field": stated("2026-11-11",
    "admission:src_6f2cabb82bd4:BUSE-26-005781:actual_opening:2026-10-07..2026-11-11",
    { opening_date_evidence_url: "https://rehab2perform.com/news/rehab-2-perform-baltimore-harbor-point-now-open/" }),
  "a town's own news page": stated("2026-11-18",
    "https://www.sf.gov/news-mayor-lurie-celebrates-new-businesses-opening-in-eight-neighborhoods"),
  "an article about a licence": stated("2026-11-20",
    "https://www.johnstownrepublic.com/on-the-hook-fish-chips-brings-first-dine-in-restaurant-to-johnstown-town-approves-liquor-license"),
  "a record and an article": stated("2026-12-06", "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=680759",
    { opening_date_evidence_url: "https://www.wlox.com/2026/12/07/saffron-by-indian-delight-opens-diberville-bringing-unique-indian-flavors-coast/" }),
};

const NOT_PROVEN = {
  "Yakuza Sushi: only a map listing": stated("2026-10-21", "https://www.google.com/maps?cid=1456654189022227213"),
  "Piesanos: no page stored": stated("2026-10-12", "press_coverage", { opening_date_source: "evidence" }),
  "Brekky Booth: page of the day before is a plan": stated("2026-12-02",
    "https://bridgetownbites.com/2026/12/01/the-brekky-booth-will-open-a-brick-mortar-space-southeast-portland-oregon/"),
  "NH 48: page of an earlier month is a plan": stated("2026-09-03",
    "https://www.popville.com/2026/08/nh-48-indian-kitchen-announces-opening-date-palisades/"),
  "Coldbar: the source gives only the month": stated("2026-12-17",
    "https://columbusunderground.com/coldbar-opens-in-italian-village-ak1/", { opening_date_precision: "month" }),
  "Blacks Beverage Co: a bulk data feed is no page": stated("2026-11-30", "https://data.texas.gov/resource/naix-2893.json"),
  "Tazo Taco: the state's inspection file": stated("2026-12-18",
    "https://www2.myfloridalicense.com/sto/file_download/extracts/2fdinspi.csv"),
  "Ace All You Can Eat BBQ: a licence record": stated("2026-10-06",
    "https://www.abc.ca.gov/licensing/license-lookup/single-license/?RPTTYPE=12&LICENSE=680759"),
  "O Touro: a permit record": stated("2026-09-05", "https://abc2.nc.gov/Permit/Information/397809"),
  "Hong Jie: an inspection report": stated("2026-10-12",
    "https://inspections.myhealthdepartment.com/fort-worth-texas/inspection/?inspectionID=7B64AA7F-7701-42F2-B15A-39F50AD1B657"),
  "Jamrock: a newspaper's copy of the inspection list": stated("2026-11-07",
    "https://data.tallahassee.com/restaurant-inspections/volusia/jamrock-grill-chill/sea7407484/10156065/"),
  "Proper Café: a city data set": stated("2026-08-17",
    "https://opendata.dc.gov/datasets/fbc9363a728d4c008eeb98f9ac62a35a_46?where=PERMIT_NUMBER%3D%27CO2602619%27"),
  "Mimis: a health department record": stated("2026-12-14", "https://apps.msdh.ms.gov/food/FacilityRecord.aspx?PimsID=6248665"),
  "a Texas sales tax outlet": stated("2026-11-06",
    "https://data.texas.gov/resource/jrea-zgmq.json?taxpayer_number=32012345678&outlet_number=1"),
  "an inspection day with a good page": stated("2026-11-04", "https://example.com/opening", { opening_date_kind: "inspection" }),
};

for (const [name, estimate] of Object.entries(PROVEN)) {
  test(`proves the day: ${name}`, () => assert.equal(provesStatedOpenDay(estimate), true));
}

for (const [name, estimate] of Object.entries(NOT_PROVEN)) {
  test(`shows no day: ${name}`, () => assert.equal(provesStatedOpenDay(estimate), false));
}

test("the browser gets a yes, never the stored proof", () => {
  const sent = (estimate: StoredEstimate) => toPublicLead({ id: "1", opening_estimate_json: estimate }).opening_estimate_json;

  assert.deepEqual(sent(PROVEN["hi'Amba: page without a date"]), {
    opening_date: "2026-10-14", opening_date_kind: "stated_opening", opening_date_stated: true,
  });
  assert.deepEqual(sent(NOT_PROVEN["Piesanos: no page stored"]), {
    opening_date: "2026-10-12", opening_date_kind: "stated_opening",
  });
  // A stored yes is not the server's yes.
  assert.deepEqual(sent({ ...NOT_PROVEN["Piesanos: no page stored"], opening_date_stated: true }), {
    opening_date: "2026-10-12", opening_date_kind: "stated_opening",
  });
});
