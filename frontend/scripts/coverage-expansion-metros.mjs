/**
 * Expansion metros for /coverage: markets with official-source lanes being
 * built in the backend that do not have production leads yet.
 *
 * They are not coverage claims. Until a metro crosses the listing threshold
 * (>= 10 visible production leads inside its ZIPs, the same rule every listed
 * area follows; see scripts/coverage-area-counts.mjs) it is shown only in the
 * page's separate "New coverage zones" list, with no map tile and no ZIPs.
 *
 * Promotion is automatic at generation time:
 *   npm run coverage:counts-sql   -> run the printed SELECT (read-only), save
 *                                    the rows as JSON
 *   node scripts/generate-coverage-data.mjs --counts=<rows.json>
 * The generator reads each metro's counts, moves any metro at or above the
 * threshold onto the map (building its Census geometry), labels it from its
 * counts, and keeps the rest under "New coverage zones".
 *
 * `zipAllowlist` (scripts/coverage-expansion-zips.json, written by
 * `node scripts/coverage-zone-zips.mjs`) is every Census ZCTA whose centroid is
 * in the metro's counties or places and whose ZIP3 is in its backend `zone`
 * (config/zones.yaml, snapshot in scripts/coverage-zones.json). Counting and
 * the promoted tile use the same ZIPs, so the page never claims a ZIP outside
 * the backend zone.
 */
import fs from "node:fs";

const zipConfig = JSON.parse(
  fs.readFileSync(new URL("./coverage-expansion-zips.json", import.meta.url), "utf8"),
);

function places(state, names) {
  return names.map((entry) =>
    typeof entry === "string"
      ? { kind: "place", name: entry, state }
      : { kind: "place", state, ...entry },
  );
}

// Empty until `node scripts/coverage-zone-zips.mjs` writes the metro's entry;
// coverage-groups.test.ts fails on an empty allowlist.
function zipsFor(key) {
  return zipConfig[key]?.zips ?? [];
}

const EARLY = {
  coverage: "Early coverage",
  refresh: "Rolling verification",
};

/**
 * @param {any} config
 * @returns {any}
 */
function metro({ key, stateLabel, ...rest }) {
  return {
    ...EARLY,
    expansion: true,
    key,
    stateLabel,
    zipAllowlist: zipsFor(key),
    ...rest,
  };
}

/** @type {any[]} */
export const expansionAreas = [
  metro({
    key: "boston",
    zone: "boston",
    alwaysListed: true,
    name: "Boston",
    market: "Boston / Cambridge",
    state: "MA",
    stateLabel: "Massachusetts",
    countyFips: ["25025"],
    // Suffolk County's Census outline runs a strip out over the harbour, so
    // the tile outlines the two cities instead.
    boundaryFromTerritories: true,
    territories: places("25", ["Boston", "Cambridge"]),
    departments: ["Boston Inspectional Services", "Boston Licensing Board", "Cambridge Inspectional Services"],
    dataSources: ["Boston food licences", "Massachusetts liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "washington-dc",
    zone: "dc",
    name: "Washington, DC",
    market: "District of Columbia",
    state: "DC",
    stateLabel: "District of Columbia",
    countyFips: ["11001"],
    territories: places("11", ["Washington"]),
    departments: ["DC ABCA", "DC Health", "DC DOB"],
    dataSources: ["DC liquor licences", "DC building permits", "Local press", "Restaurant web"],
  }),
  metro({
    key: "baltimore",
    zone: "baltimore",
    name: "Baltimore",
    market: "Baltimore City",
    state: "MD",
    stateLabel: "Maryland",
    countyFips: ["24510"],
    territories: places("24", ["Baltimore"]),
    departments: ["Baltimore City BLLC", "Baltimore City Health"],
    dataSources: ["Baltimore liquor board", "Local press", "Restaurant web"],
  }),
  metro({
    key: "dc-maryland-suburbs",
    zone: "dc",
    name: "DC Maryland Suburbs",
    market: "Montgomery / Prince George's",
    state: "MD",
    stateLabel: "Maryland",
    countyFips: ["24031", "24033"],
    territories: places("24", [
      { name: "Bethesda", cdp: true },
      { name: "Silver Spring", cdp: true },
      "Rockville",
      "Gaithersburg",
      "College Park",
      "Hyattsville",
    ]),
    departments: ["Montgomery County ABS", "Prince George's County BLC"],
    dataSources: ["Maryland liquor boards", "Local press", "Restaurant web"],
  }),
  metro({
    key: "northern-virginia",
    zone: "dc",
    name: "Northern Virginia",
    market: "Arlington / Alexandria / Fairfax",
    state: "VA",
    stateLabel: "Virginia",
    countyFips: ["51013", "51059"],
    territories: [
      { kind: "county", name: "Arlington", fips: "51013" },
      ...places("51", ["Alexandria", "Fairfax", "Falls Church"]),
      { kind: "county", name: "Fairfax County", fips: "51059" },
    ],
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "philadelphia",
    zone: "philadelphia",
    name: "Philadelphia",
    market: "Philadelphia",
    state: "PA",
    stateLabel: "Pennsylvania",
    countyFips: ["42101"],
    territories: places("42", ["Philadelphia"]),
    departments: ["Philadelphia L&I", "Pennsylvania PLCB"],
    dataSources: ["Philadelphia licences", "PLCB liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "phoenix",
    zone: "phoenix",
    name: "Phoenix",
    market: "Phoenix / Maricopa County",
    state: "AZ",
    stateLabel: "Arizona",
    countyFips: ["04013"],
    territories: places("04", [
      "Phoenix", "Mesa", "Scottsdale", "Glendale", "Chandler", "Tempe", "Gilbert", "Peoria",
    ]),
    departments: ["Maricopa County Environmental Services", "Arizona DLLC"],
    dataSources: ["Maricopa food permits", "Arizona liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "tucson",
    zone: "tucson",
    name: "Tucson",
    market: "Tucson / Pima County",
    state: "AZ",
    stateLabel: "Arizona",
    countyFips: ["04019"],
    territories: places("04", ["Tucson", "Oro Valley", "Marana", "Sahuarita"]),
    departments: ["Pima County Health", "Arizona DLLC"],
    dataSources: ["Pima food permits", "Arizona liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "las-vegas",
    zone: "las_vegas",
    name: "Las Vegas",
    market: "Las Vegas Valley",
    state: "NV",
    stateLabel: "Nevada",
    countyFips: ["32003"],
    territories: places("32", [
      "Las Vegas",
      "North Las Vegas",
      "Henderson",
      { name: "Paradise", cdp: true },
      { name: "Spring Valley", cdp: true },
      { name: "Enterprise", cdp: true },
    ]),
    departments: ["City of Las Vegas Business Licensing", "Clark County Business License", "Henderson"],
    dataSources: ["Las Vegas licence applications", "Clark County liquor", "Local press", "Restaurant web"],
  }),
  metro({
    key: "reno",
    zone: "reno",
    name: "Reno",
    market: "Reno / Sparks",
    state: "NV",
    stateLabel: "Nevada",
    countyFips: ["32031"],
    territories: places("32", ["Reno", "Sparks"]),
    departments: ["Northern Nevada Public Health", "Reno City Council"],
    dataSources: ["Washoe food permits", "Reno liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "albuquerque",
    zone: "albuquerque",
    name: "Albuquerque",
    market: "Albuquerque",
    state: "NM",
    stateLabel: "New Mexico",
    countyFips: ["35001"],
    territories: places("35", ["Albuquerque"]),
    departments: ["Albuquerque Planning", "New Mexico ABC"],
    dataSources: ["Albuquerque permits", "New Mexico liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "salt-lake-city",
    zone: "salt_lake_city",
    name: "Salt Lake City",
    market: "Salt Lake County",
    state: "UT",
    stateLabel: "Utah",
    countyFips: ["49035"],
    territories: places("49", [
      "Salt Lake City", "West Valley City", "Sandy", "South Salt Lake", "Murray", "Millcreek",
    ]),
    departments: ["Salt Lake County Health", "Utah DABS"],
    dataSources: ["Salt Lake food permits", "Utah liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "detroit",
    zone: "detroit",
    name: "Detroit Metro",
    market: "Wayne / Oakland / Macomb",
    state: "MI",
    stateLabel: "Michigan",
    countyFips: ["26163", "26125", "26099"],
    territories: places("26", [
      "Detroit", "Dearborn", "Livonia", "Troy", "Southfield", "Royal Oak", "Ferndale",
      "Warren", "Sterling Heights", "Novi",
    ]),
    departments: ["Detroit Health Department", "Oakland County Health", "Michigan MLCC"],
    dataSources: ["Oakland plan review", "Michigan liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "columbus",
    zone: "columbus",
    name: "Columbus",
    market: "Franklin / Delaware",
    state: "OH",
    stateLabel: "Ohio",
    countyFips: ["39049", "39041"],
    territories: places("39", [
      "Columbus", "Dublin", "Westerville", "Hilliard", "Grove City", "Gahanna",
      "Reynoldsburg", "Upper Arlington", "Worthington", "Delaware",
    ]),
    departments: ["Columbus Public Health", "Franklin County Public Health", "Ohio Division of Liquor Control"],
    dataSources: ["Columbus food licences", "Ohio liquor permits", "Local press", "Restaurant web"],
  }),
  metro({
    key: "cleveland",
    zone: "cleveland",
    name: "Cleveland",
    market: "Cuyahoga County",
    state: "OH",
    stateLabel: "Ohio",
    countyFips: ["39035"],
    territories: places("39", ["Cleveland", "Lakewood", "Cleveland Heights", "Parma", "Shaker Heights"]),
    departments: ["Ohio Division of Liquor Control"],
    dataSources: ["Ohio liquor permits", "Local press", "Restaurant web"],
  }),
  metro({
    key: "st-louis",
    zone: "st_louis",
    name: "St. Louis",
    market: "St. Louis City / County",
    state: "MO",
    stateLabel: "Missouri",
    countyFips: ["29510", "29189"],
    territories: [
      { kind: "county", name: "St. Louis City", fips: "29510" },
      { kind: "county", name: "St. Louis County", fips: "29189" },
    ],
    departments: ["St. Louis Excise", "St. Louis County Health"],
    dataSources: ["St. Louis liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "kansas-city-mo",
    zone: "kansas_city",
    name: "Kansas City",
    market: "Jackson / Clay / Platte",
    state: "MO",
    stateLabel: "Missouri",
    countyFips: ["29095", "29047", "29165"],
    territories: [
      { kind: "county", name: "Jackson County", fips: "29095" },
      { kind: "county", name: "Clay County", fips: "29047" },
      { kind: "county", name: "Platte County", fips: "29165" },
    ],
    departments: ["Kansas City Regulated Industries", "Kansas City Health"],
    dataSources: ["Kansas City liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "kansas-city-ks",
    zone: "kansas_city",
    name: "Kansas City, KS",
    market: "Johnson / Wyandotte",
    state: "KS",
    stateLabel: "Kansas",
    countyFips: ["20091", "20209"],
    territories: [
      { kind: "county", name: "Johnson County", fips: "20091" },
      { kind: "county", name: "Wyandotte County", fips: "20209" },
    ],
    departments: ["Kansas ABC"],
    dataSources: ["Kansas liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "raleigh-durham",
    zone: "raleigh_durham",
    name: "Raleigh-Durham",
    market: "Wake / Durham / Orange",
    state: "NC",
    stateLabel: "North Carolina",
    countyFips: ["37183", "37063", "37135"],
    territories: places("37", [
      "Raleigh", "Durham", "Cary", "Chapel Hill", "Apex", "Morrisville", "Wake Forest", "Garner",
    ]),
    departments: ["Wake County Environmental Health", "North Carolina ABC"],
    dataSources: ["Wake plan review", "NC ABC permits", "Local press", "Restaurant web"],
  }),
  metro({
    key: "charlotte",
    zone: "charlotte",
    name: "Charlotte",
    market: "Mecklenburg County",
    state: "NC",
    stateLabel: "North Carolina",
    countyFips: ["37119"],
    territories: places("37", ["Charlotte", "Huntersville", "Cornelius", "Davidson", "Matthews"]),
    departments: ["Mecklenburg County Environmental Health", "North Carolina ABC"],
    dataSources: ["Mecklenburg plan review", "NC ABC permits", "Local press", "Restaurant web"],
  }),
  metro({
    key: "portland",
    zone: "portland_or",
    name: "Portland",
    market: "Multnomah / Washington / Clackamas",
    state: "OR",
    stateLabel: "Oregon",
    countyFips: ["41051", "41067", "41005"],
    territories: places("41", ["Portland", "Beaverton", "Hillsboro", "Gresham", "Lake Oswego", "Tigard"]),
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "memphis",
    zone: "memphis",
    name: "Memphis",
    market: "Shelby County",
    state: "TN",
    stateLabel: "Tennessee",
    countyFips: ["47157"],
    territories: places("47", ["Memphis", "Germantown", "Collierville", "Bartlett"]),
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "charleston-sc",
    zone: "charleston_sc",
    name: "Charleston",
    market: "Charleston / Berkeley / Dorchester",
    state: "SC",
    stateLabel: "South Carolina",
    countyFips: ["45019", "45015", "45035"],
    territories: places("45", ["Charleston", "North Charleston", "Mount Pleasant", "Summerville"]),
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "milwaukee",
    zone: "milwaukee",
    name: "Milwaukee",
    market: "Milwaukee / Waukesha",
    state: "WI",
    stateLabel: "Wisconsin",
    countyFips: ["55079", "55133"],
    territories: places("55", [
      "Milwaukee", "Wauwatosa", "West Allis", { name: "Waukesha", geoid: "5584250" }, "Brookfield",
    ]),
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "minneapolis",
    zone: "minneapolis",
    name: "Minneapolis",
    market: "Minneapolis / St. Paul",
    state: "MN",
    stateLabel: "Minnesota",
    countyFips: ["27053", "27123"],
    territories: places("27", ["Minneapolis", "St. Paul", "Bloomington", "Edina", "St. Louis Park"]),
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "north-jersey",
    zone: "north_jersey",
    name: "North Jersey",
    market: "Hudson / Essex / Bergen",
    state: "NJ",
    stateLabel: "New Jersey",
    countyFips: ["34003", "34013", "34017", "34039"],
    territories: places("34", ["Jersey City", "Hoboken", "Newark", "Elizabeth"]),
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
  metro({
    key: "richmond",
    zone: "richmond",
    name: "Richmond",
    market: "Richmond / Henrico / Chesterfield",
    state: "VA",
    stateLabel: "Virginia",
    countyFips: ["51760", "51087", "51041"],
    territories: [
      ...places("51", ["Richmond"]),
      { kind: "county", name: "Henrico County", fips: "51087" },
      { kind: "county", name: "Chesterfield County", fips: "51041" },
    ],
    departments: [],
    dataSources: ["Local press", "Restaurant web"],
  }),
];
