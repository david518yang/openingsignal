import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { bbox as turfBbox } from "@turf/bbox";

const TIGER_BASE =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Current/MapServer";

const SOURCE_PATH = "src/components/landing/coverage-data.ts";
const PUBLIC_DATA_DIR = "public/data";
// Area list and labels follow the 2026-10-06 coverage review: each area is
// labelled Live / Expanding / Early from production counts inside its own page
// ZIPs (scripts/coverage-area-counts.mjs), and areas under 10 visible leads are
// folded into a neighbour rather than listed.
//
// Usage:
//   node scripts/generate-coverage-data.mjs --only=<Area,Area>   rebuild areas
//   node scripts/generate-coverage-data.mjs --labels-only        relabel, no fetch
// Merge runs keep committed geometry for areas not rebuilt (the Dakota areas
// need a reviewed --dakota-production snapshot) and drop areas no longer in
// this config.
const STATE_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/0/query";
const COUNTY_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/" +
  "TIGERweb/State_County/MapServer/1/query";
const PLACE_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/" +
  "TIGERweb/Places_CouSub_ConCity_SubMCD/MapServer/4/query";
const CDP_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/" +
  "TIGERweb/Places_CouSub_ConCity_SubMCD/MapServer/5/query";
// tigerWMS_Current layer ids used by the ZCTA lookup path.
const WMS_INCORPORATED_PLACES_LAYER = 28;
const WMS_CENSUS_DESIGNATED_PLACES_LAYER = 30;

const stateAbbrByFips = {
  "06": "ca",
  "08": "co",
  "12": "fl",
  "18": "in",
  "13": "ga",
  "17": "il",
  "21": "ky",
  "22": "la",
  "25": "ma",
  "36": "ny",
  "39": "oh",
  "38": "nd",
  "46": "sd",
  "47": "tn",
  "48": "tx",
  "53": "wa",
};

// USPS 3-digit ZIP prefixes per state. ZCTAs are selected by polygon
// intersection, so an area whose boundary follows a state line (NYC's Hudson
// shoreline, Hamilton County OH on the Ohio River, Jefferson County KY) picks
// up neighbouring-state ZIPs that the area's leads can never be in. Every
// emitted ZIP must belong to the state of the territory that produced it.
const zipPrefixRangesByStateFips = {
  "06": [["900", "961"]],
  "08": [["800", "816"]],
  "12": [["320", "349"]],
  "13": [["300", "319"], ["398", "399"]],
  "17": [["600", "629"]],
  "18": [["460", "479"]],
  "21": [["400", "427"]],
  "22": [["700", "714"]],
  "25": [["010", "027"]],
  "36": [["005", "005"], ["063", "063"], ["100", "149"]],
  "38": [["580", "588"]],
  "39": [["430", "459"]],
  "46": [["570", "577"]],
  "47": [["370", "385"]],
  "48": [["733", "733"], ["750", "799"], ["885", "885"]],
  "53": [["980", "994"]],
};

export function zipBelongsToState(zip, stateFips) {
  const ranges = zipPrefixRangesByStateFips[String(stateFips).padStart(2, "0")];
  if (!ranges) {
    throw new Error(`No ZIP prefix ranges configured for state FIPS ${stateFips}`);
  }
  const prefix = String(zip).slice(0, 3);
  return ranges.some(([low, high]) => prefix >= low && prefix <= high);
}

function territoryStateFips(territory) {
  return territory.kind === "county" ? territory.fips.slice(0, 2) : territory.state;
}

const sourceGroups = [
  {
    label: "Departments",
    items: [
      "Building",
      "Planning",
      "Health",
      "Business license",
      "Clerk/recorder",
      "Liquor control",
    ],
  },
  {
    label: "Information sources",
    items: [
      "Permit portals",
      "Open-data feeds",
      "Business registrations",
      "Health approvals",
      "Liquor applications",
      "DBA filings",
    ],
  },
  {
    label: "Market signals",
    items: [
      "Local press",
      "Restaurant websites",
      "Social announcements",
      "Retail leases",
      "Mall directories",
      "Hiring posts",
    ],
  },
];

export const areas = [
  ...[
    ["North Dakota", "38"],
    ["South Dakota", "46"],
  ].map(([name, stateFips]) => ({
    name,
    stateFips,
    market: name,
    status: "Early",
    coverage: "Statewide discovery; verified city coverage expanding",
    refresh: "Rolling verification",
    countyFips: [],
    territories: [],
  })),
  {
    name: "Los Angeles County",
    market: "Los Angeles",
    status: "Live",
    coverage: "Deepest coverage",
    refresh: "Daily",
    countyFips: ["06037"],
    territories: places("06", [
      "Los Angeles",
      "Long Beach",
      "Pasadena",
      "Burbank",
      "Glendale",
      "Santa Monica",
      "Culver City",
      "Inglewood",
      "Whittier",
      "Lakewood",
      // South Bay
      "Torrance",
      "Redondo Beach",
      "Hermosa Beach",
      "Manhattan Beach",
      "El Segundo",
      "Gardena",
      "Hawthorne",
      // San Gabriel Valley and Pomona Valley
      "Alhambra",
      "San Gabriel",
      "Rosemead",
      "Arcadia",
      "Monrovia",
      "El Monte",
      "West Covina",
      "Pomona",
      "Claremont",
      // Santa Clarita Valley
      "Santa Clarita",
      // Gateway Cities
      "Downey",
      "Norwalk",
      "Compton",
      "Bellflower",
    ]),
    departments: [
      "LA County Public Health",
      "Los Angeles LADBS",
      "Los Angeles Planning",
      "Los Angeles Finance",
      "Long Beach Development Services",
      "Pasadena Planning",
      "Burbank Community Development",
      "Glendale Permit Services",
      "Santa Monica Planning",
      "Culver City Planning",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "FBN filings",
      "CEQAnet",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "Orange County",
    market: "Orange County",
    status: "Live",
    coverage: "Strong coverage",
    refresh: "Daily",
    countyFips: ["06059"],
    territories: places("06", [
      "Anaheim",
      "Irvine",
      "Santa Ana",
      "Costa Mesa",
      "Huntington Beach",
      "Newport Beach",
      "Fullerton",
      "Garden Grove",
      "Orange",
      // South Orange County
      "Mission Viejo",
      "Laguna Niguel",
      "Aliso Viejo",
      "Dana Point",
      "Rancho Santa Margarita",
    ]),
    departments: [
      "OC Health Care Agency",
      "Anaheim Planning",
      "Irvine Planning",
      "Santa Ana Planning",
      "Costa Mesa Development Services",
      "Huntington Beach Planning",
      "Newport Beach Community Development",
      "Fullerton Planning",
    ],
    dataSources: [
      "City business licenses",
      "California ABC",
      "California SOS",
      "FBN filings",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "San Diego County",
    market: "San Diego",
    status: "Live",
    coverage: "Strong coverage",
    refresh: "Daily",
    countyFips: ["06073"],
    territories: places("06", [
      "San Diego",
      "Chula Vista",
      "Oceanside",
      "Carlsbad",
      "Encinitas",
      "La Mesa",
      "National City",
      // East County
      "El Cajon",
      "Santee",
      { name: "Spring Valley", cdp: true, geoid: "0673696" },
      // North County inland
      "Escondido",
      "San Marcos",
      "Vista",
    ]),
    departments: [
      "San Diego County DEH",
      "San Diego Development Services",
      "Chula Vista Planning",
      "Oceanside Planning",
      "Carlsbad Community Development",
      "Encinitas Planning",
      "La Mesa Community Development",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "FBN filings",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "San Francisco County",
    market: "San Francisco",
    status: "Live",
    coverage: "Urban coverage",
    refresh: "Daily",
    countyFips: ["06075"],
    territories: places("06", ["San Francisco"]),
    departments: [
      "SF Planning",
      "SF DBI",
      "SF Public Health",
      "SF Business Registry",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "East Bay",
    market: "Oakland / East Bay",
    status: "Live",
    coverage: "Bay Area coverage",
    refresh: "Daily",
    countyFips: ["06001", "06013"],
    territories: places("06", [
      "Oakland",
      "Alameda",
      "Berkeley",
      "Fremont",
      "Hayward",
      "San Leandro",
      // Contra Costa
      "Richmond",
      "Concord",
      "Walnut Creek",
      "Pleasant Hill",
      "Antioch",
    ]),
    departments: [
      "Alameda County Environmental Health",
      "Oakland Planning and Building",
      "Alameda Planning Building and Transportation",
      "Berkeley Planning",
      "Fremont Community Development",
      "Hayward Development Services",
      "San Leandro Community Development",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "Santa Clara County",
    market: "San Jose",
    status: "Live",
    coverage: "Bay Area coverage",
    refresh: "Daily",
    countyFips: ["06085"],
    territories: places("06", [
      "San Jose",
      "Santa Clara",
      "Palo Alto",
      "Sunnyvale",
      "Mountain View",
      "Cupertino",
      "Campbell",
      "Los Gatos",
      "Gilroy",
    ]),
    departments: [
      "Santa Clara County DEH",
      "San Jose Building",
      "San Jose Planning",
      "Santa Clara Planning",
      "Palo Alto Planning",
      "Sunnyvale Community Development",
      "Mountain View Planning",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "King County",
    market: "Seattle",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Weekly",
    countyFips: ["53033"],
    territories: places("53", ["Seattle", "Bellevue", "Kirkland", "Redmond", "Renton"]),
    departments: [
      "King County Public Health",
      "Seattle SDCI",
      "Seattle Business Licensing",
      "Bellevue Development Services",
      "Kirkland Planning",
      "Redmond Planning",
    ],
    dataSources: [
      "Washington business filings",
      "Local news",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
      "Hiring signals",
    ],
  },
  {
    name: "New York City",
    market: "NYC",
    status: "Live",
    coverage: "Five-borough coverage",
    refresh: "Daily",
    countyFips: ["36061", "36047", "36081", "36005", "36085"],
    territories: [
      county("Manhattan", "36061"),
      county("Brooklyn", "36047"),
      county("Queens", "36081"),
      county("Bronx", "36005"),
      county("Staten Island", "36085"),
    ],
    departments: [
      "NYC DOB",
      "NYC DOHMH",
      "NYC Planning",
      "NYC Business Portal",
      "NYS SLA",
    ],
    dataSources: [
      "NYS DOS",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
      "Hiring signals",
    ],
  },
  {
    name: "Inland Empire",
    market: "Riverside / San Bernardino",
    status: "Live",
    coverage: "Strong coverage",
    refresh: "Daily",
    countyFips: ["06065", "06071"],
    territories: places("06", [
      "Riverside",
      "San Bernardino",
      "Ontario",
      "Corona",
      "Rancho Cucamonga",
      "Palm Springs",
      "Chino",
      // Temecula Valley
      "Temecula",
      "Murrieta",
      "Menifee",
    ]),
    departments: [
      "Riverside Building",
      "Riverside Environmental Health",
      "San Bernardino DPH",
      "Ontario Planning",
      "Corona Building",
      "Palm Springs Planning",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "FBN filings",
      "Local press",
      "Restaurant web",
      "Retail real estate",
    ],
  },
  {
    name: "Ventura County",
    market: "Ventura",
    status: "Expanding",
    coverage: "Coastal coverage",
    refresh: "Ongoing",
    countyFips: ["06111"],
    territories: places("06", [
      { name: "Ventura", censusName: "San Buenaventura (Ventura)" },
      "Oxnard",
      "Thousand Oaks",
      "Camarillo",
      "Simi Valley",
    ]),
    departments: [
      "Ventura County Environmental Health",
      "Ventura Building",
      "Oxnard Planning",
      "Thousand Oaks Planning",
      "Camarillo Community Development",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "Central Coast",
    market: "Santa Barbara / San Luis Obispo",
    // 75 visible, only 8 newly visible in 30 days (2026-10-06).
    status: "Early",
    coverage: "Central Coast coverage",
    refresh: "Rolling verification",
    countyFips: ["06083", "06079"],
    territories: places("06", [
      "Santa Barbara",
      "Goleta",
      "Carpinteria",
      "Santa Maria",
      "Lompoc",
      "San Luis Obispo",
      { name: "Paso Robles", censusName: "El Paso de Robles (Paso Robles)" },
      "Atascadero",
      "Arroyo Grande",
    ]),
    departments: [
      "Santa Barbara Environmental Health",
      "Santa Barbara Planning",
      "Goleta Planning",
      "Santa Maria Building",
      "Lompoc Planning",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "FBN filings",
      "Local press",
      "Restaurant web",
      "Retail real estate",
    ],
  },
  {
    name: "Kern & South Valley",
    market: "Bakersfield / Visalia",
    status: "Expanding",
    coverage: "Central Valley coverage",
    refresh: "Ongoing",
    countyFips: ["06029", "06107"],
    territories: places("06", [
      "Bakersfield",
      "Delano",
      "Wasco",
      "Tehachapi",
      "Ridgecrest",
      "Visalia",
      "Tulare",
      "Porterville",
    ]),
    departments: [
      "Kern Environmental Health",
      "Bakersfield Building",
      "Kern Planning",
      "Delano Community Development",
      "Ridgecrest Planning",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "FBN filings",
      "Local press",
      "Restaurant web",
      "Retail real estate",
    ],
  },
  {
    name: "Sacramento Valley",
    market: "Sacramento",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["06067", "06061", "06113"],
    territories: places("06", ["Sacramento", "Roseville", "Folsom", "Elk Grove", "Davis"]),
    departments: [
      "Sacramento Building",
      "Sacramento Environmental Health",
      "Roseville Planning",
      "Folsom Building",
      "Elk Grove Planning",
    ],
    dataSources: [
      "California ABC",
      "California SOS",
      "Local press",
      "Restaurant web",
      "Social profiles",
      "Retail real estate",
    ],
  },
  {
    name: "Nashville",
    market: "Davidson County",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["47037"],
    territories: [county("Davidson County", "47037")],
    departments: [
      "Metro Nashville Permits",
      "Davidson County Clerk",
      "Tennessee ABC",
    ],
    dataSources: [
      "Tennessee SOS",
      "Local press",
      "Restaurant web",
      "Retail real estate",
      "Mall directories",
      "Hiring signals",
    ],
  },
  {
    // Added 2026-10-06 after the Boston metro quality gate passed
    // (backend PR #1162: 4 live official lanes, 18/20 web-verified).
    name: "Boston",
    market: "Boston / Cambridge",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["25025"],
    territories: places("25", ["Boston", "Cambridge"]),
    // Backend config/territories.yaml `boston` (38 ZIPs).
    zipAllowlist: [
      "02108", "02109", "02110", "02111", "02113", "02114", "02115", "02116",
      "02118", "02119", "02120", "02121", "02122", "02124", "02125", "02126",
      "02127", "02128", "02129", "02130", "02131", "02132", "02134", "02135",
      "02136", "02138", "02139", "02140", "02141", "02142", "02163", "02199",
      "02203", "02205", "02210", "02215", "02222", "02467",
    ],
    departments: [
      "Boston Inspectional Services",
      "Boston Licensing Board",
      "Boston Building Permits",
      "Cambridge Inspectional Services",
    ],
    dataSources: [
      "Boston food licences",
      "Massachusetts liquor licences",
      "Local press",
      "Restaurant web",
    ],
  },
  {
    name: "Louisville",
    market: "Jefferson County",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["21111"],
    territories: [county("Jefferson County", "21111")],
    departments: [
      "Louisville Permits",
      "Jefferson County Clerk",
      "Kentucky ABC",
    ],
    dataSources: [
      "Kentucky SOS",
      "Local press",
      "Restaurant web",
      "Retail real estate",
      "Mall directories",
      "Hiring signals",
    ],
  },
  {
    name: "Cincinnati",
    market: "Hamilton County",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["39061"],
    territories: [county("Hamilton County", "39061")],
    departments: [
      "Cincinnati Permits",
      "Hamilton County Records",
      "Ohio Liquor Control",
    ],
    dataSources: [
      "Ohio SOS",
      "Local press",
      "Restaurant web",
      "Retail real estate",
      "Mall directories",
      "Hiring signals",
    ],
  },
  // Added after the original June 2026 coverage page.
  {
    name: "San Mateo County",
    market: "Peninsula",
    // 101 visible but 26 newly visible in 30 days (2026-10-06): under Live.
    status: "Expanding",
    coverage: "Bay Area coverage",
    refresh: "Ongoing",
    countyFips: ["06081"],
    territories: places("06", [
      "Daly City",
      "San Mateo",
      "Redwood City",
      "South San Francisco",
      "San Bruno",
    ]),
  },
  {
    name: "North Bay",
    market: "Sonoma / Marin",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["06097", "06041"],
    territories: places("06", [
      "Santa Rosa",
      "Petaluma",
      "Sonoma",
      "Rohnert Park",
      "San Rafael",
      "Novato",
      "Mill Valley",
    ]),
  },
  {
    name: "Chicago",
    market: "Chicago",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["17031", "17043"],
    territories: places("17", [
      "Chicago",
      "Evanston",
      "Oak Park",
      "Skokie",
      "Cicero",
      // DuPage
      "Elmhurst",
      "Lombard",
      "Naperville",
    ]),
  },
  {
    name: "Atlanta",
    market: "Atlanta",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["13121", "13089", "13067"],
    territories: places("13", [
      "Atlanta",
      "Decatur",
      "Sandy Springs",
      "Alpharetta",
      "Marietta",
      "Chamblee",
    ]),
  },
  {
    name: "Austin Metro",
    market: "Austin",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["48453", "48491"],
    territories: places("48", ["Austin", "Round Rock", "Georgetown", "Cedar Park"]),
  },
  {
    name: "Dallas-Fort Worth",
    market: "Dallas-Fort Worth",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["48113", "48439", "48085", "48121"],
    territories: places("48", [
      "Dallas",
      "Fort Worth",
      "Arlington",
      "Plano",
      "Irving",
      "Frisco",
      "McKinney",
      "Denton",
      "Celina",
    ]),
  },
  {
    name: "Houston",
    market: "Houston",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["48201", "48157", "48339"],
    territories: places("48", [
      "Houston",
      "Pasadena",
      "Sugar Land",
      { name: "The Woodlands", cdp: true },
      "Conroe",
    ]),
  },
  {
    name: "San Antonio",
    market: "San Antonio",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["48029", "48091"],
    territories: places("48", ["San Antonio", "New Braunfels"]),
  },
  {
    name: "Miami-Dade County",
    market: "Miami",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["12086"],
    territories: places("12", [
      "Miami",
      "Miami Beach",
      "Coral Gables",
      "Hialeah",
      "Homestead",
      "Doral",
      "Aventura",
      "North Miami",
    ]),
  },
  {
    name: "Broward County",
    market: "Fort Lauderdale",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["12011"],
    territories: places("12", ["Fort Lauderdale", "Pompano Beach", "Davie", "Oakland Park", "Hollywood", "Coral Springs"]),
  },
  {
    name: "Palm Beach County",
    market: "Palm Beach",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["12099"],
    territories: places("12", ["West Palm Beach", "Palm Beach Gardens", "Boca Raton", "Delray Beach", "Boynton Beach", "Wellington"]),
  },
  {
    name: "Tampa Bay",
    market: "Tampa / St. Petersburg",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    // Hillsborough, Pinellas, Pasco
    countyFips: ["12057", "12103", "12101"],
    territories: places("12", [
      "Tampa",
      { name: "Brandon", cdp: true },
      "Plant City",
      "St. Petersburg",
      "Clearwater",
      "Largo",
      "Port Richey",
      "Zephyrhills",
      { name: "Wesley Chapel", cdp: true },
    ]),
  },
  {
    name: "Orlando / Central Florida",
    market: "Orlando",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    // Orange, Osceola, Seminole, Lake
    countyFips: ["12095", "12097", "12117", "12069"],
    territories: places("12", [
      "Orlando",
      "Winter Garden",
      "Winter Park",
      "Kissimmee",
      "St. Cloud",
      "Sanford",
      "Oviedo",
      "Clermont",
    ]),
  },
  {
    name: "Southwest & First Coast",
    market: "Jacksonville / Sarasota / Naples",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    // Duval, Sarasota, Manatee, Collier, Martin
    countyFips: ["12031", "12115", "12081", "12021", "12085"],
    territories: places("12", ["Jacksonville", "Sarasota", "Bradenton", "Naples", "Stuart"]),
  },
  {
    name: "Denver Metro",
    market: "Denver",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    // Denver, Arapahoe, Jefferson, Douglas, Adams
    countyFips: ["08031", "08005", "08059", "08035", "08001"],
    territories: places("08", [
      "Denver",
      "Aurora",
      "Lakewood",
      "Englewood",
      "Littleton",
      "Centennial",
      "Castle Rock",
      "Arvada",
      "Westminster",
    ]),
  },
  {
    name: "Colorado Springs",
    market: "Colorado Springs",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["08041"],
    territories: places("08", ["Colorado Springs", "Fountain"]),
  },
  {
    name: "Front Range North",
    market: "Boulder / Fort Collins",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    // Boulder, Larimer, Weld
    countyFips: ["08013", "08069", "08123"],
    territories: places("08", ["Boulder", "Longmont", "Fort Collins", "Loveland", "Greeley"]),
  },
  {
    name: "Indianapolis Metro",
    market: "Indianapolis",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["18097", "18057", "18063"],
    territories: places("18", [{"name": "Indianapolis", "censusName": "Indianapolis city (balance)"}, "Fishers", "Carmel", "Noblesville", "Westfield", "Avon", "Brownsburg"]),
  },
  {
    name: "Fort Wayne",
    market: "Fort Wayne",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["18003"],
    territories: places("18", ["Fort Wayne"]),
  },
  {
    name: "Other Indiana Cities",
    market: "Lafayette / Evansville / South Bend",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    // Tippecanoe, Vanderburgh, St. Joseph
    countyFips: ["18157", "18163", "18141"],
    territories: places("18", ["Lafayette", "West Lafayette", "Evansville", "South Bend"]),
  },
  {
    name: "Long Island & Hudson Valley",
    market: "Nassau / Suffolk / Westchester / Rockland",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["36059", "36103", "36119", "36087"],
    territories: [
      county("Nassau County", "36059"),
      county("Suffolk County", "36103"),
      county("Westchester County", "36119"),
      county("Rockland County", "36087"),
    ],
  },
  {
    name: "Upstate New York",
    market: "Buffalo / Rochester / Albany / Syracuse",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    // Erie, Monroe, Albany, Onondaga
    countyFips: ["36029", "36055", "36001", "36067"],
    territories: places("36", ["Buffalo", "Rochester", "Albany", "Syracuse"]),
  },
  {
    name: "New Orleans",
    market: "New Orleans",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    // Orleans, Jefferson, Lafayette parishes
    countyFips: ["22071", "22051", "22055"],
    territories: places("22", [
      "New Orleans",
      { name: "Metairie", cdp: true },
      "Kenner",
      "Lafayette",
    ]),
  },
  {
    name: "Antelope Valley",
    market: "Lancaster / Palmdale",
    // 22 visible, 2 newly visible in 30 days (2026-10-06).
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    countyFips: ["06037"],
    // Shares LA County with "Los Angeles County"; outline the two cities, not
    // the county, so the tile does not claim the whole county twice.
    boundaryFromTerritories: true,
    territories: places("06", ["Lancaster", "Palmdale"]),
  },
];

function places(state, names) {
  return names.map((entry) => {
    if (typeof entry === "string") {
      return { kind: "place", name: entry, state };
    }

    return { kind: "place", state, ...entry };
  });
}

function county(name, fips) {
  return { kind: "county", name, fips };
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function stateAbbr(fipsOrState) {
  const value = String(fipsOrState ?? "").toLowerCase();
  return stateAbbrByFips[value.padStart(2, "0")] ?? value;
}

export function areaId(area) {
  if (area.stateFips) return `${stateAbbr(area.stateFips)}-${slugify(area.name)}`;
  if (area.name === "Inland Empire") return "ca-riverside-san-bernardino";
  if (area.name === "Sacramento Valley") return "ca-sacramento-placer-yolo";
  if (area.name === "New York City") return "nyc-borough-counties";
  if (area.name === "Nashville") return "tn-davidson-county";
  if (area.name === "Louisville") return "ky-jefferson-county";
  if (area.name === "Cincinnati") return "oh-hamilton-county";
  if (area.name === "Atlanta") return "ga-fulton-dekalb";
  if (area.name === "Chicago") return "il-cook-county";
  if (area.name === "Austin Metro") return "tx-travis-williamson";
  if (area.name === "Dallas-Fort Worth") return "tx-dallas-tarrant";
  if (area.name === "Houston") return "tx-harris-fort-bend";
  if (area.name === "San Antonio") return "tx-bexar-comal";
  return `${stateAbbr(area.countyFips[0].slice(0, 2))}-${slugify(area.name)}`;
}

function territoryId(area, territory) {
  return `${areaId(area)}--${slugify(territory.name)}`;
}

function boundaryLabelForArea(area) {
  if (area.name === "Inland Empire") return "Riverside / San Bernardino";
  if (area.name === "Sacramento Valley") return "Sacramento / Placer / Yolo";
  if (area.name === "New York City") return "NYC borough counties";
  if (area.name === "Nashville") return "Davidson County";
  if (area.name === "Louisville") return "Jefferson County";
  if (area.name === "Cincinnati") return "Hamilton County";
  if (area.name === "Atlanta") return "Fulton / DeKalb / Cobb";
  if (area.name === "Chicago") return "Cook / DuPage";
  if (area.name === "Austin Metro") return "Travis / Williamson";
  if (area.name === "Dallas-Fort Worth") return "Dallas / Tarrant / Collin / Denton";
  if (area.name === "Houston") return "Harris / Fort Bend / Montgomery";
  if (area.name === "San Antonio") return "Bexar / Comal";
  return area.name;
}

function escapeCensusLiteral(value) {
  return value.replaceAll("'", "''");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request(layer, params, method = "GET", attempt = 1) {
  const url = `${TIGER_BASE}/${layer}/query`;
  const body = new URLSearchParams({ ...params, f: params.f ?? "json" });

  try {
    const response =
      method === "POST"
        ? await fetch(url, {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body,
          })
        : await fetch(`${url}?${body}`);

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${response.status}: ${text.slice(0, 200)}`);
    }

    return JSON.parse(text);
  } catch (error) {
    if (attempt < 5) {
      await sleep(900 * attempt);
      return request(layer, params, method, attempt + 1);
    }

    throw error;
  }
}

const boundaryCache = new Map();

async function requestBoundaryFeature(endpoint, where, cacheKey, attempt = 1) {
  if (boundaryCache.has(cacheKey)) return boundaryCache.get(cacheKey);

  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    where,
    outFields: "GEOID,NAME,BASENAME,STATE",
    returnGeometry: "true",
    returnTrueCurves: "false",
    returnZ: "false",
    returnM: "false",
    outSR: "4326",
    f: "geojson",
  });

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/geo+json, application/json",
        "User-Agent": "openingsignal-coverage-builder/1.0",
      },
    });
    const result = await response.json();

    if (!response.ok || result.error) {
      throw new Error(
        `${response.status}: ${JSON.stringify(result.error ?? result).slice(0, 240)}`,
      );
    }

    if (!Array.isArray(result.features) || result.features.length !== 1) {
      throw new Error(
        `Expected exactly one boundary for ${cacheKey}; received ${
          result.features?.length ?? 0
        }`,
      );
    }

    const feature = result.features[0];
    if (
      feature.geometry?.type !== "Polygon" &&
      feature.geometry?.type !== "MultiPolygon"
    ) {
      throw new Error(
        `Unexpected geometry for ${cacheKey}: ${feature.geometry?.type ?? "missing"}`,
      );
    }

    boundaryCache.set(cacheKey, feature);
    return feature;
  } catch (error) {
    if (attempt < 5) {
      await sleep(900 * attempt);
      return requestBoundaryFeature(endpoint, where, cacheKey, attempt + 1);
    }

    throw error;
  }
}

function getCountyBoundary(fips) {
  return requestBoundaryFeature(
    COUNTY_ENDPOINT,
    `GEOID='${fips}'`,
    `county:${fips}`,
  );
}

// Place names are not unique within a state (California has two Spring
// Valley CDPs), so a territory can pin its Census GEOID.
function placeWhere(territory) {
  if (territory.geoid) return `GEOID='${territory.geoid}'`;
  const censusName = territory.censusName ?? territory.name;
  return `STATE='${territory.state}' AND BASENAME='${escapeCensusLiteral(censusName)}'`;
}

function getPlaceBoundary(territory) {
  const censusName = territory.geoid ?? territory.censusName ?? territory.name;
  // Unincorporated communities (The Woodlands TX, Metairie LA, Spring Valley
  // CA, Brandon FL) are Census Designated Places, a separate TIGER layer.
  const endpoint = territory.cdp ? CDP_ENDPOINT : PLACE_ENDPOINT;
  return requestBoundaryFeature(
    endpoint,
    placeWhere(territory),
    `${territory.cdp ? "cdp" : "place"}:${territory.state}:${censusName}`,
  );
}

async function getBoundaryForTerritory(territory) {
  if (territory.kind === "county") {
    return getCountyBoundary(territory.fips);
  }

  return getPlaceBoundary(territory);
}

function combineGeoJsonGeometries(features) {
  const polygons = [];

  for (const feature of features) {
    const geometry = feature.geometry;
    if (geometry.type === "Polygon") {
      polygons.push(geometry.coordinates);
    } else {
      polygons.push(...geometry.coordinates);
    }
  }

  if (polygons.length === 1) {
    return {
      type: "Polygon",
      coordinates: polygons[0],
    };
  }

  return {
    type: "MultiPolygon",
    coordinates: polygons,
  };
}

function isOffshoreCoverageBbox(areaName, bbox) {
  if (!bbox) return false;
  if (areaName === "San Francisco County") return bbox[2] < -122.7;
  if (areaName === "Los Angeles County") return bbox[3] < 33.6;
  return false;
}

function filterGeoJsonGeometryForArea(areaName, geometry) {
  if (!geometry) return geometry;

  if (geometry.type === "Polygon") {
    const bbox = bboxFromGeometry(geometry);
    return isOffshoreCoverageBbox(areaName, bbox) ? null : geometry;
  }

  if (geometry.type !== "MultiPolygon") return geometry;

  const polygons = geometry.coordinates.filter((polygon) => {
    const bbox = bboxFromGeometry({ type: "Polygon", coordinates: polygon });
    return !isOffshoreCoverageBbox(areaName, bbox);
  });

  if (polygons.length === geometry.coordinates.length) return geometry;
  if (polygons.length === 0) return null;
  if (polygons.length === 1) {
    return { type: "Polygon", coordinates: polygons[0] };
  }

  return { ...geometry, coordinates: polygons };
}

function filterEsriGeometryForArea(areaName, geometry) {
  if (!geometry) return geometry;
  if (!Array.isArray(geometry.rings)) return geometry;

  const rings = geometry.rings.filter((ring) => {
    const bbox = bboxFromGeometry({ rings: [ring] });
    return !isOffshoreCoverageBbox(areaName, bbox);
  });

  if (rings.length === geometry.rings.length) return geometry;
  if (rings.length === 0) return null;

  return { ...geometry, rings };
}

function filterFeatureForArea(areaName, feature) {
  if (!feature?.geometry) return feature;
  const geometry = filterGeoJsonGeometryForArea(areaName, feature.geometry);
  if (!geometry) return null;
  return { ...feature, geometry };
}

function buildBoundaryFeature({
  featureId,
  label,
  level,
  parentId,
  sourceFeatures,
  state,
}) {
  const feature = {
    type: "Feature",
    id: featureId,
    properties: {
      id: featureId,
      label,
      level,
      parentId: parentId ?? null,
      state,
      geoids: sourceFeatures.map((source) => source.properties?.GEOID),
      censusNames: sourceFeatures.map(
        (source) => source.properties?.NAME ?? source.properties?.BASENAME,
      ),
      source: "U.S. Census Bureau TIGERweb",
      sourceVintage: "current",
      coordinateOrder: "[longitude, latitude]",
    },
    geometry: combineGeoJsonGeometries(sourceFeatures),
  };

  const exactBbox = turfBbox(feature).map(round);
  feature.bbox = exactBbox;
  feature.properties.bbox = exactBbox;

  return feature;
}

function bboxFromGeometry(geometry) {
  const coords = [];

  function collect(value) {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === "number" && typeof value[1] === "number") {
      coords.push(value);
      return;
    }
    value.forEach(collect);
  }

  collect(geometry.coordinates ?? geometry.rings ?? []);

  if (!coords.length) return null;

  return coords.reduce(
    ([minLon, minLat, maxLon, maxLat], [lon, lat]) => [
      Math.min(minLon, lon),
      Math.min(minLat, lat),
      Math.max(maxLon, lon),
      Math.max(maxLat, lat),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
}

function mergeBbox(bboxes) {
  const valid = bboxes.filter(Boolean);
  return valid.reduce(
    ([minLon, minLat, maxLon, maxLat], bbox) => [
      Math.min(minLon, bbox[0]),
      Math.min(minLat, bbox[1]),
      Math.max(maxLon, bbox[2]),
      Math.max(maxLat, bbox[3]),
    ],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
}

function padBbox(bbox) {
  const width = Math.max(0.04, bbox[2] - bbox[0]);
  const height = Math.max(0.04, bbox[3] - bbox[1]);
  const xPad = width * 0.08;
  const yPad = height * 0.08;
  return [
    round(bbox[0] - xPad),
    round(bbox[1] - yPad),
    round(bbox[2] + xPad),
    round(bbox[3] + yPad),
  ];
}

// Census county/place polygons for the SF peninsula include a lot of Pacific
// and Bay water, so a raw TIGER bbox frames a huge empty ocean box. Camera
// bounds should hug land-side ZIP coverage instead. These filters only drop
// clearly off-peninsula centroids (Marin, East Bay, Farallons); they are not
// the final camera box.
const PENINSULA_LAND_ZIP_FILTERS = {
  "San Francisco County": [-122.53, 37.7, -122.35, 37.84],
  "San Mateo County": [-122.53, 37.3, -122.12, 37.74],
};

function pointInBbox(lon, lat, bbox) {
  return lon >= bbox[0] && lat >= bbox[1] && lon <= bbox[2] && lat <= bbox[3];
}

function intersectBbox(a, b) {
  const bbox = [
    Math.max(a[0], b[0]),
    Math.max(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.min(a[3], b[3]),
  ];
  if (bbox[0] >= bbox[2] || bbox[1] >= bbox[3]) return null;
  return bbox;
}

function padPeninsulaBbox(bbox) {
  const pad = 0.01;
  return [
    round(bbox[0] - pad),
    round(bbox[1] - pad),
    round(bbox[2] + pad),
    round(bbox[3] + pad),
  ];
}

function landZipPoints(areaName, zipPoints) {
  const filter = PENINSULA_LAND_ZIP_FILTERS[areaName];
  if (!filter) return zipPoints;
  return zipPoints.filter((point) => pointInBbox(point.lon, point.lat, filter));
}

function cameraBboxForCoverageArea(areaName, zipPoints, polygonBbox) {
  const filter = PENINSULA_LAND_ZIP_FILTERS[areaName];
  if (!filter) return padBbox(polygonBbox);

  const landZips = landZipPoints(areaName, zipPoints);
  if (landZips.length) {
    return padPeninsulaBbox(mergeBbox(landZips.map((point) => point.bbox)));
  }

  return padPeninsulaBbox(intersectBbox(polygonBbox, filter) ?? polygonBbox);
}

function cameraBboxForTerritory(areaName, zipPoints, polygonBbox) {
  const filter = PENINSULA_LAND_ZIP_FILTERS[areaName];
  if (!filter) return padBbox(polygonBbox);

  const landZips = landZipPoints(areaName, zipPoints);
  if (areaName === "San Francisco County") {
    return cameraBboxForCoverageArea(areaName, zipPoints, polygonBbox);
  }

  const padded = padBbox(polygonBbox);
  if (!landZips.length) {
    return intersectBbox(padded, filter) ?? padded;
  }

  // Keep city-limit framing, but pull in sides that extend into the Bay or
  // Pacific well past the territory's land ZIP boxes (e.g. South San Francisco).
  const zipUnion = mergeBbox(landZips.map((point) => point.bbox));
  const waterSlack = 0.02;
  return [
    round(Math.max(padded[0], filter[0])),
    round(Math.max(padded[1], filter[1])),
    round(Math.min(padded[2], zipUnion[2] + waterSlack, filter[2])),
    round(Math.min(padded[3], filter[3])),
  ];
}

function round(value) {
  return Number(value.toFixed(6));
}

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function bboxCenter(bbox) {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

function squaredDistanceToBboxCenter(point, bbox) {
  const [lon, lat] = bboxCenter(bbox);
  return (point.lon - lon) ** 2 + (point.lat - lat) ** 2;
}

function assignZipsOncePerArea(territories) {
  const candidatesByZip = new Map();

  for (const territory of territories) {
    for (const point of territory.points) {
      const candidates = candidatesByZip.get(point.zip) ?? [];
      candidates.push({ territory, point });
      candidatesByZip.set(point.zip, candidates);
    }
  }

  const assignedTerritoryByZip = new Map();
  for (const [zip, candidates] of candidatesByZip) {
    const [winner] = candidates.sort((a, b) => {
      const distanceDelta =
        squaredDistanceToBboxCenter(a.point, a.territory.bbox) -
        squaredDistanceToBboxCenter(b.point, b.territory.bbox);

      if (distanceDelta !== 0) return distanceDelta;
      return a.territory.name.localeCompare(b.territory.name);
    });

    assignedTerritoryByZip.set(zip, winner.territory.id);
  }

  return territories
    .map((territory) => {
      const points = territory.points.filter(
        (point) => assignedTerritoryByZip.get(point.zip) === territory.id,
      );

      return {
        ...territory,
        zips: uniqueSorted(points.map((point) => point.zip)),
        points,
      };
    })
    .filter((territory) => territory.zips.length > 0);
}

async function getPolygonForTerritory(territory) {
  if (territory.kind === "county") {
    const feature = await getCountyFeature(territory.fips);
    return feature?.geometry ?? null;
  }

  const censusName = territory.censusName ?? territory.name;
  const layer = territory.cdp
    ? WMS_CENSUS_DESIGNATED_PLACES_LAYER
    : WMS_INCORPORATED_PLACES_LAYER;
  const data = await request(layer, {
    where: placeWhere(territory),
    outFields: "GEOID,NAME,BASENAME,CENTLAT,CENTLON",
    returnGeometry: "true",
    outSR: "4326",
  });

  if ((data.features?.length ?? 0) > 1) {
    throw new Error(
      `Ambiguous Census place ${territory.state}:${censusName} (${data.features.length} matches); set censusName or geoid`,
    );
  }
  const feature = data.features?.[0];
  if (!feature) {
    // Fail closed: a territory that silently resolves to nothing would ship a
    // tile with no ZIPs (or, before areaForName failed closed, another area).
    throw new Error(`No Census place polygon found for ${territory.state}:${censusName}`);
  }

  return feature.geometry;
}

async function getCountyFeature(fips) {
  const data = await request(82, {
    where: `GEOID='${fips}'`,
    outFields: "GEOID,NAME,BASENAME,CENTLAT,CENTLON",
    returnGeometry: "true",
    outSR: "4326",
  });

  return data.features?.[0] ?? null;
}

async function getZctasForGeometry(geometry, simplify = false) {
  if (!geometry) return [];

  const data = await request(
    2,
    {
      ...(simplify ? { maxAllowableOffset: "0.001" } : {}),
      geometry: JSON.stringify(geometry),
      geometryType: "esriGeometryPolygon",
      inSR: "4326",
      spatialRel: "esriSpatialRelIntersects",
      outFields: "ZCTA5,CENTLAT,CENTLON",
      returnGeometry: "true",
      outSR: "4326",
    },
    "POST",
  );

  return (data.features ?? [])
    .map((feature) => {
      const attr = feature.attributes;
      const zip = attr?.ZCTA5;
      const lat = Number(attr?.CENTLAT);
      const lon = Number(attr?.CENTLON);
      const bbox = bboxFromGeometry(feature.geometry);

      if (!zip || !Number.isFinite(lat) || !Number.isFinite(lon) || !bbox) {
        return null;
      }

      return { zip, lat: round(lat), lon: round(lon), bbox: bbox.map(round) };
    })
    .filter(Boolean)
    .sort((a, b) => a.zip.localeCompare(b.zip));
}

async function buildTerritory(area, territory) {
  const polygon = filterEsriGeometryForArea(
    area.name,
    await getPolygonForTerritory(territory),
  );
  const stateFips = territoryStateFips(territory);
  const zctas = (await getZctasForGeometry(polygon)).filter(
    (zip) =>
      zipBelongsToState(zip.zip, stateFips) &&
      // Whole-county territories border other listed counties (the Bronx and
      // Westchester, Queens and Nassau). Intersection would put a border ZIP in
      // both areas, so a county keeps only ZIPs whose centroid it contains.
      (territory.kind !== "county" || centroidInEsriPolygon([zip.lon, zip.lat], polygon)),
  ).filter(
    // An area with a zipAllowlist claims only the ZIPs its backend territory
    // ingests; place intersection otherwise adds border towns.
    (zip) => !area.zipAllowlist || area.zipAllowlist.includes(zip.zip),
  );
  const zctaBbox = mergeBbox(zctas.map((zip) => zip.bbox));
  const territoryBbox =
    bboxFromGeometry(polygon) ??
    (Number.isFinite(zctaBbox[0]) ? zctaBbox : null);

  if (!territoryBbox) {
    throw new Error(`No usable bbox for ${area.name} / ${territory.name}`);
  }

  return {
    id: territoryId(area, territory),
    name: territory.name,
    zips: uniqueSorted(zctas.map((zip) => zip.zip)),
    bbox: padBbox(territoryBbox),
    polygonBbox: territoryBbox,
    points: zctas.map(({ zip, lat, lon, bbox }) => ({ zip, lat, lon, bbox })),
  };
}

// The state outline represents discovery scope. City cards and ZIP points are
// restricted to an explicit, reviewed snapshot of visible production records.
function insideRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

// Esri polygons list outer rings and holes together; even-odd over all rings.
function centroidInEsriPolygon(point, geometry) {
  if (!Array.isArray(geometry?.rings)) return true;
  return geometry.rings.reduce((inside, ring) => (insideRing(point, ring) ? !inside : inside), false);
}

function insideState(point, geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some(([outer, ...holes]) =>
    insideRing(point, outer) && !holes.some((hole) => insideRing(point, hole)),
  );
}

async function loadDakotaProduction(selectedAreas) {
  if (!selectedAreas.some((area) => area.stateFips)) return;
  const arg = process.argv.find((value) => value.startsWith("--dakota-production="));
  if (!arg) throw new Error("Dakota generation requires a reviewed visible-production snapshot; both states must pass the release gate");
  const snapshot = JSON.parse(await fs.readFile(arg.slice("--dakota-production=".length), "utf8"));
  if (!snapshot.reviewed_at || !Number.isFinite(Date.parse(snapshot.reviewed_at)) || snapshot.both_states_verified !== true)
    throw new Error("Dakota snapshot needs reviewed_at and explicit both_states_verified=true");
  const rows = snapshot.rows;
  if (!Array.isArray(rows) || !rows.length) throw new Error("Dakota snapshot rows are empty");
  const ids = new Set();
  for (const row of rows) {
    if (!row.id || ids.has(row.id) || !["ND", "SD"].includes(row.state) || row.display_eligible !== true || !row.city?.trim() || !row.address?.trim())
      throw new Error("Dakota snapshot contains duplicate, unscoped, hidden or incomplete production rows");
    ids.add(row.id);
  }
  for (const state of ["ND", "SD"])
    if (!rows.some((row) => row.state === state)) throw new Error(`No verified production rows for ${state}`);
  for (const area of selectedAreas.filter((entry) => entry.stateFips)) {
    const state = stateAbbr(area.stateFips).toUpperCase();
    const byCity = new Map();
    for (const row of rows.filter((entry) => entry.state === state)) {
      const city = row.city.trim();
      const group = byCity.get(city) ?? [];
      group.push(row);
      byCity.set(city, group);
    }
    area.territories = [...byCity].sort(([a], [b]) => a.localeCompare(b)).map(([name, cityRows]) => ({
      kind: "place", name, state: area.stateFips,
      observedZips: new Set(cityRows.map((row) => String(row.zip_code ?? "").trim()).filter((zip) => /^\d{5}$/.test(zip))),
    }));
  }
}

async function buildStateArea(area) {
  const boundary = await requestBoundaryFeature(
    STATE_ENDPOINT, `STATE='${area.stateFips}'`, `state:${area.stateFips}`,
  );
  const expectedPrefix = area.stateFips === "38" ? "58" : "57";
  const territories = [];
  const zipByCode = new Map();
  for (const territory of area.territories) {
    const built = await buildTerritory(area, territory);
    const points = built.points.filter((point) =>
      territory.observedZips.has(point.zip) && point.zip.startsWith(expectedPrefix) &&
      insideState([point.lon, point.lat], boundary.geometry),
    );
    for (const point of points) zipByCode.set(point.zip, point);
    territories.push({ id: built.id, name: built.name, zips: points.map((point) => point.zip),
      bbox: built.bbox });
  }
  return {
    id: areaId(area), name: area.name, market: area.market,
    status: area.status, coverage: area.coverage, refresh: area.refresh,
    bbox: turfBbox(boundary).map(round), territories,
    zipPoints: [...zipByCode.values()].sort((a, b) => a.zip.localeCompare(b.zip)),
  };
}

async function buildArea(area) {
  if (area.stateFips) return buildStateArea(area);
  const territories = [];

  for (const territory of area.territories) {
    console.log(`Fetching ${area.name} / ${territory.name}`);
    territories.push(await buildTerritory(area, territory));
  }

  // Sub-county areas (Antelope Valley inside LA County) frame the camera on
  // their own cities, not on the whole county they share with another area.
  const countyBbox = area.boundaryFromTerritories
    ? mergeBbox(territories.map((territory) => territory.polygonBbox))
    : mergeBbox(
        (await Promise.all(area.countyFips.map(getCountyFeature)))
          .map((feature) => {
            if (!feature?.geometry) return null;
            const geometry = filterEsriGeometryForArea(area.name, feature.geometry);
            return geometry ? { ...feature, geometry } : null;
          })
          .filter(Boolean)
          .map((feature) => bboxFromGeometry(feature?.geometry ?? {})),
      );
  const meceTerritories = assignZipsOncePerArea(territories);
  const zipByCode = new Map();
  for (const territory of meceTerritories) {
    for (const point of territory.points) {
      zipByCode.set(point.zip, point);
    }
  }

  const zipPoints = [...zipByCode.values()].sort((a, b) =>
    a.zip.localeCompare(b.zip),
  );

  return {
    id: areaId(area),
    name: area.name,
    market: area.market,
    status: area.status,
    coverage: area.coverage,
    refresh: area.refresh,
    bbox: cameraBboxForCoverageArea(area.name, zipPoints, countyBbox),
    territories: meceTerritories.map(
      ({ points, polygonBbox, ...territory }) => ({
        ...territory,
        bbox: cameraBboxForTerritory(
          area.name,
          points,
          polygonBbox ?? territory.bbox,
        ),
      }),
    ),
    zipPoints,
  };
}

async function buildBoundaryAssets(selectedAreas = areas) {
  const coverageFeatures = [];
  const cityFeatures = [];

  for (const area of selectedAreas) {
    const parentId = areaId(area);
    if (area.stateFips) {
      const boundary = await requestBoundaryFeature(
        STATE_ENDPOINT,
        `STATE='${area.stateFips}'`,
        `state:${area.stateFips}`,
      );
      const common = {
        sourceFeatures: [boundary],
        state: stateAbbr(area.stateFips).toUpperCase(),
      };
      coverageFeatures.push(
        buildBoundaryFeature({
          ...common,
          featureId: parentId,
          label: area.name,
          level: "coverage",
        }),
      );
      for (const territory of area.territories) {
        const cityBoundary = await getBoundaryForTerritory(territory);
        cityFeatures.push(buildBoundaryFeature({
          featureId: territoryId(area, territory), label: territory.name,
          level: "territory", parentId, sourceFeatures: [cityBoundary],
          state: stateAbbr(area.stateFips).toUpperCase(),
        }));
      }
      continue;
    }

    const countyBoundaries = (
      await Promise.all(
        area.boundaryFromTerritories
          ? area.territories.map(getBoundaryForTerritory)
          : area.countyFips.map(getCountyBoundary),
      )
    )
      .map((feature) => filterFeatureForArea(area.name, feature))
      .filter(Boolean);

    coverageFeatures.push(
      buildBoundaryFeature({
        featureId: parentId,
        label: boundaryLabelForArea(area),
        level: "coverage",
        sourceFeatures: countyBoundaries,
        state: stateAbbr(area.countyFips[0].slice(0, 2)).toUpperCase(),
      }),
    );

    for (const territory of area.territories) {
      const boundary = filterFeatureForArea(
        area.name,
        await getBoundaryForTerritory(territory),
      );
      if (!boundary) continue;
      cityFeatures.push(
        buildBoundaryFeature({
          featureId: territoryId(area, territory),
          label: territory.name,
          level: "territory",
          parentId,
          sourceFeatures: [boundary],
          state: stateAbbr(territory.state ?? territory.fips?.slice(0, 2)).toUpperCase(),
        }),
      );
    }
  }

  const allFeatures = [...coverageFeatures, ...cityFeatures];
  const bounds = Object.fromEntries(
    allFeatures.map((feature) => {
      const [west, south, east, north] = feature.bbox;

      return [
        feature.properties.id,
        {
          label: feature.properties.label,
          state: feature.properties.state,
          level: feature.properties.level,
          parentId: feature.properties.parentId,
          bbox: [west, south, east, north],
          mapboxBounds: [
            [west, south],
            [east, north],
          ],
          geoids: feature.properties.geoids,
        },
      ];
    }),
  );

  const outputDirectory = path.resolve(PUBLIC_DATA_DIR);
  await fs.mkdir(outputDirectory, { recursive: true });

  return { coverageFeatures, cityFeatures, bounds };
}

function stringify(value) {
  return JSON.stringify(value, null, 2).replace(/"([^"]+)":/g, "$1:");
}

function coverageDataTemplate(builtAreas) {
  return `export type CoverageStatus = "Live" | "Expanding" | "Early";

export interface CoverageSourceGroup {
  label: string;
  items: string[];
}

export interface CoverageTerritory {
  id: string;
  name: string;
  zips: string[];
  bbox: [number, number, number, number];
}

export interface CoverageZipPoint {
  zip: string;
  lat: number;
  lon: number;
  bbox: [number, number, number, number];
}

export interface CoverageArea {
  id: string;
  name: string;
  market: string;
  status: CoverageStatus;
  coverage: string;
  refresh: string;
  bbox: [number, number, number, number];
  territories: CoverageTerritory[];
  zipPoints: CoverageZipPoint[];
}

export const coverageSourceGroups: CoverageSourceGroup[] = ${stringify(sourceGroups)};

export const coverageAreas: CoverageArea[] = ${stringify(builtAreas)};
`;
}

// TIGERweb returns ~14 decimal places; 5 (about 1 m) is far finer than the
// map ever renders and roughly halves the boundary files the page downloads.
const BOUNDARY_COORDINATE_DECIMALS = 5;

function roundCoordinates(value) {
  if (typeof value === "number") return Number(value.toFixed(BOUNDARY_COORDINATE_DECIMALS));
  return value.map(roundCoordinates);
}

export function compactBoundaryFeature(feature) {
  if (!feature.geometry?.coordinates) return feature;
  return {
    ...feature,
    geometry: {
      ...feature.geometry,
      coordinates: roundCoordinates(feature.geometry.coordinates),
    },
  };
}

// Areas present in the committed assets but no longer configured here were
// removed or folded into another area (e.g. Manatee County into Southwest &
// First Coast). Merge runs drop them so a stale tile can never linger.
function configuredAreaIds() {
  return new Set(areas.map(areaId));
}

function isConfiguredFeature(feature, configuredIds) {
  const { id, level, parentId } = feature.properties;
  return level === "territory" ? configuredIds.has(parentId) : configuredIds.has(id);
}

async function mergeJsonCollection(filePath, newFeatures) {
  const existing = JSON.parse(await fs.readFile(filePath, "utf8"));
  const configuredIds = configuredAreaIds();
  const replaceIds = new Set(newFeatures.map((feature) => feature.properties.id));
  // A rebuilt area replaces all of its territory features, so renamed or
  // dropped cities do not survive as orphans.
  const rebuiltParents = new Set(
    newFeatures
      .filter((feature) => feature.properties.level === "coverage")
      .map((feature) => feature.properties.id),
  );
  existing.features = [
    ...existing.features.filter(
      (feature) =>
        isConfiguredFeature(feature, configuredIds) &&
        !replaceIds.has(feature.properties.id) &&
        !rebuiltParents.has(feature.properties.parentId),
    ),
    ...newFeatures,
  ].map(compactBoundaryFeature);
  await fs.writeFile(filePath, JSON.stringify(existing));
}

async function mergeBounds(filePath, bounds) {
  const existing = JSON.parse(await fs.readFile(filePath, "utf8"));
  const configuredIds = configuredAreaIds();
  existing.generatedAt = new Date().toISOString();
  const rebuiltParents = new Set(
    Object.entries(bounds)
      .filter(([, entry]) => entry.level === "coverage")
      .map(([id]) => id),
  );
  existing.areas = {
    ...Object.fromEntries(
      Object.entries(existing.areas).filter(([id, entry]) =>
        (entry.level === "territory"
          ? configuredIds.has(entry.parentId)
          : configuredIds.has(id)) && !rebuiltParents.has(entry.parentId),
      ),
    ),
    ...bounds,
  };
  await fs.writeFile(filePath, JSON.stringify(existing, null, 2));
}

async function readCommittedCoverageAreas() {
  const src = await fs.readFile(SOURCE_PATH, "utf8");
  const marker = "export const coverageAreas: CoverageArea[] = ";
  const start = src.indexOf(marker);
  if (start < 0) throw new Error("Missing coverageAreas declaration");
  return Function(
    `"use strict"; return (${src
      .slice(start + marker.length)
      .trim()
      .replace(/;$/, "")})`,
  )();
}

// Labels (name, market, status, coverage, refresh) come from this file's
// config even for areas that were not rebuilt, so a status change (Live ->
// Expanding -> Early) never needs a Census refetch. Output follows config
// order; geometry for areas not rebuilt is kept as committed.
export function mergeCoverageAreas(existingAreas, newAreas, configuredAreas = areas) {
  const byId = new Map(existingAreas.map((area) => [area.id, area]));
  for (const area of newAreas) byId.set(area.id, area);
  return configuredAreas
    .map((config) => {
      const built = byId.get(areaId(config));
      if (!built) return null;
      return {
        ...built,
        name: config.name,
        market: config.market,
        status: config.status,
        coverage: config.coverage,
        refresh: config.refresh,
      };
    })
    .filter(Boolean);
}

async function mergeCoverageDataTs(newAreas) {
  const merged = mergeCoverageAreas(await readCommittedCoverageAreas(), newAreas);
  const missing = areas.filter(
    (config) => !merged.some((area) => area.id === areaId(config)),
  );
  if (missing.length) {
    throw new Error(
      `Configured area(s) have no generated geometry yet; include them in --only: ${missing
        .map((area) => area.name)
        .join(", ")}`,
    );
  }
  await fs.writeFile(SOURCE_PATH, coverageDataTemplate(merged));
}

function selectedAreaNames() {
  const arg = process.argv.find((value) => value.startsWith("--only="));
  if (!arg) return null;
  return arg
    .slice("--only=".length)
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

async function main() {
  if (process.argv.includes("--labels-only")) {
    // Rewrite status/labels from config and drop unconfigured areas without
    // touching geometry or calling TIGERweb.
    await mergeCoverageDataTs([]);
    const outputDirectory = path.resolve(PUBLIC_DATA_DIR);
    await mergeJsonCollection(path.join(outputDirectory, "coverage-areas.geojson"), []);
    await mergeJsonCollection(path.join(outputDirectory, "city-areas.geojson"), []);
    await mergeBounds(path.join(outputDirectory, "coverage-bounds.json"), {});
    console.log(`Rewrote labels in ${SOURCE_PATH}`);
    return;
  }

  const onlyNames = selectedAreaNames();
  const selectedAreas = onlyNames
    ? areas.filter((area) => onlyNames.includes(area.name))
    : areas;

  if (onlyNames && selectedAreas.length !== onlyNames.length) {
    const found = new Set(selectedAreas.map((area) => area.name));
    throw new Error(`Unknown coverage area(s): ${onlyNames.filter((name) => !found.has(name)).join(", ")}`);
  }

  await loadDakotaProduction(selectedAreas);

  const builtAreas = [];
  for (const area of selectedAreas) {
    builtAreas.push(await buildArea(area));
  }

  const { coverageFeatures, cityFeatures, bounds } = await buildBoundaryAssets(
    selectedAreas,
  );
  const outputDirectory = path.resolve(PUBLIC_DATA_DIR);

  if (onlyNames) {
    await mergeCoverageDataTs(builtAreas);
    await mergeJsonCollection(
      path.join(outputDirectory, "coverage-areas.geojson"),
      coverageFeatures,
    );
    await mergeJsonCollection(
      path.join(outputDirectory, "city-areas.geojson"),
      cityFeatures,
    );
    await mergeBounds(path.join(outputDirectory, "coverage-bounds.json"), bounds);
  } else {
    await fs.writeFile(SOURCE_PATH, coverageDataTemplate(builtAreas));
    await Promise.all([
      fs.writeFile(
        path.join(outputDirectory, "coverage-areas.geojson"),
        JSON.stringify({
          type: "FeatureCollection",
          features: coverageFeatures.map(compactBoundaryFeature),
        }),
      ),
      fs.writeFile(
        path.join(outputDirectory, "city-areas.geojson"),
        JSON.stringify({
          type: "FeatureCollection",
          features: cityFeatures.map(compactBoundaryFeature),
        }),
      ),
      fs.writeFile(
        path.join(outputDirectory, "coverage-bounds.json"),
        JSON.stringify(
          {
            schema: "[west, south, east, north]",
            coordinateOrder: "[longitude, latitude]",
            source: "U.S. Census Bureau TIGERweb",
            sourceVintage: "current",
            generatedAt: new Date().toISOString(),
            areas: bounds,
          },
          null,
          2,
        ),
      ),
    ]);
  }

  console.log(`Wrote ${SOURCE_PATH}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
