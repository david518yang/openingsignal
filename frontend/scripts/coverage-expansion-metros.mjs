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
 * `zipAllowlist` is the backend territory's ZIP list (config/territories.yaml),
 * filtered to the metro's own state, from scripts/coverage-expansion-zips.json.
 * Counting and the promoted tile use the same ZIPs, so the page claims exactly
 * the ZIPs the backend lane ingests.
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

function zipsFor(key) {
  const entry = zipConfig[key];
  if (!entry?.zips?.length) throw new Error(`No ZIP allowlist for expansion metro ${key}`);
  return entry.zips;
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
    key: "arlington",
    name: "Arlington",
    market: "Arlington, VA",
    state: "VA",
    stateLabel: "Virginia",
    countyFips: ["51013"],
    territories: [{ kind: "county", name: "Arlington", fips: "51013" }],
    departments: ["Virginia ABC"],
    dataSources: ["Virginia ABC licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "philadelphia",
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
    name: "St. Louis",
    market: "St. Louis City / County / St. Charles",
    state: "MO",
    stateLabel: "Missouri",
    countyFips: ["29510", "29189", "29183"],
    territories: [
      { kind: "county", name: "St. Louis City", fips: "29510" },
      { kind: "county", name: "St. Louis County", fips: "29189" },
      { kind: "county", name: "St. Charles County", fips: "29183" },
    ],
    departments: ["St. Louis Excise", "St. Louis County Health"],
    dataSources: ["St. Louis liquor licences", "Local press", "Restaurant web"],
  }),
  metro({
    key: "kansas-city-mo",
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
    name: "Charlotte",
    market: "Mecklenburg County",
    state: "NC",
    stateLabel: "North Carolina",
    countyFips: ["37119"],
    territories: places("37", ["Charlotte", "Huntersville", "Cornelius", "Davidson", "Matthews"]),
    departments: ["Mecklenburg County Environmental Health", "North Carolina ABC"],
    dataSources: ["Mecklenburg plan review", "NC ABC permits", "Local press", "Restaurant web"],
  }),
];
