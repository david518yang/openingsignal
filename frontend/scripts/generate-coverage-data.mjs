import fs from "node:fs/promises";
import path from "node:path";
import { bbox as turfBbox } from "@turf/bbox";

const TIGER_BASE =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Current/MapServer";

const SOURCE_PATH = "src/components/landing/coverage-data.ts";
const PUBLIC_DATA_DIR = "public/data";
// Original June 2026 coverage page markets:
// CA: LA, Orange, Inland Empire, San Diego, Ventura, Santa Barbara, Kern,
//     San Francisco, Alameda, Santa Clara, Sacramento Valley
// NY: New York City | WA: King County | TN: Nashville | KY: Louisville | OH: Cincinnati
// Added later (not shown as scrape departments): San Mateo, Sonoma, Chicago, Atlanta,
// Texas metros (Austin, Dallas-Ft Worth, Houston, San Antonio).
const STATE_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/0/query";
const COUNTY_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/" +
  "TIGERweb/State_County/MapServer/1/query";
const PLACE_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/" +
  "TIGERweb/Places_CouSub_ConCity_SubMCD/MapServer/4/query";

const stateAbbrByFips = {
  "06": "ca",
  "08": "co",
  "12": "fl",
  "18": "in",
  "13": "ga",
  "17": "il",
  "21": "ky",
  "36": "ny",
  "39": "oh",
  "38": "nd",
  "46": "sd",
  "47": "tn",
  "48": "tx",
  "53": "wa",
};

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

const areas = [
  ...[
    ["North Dakota", "38"],
    ["South Dakota", "46"],
  ].map(([name, stateFips]) => ({
    name,
    stateFips,
    market: name,
    status: "Expanding",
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
    name: "Alameda County",
    market: "Oakland / East Bay",
    status: "Live",
    coverage: "Bay Area coverage",
    refresh: "Daily",
    countyFips: ["06001"],
    territories: places("06", [
      "Oakland",
      "Alameda",
      "Berkeley",
      "Fremont",
      "Hayward",
      "San Leandro",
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
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Weekly",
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
    status: "Live",
    coverage: "Coastal coverage",
    refresh: "Daily",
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
    name: "Santa Barbara County",
    market: "Santa Barbara",
    status: "Live",
    coverage: "Central Coast coverage",
    refresh: "Daily",
    countyFips: ["06083"],
    territories: places("06", ["Santa Barbara", "Goleta", "Carpinteria", "Santa Maria", "Lompoc"]),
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
    name: "Kern County",
    market: "Bakersfield",
    status: "Live",
    coverage: "Central Valley coverage",
    refresh: "Daily",
    countyFips: ["06029"],
    territories: places("06", ["Bakersfield", "Delano", "Wasco", "Tehachapi", "Ridgecrest"]),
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
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Weekly",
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
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Weekly",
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
    name: "Louisville",
    market: "Jefferson County",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Weekly",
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
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Weekly",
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
    status: "Live",
    coverage: "Bay Area coverage",
    refresh: "Daily",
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
    name: "Sonoma County",
    market: "Wine Country",
    status: "Live",
    coverage: "North Bay coverage",
    refresh: "Daily",
    countyFips: ["06097"],
    territories: places("06", ["Santa Rosa", "Petaluma", "Sonoma", "Rohnert Park"]),
  },
  {
    name: "Chicago",
    market: "Chicago",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["17031"],
    territories: places("17", ["Chicago", "Evanston", "Oak Park", "Skokie", "Cicero"]),
  },
  {
    name: "Atlanta",
    market: "Atlanta",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["13121", "13089"],
    territories: places("13", ["Atlanta", "Decatur", "Sandy Springs"]),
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
    name: "Dallas-Ft Worth",
    market: "Dallas-Fort Worth",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["48113", "48439", "48085"],
    territories: places("48", ["Dallas", "Fort Worth", "Arlington", "Plano", "Irving"]),
  },
  {
    name: "Houston",
    market: "Houston",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    countyFips: ["48201", "48157"],
    territories: places("48", ["Houston", "Pasadena", "Sugar Land"]),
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
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12086"],
    territories: places("12", ["Miami", "Miami Beach", "Coral Gables", "Hialeah", "Homestead"]),
  },
  {
    name: "Broward County",
    market: "Fort Lauderdale",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12011"],
    territories: places("12", ["Fort Lauderdale", "Pompano Beach", "Davie", "Oakland Park", "Hollywood", "Coral Springs"]),
  },
  {
    name: "Palm Beach County",
    market: "West Palm Beach",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12099"],
    territories: places("12", ["West Palm Beach", "Palm Beach Gardens", "Boca Raton", "Delray Beach", "Boynton Beach", "Wellington"]),
  },
  {
    name: "Hillsborough County",
    market: "Tampa",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12057"],
    territories: places("12", ["Tampa"]),
  },
  {
    name: "Pinellas County",
    market: "St. Petersburg / Clearwater",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12103"],
    territories: places("12", ["St. Petersburg", "Clearwater", "Largo"]),
  },
  {
    name: "Orange County (Orlando)",
    market: "Orlando",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12095"],
    territories: places("12", ["Orlando", "Winter Garden"]),
  },
  {
    name: "Osceola County",
    market: "Kissimmee",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12097"],
    territories: places("12", ["Kissimmee", "St. Cloud"]),
  },
  {
    name: "Seminole County",
    market: "Sanford",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12117"],
    territories: places("12", ["Sanford"]),
  },
  {
    name: "Sarasota County",
    market: "Sarasota",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12115"],
    territories: places("12", ["Sarasota"]),
  },
  {
    name: "Manatee County",
    market: "Bradenton",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12081"],
    territories: places("12", ["Bradenton"]),
  },
  {
    name: "Martin County",
    market: "Stuart",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12085"],
    territories: places("12", ["Stuart"]),
  },
  {
    name: "Duval County",
    market: "Jacksonville",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12031"],
    territories: places("12", ["Jacksonville"]),
  },
  {
    name: "Collier County",
    market: "Naples",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12021"],
    territories: places("12", ["Naples"]),
  },
  {
    name: "Pasco County",
    market: "Port Richey / Zephyrhills",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["12101"],
    territories: places("12", ["Port Richey", "Zephyrhills"]),
  },
  {
    name: "Denver",
    market: "Denver",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["08031"],
    territories: places("08", ["Denver"]),
  },
  {
    name: "Indianapolis Metro",
    market: "Indianapolis / Fishers",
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
    name: "Lafayette",
    market: "Lafayette / West Lafayette",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["18157"],
    territories: places("18", ["Lafayette", "West Lafayette"]),
  },
  {
    name: "South Bend",
    market: "South Bend",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["18141"],
    territories: places("18", ["South Bend"]),
  },
  {
    name: "Evansville",
    market: "Evansville",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["18163"],
    territories: places("18", ["Evansville"]),
  },
  {
    name: "Buffalo",
    market: "Buffalo",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["36029"],
    territories: places("36", ["Buffalo"]),
  },
  {
    name: "Rochester",
    market: "Rochester",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["36055"],
    territories: places("36", ["Rochester"]),
  },
  {
    name: "Fort Collins",
    market: "Fort Collins",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    countyFips: ["08069"],
    territories: places("08", ["Fort Collins"]),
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

function areaId(area) {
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
  if (area.name === "Dallas-Ft Worth") return "tx-dallas-tarrant";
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
  if (area.name === "Atlanta") return "Fulton / DeKalb";
  if (area.name === "Chicago") return "Cook County";
  if (area.name === "Austin Metro") return "Travis / Williamson";
  if (area.name === "Dallas-Ft Worth") return "Dallas / Tarrant / Collin";
  if (area.name === "Houston") return "Harris / Fort Bend";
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

function getPlaceBoundary(territory) {
  const censusName = territory.censusName ?? territory.name;
  return requestBoundaryFeature(
    PLACE_ENDPOINT,
    `STATE='${territory.state}' AND BASENAME='${escapeCensusLiteral(censusName)}'`,
    `place:${territory.state}:${censusName}`,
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
  const data = await request(28, {
    where: `STATE='${territory.state}' AND BASENAME='${censusName.replaceAll("'", "''")}'`,
    outFields: "GEOID,NAME,BASENAME,CENTLAT,CENTLON",
    returnGeometry: "true",
    outSR: "4326",
  });

  const feature = data.features?.[0];
  if (!feature) {
    console.warn(`No Census place polygon found for ${territory.name}`);
    return null;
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
  const zctas = await getZctasForGeometry(polygon);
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

  const countyFeatures = (await Promise.all(area.countyFips.map(getCountyFeature)))
    .map((feature) => {
      if (!feature?.geometry) return null;
      const geometry = filterEsriGeometryForArea(area.name, feature.geometry);
      return geometry ? { ...feature, geometry } : null;
    })
    .filter(Boolean);
  const countyBbox = mergeBbox(
    countyFeatures.map((feature) => bboxFromGeometry(feature?.geometry ?? {})),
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

    const countyBoundaries = (await Promise.all(area.countyFips.map(getCountyBoundary)))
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
  return `export type CoverageStatus = "Live" | "Expanding";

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

async function mergeJsonCollection(filePath, newFeatures) {
  const existing = JSON.parse(await fs.readFile(filePath, "utf8"));
  const replaceIds = new Set(newFeatures.map((feature) => feature.properties.id));
  const refreshedStates = new Set(newFeatures.map((feature) => feature.properties.parentId)
    .filter((id) => id === "nd-north-dakota" || id === "sd-south-dakota"));
  existing.features = [
    ...existing.features.filter((feature) => !replaceIds.has(feature.properties.id) &&
      !refreshedStates.has(feature.properties.parentId)),
    ...newFeatures,
  ];
  await fs.writeFile(filePath, JSON.stringify(existing));
}

async function mergeBounds(filePath, bounds) {
  const existing = JSON.parse(await fs.readFile(filePath, "utf8"));
  existing.generatedAt = new Date().toISOString();
  const refreshedStates = new Set(Object.keys(bounds)
    .filter((id) => id === "nd-north-dakota" || id === "sd-south-dakota"));
  existing.areas = {
    ...Object.fromEntries(Object.entries(existing.areas)
      .filter(([, area]) => !refreshedStates.has(area.parentId))),
    ...bounds,
  };
  await fs.writeFile(filePath, JSON.stringify(existing, null, 2));
}

async function mergeCoverageDataTs(newAreas) {
  const src = await fs.readFile(SOURCE_PATH, "utf8");
  const marker = "export const coverageAreas: CoverageArea[] = ";
  const start = src.indexOf(marker);
  if (start < 0) throw new Error("Missing coverageAreas declaration");
  const existing = Function(
    `"use strict"; return (${src
      .slice(start + marker.length)
      .trim()
      .replace(/;$/, "")})`,
  )();
  const replaceIds = new Set(newAreas.map((area) => area.id));
  const merged = [
    ...existing.filter((area) => !replaceIds.has(area.id)),
    ...newAreas,
  ];
  const updated =
    src.slice(0, start + marker.length) + stringify(merged) + ";\n";
  await fs.writeFile(SOURCE_PATH, updated);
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
          features: coverageFeatures,
        }),
      ),
      fs.writeFile(
        path.join(outputDirectory, "city-areas.geojson"),
        JSON.stringify({
          type: "FeatureCollection",
          features: cityFeatures,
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

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
