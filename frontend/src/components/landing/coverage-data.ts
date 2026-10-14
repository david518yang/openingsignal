export type CoverageStatus = "Live" | "Expanding" | "Early";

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

/** Expansion metro still under the listing threshold: named, never mapped. */
export interface ComingSoonMetro {
  id: string;
  name: string;
  market: string;
  state: string;
  stateLabel: string;
}

/** State tab for an expansion metro that has been promoted onto the map. */
export interface ExpansionAreaState {
  state: string;
  stateLabel: string;
}

export const coverageSourceGroups: CoverageSourceGroup[] = [
  {
    label: "Departments",
    items: [
      "Building",
      "Planning",
      "Health",
      "Business license",
      "Clerk/recorder",
      "Liquor control"
    ]
  },
  {
    label: "Information sources",
    items: [
      "Permit portals",
      "Open-data feeds",
      "Business registrations",
      "Health approvals",
      "Liquor applications",
      "DBA filings"
    ]
  },
  {
    label: "Market signals",
    items: [
      "Local press",
      "Restaurant websites",
      "Social announcements",
      "Retail leases",
      "Mall directories",
      "Hiring posts"
    ]
  }
];

export const comingSoonMetros: ComingSoonMetro[] = [
  {
    id: "va-arlington",
    name: "Arlington",
    market: "Arlington, VA",
    state: "VA",
    stateLabel: "Virginia"
  },
  {
    id: "ut-salt-lake-city",
    name: "Salt Lake City",
    market: "Salt Lake County",
    state: "UT",
    stateLabel: "Utah"
  },
  {
    id: "mi-detroit-metro",
    name: "Detroit Metro",
    market: "Wayne / Oakland / Macomb",
    state: "MI",
    stateLabel: "Michigan"
  },
  {
    id: "oh-columbus",
    name: "Columbus",
    market: "Franklin / Delaware",
    state: "OH",
    stateLabel: "Ohio"
  },
  {
    id: "oh-cleveland",
    name: "Cleveland",
    market: "Cuyahoga County",
    state: "OH",
    stateLabel: "Ohio"
  },
  {
    id: "mo-st-louis",
    name: "St. Louis",
    market: "St. Louis City / County / St. Charles",
    state: "MO",
    stateLabel: "Missouri"
  },
  {
    id: "mo-kansas-city",
    name: "Kansas City",
    market: "Jackson / Clay / Platte",
    state: "MO",
    stateLabel: "Missouri"
  },
  {
    id: "ks-kansas-city-ks",
    name: "Kansas City, KS",
    market: "Johnson / Wyandotte",
    state: "KS",
    stateLabel: "Kansas"
  },
  {
    id: "nc-raleigh-durham",
    name: "Raleigh-Durham",
    market: "Wake / Durham / Orange",
    state: "NC",
    stateLabel: "North Carolina"
  },
  {
    id: "nc-charlotte",
    name: "Charlotte",
    market: "Mecklenburg County",
    state: "NC",
    stateLabel: "North Carolina"
  }
];

export const expansionAreaStates: Record<string, ExpansionAreaState> = {
  Boston: {
    state: "MA",
    stateLabel: "Massachusetts"
  },
  "Washington, DC": {
    state: "DC",
    stateLabel: "District of Columbia"
  },
  Baltimore: {
    state: "MD",
    stateLabel: "Maryland"
  },
  "DC Maryland Suburbs": {
    state: "MD",
    stateLabel: "Maryland"
  },
  Philadelphia: {
    state: "PA",
    stateLabel: "Pennsylvania"
  },
  Phoenix: {
    state: "AZ",
    stateLabel: "Arizona"
  },
  Tucson: {
    state: "AZ",
    stateLabel: "Arizona"
  },
  "Las Vegas": {
    state: "NV",
    stateLabel: "Nevada"
  },
  Reno: {
    state: "NV",
    stateLabel: "Nevada"
  },
  Albuquerque: {
    state: "NM",
    stateLabel: "New Mexico"
  }
};

export const coverageAreas: CoverageArea[] = [
  {
    id: "nd-north-dakota",
    name: "North Dakota",
    market: "North Dakota",
    status: "Early",
    coverage: "Statewide discovery; verified city coverage expanding",
    refresh: "Rolling verification",
    bbox: [
      -104.049012,
      45.935072,
      -96.554411,
      49.000561
    ],
    territories: [
      {
        id: "nd-north-dakota--bismarck",
        name: "Bismarck",
        zips: [
          "58503"
        ],
        bbox: [
          -100.858163,
          46.740674,
          -100.675946,
          46.891907
        ]
      },
      {
        id: "nd-north-dakota--fargo",
        name: "Fargo",
        zips: [
          "58102",
          "58103",
          "58104"
        ],
        bbox: [
          -96.915915,
          46.680915,
          -96.740561,
          46.998896
        ]
      },
      {
        id: "nd-north-dakota--grand-forks",
        name: "Grand Forks",
        zips: [
          "58203"
        ],
        bbox: [
          -97.211776,
          47.8419,
          -96.985809,
          48.002102
        ]
      },
      {
        id: "nd-north-dakota--jamestown",
        name: "Jamestown",
        zips: [
          "58401"
        ],
        bbox: [
          -98.772529,
          46.872169,
          -98.602993,
          46.947897
        ]
      },
      {
        id: "nd-north-dakota--lakota",
        name: "Lakota",
        zips: [
          "58344"
        ],
        bbox: [
          -98.360814,
          48.032425,
          -98.332782,
          48.053321
        ]
      },
      {
        id: "nd-north-dakota--mandan",
        name: "Mandan",
        zips: [
          "58554"
        ],
        bbox: [
          -100.983977,
          46.775898,
          -100.809242,
          46.881158
        ]
      },
      {
        id: "nd-north-dakota--minot",
        name: "Minot",
        zips: [
          "58701"
        ],
        bbox: [
          -101.376222,
          48.181618,
          -101.158069,
          48.295067
        ]
      },
      {
        id: "nd-north-dakota--williston",
        name: "Williston",
        zips: [
          "58801"
        ],
        bbox: [
          -103.788428,
          48.120958,
          -103.544187,
          48.289101
        ]
      }
    ],
    zipPoints: [
      {
        zip: "58102",
        lat: 46.920663,
        lon: -96.83169,
        bbox: [
          -96.903915,
          46.873837,
          -96.752654,
          46.977075
        ]
      },
      {
        zip: "58103",
        lat: 46.856347,
        lon: -96.82246,
        bbox: [
          -96.872621,
          46.830528,
          -96.773247,
          46.879314
        ]
      },
      {
        zip: "58104",
        lat: 46.793693,
        lon: -96.838342,
        bbox: [
          -96.903822,
          46.730959,
          -96.775453,
          46.847542
        ]
      },
      {
        zip: "58203",
        lat: 47.971818,
        lon: -97.154275,
        bbox: [
          -97.282429,
          47.911119,
          -97.028467,
          48.048481
        ]
      },
      {
        zip: "58344",
        lat: 48.014667,
        lon: -98.338583,
        bbox: [
          -98.525623,
          47.831722,
          -98.16263,
          48.158663
        ]
      },
      {
        zip: "58401",
        lat: 46.881387,
        lon: -98.768978,
        bbox: [
          -99.069181,
          46.703167,
          -98.438953,
          47.082919
        ]
      },
      {
        zip: "58503",
        lat: 46.905898,
        lon: -100.752589,
        bbox: [
          -100.939209,
          46.821952,
          -100.581505,
          47.02584
        ]
      },
      {
        zip: "58554",
        lat: 46.7512,
        lon: -100.949705,
        bbox: [
          -101.219319,
          46.383006,
          -100.544136,
          47.041177
        ]
      },
      {
        zip: "58701",
        lat: 48.140256,
        lon: -101.324155,
        bbox: [
          -101.598776,
          48.022846,
          -101.063481,
          48.252128
        ]
      },
      {
        zip: "58801",
        lat: 48.23503,
        lon: -103.767529,
        bbox: [
          -104.047169,
          47.95595,
          -103.36704,
          48.488856
        ]
      }
    ]
  },
  {
    id: "sd-south-dakota",
    name: "South Dakota",
    market: "South Dakota",
    status: "Early",
    coverage: "Statewide discovery; verified city coverage expanding",
    refresh: "Rolling verification",
    bbox: [
      -104.057879,
      42.479686,
      -96.436472,
      45.945377
    ],
    territories: [
      {
        id: "sd-south-dakota--aberdeen",
        name: "Aberdeen",
        zips: [
          "57401"
        ],
        bbox: [
          -98.537224,
          45.416769,
          -98.38146,
          45.507986
        ]
      },
      {
        id: "sd-south-dakota--belle-fourche",
        name: "Belle Fourche",
        zips: [
          "57717"
        ],
        bbox: [
          -103.891417,
          44.593315,
          -103.816283,
          44.761096
        ]
      },
      {
        id: "sd-south-dakota--brookings",
        name: "Brookings",
        zips: [
          "57006"
        ],
        bbox: [
          -96.847022,
          44.262161,
          -96.732966,
          44.34623
        ]
      },
      {
        id: "sd-south-dakota--garretson",
        name: "Garretson",
        zips: [
          "57030"
        ],
        bbox: [
          -96.522703,
          43.69938,
          -96.485863,
          43.727924
        ]
      },
      {
        id: "sd-south-dakota--rapid-city",
        name: "Rapid City",
        zips: [
          "57701"
        ],
        bbox: [
          -103.349412,
          43.983604,
          -103.01482,
          44.148025
        ]
      },
      {
        id: "sd-south-dakota--sioux-falls",
        name: "Sioux Falls",
        zips: [
          "57104",
          "57105",
          "57106",
          "57107",
          "57108",
          "57110"
        ],
        bbox: [
          -96.881686,
          43.449808,
          -96.577096,
          43.659795
        ]
      },
      {
        id: "sd-south-dakota--sturgis",
        name: "Sturgis",
        zips: [
          "57785"
        ],
        bbox: [
          -103.580357,
          44.374804,
          -103.347111,
          44.436442
        ]
      },
      {
        id: "sd-south-dakota--watertown",
        name: "Watertown",
        zips: [
          "57201"
        ],
        bbox: [
          -97.271812,
          44.859195,
          -97.024737,
          44.960684
        ]
      }
    ],
    zipPoints: [
      {
        zip: "57006",
        lat: 44.315769,
        lon: -96.795186,
        bbox: [
          -96.911401,
          44.15237,
          -96.706461,
          44.514509
        ]
      },
      {
        zip: "57030",
        lat: 43.734337,
        lon: -96.535452,
        bbox: [
          -96.691315,
          43.630836,
          -96.39212,
          43.849507
        ]
      },
      {
        zip: "57104",
        lat: 43.604064,
        lon: -96.704487,
        bbox: [
          -96.774743,
          43.534937,
          -96.599025,
          43.67432
        ]
      },
      {
        zip: "57105",
        lat: 43.521246,
        lon: -96.735883,
        bbox: [
          -96.780283,
          43.500285,
          -96.696063,
          43.537765
        ]
      },
      {
        zip: "57106",
        lat: 43.50952,
        lon: -96.839183,
        bbox: [
          -96.910301,
          43.460961,
          -96.755733,
          43.546973
        ]
      },
      {
        zip: "57107",
        lat: 43.59467,
        lon: -96.819631,
        bbox: [
          -96.910545,
          43.543495,
          -96.740059,
          43.659786
        ]
      },
      {
        zip: "57108",
        lat: 43.477771,
        lon: -96.705761,
        bbox: [
          -96.797932,
          43.436797,
          -96.581082,
          43.510005
        ]
      },
      {
        zip: "57110",
        lat: 43.544452,
        lon: -96.638114,
        bbox: [
          -96.684734,
          43.500336,
          -96.591232,
          43.600184
        ]
      },
      {
        zip: "57201",
        lat: 44.934058,
        lon: -97.094263,
        bbox: [
          -97.329744,
          44.78924,
          -96.881966,
          45.108024
        ]
      },
      {
        zip: "57401",
        lat: 45.47524,
        lon: -98.530366,
        bbox: [
          -98.725377,
          45.31503,
          -98.306938,
          45.634328
        ]
      },
      {
        zip: "57701",
        lat: 44.120871,
        lon: -103.205637,
        bbox: [
          -103.272005,
          44.018324,
          -103.113774,
          44.213231
        ]
      },
      {
        zip: "57717",
        lat: 44.966162,
        lon: -103.923855,
        bbox: [
          -104.392569,
          44.539524,
          -103.548612,
          45.433265
        ]
      },
      {
        zip: "57785",
        lat: 44.419181,
        lon: -103.215502,
        bbox: [
          -103.736408,
          44.227442,
          -102.808327,
          44.60467
        ]
      }
    ]
  },
  {
    id: "ca-los-angeles-county",
    name: "Los Angeles County",
    market: "Los Angeles",
    status: "Live",
    coverage: "Deepest coverage",
    refresh: "Daily",
    bbox: [
      -119.056149,
      33.566447,
      -117.541946,
      34.916402
    ],
    territories: [
      {
        id: "ca-los-angeles-county--los-angeles",
        name: "Los Angeles",
        zips: [
          "90001",
          "90002",
          "90003",
          "90004",
          "90005",
          "90006",
          "90007",
          "90010",
          "90011",
          "90012",
          "90013",
          "90014",
          "90015",
          "90016",
          "90017",
          "90018",
          "90019",
          "90020",
          "90021",
          "90023",
          "90024",
          "90025",
          "90026",
          "90028",
          "90029",
          "90031",
          "90033",
          "90034",
          "90035",
          "90036",
          "90037",
          "90038",
          "90046",
          "90048",
          "90052",
          "90057",
          "90058",
          "90062",
          "90063",
          "90064",
          "90067",
          "90069",
          "90071",
          "90073",
          "90077",
          "90079",
          "90089",
          "90095",
          "90210",
          "90211",
          "90212",
          "90232",
          "90265",
          "90275",
          "90290",
          "90502",
          "90710",
          "90732",
          "90745",
          "91040",
          "91302",
          "91303",
          "91304",
          "91306",
          "91307",
          "91311",
          "91316",
          "91324",
          "91325",
          "91326",
          "91330",
          "91331",
          "91335",
          "91340",
          "91343",
          "91344",
          "91345",
          "91356",
          "91364",
          "91367",
          "91371",
          "91401",
          "91402",
          "91403",
          "91405",
          "91406",
          "91411",
          "91423",
          "91436",
          "91604",
          "91607",
          "91608",
          "93063"
        ],
        bbox: [
          -118.709207,
          33.65296,
          -118.114258,
          34.387998
        ]
      },
      {
        id: "ca-los-angeles-county--long-beach",
        name: "Long Beach",
        zips: [
          "90720",
          "90731",
          "90740",
          "90744",
          "90755",
          "90802",
          "90803",
          "90804",
          "90806",
          "90807",
          "90810",
          "90813",
          "90814",
          "90815",
          "90822",
          "90831",
          "90840"
        ],
        bbox: [
          -118.26383,
          33.674998,
          -118.048306,
          33.901126
        ]
      },
      {
        id: "ca-los-angeles-county--pasadena",
        name: "Pasadena",
        zips: [
          "90042",
          "91001",
          "91101",
          "91103",
          "91104",
          "91105",
          "91106",
          "91107",
          "91125"
        ],
        bbox: [
          -118.208838,
          34.106525,
          -118.055007,
          34.262285
        ]
      },
      {
        id: "ca-los-angeles-county--burbank",
        name: "Burbank",
        zips: [
          "90027",
          "90068",
          "91201",
          "91352",
          "91501",
          "91502",
          "91504",
          "91505",
          "91506",
          "91601",
          "91602",
          "91605",
          "91606"
        ],
        bbox: [
          -118.37754,
          34.136315,
          -118.272754,
          34.227975
        ]
      },
      {
        id: "ca-los-angeles-county--glendale",
        name: "Glendale",
        zips: [
          "90039",
          "90041",
          "90065",
          "91011",
          "91020",
          "91042",
          "91046",
          "91202",
          "91203",
          "91204",
          "91205",
          "91206",
          "91207",
          "91208",
          "91210",
          "91214"
        ],
        bbox: [
          -118.31791,
          34.106886,
          -118.171485,
          34.279078
        ]
      },
      {
        id: "ca-los-angeles-county--santa-monica",
        name: "Santa Monica",
        zips: [
          "90049",
          "90272",
          "90291",
          "90401",
          "90402",
          "90403",
          "90404",
          "90405"
        ],
        bbox: [
          -118.572679,
          33.96019,
          -118.433949,
          34.057254
        ]
      },
      {
        id: "ca-los-angeles-county--culver-city",
        name: "Culver City",
        zips: [
          "90008",
          "90056",
          "90066",
          "90094",
          "90230",
          "90292"
        ],
        bbox: [
          -118.454784,
          33.972253,
          -118.363265,
          34.039734
        ]
      },
      {
        id: "ca-los-angeles-county--inglewood",
        name: "Inglewood",
        zips: [
          "90043",
          "90045",
          "90047",
          "90301",
          "90302",
          "90303",
          "90304",
          "90305"
        ],
        bbox: [
          -118.383743,
          33.920714,
          -118.312793,
          33.987582
        ]
      },
      {
        id: "ca-los-angeles-county--whittier",
        name: "Whittier",
        zips: [
          "90601",
          "90602",
          "90603",
          "90604",
          "90605",
          "90606",
          "90631",
          "91745"
        ],
        bbox: [
          -118.080869,
          33.919853,
          -117.956563,
          34.038409
        ]
      },
      {
        id: "ca-los-angeles-county--lakewood",
        name: "Lakewood",
        zips: [
          "90630",
          "90712",
          "90713",
          "90715",
          "90716",
          "90808"
        ],
        bbox: [
          -118.176401,
          33.816125,
          -118.050291,
          33.872998
        ]
      },
      {
        id: "ca-los-angeles-county--torrance",
        name: "Torrance",
        zips: [
          "90274",
          "90277",
          "90501",
          "90503",
          "90505",
          "90717"
        ],
        bbox: [
          -118.497239,
          33.771997,
          -118.294255,
          33.895584
        ]
      },
      {
        id: "ca-los-angeles-county--redondo-beach",
        name: "Redondo Beach",
        zips: [
          "90254",
          "90278"
        ],
        bbox: [
          -118.479685,
          33.808212,
          -118.343011,
          33.901056
        ]
      },
      {
        id: "ca-los-angeles-county--manhattan-beach",
        name: "Manhattan Beach",
        zips: [
          "90266"
        ],
        bbox: [
          -118.482723,
          33.85739,
          -118.370954,
          33.909752
        ]
      },
      {
        id: "ca-los-angeles-county--el-segundo",
        name: "El Segundo",
        zips: [
          "90245",
          "90293"
        ],
        bbox: [
          -118.506103,
          33.88363,
          -118.364564,
          33.934848
        ]
      },
      {
        id: "ca-los-angeles-county--gardena",
        name: "Gardena",
        zips: [
          "90044",
          "90247",
          "90248",
          "90249",
          "90504",
          "90506"
        ],
        bbox: [
          -118.329742,
          33.861471,
          -118.287325,
          33.920544
        ]
      },
      {
        id: "ca-los-angeles-county--hawthorne",
        name: "Hawthorne",
        zips: [
          "90250",
          "90260"
        ],
        bbox: [
          -118.383969,
          33.8901,
          -118.308164,
          33.937814
        ]
      },
      {
        id: "ca-los-angeles-county--alhambra",
        name: "Alhambra",
        zips: [
          "90032",
          "91030",
          "91754",
          "91801",
          "91803"
        ],
        bbox: [
          -118.169862,
          34.055955,
          -118.103612,
          34.115234
        ]
      },
      {
        id: "ca-los-angeles-county--san-gabriel",
        name: "San Gabriel",
        zips: [
          "91108",
          "91775",
          "91776"
        ],
        bbox: [
          -118.124606,
          34.067672,
          -118.073694,
          34.118837
        ]
      },
      {
        id: "ca-los-angeles-county--rosemead",
        name: "Rosemead",
        zips: [
          "90640",
          "91755",
          "91770"
        ],
        bbox: [
          -118.112295,
          34.02956,
          -118.051581,
          34.099866
        ]
      },
      {
        id: "ca-los-angeles-county--arcadia",
        name: "Arcadia",
        zips: [
          "91006",
          "91007",
          "91024"
        ],
        bbox: [
          -118.075369,
          34.07989,
          -117.986029,
          34.186828
        ]
      },
      {
        id: "ca-los-angeles-county--monrovia",
        name: "Monrovia",
        zips: [
          "91008",
          "91010",
          "91016",
          "91706"
        ],
        bbox: [
          -118.028272,
          34.095589,
          -117.935968,
          34.201626
        ]
      },
      {
        id: "ca-los-angeles-county--el-monte",
        name: "El Monte",
        zips: [
          "91731",
          "91732",
          "91733",
          "91746",
          "91780"
        ],
        bbox: [
          -118.078964,
          34.036799,
          -117.991428,
          34.105698
        ]
      },
      {
        id: "ca-los-angeles-county--west-covina",
        name: "West Covina",
        zips: [
          "91722",
          "91723",
          "91724",
          "91744",
          "91748",
          "91789",
          "91790",
          "91791",
          "91792"
        ],
        bbox: [
          -117.975884,
          33.994467,
          -117.849157,
          34.099754
        ]
      },
      {
        id: "ca-los-angeles-county--pomona",
        name: "Pomona",
        zips: [
          "91709",
          "91710",
          "91765",
          "91766",
          "91767",
          "91768",
          "91773"
        ],
        bbox: [
          -117.838123,
          34.01103,
          -117.701766,
          34.120124
        ]
      },
      {
        id: "ca-los-angeles-county--claremont",
        name: "Claremont",
        zips: [
          "91711",
          "91750",
          "91759",
          "91763",
          "91784",
          "91786"
        ],
        bbox: [
          -117.75664,
          34.072603,
          -117.671859,
          34.17227
        ]
      },
      {
        id: "ca-los-angeles-county--santa-clarita",
        name: "Santa Clarita",
        zips: [
          "91321",
          "91342",
          "91350",
          "91351",
          "91354",
          "91355",
          "91381",
          "91384",
          "91387",
          "91390"
        ],
        bbox: [
          -118.632076,
          34.328675,
          -118.359946,
          34.512723
        ]
      },
      {
        id: "ca-los-angeles-county--downey",
        name: "Downey",
        zips: [
          "90040",
          "90201",
          "90240",
          "90241",
          "90242",
          "90280",
          "90660"
        ],
        bbox: [
          -118.176832,
          33.896814,
          -118.083922,
          33.978609
        ]
      },
      {
        id: "ca-los-angeles-county--norwalk",
        name: "Norwalk",
        zips: [
          "90650",
          "90670",
          "90701",
          "90703"
        ],
        bbox: [
          -118.117164,
          33.876061,
          -118.036651,
          33.937734
        ]
      },
      {
        id: "ca-los-angeles-county--compton",
        name: "Compton",
        zips: [
          "90059",
          "90061",
          "90220",
          "90221",
          "90222",
          "90262",
          "90746",
          "90805"
        ],
        bbox: [
          -118.269809,
          33.858224,
          -118.173288,
          33.92794
        ]
      },
      {
        id: "ca-los-angeles-county--bellflower",
        name: "Bellflower",
        zips: [
          "90706",
          "90723"
        ],
        bbox: [
          -118.154863,
          33.861984,
          -118.103358,
          33.914043
        ]
      }
    ],
    zipPoints: [
      {
        zip: "90001",
        lat: 33.973665,
        lon: -118.249039,
        bbox: [
          -118.265184,
          33.958518,
          -118.231599,
          33.989494
        ]
      },
      {
        zip: "90002",
        lat: 33.948987,
        lon: -118.24678,
        bbox: [
          -118.265159,
          33.937842,
          -118.226507,
          33.96021
        ]
      },
      {
        zip: "90003",
        lat: 33.964077,
        lon: -118.273684,
        bbox: [
          -118.283361,
          33.938264,
          -118.262969,
          33.989227
        ]
      },
      {
        zip: "90004",
        lat: 34.076219,
        lon: -118.310963,
        bbox: [
          -118.338583,
          34.068528,
          -118.282547,
          34.083733
        ]
      },
      {
        zip: "90005",
        lat: 34.059374,
        lon: -118.308962,
        bbox: [
          -118.338729,
          34.054681,
          -118.282294,
          34.063993
        ]
      },
      {
        zip: "90006",
        lat: 34.048094,
        lon: -118.294045,
        bbox: [
          -118.310147,
          34.039285,
          -118.274935,
          34.056369
        ]
      },
      {
        zip: "90007",
        lat: 34.028165,
        lon: -118.284829,
        bbox: [
          -118.300837,
          34.013039,
          -118.264679,
          34.040042
        ]
      },
      {
        zip: "90008",
        lat: 34.010365,
        lon: -118.342812,
        bbox: [
          -118.374079,
          33.997145,
          -118.317069,
          34.019123
        ]
      },
      {
        zip: "90010",
        lat: 34.062078,
        lon: -118.313186,
        bbox: [
          -118.338469,
          34.059671,
          -118.287023,
          34.064937
        ]
      },
      {
        zip: "90011",
        lat: 34.006911,
        lon: -118.258571,
        bbox: [
          -118.274021,
          33.986062,
          -118.243186,
          34.030991
        ]
      },
      {
        zip: "90012",
        lat: 34.066729,
        lon: -118.238821,
        bbox: [
          -118.258611,
          34.045538,
          -118.224513,
          34.095677
        ]
      },
      {
        zip: "90013",
        lat: 34.044312,
        lon: -118.240027,
        bbox: [
          -118.25418,
          34.038137,
          -118.227668,
          34.052347
        ]
      },
      {
        zip: "90014",
        lat: 34.043006,
        lon: -118.2519,
        bbox: [
          -118.259276,
          34.036327,
          -118.24524,
          34.050176
        ]
      },
      {
        zip: "90015",
        lat: 34.039309,
        lon: -118.266255,
        bbox: [
          -118.284102,
          34.02588,
          -118.24926,
          34.051643
        ]
      },
      {
        zip: "90016",
        lat: 34.028769,
        lon: -118.354292,
        bbox: [
          -118.382782,
          34.016314,
          -118.330334,
          34.042457
        ]
      },
      {
        zip: "90017",
        lat: 34.053098,
        lon: -118.264505,
        bbox: [
          -118.274482,
          34.044418,
          -118.255268,
          34.061898
        ]
      },
      {
        zip: "90018",
        lat: 34.028632,
        lon: -118.317347,
        bbox: [
          -118.335101,
          34.01724,
          -118.300165,
          34.040551
        ]
      },
      {
        zip: "90019",
        lat: 34.048626,
        lon: -118.338884,
        bbox: [
          -118.370497,
          34.03972,
          -118.309008,
          34.05932
        ]
      },
      {
        zip: "90020",
        lat: 34.066382,
        lon: -118.309832,
        bbox: [
          -118.337156,
          34.063115,
          -118.284302,
          34.070396
        ]
      },
      {
        zip: "90021",
        lat: 34.02908,
        lon: -118.238907,
        bbox: [
          -118.258025,
          34.017303,
          -118.223616,
          34.04226
        ]
      },
      {
        zip: "90023",
        lat: 34.022638,
        lon: -118.199887,
        bbox: [
          -118.228853,
          34.001471,
          -118.172444,
          34.039124
        ]
      },
      {
        zip: "90024",
        lat: 34.065645,
        lon: -118.435284,
        bbox: [
          -118.457734,
          34.048966,
          -118.414344,
          34.082751
        ]
      },
      {
        zip: "90025",
        lat: 34.045535,
        lon: -118.445812,
        bbox: [
          -118.470888,
          34.032633,
          -118.4162,
          34.061389
        ]
      },
      {
        zip: "90026",
        lat: 34.07885,
        lon: -118.263706,
        bbox: [
          -118.284454,
          34.056522,
          -118.240189,
          34.096883
        ]
      },
      {
        zip: "90027",
        lat: 34.125171,
        lon: -118.290496,
        bbox: [
          -118.312615,
          34.094974,
          -118.265391,
          34.161439
        ]
      },
      {
        zip: "90028",
        lat: 34.099811,
        lon: -118.326836,
        bbox: [
          -118.346172,
          34.093487,
          -118.309211,
          34.106184
        ]
      },
      {
        zip: "90029",
        lat: 34.089875,
        lon: -118.294631,
        bbox: [
          -118.31108,
          34.083093,
          -118.276328,
          34.096706
        ]
      },
      {
        zip: "90031",
        lat: 34.081233,
        lon: -118.210825,
        bbox: [
          -118.244117,
          34.060248,
          -118.189559,
          34.102488
        ]
      },
      {
        zip: "90032",
        lat: 34.079313,
        lon: -118.178336,
        bbox: [
          -118.207547,
          34.061014,
          -118.155289,
          34.101921
        ]
      },
      {
        zip: "90033",
        lat: 34.051189,
        lon: -118.211618,
        bbox: [
          -118.2302,
          34.034453,
          -118.192564,
          34.065603
        ]
      },
      {
        zip: "90034",
        lat: 34.030624,
        lon: -118.399355,
        bbox: [
          -118.429918,
          34.012109,
          -118.368792,
          34.046409
        ]
      },
      {
        zip: "90035",
        lat: 34.051426,
        lon: -118.385765,
        bbox: [
          -118.410654,
          34.04032,
          -118.364894,
          34.062954
        ]
      },
      {
        zip: "90036",
        lat: 34.070178,
        lon: -118.349758,
        bbox: [
          -118.363559,
          34.056577,
          -118.336545,
          34.083811
        ]
      },
      {
        zip: "90037",
        lat: 34.00266,
        lon: -118.287507,
        bbox: [
          -118.301262,
          33.989103,
          -118.273182,
          34.018163
        ]
      },
      {
        zip: "90038",
        lat: 34.088783,
        lon: -118.326667,
        bbox: [
          -118.34623,
          34.081661,
          -118.309142,
          34.095821
        ]
      },
      {
        zip: "90039",
        lat: 34.112456,
        lon: -118.261548,
        bbox: [
          -118.278535,
          34.087485,
          -118.240448,
          34.153837
        ]
      },
      {
        zip: "90040",
        lat: 33.993167,
        lon: -118.148901,
        bbox: [
          -118.183649,
          33.970965,
          -118.121284,
          34.016803
        ]
      },
      {
        zip: "90041",
        lat: 34.137546,
        lon: -118.207441,
        bbox: [
          -118.229567,
          34.117103,
          -118.181559,
          34.151626
        ]
      },
      {
        zip: "90042",
        lat: 34.114749,
        lon: -118.191964,
        bbox: [
          -118.216026,
          34.091053,
          -118.165786,
          34.133732
        ]
      },
      {
        zip: "90043",
        lat: 33.988768,
        lon: -118.335259,
        bbox: [
          -118.358898,
          33.967249,
          -118.317112,
          34.00369
        ]
      },
      {
        zip: "90044",
        lat: 33.952653,
        lon: -118.292012,
        bbox: [
          -118.309055,
          33.916422,
          -118.282591,
          33.989139
        ]
      },
      {
        zip: "90045",
        lat: 33.953009,
        lon: -118.400298,
        bbox: [
          -118.439196,
          33.924798,
          -118.365656,
          33.982796
        ]
      },
      {
        zip: "90046",
        lat: 34.107591,
        lon: -118.365712,
        bbox: [
          -118.397108,
          34.081567,
          -118.343381,
          34.131089
        ]
      },
      {
        zip: "90047",
        lat: 33.954538,
        lon: -118.30902,
        bbox: [
          -118.318239,
          33.916441,
          -118.300193,
          33.989128
        ]
      },
      {
        zip: "90048",
        lat: 34.072877,
        lon: -118.372654,
        bbox: [
          -118.390705,
          34.058183,
          -118.361375,
          34.083811
        ]
      },
      {
        zip: "90049",
        lat: 34.087499,
        lon: -118.489775,
        bbox: [
          -118.521475,
          34.041276,
          -118.451534,
          34.131223
        ]
      },
      {
        zip: "90052",
        lat: 33.978304,
        lon: -118.258907,
        bbox: [
          -118.261401,
          33.974753,
          -118.256396,
          33.981859
        ]
      },
      {
        zip: "90056",
        lat: 33.993581,
        lon: -118.368839,
        bbox: [
          -118.385039,
          33.976545,
          -118.357254,
          34.015839
        ]
      },
      {
        zip: "90057",
        lat: 34.062057,
        lon: -118.277049,
        bbox: [
          -118.28436,
          34.051362,
          -118.266594,
          34.072782
        ]
      },
      {
        zip: "90058",
        lat: 34.002612,
        lon: -118.214499,
        bbox: [
          -118.244041,
          33.98332,
          -118.170122,
          34.020683
        ]
      },
      {
        zip: "90059",
        lat: 33.927029,
        lon: -118.249111,
        bbox: [
          -118.265288,
          33.902376,
          -118.225581,
          33.943223
        ]
      },
      {
        zip: "90061",
        lat: 33.920352,
        lon: -118.273934,
        bbox: [
          -118.286957,
          33.901893,
          -118.263144,
          33.939293
        ]
      },
      {
        zip: "90062",
        lat: 34.003493,
        lon: -118.309093,
        bbox: [
          -118.317727,
          33.989102,
          -118.300166,
          34.018255
        ]
      },
      {
        zip: "90063",
        lat: 34.045248,
        lon: -118.18578,
        bbox: [
          -118.206031,
          34.027309,
          -118.168791,
          34.063153
        ]
      },
      {
        zip: "90064",
        lat: 34.035821,
        lon: -118.426501,
        bbox: [
          -118.46146,
          34.016576,
          -118.398626,
          34.053255
        ]
      },
      {
        zip: "90065",
        lat: 34.108664,
        lon: -118.228111,
        bbox: [
          -118.254135,
          34.080771,
          -118.200994,
          34.13773
        ]
      },
      {
        zip: "90066",
        lat: 34.00167,
        lon: -118.431006,
        bbox: [
          -118.456376,
          33.973642,
          -118.408598,
          34.026861
        ]
      },
      {
        zip: "90067",
        lat: 34.056437,
        lon: -118.41369,
        bbox: [
          -118.421448,
          34.049141,
          -118.406023,
          34.064324
        ]
      },
      {
        zip: "90068",
        lat: 34.127972,
        lon: -118.329044,
        bbox: [
          -118.375075,
          34.104012,
          -118.299551,
          34.154971
        ]
      },
      {
        zip: "90069",
        lat: 34.093953,
        lon: -118.38153,
        bbox: [
          -118.396506,
          34.080368,
          -118.365476,
          34.107547
        ]
      },
      {
        zip: "90071",
        lat: 34.052379,
        lon: -118.255209,
        bbox: [
          -118.259321,
          34.048743,
          -118.250157,
          34.056087
        ]
      },
      {
        zip: "90073",
        lat: 34.05733,
        lon: -118.459534,
        bbox: [
          -118.468893,
          34.048365,
          -118.448567,
          34.067708
        ]
      },
      {
        zip: "90077",
        lat: 34.105404,
        lon: -118.455954,
        bbox: [
          -118.482021,
          34.073452,
          -118.425551,
          34.134755
        ]
      },
      {
        zip: "90079",
        lat: 34.040587,
        lon: -118.255403,
        bbox: [
          -118.256716,
          34.039571,
          -118.254093,
          34.041599
        ]
      },
      {
        zip: "90089",
        lat: 34.021543,
        lon: -118.285574,
        bbox: [
          -118.291538,
          34.016268,
          -118.274882,
          34.027424
        ]
      },
      {
        zip: "90094",
        lat: 33.975268,
        lon: -118.418268,
        bbox: [
          -118.440434,
          33.96588,
          -118.397569,
          33.984006
        ]
      },
      {
        zip: "90095",
        lat: 34.071183,
        lon: -118.443404,
        bbox: [
          -118.44955,
          34.063627,
          -118.437208,
          34.078246
        ]
      },
      {
        zip: "90201",
        lat: 33.971119,
        lon: -118.170923,
        bbox: [
          -118.20624,
          33.951841,
          -118.12937,
          33.999547
        ]
      },
      {
        zip: "90210",
        lat: 34.102508,
        lon: -118.415072,
        bbox: [
          -118.443225,
          34.067036,
          -118.389672,
          34.140371
        ]
      },
      {
        zip: "90211",
        lat: 34.064956,
        lon: -118.382981,
        bbox: [
          -118.390298,
          34.057085,
          -118.372027,
          34.072122
        ]
      },
      {
        zip: "90212",
        lat: 34.06216,
        lon: -118.401882,
        bbox: [
          -118.416319,
          34.052781,
          -118.389668,
          34.068494
        ]
      },
      {
        zip: "90220",
        lat: 33.880584,
        lon: -118.235935,
        bbox: [
          -118.265287,
          33.846568,
          -118.214949,
          33.903359
        ]
      },
      {
        zip: "90221",
        lat: 33.885454,
        lon: -118.206171,
        bbox: [
          -118.222126,
          33.842869,
          -118.179945,
          33.913118
        ]
      },
      {
        zip: "90222",
        lat: 33.912094,
        lon: -118.237234,
        bbox: [
          -118.260923,
          33.902473,
          -118.215523,
          33.924628
        ]
      },
      {
        zip: "90230",
        lat: 33.996971,
        lon: -118.394778,
        bbox: [
          -118.419658,
          33.976424,
          -118.369448,
          34.016748
        ]
      },
      {
        zip: "90232",
        lat: 34.018647,
        lon: -118.391577,
        bbox: [
          -118.4158,
          34.005231,
          -118.369577,
          34.03508
        ]
      },
      {
        zip: "90240",
        lat: 33.956376,
        lon: -118.118014,
        bbox: [
          -118.14509,
          33.935441,
          -118.093043,
          33.972968
        ]
      },
      {
        zip: "90241",
        lat: 33.94072,
        lon: -118.129582,
        bbox: [
          -118.161267,
          33.917156,
          -118.090378,
          33.96004
        ]
      },
      {
        zip: "90242",
        lat: 33.922093,
        lon: -118.14167,
        bbox: [
          -118.170424,
          33.902455,
          -118.109848,
          33.943933
        ]
      },
      {
        zip: "90245",
        lat: 33.917089,
        lon: -118.401527,
        bbox: [
          -118.428775,
          33.901649,
          -118.374325,
          33.931495
        ]
      },
      {
        zip: "90247",
        lat: 33.891577,
        lon: -118.297348,
        bbox: [
          -118.313493,
          33.872827,
          -118.284834,
          33.917263
        ]
      },
      {
        zip: "90248",
        lat: 33.876872,
        lon: -118.283658,
        bbox: [
          -118.312504,
          33.846239,
          -118.262304,
          33.916422
        ]
      },
      {
        zip: "90249",
        lat: 33.901515,
        lon: -118.317065,
        bbox: [
          -118.335118,
          33.882916,
          -118.299515,
          33.916934
        ]
      },
      {
        zip: "90250",
        lat: 33.913812,
        lon: -118.349951,
        bbox: [
          -118.378741,
          33.894603,
          -118.313392,
          33.930955
        ]
      },
      {
        zip: "90254",
        lat: 33.864808,
        lon: -118.399271,
        bbox: [
          -118.414204,
          33.850466,
          -118.384853,
          33.877821
        ]
      },
      {
        zip: "90260",
        lat: 33.887666,
        lon: -118.349526,
        bbox: [
          -118.361327,
          33.872854,
          -118.331352,
          33.901936
        ]
      },
      {
        zip: "90262",
        lat: 33.923831,
        lon: -118.201352,
        bbox: [
          -118.230095,
          33.904637,
          -118.176825,
          33.945441
        ]
      },
      {
        zip: "90265",
        lat: 34.070249,
        lon: -118.845659,
        bbox: [
          -119.068335,
          33.995507,
          -118.566901,
          34.147344
        ]
      },
      {
        zip: "90266",
        lat: 33.891614,
        lon: -118.403324,
        bbox: [
          -118.437076,
          33.872804,
          -118.378662,
          33.916325
        ]
      },
      {
        zip: "90272",
        lat: 34.079355,
        lon: -118.544493,
        bbox: [
          -118.595632,
          34.024999,
          -118.496064,
          34.13165
        ]
      },
      {
        zip: "90274",
        lat: 33.777697,
        lon: -118.372299,
        bbox: [
          -118.433247,
          33.74232,
          -118.315172,
          33.80427
        ]
      },
      {
        zip: "90275",
        lat: 33.751552,
        lon: -118.367051,
        bbox: [
          -118.425467,
          33.71421,
          -118.301,
          33.795466
        ]
      },
      {
        zip: "90277",
        lat: 33.829625,
        lon: -118.387166,
        bbox: [
          -118.405002,
          33.804208,
          -118.370377,
          33.858076
        ]
      },
      {
        zip: "90278",
        lat: 33.873605,
        lon: -118.370264,
        bbox: [
          -118.391371,
          33.854356,
          -118.352437,
          33.897022
        ]
      },
      {
        zip: "90280",
        lat: 33.944504,
        lon: -118.192505,
        bbox: [
          -118.233188,
          33.909917,
          -118.156237,
          33.96747
        ]
      },
      {
        zip: "90290",
        lat: 34.097264,
        lon: -118.612503,
        bbox: [
          -118.653684,
          34.04559,
          -118.564752,
          34.141851
        ]
      },
      {
        zip: "90291",
        lat: 33.993284,
        lon: -118.46523,
        bbox: [
          -118.486583,
          33.976519,
          -118.444969,
          34.00999
        ]
      },
      {
        zip: "90292",
        lat: 33.977027,
        lon: -118.449603,
        bbox: [
          -118.471863,
          33.95876,
          -118.423197,
          33.994206
        ]
      },
      {
        zip: "90293",
        lat: 33.946458,
        lon: -118.441095,
        bbox: [
          -118.464085,
          33.916308,
          -118.42221,
          33.974274
        ]
      },
      {
        zip: "90301",
        lat: 33.956464,
        lon: -118.358681,
        bbox: [
          -118.37885,
          33.945395,
          -118.343908,
          33.97116
        ]
      },
      {
        zip: "90302",
        lat: 33.974727,
        lon: -118.355659,
        bbox: [
          -118.376771,
          33.963717,
          -118.335186,
          33.98297
        ]
      },
      {
        zip: "90303",
        lat: 33.936004,
        lon: -118.331155,
        bbox: [
          -118.346276,
          33.923701,
          -118.317686,
          33.945493
        ]
      },
      {
        zip: "90304",
        lat: 33.93736,
        lon: -118.358795,
        bbox: [
          -118.378432,
          33.923643,
          -118.343893,
          33.946287
        ]
      },
      {
        zip: "90305",
        lat: 33.958299,
        lon: -118.33112,
        bbox: [
          -118.34405,
          33.945452,
          -118.31772,
          33.974447
        ]
      },
      {
        zip: "90401",
        lat: 34.016099,
        lon: -118.492454,
        bbox: [
          -118.50678,
          34.006818,
          -118.482914,
          34.025633
        ]
      },
      {
        zip: "90402",
        lat: 34.034965,
        lon: -118.504666,
        bbox: [
          -118.521865,
          34.018217,
          -118.483703,
          34.05056
        ]
      },
      {
        zip: "90403",
        lat: 34.030228,
        lon: -118.491403,
        bbox: [
          -118.51226,
          34.013035,
          -118.470385,
          34.046699
        ]
      },
      {
        zip: "90404",
        lat: 34.026649,
        lon: -118.473835,
        bbox: [
          -118.490271,
          34.012045,
          -118.452675,
          34.040904
        ]
      },
      {
        zip: "90405",
        lat: 34.011057,
        lon: -118.472261,
        bbox: [
          -118.505885,
          33.993732,
          -118.443517,
          34.027635
        ]
      },
      {
        zip: "90501",
        lat: 33.833608,
        lon: -118.314212,
        bbox: [
          -118.329948,
          33.802212,
          -118.298156,
          33.858371
        ]
      },
      {
        zip: "90502",
        lat: 33.835024,
        lon: -118.292907,
        bbox: [
          -118.299751,
          33.808959,
          -118.284917,
          33.858854
        ]
      },
      {
        zip: "90503",
        lat: 33.840887,
        lon: -118.353771,
        bbox: [
          -118.37837,
          33.823625,
          -118.328518,
          33.85834
        ]
      },
      {
        zip: "90504",
        lat: 33.866937,
        lon: -118.331354,
        bbox: [
          -118.355898,
          33.847274,
          -118.309131,
          33.887193
        ]
      },
      {
        zip: "90505",
        lat: 33.809021,
        lon: -118.347757,
        bbox: [
          -118.374938,
          33.78052,
          -118.323149,
          33.82929
        ]
      },
      {
        zip: "90506",
        lat: 33.884913,
        lon: -118.330474,
        bbox: [
          -118.335102,
          33.881337,
          -118.326492,
          33.88743
        ]
      },
      {
        zip: "90601",
        lat: 34.007836,
        lon: -118.032874,
        bbox: [
          -118.067402,
          33.977254,
          -117.998466,
          34.042928
        ]
      },
      {
        zip: "90602",
        lat: 33.973181,
        lon: -118.023367,
        bbox: [
          -118.053007,
          33.953338,
          -117.993392,
          33.994799
        ]
      },
      {
        zip: "90603",
        lat: 33.944866,
        lon: -117.992338,
        bbox: [
          -118.025372,
          33.928029,
          -117.965136,
          33.966538
        ]
      },
      {
        zip: "90604",
        lat: 33.930083,
        lon: -118.012231,
        bbox: [
          -118.041665,
          33.917125,
          -117.97653,
          33.94822
        ]
      },
      {
        zip: "90605",
        lat: 33.952063,
        lon: -118.020888,
        bbox: [
          -118.055206,
          33.916882,
          -117.976574,
          33.98241
        ]
      },
      {
        zip: "90606",
        lat: 33.977395,
        lon: -118.066085,
        bbox: [
          -118.089987,
          33.958929,
          -118.042221,
          34.005213
        ]
      },
      {
        zip: "90630",
        lat: 33.81814,
        lon: -118.038144,
        bbox: [
          -118.06544,
          33.791998,
          -118.01068,
          33.846199
        ]
      },
      {
        zip: "90631",
        lat: 33.942661,
        lon: -117.95126,
        bbox: [
          -117.992997,
          33.906404,
          -117.916392,
          33.976457
        ]
      },
      {
        zip: "90640",
        lat: 34.01501,
        lon: -118.111051,
        bbox: [
          -118.143851,
          33.97299,
          -118.070948,
          34.044853
        ]
      },
      {
        zip: "90650",
        lat: 33.907022,
        lon: -118.082501,
        bbox: [
          -118.111611,
          33.880314,
          -118.042204,
          33.933481
        ]
      },
      {
        zip: "90660",
        lat: 33.988703,
        lon: -118.091064,
        bbox: [
          -118.121307,
          33.950305,
          -118.054224,
          34.022783
        ]
      },
      {
        zip: "90670",
        lat: 33.932831,
        lon: -118.062613,
        bbox: [
          -118.098421,
          33.882629,
          -118.028888,
          33.970255
        ]
      },
      {
        zip: "90701",
        lat: 33.867605,
        lon: -118.080631,
        bbox: [
          -118.091038,
          33.853411,
          -118.068915,
          33.880383
        ]
      },
      {
        zip: "90703",
        lat: 33.867958,
        lon: -118.068732,
        bbox: [
          -118.10857,
          33.845875,
          -118.028716,
          33.887918
        ]
      },
      {
        zip: "90706",
        lat: 33.888024,
        lon: -118.127088,
        bbox: [
          -118.151311,
          33.865574,
          -118.10691,
          33.910453
        ]
      },
      {
        zip: "90710",
        lat: 33.798066,
        lon: -118.299218,
        bbox: [
          -118.309819,
          33.778604,
          -118.283762,
          33.81699
        ]
      },
      {
        zip: "90712",
        lat: 33.848954,
        lon: -118.146869,
        bbox: [
          -118.167704,
          33.821497,
          -118.125047,
          33.869035
        ]
      },
      {
        zip: "90713",
        lat: 33.848022,
        lon: -118.112746,
        bbox: [
          -118.126543,
          33.831734,
          -118.093356,
          33.869076
        ]
      },
      {
        zip: "90715",
        lat: 33.840327,
        lon: -118.078829,
        bbox: [
          -118.098939,
          33.831436,
          -118.05892,
          33.849641
        ]
      },
      {
        zip: "90716",
        lat: 33.830473,
        lon: -118.072959,
        bbox: [
          -118.081852,
          33.822169,
          -118.062067,
          33.83873
        ]
      },
      {
        zip: "90717",
        lat: 33.793456,
        lon: -118.317054,
        bbox: [
          -118.32868,
          33.774958,
          -118.306427,
          33.807661
        ]
      },
      {
        zip: "90720",
        lat: 33.795726,
        lon: -118.063428,
        bbox: [
          -118.093029,
          33.774798,
          -118.032505,
          33.819681
        ]
      },
      {
        zip: "90723",
        lat: 33.89765,
        lon: -118.165096,
        bbox: [
          -118.188149,
          33.879807,
          -118.142574,
          33.91871
        ]
      },
      {
        zip: "90731",
        lat: 33.730304,
        lon: -118.276043,
        bbox: [
          -118.315257,
          33.696923,
          -118.231744,
          33.78208
        ]
      },
      {
        zip: "90732",
        lat: 33.737405,
        lon: -118.313061,
        bbox: [
          -118.335337,
          33.704739,
          -118.293812,
          33.78208
        ]
      },
      {
        zip: "90740",
        lat: 33.753681,
        lon: -118.07299,
        bbox: [
          -118.117803,
          33.725495,
          -118.04168,
          33.78757
        ]
      },
      {
        zip: "90744",
        lat: 33.778206,
        lon: -118.260895,
        bbox: [
          -118.297488,
          33.748689,
          -118.220749,
          33.804968
        ]
      },
      {
        zip: "90745",
        lat: 33.821181,
        lon: -118.264603,
        bbox: [
          -118.288882,
          33.797817,
          -118.232015,
          33.856946
        ]
      },
      {
        zip: "90746",
        lat: 33.858512,
        lon: -118.255163,
        bbox: [
          -118.276505,
          33.83538,
          -118.233891,
          33.886188
        ]
      },
      {
        zip: "90755",
        lat: 33.802715,
        lon: -118.167458,
        bbox: [
          -118.184586,
          33.789836,
          -118.149426,
          33.818916
        ]
      },
      {
        zip: "90802",
        lat: 33.750535,
        lon: -118.209371,
        bbox: [
          -118.248607,
          33.714873,
          -118.165806,
          33.7827
        ]
      },
      {
        zip: "90803",
        lat: 33.75467,
        lon: -118.132204,
        bbox: [
          -118.169788,
          33.729566,
          -118.09197,
          33.775319
        ]
      },
      {
        zip: "90804",
        lat: 33.782255,
        lon: -118.149072,
        bbox: [
          -118.167646,
          33.774053,
          -118.118942,
          33.797126
        ]
      },
      {
        zip: "90805",
        lat: 33.864937,
        lon: -118.180527,
        bbox: [
          -118.208874,
          33.838665,
          -118.146594,
          33.885531
        ]
      },
      {
        zip: "90806",
        lat: 33.808191,
        lon: -118.177977,
        bbox: [
          -118.205608,
          33.788863,
          -118.139162,
          33.831879
        ]
      },
      {
        zip: "90807",
        lat: 33.830969,
        lon: -118.181138,
        bbox: [
          -118.204255,
          33.811635,
          -118.157704,
          33.851424
        ]
      },
      {
        zip: "90808",
        lat: 33.824062,
        lon: -118.112343,
        bbox: [
          -118.15411,
          33.810389,
          -118.06317,
          33.847077
        ]
      },
      {
        zip: "90810",
        lat: 33.819058,
        lon: -118.220959,
        bbox: [
          -118.242291,
          33.788152,
          -118.203312,
          33.846677
        ]
      },
      {
        zip: "90813",
        lat: 33.782332,
        lon: -118.196523,
        bbox: [
          -118.240411,
          33.768198,
          -118.166914,
          33.79021
        ]
      },
      {
        zip: "90814",
        lat: 33.771581,
        lon: -118.143361,
        bbox: [
          -118.167664,
          33.76686,
          -118.116901,
          33.775353
        ]
      },
      {
        zip: "90815",
        lat: 33.795764,
        lon: -118.11588,
        bbox: [
          -118.151646,
          33.774228,
          -118.077273,
          33.812673
        ]
      },
      {
        zip: "90822",
        lat: 33.778436,
        lon: -118.118648,
        bbox: [
          -118.122351,
          33.775316,
          -118.115036,
          33.781421
        ]
      },
      {
        zip: "90831",
        lat: 33.768308,
        lon: -118.200762,
        bbox: [
          -118.20256,
          33.767223,
          -118.199364,
          33.769286
        ]
      },
      {
        zip: "90840",
        lat: 33.784566,
        lon: -118.121313,
        bbox: [
          -118.123454,
          33.781997,
          -118.119053,
          33.787151
        ]
      },
      {
        zip: "91001",
        lat: 34.195194,
        lon: -118.138598,
        bbox: [
          -118.17495,
          34.174095,
          -118.094997,
          34.219931
        ]
      },
      {
        zip: "91006",
        lat: 34.135172,
        lon: -118.026663,
        bbox: [
          -118.067958,
          34.087265,
          -117.99219,
          34.179453
        ]
      },
      {
        zip: "91007",
        lat: 34.128384,
        lon: -118.048177,
        bbox: [
          -118.069388,
          34.101442,
          -118.030768,
          34.148677
        ]
      },
      {
        zip: "91008",
        lat: 34.153631,
        lon: -117.968543,
        bbox: [
          -117.985921,
          34.143247,
          -117.951279,
          34.16516
        ]
      },
      {
        zip: "91010",
        lat: 34.141134,
        lon: -117.959177,
        bbox: [
          -117.999542,
          34.113762,
          -117.92479,
          34.16531
        ]
      },
      {
        zip: "91011",
        lat: 34.217558,
        lon: -118.203428,
        bbox: [
          -118.238808,
          34.17661,
          -118.166302,
          34.267182
        ]
      },
      {
        zip: "91016",
        lat: 34.152494,
        lon: -118.000655,
        bbox: [
          -118.021906,
          34.102902,
          -117.975378,
          34.179722
        ]
      },
      {
        zip: "91020",
        lat: 34.21137,
        lon: -118.230688,
        bbox: [
          -118.239987,
          34.203435,
          -118.222004,
          34.220261
        ]
      },
      {
        zip: "91024",
        lat: 34.171709,
        lon: -118.046607,
        bbox: [
          -118.068205,
          34.156821,
          -118.019712,
          34.197381
        ]
      },
      {
        zip: "91030",
        lat: 34.110302,
        lon: -118.157438,
        bbox: [
          -118.177996,
          34.098595,
          -118.134694,
          34.125662
        ]
      },
      {
        zip: "91040",
        lat: 34.25863,
        lon: -118.334613,
        bbox: [
          -118.387614,
          34.236144,
          -118.29697,
          34.286098
        ]
      },
      {
        zip: "91042",
        lat: 34.306863,
        lon: -118.257004,
        bbox: [
          -118.360528,
          34.232456,
          -118.175543,
          34.376498
        ]
      },
      {
        zip: "91046",
        lat: 34.211677,
        lon: -118.240922,
        bbox: [
          -118.242066,
          34.210762,
          -118.239985,
          34.212512
        ]
      },
      {
        zip: "91101",
        lat: 34.146771,
        lon: -118.138922,
        bbox: [
          -118.147647,
          34.135796,
          -118.130672,
          34.157834
        ]
      },
      {
        zip: "91103",
        lat: 34.167427,
        lon: -118.164447,
        bbox: [
          -118.19097,
          34.145752,
          -118.144972,
          34.192094
        ]
      },
      {
        zip: "91104",
        lat: 34.167643,
        lon: -118.123433,
        bbox: [
          -118.146212,
          34.156852,
          -118.098311,
          34.181565
        ]
      },
      {
        zip: "91105",
        lat: 34.1405,
        lon: -118.167124,
        bbox: [
          -118.186097,
          34.122663,
          -118.145773,
          34.174562
        ]
      },
      {
        zip: "91106",
        lat: 34.138571,
        lon: -118.12825,
        bbox: [
          -118.14726,
          34.11835,
          -118.112136,
          34.157666
        ]
      },
      {
        zip: "91107",
        lat: 34.159251,
        lon: -118.086859,
        bbox: [
          -118.113219,
          34.12684,
          -118.065616,
          34.197121
        ]
      },
      {
        zip: "91108",
        lat: 34.122336,
        lon: -118.113567,
        bbox: [
          -118.141995,
          34.104976,
          -118.090231,
          34.13736
        ]
      },
      {
        zip: "91125",
        lat: 34.137644,
        lon: -118.124952,
        bbox: [
          -118.127996,
          34.132394,
          -118.12126,
          34.141827
        ]
      },
      {
        zip: "91201",
        lat: 34.170381,
        lon: -118.288962,
        bbox: [
          -118.307812,
          34.153203,
          -118.275792,
          34.190696
        ]
      },
      {
        zip: "91202",
        lat: 34.182251,
        lon: -118.267568,
        bbox: [
          -118.289523,
          34.154721,
          -118.246201,
          34.217976
        ]
      },
      {
        zip: "91203",
        lat: 34.152908,
        lon: -118.263517,
        bbox: [
          -118.276332,
          34.146259,
          -118.252652,
          34.159131
        ]
      },
      {
        zip: "91204",
        lat: 34.135557,
        lon: -118.26094,
        bbox: [
          -118.271762,
          34.118761,
          -118.251133,
          34.147994
        ]
      },
      {
        zip: "91205",
        lat: 34.136776,
        lon: -118.2434,
        bbox: [
          -118.254946,
          34.124013,
          -118.228764,
          34.148087
        ]
      },
      {
        zip: "91206",
        lat: 34.160738,
        lon: -118.213051,
        bbox: [
          -118.255142,
          34.145881,
          -118.181583,
          34.189086
        ]
      },
      {
        zip: "91207",
        lat: 34.168706,
        lon: -118.24476,
        bbox: [
          -118.257909,
          34.157601,
          -118.22966,
          34.180576
        ]
      },
      {
        zip: "91208",
        lat: 34.193259,
        lon: -118.238316,
        bbox: [
          -118.292761,
          34.158172,
          -118.207091,
          34.221766
        ]
      },
      {
        zip: "91210",
        lat: 34.144653,
        lon: -118.258061,
        bbox: [
          -118.261357,
          34.142546,
          -118.255039,
          34.146867
        ]
      },
      {
        zip: "91214",
        lat: 34.23755,
        lon: -118.24781,
        bbox: [
          -118.281961,
          34.209845,
          -118.22161,
          34.267203
        ]
      },
      {
        zip: "91302",
        lat: 34.122975,
        lon: -118.671911,
        bbox: [
          -118.718219,
          34.06006,
          -118.6062,
          34.17675
        ]
      },
      {
        zip: "91303",
        lat: 34.197822,
        lon: -118.601698,
        bbox: [
          -118.614688,
          34.186451,
          -118.587252,
          34.208309
        ]
      },
      {
        zip: "91304",
        lat: 34.224709,
        lon: -118.632496,
        bbox: [
          -118.672975,
          34.203933,
          -118.579781,
          34.257453
        ]
      },
      {
        zip: "91306",
        lat: 34.209212,
        lon: -118.575474,
        bbox: [
          -118.58852,
          34.185695,
          -118.562228,
          34.231844
        ]
      },
      {
        zip: "91307",
        lat: 34.201785,
        lon: -118.662228,
        bbox: [
          -118.715388,
          34.183756,
          -118.614034,
          34.224191
        ]
      },
      {
        zip: "91311",
        lat: 34.290113,
        lon: -118.607732,
        bbox: [
          -118.670593,
          34.224739,
          -118.540821,
          34.360692
        ]
      },
      {
        zip: "91316",
        lat: 34.158327,
        lon: -118.516585,
        bbox: [
          -118.537387,
          34.127995,
          -118.4977,
          34.186627
        ]
      },
      {
        zip: "91321",
        lat: 34.364775,
        lon: -118.492216,
        bbox: [
          -118.565371,
          34.327967,
          -118.411488,
          34.412762
        ]
      },
      {
        zip: "91324",
        lat: 34.23857,
        lon: -118.550147,
        bbox: [
          -118.571048,
          34.219529,
          -118.532336,
          34.259003
        ]
      },
      {
        zip: "91325",
        lat: 34.236336,
        lon: -118.517756,
        bbox: [
          -118.537102,
          34.208401,
          -118.501456,
          34.259444
        ]
      },
      {
        zip: "91326",
        lat: 34.280145,
        lon: -118.556437,
        bbox: [
          -118.59199,
          34.257259,
          -118.520704,
          34.303478
        ]
      },
      {
        zip: "91330",
        lat: 34.244522,
        lon: -118.526677,
        bbox: [
          -118.531719,
          34.235489,
          -118.523116,
          34.257339
        ]
      },
      {
        zip: "91331",
        lat: 34.256028,
        lon: -118.419397,
        bbox: [
          -118.450538,
          34.223781,
          -118.385863,
          34.288968
        ]
      },
      {
        zip: "91335",
        lat: 34.201056,
        lon: -118.540708,
        bbox: [
          -118.56229,
          34.180205,
          -118.518481,
          34.220985
        ]
      },
      {
        zip: "91340",
        lat: 34.28667,
        lon: -118.434817,
        bbox: [
          -118.455848,
          34.26699,
          -118.411297,
          34.306489
        ]
      },
      {
        zip: "91342",
        lat: 34.317795,
        lon: -118.392069,
        bbox: [
          -118.514173,
          34.260977,
          -118.27678,
          34.380285
        ]
      },
      {
        zip: "91343",
        lat: 34.238381,
        lon: -118.480755,
        bbox: [
          -118.502667,
          34.220124,
          -118.451878,
          34.257438
        ]
      },
      {
        zip: "91344",
        lat: 34.289906,
        lon: -118.504706,
        bbox: [
          -118.547095,
          34.253846,
          -118.467389,
          34.329488
        ]
      },
      {
        zip: "91345",
        lat: 34.265916,
        lon: -118.459484,
        bbox: [
          -118.472187,
          34.249572,
          -118.44202,
          34.291621
        ]
      },
      {
        zip: "91350",
        lat: 34.430315,
        lon: -118.502562,
        bbox: [
          -118.549069,
          34.386332,
          -118.434099,
          34.461778
        ]
      },
      {
        zip: "91351",
        lat: 34.432607,
        lon: -118.462909,
        bbox: [
          -118.51085,
          34.40315,
          -118.413522,
          34.474681
        ]
      },
      {
        zip: "91352",
        lat: 34.231839,
        lon: -118.366014,
        bbox: [
          -118.422619,
          34.198722,
          -118.285204,
          34.257207
        ]
      },
      {
        zip: "91354",
        lat: 34.460417,
        lon: -118.552829,
        bbox: [
          -118.576486,
          34.427783,
          -118.531407,
          34.503938
        ]
      },
      {
        zip: "91355",
        lat: 34.423767,
        lon: -118.584379,
        bbox: [
          -118.658614,
          34.378603,
          -118.538067,
          34.461148
        ]
      },
      {
        zip: "91356",
        lat: 34.154999,
        lon: -118.547559,
        bbox: [
          -118.568895,
          34.125821,
          -118.527221,
          34.184236
        ]
      },
      {
        zip: "91364",
        lat: 34.154803,
        lon: -118.594816,
        bbox: [
          -118.638483,
          34.130383,
          -118.561392,
          34.173325
        ]
      },
      {
        zip: "91367",
        lat: 34.177066,
        lon: -118.615231,
        bbox: [
          -118.668163,
          34.158817,
          -118.562201,
          34.190895
        ]
      },
      {
        zip: "91371",
        lat: 34.185015,
        lon: -118.576088,
        bbox: [
          -118.581207,
          34.182127,
          -118.570948,
          34.188384
        ]
      },
      {
        zip: "91381",
        lat: 34.375298,
        lon: -118.607443,
        bbox: [
          -118.691397,
          34.314531,
          -118.508341,
          34.443083
        ]
      },
      {
        zip: "91384",
        lat: 34.516034,
        lon: -118.672851,
        bbox: [
          -118.796664,
          34.4027,
          -118.525324,
          34.616566
        ]
      },
      {
        zip: "91387",
        lat: 34.39707,
        lon: -118.370673,
        bbox: [
          -118.472582,
          34.333518,
          -118.251212,
          34.467306
        ]
      },
      {
        zip: "91390",
        lat: 34.53156,
        lon: -118.406631,
        bbox: [
          -118.563366,
          34.38415,
          -118.2308,
          34.662865
        ]
      },
      {
        zip: "91401",
        lat: 34.178044,
        lon: -118.431886,
        bbox: [
          -118.450894,
          34.164855,
          -118.412684,
          34.193937
        ]
      },
      {
        zip: "91402",
        lat: 34.22409,
        lon: -118.444812,
        bbox: [
          -118.468737,
          34.207345,
          -118.420324,
          34.250619
        ]
      },
      {
        zip: "91403",
        lat: 34.147205,
        lon: -118.463082,
        bbox: [
          -118.487485,
          34.126192,
          -118.440873,
          34.167289
        ]
      },
      {
        zip: "91405",
        lat: 34.201549,
        lon: -118.448721,
        bbox: [
          -118.473244,
          34.189681,
          -118.422521,
          34.216449
        ]
      },
      {
        zip: "91406",
        lat: 34.19789,
        lon: -118.489909,
        bbox: [
          -118.518596,
          34.162959,
          -118.466185,
          34.221411
        ]
      },
      {
        zip: "91411",
        lat: 34.178517,
        lon: -118.45963,
        bbox: [
          -118.474024,
          34.164823,
          -118.448703,
          34.193918
        ]
      },
      {
        zip: "91423",
        lat: 34.149187,
        lon: -118.432379,
        bbox: [
          -118.45586,
          34.126725,
          -118.410769,
          34.166675
        ]
      },
      {
        zip: "91436",
        lat: 34.152153,
        lon: -118.490535,
        bbox: [
          -118.512932,
          34.127689,
          -118.469641,
          34.180103
        ]
      },
      {
        zip: "91501",
        lat: 34.194763,
        lon: -118.294313,
        bbox: [
          -118.315311,
          34.177145,
          -118.279981,
          34.214105
        ]
      },
      {
        zip: "91502",
        lat: 34.176837,
        lon: -118.30936,
        bbox: [
          -118.322926,
          34.164291,
          -118.296392,
          34.19031
        ]
      },
      {
        zip: "91504",
        lat: 34.213506,
        lon: -118.314803,
        bbox: [
          -118.349479,
          34.184912,
          -118.266801,
          34.234995
        ]
      },
      {
        zip: "91505",
        lat: 34.175887,
        lon: -118.346925,
        bbox: [
          -118.370313,
          34.142367,
          -118.3224,
          34.214138
        ]
      },
      {
        zip: "91506",
        lat: 34.17131,
        lon: -118.323827,
        bbox: [
          -118.338364,
          34.153513,
          -118.304506,
          34.189749
        ]
      },
      {
        zip: "91601",
        lat: 34.168271,
        lon: -118.372256,
        bbox: [
          -118.390168,
          34.157631,
          -118.351969,
          34.179428
        ]
      },
      {
        zip: "91602",
        lat: 34.150828,
        lon: -118.366257,
        bbox: [
          -118.388446,
          34.141478,
          -118.345095,
          34.15864
        ]
      },
      {
        zip: "91604",
        lat: 34.139868,
        lon: -118.394273,
        bbox: [
          -118.422502,
          34.122436,
          -118.360915,
          34.156636
        ]
      },
      {
        zip: "91605",
        lat: 34.206966,
        lon: -118.400657,
        bbox: [
          -118.427189,
          34.192979,
          -118.361049,
          34.222518
        ]
      },
      {
        zip: "91606",
        lat: 34.186523,
        lon: -118.388607,
        bbox: [
          -118.42206,
          34.17761,
          -118.358803,
          34.193974
        ]
      },
      {
        zip: "91607",
        lat: 34.166346,
        lon: -118.399864,
        bbox: [
          -118.414181,
          34.150365,
          -118.387729,
          34.179408
        ]
      },
      {
        zip: "91608",
        lat: 34.13836,
        lon: -118.352797,
        bbox: [
          -118.362818,
          34.130939,
          -118.34323,
          34.143442
        ]
      },
      {
        zip: "91706",
        lat: 34.096216,
        lon: -117.968619,
        bbox: [
          -118.008071,
          34.05488,
          -117.9253,
          34.134107
        ]
      },
      {
        zip: "91709",
        lat: 33.950959,
        lon: -117.725453,
        bbox: [
          -117.802539,
          33.871067,
          -117.654296,
          34.024815
        ]
      },
      {
        zip: "91710",
        lat: 34.005097,
        lon: -117.682524,
        bbox: [
          -117.746005,
          33.967592,
          -117.599802,
          34.04836
        ]
      },
      {
        zip: "91711",
        lat: 34.128372,
        lon: -117.715256,
        bbox: [
          -117.750769,
          34.079477,
          -117.677706,
          34.170442
        ]
      },
      {
        zip: "91722",
        lat: 34.097291,
        lon: -117.906186,
        bbox: [
          -117.942028,
          34.079115,
          -117.872619,
          34.114059
        ]
      },
      {
        zip: "91723",
        lat: 34.08496,
        lon: -117.886558,
        bbox: [
          -117.90331,
          34.073451,
          -117.872387,
          34.099359
        ]
      },
      {
        zip: "91724",
        lat: 34.080503,
        lon: -117.855092,
        bbox: [
          -117.872668,
          34.051702,
          -117.826084,
          34.106682
        ]
      },
      {
        zip: "91731",
        lat: 34.079155,
        lon: -118.04049,
        bbox: [
          -118.07293,
          34.062784,
          -118.019188,
          34.098739
        ]
      },
      {
        zip: "91732",
        lat: 34.072407,
        lon: -118.014524,
        bbox: [
          -118.030582,
          34.041551,
          -117.997465,
          34.100946
        ]
      },
      {
        zip: "91733",
        lat: 34.045457,
        lon: -118.053083,
        bbox: [
          -118.085787,
          34.01687,
          -118.021071,
          34.071266
        ]
      },
      {
        zip: "91744",
        lat: 34.029122,
        lon: -117.937346,
        bbox: [
          -117.979309,
          34.003567,
          -117.886457,
          34.053154
        ]
      },
      {
        zip: "91745",
        lat: 33.99925,
        lon: -117.972252,
        bbox: [
          -118.015974,
          33.972621,
          -117.93063,
          34.031821
        ]
      },
      {
        zip: "91746",
        lat: 34.04391,
        lon: -117.987809,
        bbox: [
          -118.028091,
          34.019197,
          -117.957196,
          34.066029
        ]
      },
      {
        zip: "91748",
        lat: 33.976908,
        lon: -117.899218,
        bbox: [
          -117.950089,
          33.945731,
          -117.858455,
          34.015211
        ]
      },
      {
        zip: "91750",
        lat: 34.149166,
        lon: -117.766522,
        bbox: [
          -117.801436,
          34.086166,
          -117.724514,
          34.22237
        ]
      },
      {
        zip: "91754",
        lat: 34.050998,
        lon: -118.144499,
        bbox: [
          -118.169278,
          34.033451,
          -118.121938,
          34.069779
        ]
      },
      {
        zip: "91755",
        lat: 34.048334,
        lon: -118.114937,
        bbox: [
          -118.130152,
          34.026994,
          -118.093123,
          34.07166
        ]
      },
      {
        zip: "91759",
        lat: 34.254073,
        lon: -117.69194,
        bbox: [
          -117.775076,
          34.158041,
          -117.593753,
          34.339025
        ]
      },
      {
        zip: "91763",
        lat: 34.07206,
        lon: -117.698288,
        bbox: [
          -117.720698,
          34.046672,
          -117.680815,
          34.096744
        ]
      },
      {
        zip: "91765",
        lat: 33.987268,
        lon: -117.814741,
        bbox: [
          -117.868802,
          33.945915,
          -117.767046,
          34.042687
        ]
      },
      {
        zip: "91766",
        lat: 34.041932,
        lon: -117.75702,
        bbox: [
          -117.801921,
          34.018554,
          -117.706727,
          34.059736
        ]
      },
      {
        zip: "91767",
        lat: 34.081426,
        lon: -117.738684,
        bbox: [
          -117.758804,
          34.058655,
          -117.71117,
          34.1126
        ]
      },
      {
        zip: "91768",
        lat: 34.063585,
        lon: -117.789385,
        bbox: [
          -117.835864,
          34.029426,
          -117.750183,
          34.095698
        ]
      },
      {
        zip: "91770",
        lat: 34.063915,
        lon: -118.08359,
        bbox: [
          -118.108256,
          34.029609,
          -118.055774,
          34.095017
        ]
      },
      {
        zip: "91773",
        lat: 34.107214,
        lon: -117.809282,
        bbox: [
          -117.854059,
          34.063655,
          -117.772254,
          34.16518
        ]
      },
      {
        zip: "91775",
        lat: 34.114515,
        lon: -118.089488,
        bbox: [
          -118.121095,
          34.101707,
          -118.06729,
          34.130742
        ]
      },
      {
        zip: "91776",
        lat: 34.089843,
        lon: -118.095173,
        bbox: [
          -118.119788,
          34.071994,
          -118.072367,
          34.104885
        ]
      },
      {
        zip: "91780",
        lat: 34.101509,
        lon: -118.055859,
        bbox: [
          -118.077446,
          34.085103,
          -118.024406,
          34.120996
        ]
      },
      {
        zip: "91784",
        lat: 34.141041,
        lon: -117.658371,
        bbox: [
          -117.693563,
          34.120958,
          -117.620054,
          34.167377
        ]
      },
      {
        zip: "91786",
        lat: 34.10525,
        lon: -117.66207,
        bbox: [
          -117.704356,
          34.087012,
          -117.623451,
          34.121641
        ]
      },
      {
        zip: "91789",
        lat: 34.018598,
        lon: -117.85409,
        bbox: [
          -117.895578,
          33.959078,
          -117.813768,
          34.062406
        ]
      },
      {
        zip: "91790",
        lat: 34.067229,
        lon: -117.937861,
        bbox: [
          -117.967144,
          34.047394,
          -117.916516,
          34.092493
        ]
      },
      {
        zip: "91791",
        lat: 34.06129,
        lon: -117.894198,
        bbox: [
          -117.92535,
          34.039359,
          -117.857897,
          34.08891
        ]
      },
      {
        zip: "91792",
        lat: 34.025887,
        lon: -117.899939,
        bbox: [
          -117.926636,
          34.001855,
          -117.86788,
          34.047332
        ]
      },
      {
        zip: "91801",
        lat: 34.090924,
        lon: -118.127761,
        bbox: [
          -118.16066,
          34.069767,
          -118.108181,
          34.111146
        ]
      },
      {
        zip: "91803",
        lat: 34.074878,
        lon: -118.146243,
        bbox: [
          -118.165293,
          34.059921,
          -118.122915,
          34.092227
        ]
      },
      {
        zip: "93063",
        lat: 34.309171,
        lon: -118.690418,
        bbox: [
          -118.770838,
          34.241484,
          -118.632533,
          34.376471
        ]
      }
    ]
  },
  {
    id: "ca-orange-county",
    name: "Orange County",
    market: "Orange County",
    status: "Live",
    coverage: "Strong coverage",
    refresh: "Daily",
    bbox: [
      -118.206592,
      33.2849,
      -117.354201,
      33.996728
    ],
    territories: [
      {
        id: "ca-orange-county--anaheim",
        name: "Anaheim",
        zips: [
          "90620",
          "92805",
          "92806",
          "92808",
          "92865",
          "92870",
          "92880",
          "92886",
          "92887"
        ],
        bbox: [
          -118.044849,
          33.781617,
          -117.647126,
          33.886466
        ]
      },
      {
        id: "ca-orange-county--irvine",
        name: "Irvine",
        zips: [
          "92602",
          "92603",
          "92604",
          "92606",
          "92612",
          "92614",
          "92618",
          "92620",
          "92676",
          "92782"
        ],
        bbox: [
          -117.884013,
          33.585675,
          -117.66276,
          33.787573
        ]
      },
      {
        id: "ca-orange-county--santa-ana",
        name: "Santa Ana",
        zips: [
          "92701",
          "92703",
          "92704",
          "92706",
          "92707",
          "92780",
          "92868"
        ],
        bbox: [
          -117.95304,
          33.684573,
          -117.821162,
          33.791378
        ]
      },
      {
        id: "ca-orange-county--costa-mesa",
        name: "Costa Mesa",
        zips: [
          "92626",
          "92627",
          "92663"
        ],
        bbox: [
          -117.96197,
          33.619017,
          -117.856752,
          33.708244
        ]
      },
      {
        id: "ca-orange-county--huntington-beach",
        name: "Huntington Beach",
        zips: [
          "90740",
          "90742",
          "90743",
          "92646",
          "92647",
          "92648",
          "92649",
          "92655"
        ],
        bbox: [
          -118.094004,
          33.619191,
          -117.929065,
          33.766349
        ]
      },
      {
        id: "ca-orange-county--newport-beach",
        name: "Newport Beach",
        zips: [
          "92617",
          "92625",
          "92657",
          "92660",
          "92661",
          "92662",
          "92697"
        ],
        bbox: [
          -117.971619,
          33.55538,
          -117.769977,
          33.680367
        ]
      },
      {
        id: "ca-orange-county--fullerton",
        name: "Fullerton",
        zips: [
          "90621",
          "90631",
          "90638",
          "92801",
          "92821",
          "92831",
          "92832",
          "92833",
          "92835"
        ],
        bbox: [
          -117.995128,
          33.848545,
          -117.85414,
          33.930248
        ]
      },
      {
        id: "ca-orange-county--garden-grove",
        name: "Garden Grove",
        zips: [
          "90630",
          "90680",
          "90720",
          "92683",
          "92708",
          "92802",
          "92804",
          "92840",
          "92841",
          "92843",
          "92844",
          "92845"
        ],
        bbox: [
          -118.054671,
          33.726626,
          -117.882396,
          33.811547
        ]
      },
      {
        id: "ca-orange-county--orange",
        name: "Orange",
        zips: [
          "92705",
          "92807",
          "92861",
          "92866",
          "92867",
          "92869"
        ],
        bbox: [
          -117.918731,
          33.761491,
          -117.715779,
          33.853474
        ]
      },
      {
        id: "ca-orange-county--mission-viejo",
        name: "Mission Viejo",
        zips: [
          "92610",
          "92630",
          "92691",
          "92692",
          "92694"
        ],
        bbox: [
          -117.701979,
          33.522716,
          -117.613514,
          33.683914
        ]
      },
      {
        id: "ca-orange-county--laguna-niguel",
        name: "Laguna Niguel",
        zips: [
          "92677"
        ],
        bbox: [
          -117.745588,
          33.480343,
          -117.667117,
          33.578263
        ]
      },
      {
        id: "ca-orange-county--aliso-viejo",
        name: "Aliso Viejo",
        zips: [
          "92637",
          "92651",
          "92653",
          "92656"
        ],
        bbox: [
          -117.761678,
          33.539023,
          -117.696329,
          33.614058
        ]
      },
      {
        id: "ca-orange-county--dana-point",
        name: "Dana Point",
        zips: [
          "92624",
          "92629",
          "92672",
          "92673",
          "92675"
        ],
        bbox: [
          -117.739354,
          33.435648,
          -117.637509,
          33.50287
        ]
      },
      {
        id: "ca-orange-county--rancho-santa-margarita",
        name: "Rancho Santa Margarita",
        zips: [
          "92678",
          "92679",
          "92688"
        ],
        bbox: [
          -117.644285,
          33.579333,
          -117.545191,
          33.676546
        ]
      }
    ],
    zipPoints: [
      {
        zip: "90620",
        lat: 33.846147,
        lon: -118.011781,
        bbox: [
          -118.03736,
          33.80983,
          -117.97833,
          33.873431
        ]
      },
      {
        zip: "90621",
        lat: 33.873945,
        lon: -117.993484,
        bbox: [
          -118.011474,
          33.855887,
          -117.976239,
          33.895604
        ]
      },
      {
        zip: "90630",
        lat: 33.81814,
        lon: -118.038144,
        bbox: [
          -118.06544,
          33.791998,
          -118.01068,
          33.846199
        ]
      },
      {
        zip: "90631",
        lat: 33.942661,
        lon: -117.95126,
        bbox: [
          -117.992997,
          33.906404,
          -117.916392,
          33.976457
        ]
      },
      {
        zip: "90638",
        lat: 33.902366,
        lon: -118.009091,
        bbox: [
          -118.037973,
          33.873322,
          -117.976555,
          33.928268
        ]
      },
      {
        zip: "90680",
        lat: 33.80114,
        lon: -117.995327,
        bbox: [
          -118.018188,
          33.77373,
          -117.979146,
          33.815699
        ]
      },
      {
        zip: "90720",
        lat: 33.795726,
        lon: -118.063428,
        bbox: [
          -118.093029,
          33.774798,
          -118.032505,
          33.819681
        ]
      },
      {
        zip: "90740",
        lat: 33.753681,
        lon: -118.07299,
        bbox: [
          -118.117803,
          33.725495,
          -118.04168,
          33.78757
        ]
      },
      {
        zip: "90742",
        lat: 33.717168,
        lon: -118.074839,
        bbox: [
          -118.087323,
          33.710736,
          -118.060213,
          33.72463
        ]
      },
      {
        zip: "90743",
        lat: 33.727808,
        lon: -118.089693,
        bbox: [
          -118.100815,
          33.722283,
          -118.0778,
          33.735205
        ]
      },
      {
        zip: "92602",
        lat: 33.726496,
        lon: -117.728714,
        bbox: [
          -117.794878,
          33.685236,
          -117.660722,
          33.773649
        ]
      },
      {
        zip: "92603",
        lat: 33.629259,
        lon: -117.79408,
        bbox: [
          -117.84211,
          33.599599,
          -117.756962,
          33.657588
        ]
      },
      {
        zip: "92604",
        lat: 33.687911,
        lon: -117.788894,
        bbox: [
          -117.811597,
          33.669673,
          -117.76827,
          33.710274
        ]
      },
      {
        zip: "92606",
        lat: 33.698488,
        lon: -117.812338,
        bbox: [
          -117.848728,
          33.680973,
          -117.782228,
          33.721771
        ]
      },
      {
        zip: "92610",
        lat: 33.683363,
        lon: -117.65408,
        bbox: [
          -117.678282,
          33.662705,
          -117.626517,
          33.705205
        ]
      },
      {
        zip: "92612",
        lat: 33.659835,
        lon: -117.824564,
        bbox: [
          -117.864905,
          33.632561,
          -117.778042,
          33.682685
        ]
      },
      {
        zip: "92614",
        lat: 33.681712,
        lon: -117.833139,
        bbox: [
          -117.871956,
          33.663279,
          -117.788583,
          33.704699
        ]
      },
      {
        zip: "92617",
        lat: 33.641973,
        lon: -117.841046,
        bbox: [
          -117.861211,
          33.63119,
          -117.82169,
          33.654797
        ]
      },
      {
        zip: "92618",
        lat: 33.667307,
        lon: -117.73358,
        bbox: [
          -117.794998,
          33.618987,
          -117.677852,
          33.717111
        ]
      },
      {
        zip: "92620",
        lat: 33.706601,
        lon: -117.756948,
        bbox: [
          -117.782228,
          33.677953,
          -117.730458,
          33.732284
        ]
      },
      {
        zip: "92624",
        lat: 33.456629,
        lon: -117.666395,
        bbox: [
          -117.6873,
          33.437213,
          -117.645039,
          33.49181
        ]
      },
      {
        zip: "92625",
        lat: 33.601058,
        lon: -117.866184,
        bbox: [
          -117.890907,
          33.583769,
          -117.841166,
          33.616017
        ]
      },
      {
        zip: "92626",
        lat: 33.678942,
        lon: -117.90842,
        bbox: [
          -117.94674,
          33.65618,
          -117.864309,
          33.70195
        ]
      },
      {
        zip: "92627",
        lat: 33.647857,
        lon: -117.920504,
        bbox: [
          -117.953675,
          33.625171,
          -117.883083,
          33.670735
        ]
      },
      {
        zip: "92629",
        lat: 33.474805,
        lon: -117.705586,
        bbox: [
          -117.735629,
          33.452834,
          -117.678563,
          33.498234
        ]
      },
      {
        zip: "92630",
        lat: 33.647074,
        lon: -117.684291,
        bbox: [
          -117.720888,
          33.606812,
          -117.625252,
          33.685236
        ]
      },
      {
        zip: "92637",
        lat: 33.607988,
        lon: -117.727935,
        bbox: [
          -117.758039,
          33.59321,
          -117.7015,
          33.621156
        ]
      },
      {
        zip: "92646",
        lat: 33.664293,
        lon: -117.967383,
        bbox: [
          -117.98893,
          33.625511,
          -117.939512,
          33.70121
        ]
      },
      {
        zip: "92647",
        lat: 33.723953,
        lon: -118.006848,
        bbox: [
          -118.041926,
          33.69658,
          -117.97178,
          33.7562
        ]
      },
      {
        zip: "92648",
        lat: 33.677915,
        lon: -118.011676,
        bbox: [
          -118.060127,
          33.631699,
          -117.970607,
          33.70834
        ]
      },
      {
        zip: "92649",
        lat: 33.719514,
        lon: -118.045397,
        bbox: [
          -118.082788,
          33.699282,
          -118.022413,
          33.7444
        ]
      },
      {
        zip: "92651",
        lat: 33.560779,
        lon: -117.774585,
        bbox: [
          -117.836738,
          33.479596,
          -117.725625,
          33.626664
        ]
      },
      {
        zip: "92653",
        lat: 33.592709,
        lon: -117.699885,
        bbox: [
          -117.74626,
          33.55694,
          -117.67322,
          33.63105
        ]
      },
      {
        zip: "92655",
        lat: 33.746029,
        lon: -117.987602,
        bbox: [
          -117.99837,
          33.733847,
          -117.97554,
          33.752224
        ]
      },
      {
        zip: "92656",
        lat: 33.575201,
        lon: -117.730352,
        bbox: [
          -117.757171,
          33.537897,
          -117.70001,
          33.608883
        ]
      },
      {
        zip: "92657",
        lat: 33.594375,
        lon: -117.832068,
        bbox: [
          -117.869241,
          33.564,
          -117.796922,
          33.63119
        ]
      },
      {
        zip: "92660",
        lat: 33.633791,
        lon: -117.875051,
        bbox: [
          -117.909447,
          33.604149,
          -117.835954,
          33.671747
        ]
      },
      {
        zip: "92661",
        lat: 33.5998,
        lon: -117.901595,
        bbox: [
          -117.929442,
          33.587309,
          -117.877237,
          33.608521
        ]
      },
      {
        zip: "92662",
        lat: 33.605505,
        lon: -117.892186,
        bbox: [
          -117.90269,
          33.600422,
          -117.88219,
          33.609207
        ]
      },
      {
        zip: "92663",
        lat: 33.622118,
        lon: -117.932419,
        bbox: [
          -117.960457,
          33.601759,
          -117.90269,
          33.647824
        ]
      },
      {
        zip: "92672",
        lat: 33.383199,
        lon: -117.542265,
        bbox: [
          -117.65979,
          33.256852,
          -117.424921,
          33.45903
        ]
      },
      {
        zip: "92673",
        lat: 33.466068,
        lon: -117.612046,
        bbox: [
          -117.666447,
          33.43898,
          -117.571181,
          33.49461
        ]
      },
      {
        zip: "92675",
        lat: 33.499774,
        lon: -117.653704,
        bbox: [
          -117.686633,
          33.466579,
          -117.61478,
          33.54728
        ]
      },
      {
        zip: "92676",
        lat: 33.753078,
        lon: -117.635316,
        bbox: [
          -117.76149,
          33.67385,
          -117.53377,
          33.85132
        ]
      },
      {
        zip: "92677",
        lat: 33.527805,
        lon: -117.705229,
        bbox: [
          -117.74714,
          33.487096,
          -117.671514,
          33.58024
        ]
      },
      {
        zip: "92678",
        lat: 33.646315,
        lon: -117.506582,
        bbox: [
          -117.603521,
          33.587929,
          -117.428701,
          33.685986
        ]
      },
      {
        zip: "92679",
        lat: 33.652685,
        lon: -117.560646,
        bbox: [
          -117.641033,
          33.557187,
          -117.448161,
          33.71752
        ]
      },
      {
        zip: "92683",
        lat: 33.752428,
        lon: -117.99387,
        bbox: [
          -118.043037,
          33.719843,
          -117.944622,
          33.774098
        ]
      },
      {
        zip: "92688",
        lat: 33.617329,
        lon: -117.611313,
        bbox: [
          -117.639435,
          33.561205,
          -117.57645,
          33.669842
        ]
      },
      {
        zip: "92691",
        lat: 33.610515,
        lon: -117.666274,
        bbox: [
          -117.695878,
          33.547159,
          -117.641739,
          33.660801
        ]
      },
      {
        zip: "92692",
        lat: 33.609484,
        lon: -117.643942,
        bbox: [
          -117.673552,
          33.533833,
          -117.619615,
          33.672797
        ]
      },
      {
        zip: "92694",
        lat: 33.514854,
        lon: -117.58052,
        bbox: [
          -117.659017,
          33.451388,
          -117.503181,
          33.587098
        ]
      },
      {
        zip: "92697",
        lat: 33.65059,
        lon: -117.850855,
        bbox: [
          -117.86163,
          33.64647,
          -117.844608,
          33.655587
        ]
      },
      {
        zip: "92701",
        lat: 33.748622,
        lon: -117.858714,
        bbox: [
          -117.87651,
          33.733524,
          -117.8342,
          33.767223
        ]
      },
      {
        zip: "92703",
        lat: 33.74852,
        lon: -117.906162,
        bbox: [
          -117.942411,
          33.734463,
          -117.8754,
          33.763469
        ]
      },
      {
        zip: "92704",
        lat: 33.720352,
        lon: -117.908055,
        bbox: [
          -117.943945,
          33.69412,
          -117.88426,
          33.74529
        ]
      },
      {
        zip: "92705",
        lat: 33.754941,
        lon: -117.814939,
        bbox: [
          -117.874461,
          33.698575,
          -117.75847,
          33.78805
        ]
      },
      {
        zip: "92706",
        lat: 33.766002,
        lon: -117.881693,
        bbox: [
          -117.907252,
          33.752463,
          -117.855869,
          33.783851
        ]
      },
      {
        zip: "92707",
        lat: 33.710003,
        lon: -117.870454,
        bbox: [
          -117.88564,
          33.662802,
          -117.850563,
          33.735076
        ]
      },
      {
        zip: "92708",
        lat: 33.71046,
        lon: -117.951315,
        bbox: [
          -117.98054,
          33.686782,
          -117.915191,
          33.733508
        ]
      },
      {
        zip: "92780",
        lat: 33.736808,
        lon: -117.819678,
        bbox: [
          -117.84465,
          33.706538,
          -117.79761,
          33.773067
        ]
      },
      {
        zip: "92782",
        lat: 33.728375,
        lon: -117.797474,
        bbox: [
          -117.836607,
          33.693466,
          -117.75851,
          33.78229
        ]
      },
      {
        zip: "92801",
        lat: 33.844393,
        lon: -117.951802,
        bbox: [
          -118.007759,
          33.828862,
          -117.905688,
          33.866326
        ]
      },
      {
        zip: "92802",
        lat: 33.808314,
        lon: -117.923689,
        bbox: [
          -117.943059,
          33.788848,
          -117.892435,
          33.832475
        ]
      },
      {
        zip: "92804",
        lat: 33.81801,
        lon: -117.975193,
        bbox: [
          -118.017348,
          33.788386,
          -117.941412,
          33.832551
        ]
      },
      {
        zip: "92805",
        lat: 33.830053,
        lon: -117.905683,
        bbox: [
          -117.931968,
          33.796125,
          -117.889184,
          33.856384
        ]
      },
      {
        zip: "92806",
        lat: 33.838783,
        lon: -117.87056,
        bbox: [
          -117.895919,
          33.79305,
          -117.831246,
          33.868665
        ]
      },
      {
        zip: "92807",
        lat: 33.849994,
        lon: -117.789462,
        bbox: [
          -117.843018,
          33.825781,
          -117.732363,
          33.876386
        ]
      },
      {
        zip: "92808",
        lat: 33.856247,
        lon: -117.740232,
        bbox: [
          -117.773858,
          33.828624,
          -117.710512,
          33.871455
        ]
      },
      {
        zip: "92821",
        lat: 33.929989,
        lon: -117.869824,
        bbox: [
          -117.928705,
          33.905954,
          -117.781881,
          33.947636
        ]
      },
      {
        zip: "92831",
        lat: 33.87951,
        lon: -117.896035,
        bbox: [
          -117.92068,
          33.854213,
          -117.86544,
          33.89957
        ]
      },
      {
        zip: "92832",
        lat: 33.868772,
        lon: -117.929093,
        bbox: [
          -117.94776,
          33.85418,
          -117.91127,
          33.88663
        ]
      },
      {
        zip: "92833",
        lat: 33.880514,
        lon: -117.96113,
        bbox: [
          -117.985405,
          33.853709,
          -117.94028,
          33.90844
        ]
      },
      {
        zip: "92835",
        lat: 33.901713,
        lon: -117.915352,
        bbox: [
          -117.948063,
          33.880456,
          -117.863863,
          33.924613
        ]
      },
      {
        zip: "92840",
        lat: 33.785838,
        lon: -117.93202,
        bbox: [
          -117.958867,
          33.774124,
          -117.89704,
          33.803135
        ]
      },
      {
        zip: "92841",
        lat: 33.786833,
        lon: -117.98204,
        bbox: [
          -118.020576,
          33.772003,
          -117.958414,
          33.803039
        ]
      },
      {
        zip: "92843",
        lat: 33.763963,
        lon: -117.931538,
        bbox: [
          -117.956258,
          33.732483,
          -117.894277,
          33.775929
        ]
      },
      {
        zip: "92844",
        lat: 33.765599,
        lon: -117.969506,
        bbox: [
          -117.99268,
          33.744977,
          -117.954893,
          33.77415
        ]
      },
      {
        zip: "92845",
        lat: 33.782907,
        lon: -118.026373,
        bbox: [
          -118.042942,
          33.77403,
          -118.007385,
          33.792121
        ]
      },
      {
        zip: "92861",
        lat: 33.81806,
        lon: -117.810222,
        bbox: [
          -117.827163,
          33.80226,
          -117.793585,
          33.831939
        ]
      },
      {
        zip: "92865",
        lat: 33.828855,
        lon: -117.849245,
        bbox: [
          -117.870513,
          33.812477,
          -117.830731,
          33.84713
        ]
      },
      {
        zip: "92866",
        lat: 33.784537,
        lon: -117.844791,
        bbox: [
          -117.857467,
          33.773249,
          -117.831133,
          33.795128
        ]
      },
      {
        zip: "92867",
        lat: 33.81442,
        lon: -117.796173,
        bbox: [
          -117.877289,
          33.787815,
          -117.719521,
          33.84284
        ]
      },
      {
        zip: "92868",
        lat: 33.787967,
        lon: -117.876343,
        bbox: [
          -117.906293,
          33.773627,
          -117.856339,
          33.802407
        ]
      },
      {
        zip: "92869",
        lat: 33.79477,
        lon: -117.762165,
        bbox: [
          -117.831235,
          33.772444,
          -117.680907,
          33.822924
        ]
      },
      {
        zip: "92870",
        lat: 33.88087,
        lon: -117.85523,
        bbox: [
          -117.884977,
          33.853613,
          -117.81626,
          33.910146
        ]
      },
      {
        zip: "92880",
        lat: 33.920989,
        lon: -117.610458,
        bbox: [
          -117.67628,
          33.857499,
          -117.558191,
          33.98842
        ]
      },
      {
        zip: "92886",
        lat: 33.8951,
        lon: -117.801731,
        bbox: [
          -117.845824,
          33.86235,
          -117.738701,
          33.921337
        ]
      },
      {
        zip: "92887",
        lat: 33.887223,
        lon: -117.733924,
        bbox: [
          -117.78563,
          33.864424,
          -117.671608,
          33.91726
        ]
      }
    ]
  },
  {
    id: "ca-san-diego-county",
    name: "San Diego County",
    market: "San Diego",
    status: "Live",
    coverage: "Strong coverage",
    refresh: "Daily",
    bbox: [
      -117.733497,
      32.451438,
      -115.958464,
      33.583449
    ],
    territories: [
      {
        id: "ca-san-diego-county--san-diego",
        name: "San Diego",
        zips: [
          "91906",
          "91932",
          "91963",
          "92014",
          "92037",
          "92040",
          "92065",
          "92092",
          "92093",
          "92101",
          "92102",
          "92103",
          "92104",
          "92105",
          "92106",
          "92107",
          "92108",
          "92109",
          "92110",
          "92111",
          "92116",
          "92117",
          "92121",
          "92122",
          "92123",
          "92124",
          "92126",
          "92127",
          "92128",
          "92129",
          "92130",
          "92132",
          "92134",
          "92135",
          "92140",
          "92145",
          "92147",
          "92155",
          "92161",
          "92173",
          "92182"
        ],
        bbox: [
          -117.341197,
          32.488435,
          -116.486681,
          33.160537
        ]
      },
      {
        id: "ca-san-diego-county--chula-vista",
        name: "Chula Vista",
        zips: [
          "91902",
          "91911",
          "91913",
          "91914",
          "91915",
          "92154"
        ],
        bbox: [
          -117.139506,
          32.5694,
          -116.912027,
          32.694221
        ]
      },
      {
        id: "ca-san-diego-county--oceanside",
        name: "Oceanside",
        zips: [
          "92003",
          "92028",
          "92054",
          "92056",
          "92057",
          "92058"
        ],
        bbox: [
          -117.416762,
          33.141334,
          -117.150398,
          33.311747
        ]
      },
      {
        id: "ca-san-diego-county--carlsbad",
        name: "Carlsbad",
        zips: [
          "92008",
          "92009",
          "92010",
          "92011"
        ],
        bbox: [
          -117.371221,
          33.050755,
          -117.204402,
          33.192332
        ]
      },
      {
        id: "ca-san-diego-county--encinitas",
        name: "Encinitas",
        zips: [
          "92007",
          "92024",
          "92067",
          "92075",
          "92091"
        ],
        bbox: [
          -117.321345,
          32.992567,
          -117.186376,
          33.094783
        ]
      },
      {
        id: "ca-san-diego-county--la-mesa",
        name: "La Mesa",
        zips: [
          "91941",
          "91942",
          "91945",
          "92115",
          "92119",
          "92120"
        ],
        bbox: [
          -117.059315,
          32.738916,
          -116.976098,
          32.80031
        ]
      },
      {
        id: "ca-san-diego-county--national-city",
        name: "National City",
        zips: [
          "91910",
          "91950",
          "92113",
          "92114",
          "92118",
          "92136",
          "92139"
        ],
        bbox: [
          -117.149283,
          32.59504,
          -117.041872,
          32.70057
        ]
      },
      {
        id: "ca-san-diego-county--el-cajon",
        name: "El Cajon",
        zips: [
          "92019",
          "92020",
          "92021"
        ],
        bbox: [
          -117.020438,
          32.762431,
          -116.886502,
          32.836043
        ]
      },
      {
        id: "ca-san-diego-county--santee",
        name: "Santee",
        zips: [
          "92064",
          "92071",
          "92131"
        ],
        bbox: [
          -117.046449,
          32.808605,
          -116.929945,
          32.910392
        ]
      },
      {
        id: "ca-san-diego-county--spring-valley",
        name: "Spring Valley",
        zips: [
          "91977",
          "91978"
        ],
        bbox: [
          -117.024828,
          32.70023,
          -116.934351,
          32.758897
        ]
      },
      {
        id: "ca-san-diego-county--escondido",
        name: "Escondido",
        zips: [
          "92025",
          "92026",
          "92027",
          "92082"
        ],
        bbox: [
          -117.158283,
          33.044853,
          -116.981686,
          33.22396
        ]
      },
      {
        id: "ca-san-diego-county--san-marcos",
        name: "San Marcos",
        zips: [
          "92029",
          "92069",
          "92078",
          "92096"
        ],
        bbox: [
          -117.239439,
          33.071801,
          -117.10059,
          33.196902
        ]
      },
      {
        id: "ca-san-diego-county--vista",
        name: "Vista",
        zips: [
          "92081",
          "92083",
          "92084"
        ],
        bbox: [
          -117.295933,
          33.122626,
          -117.184574,
          33.247062
        ]
      }
    ],
    zipPoints: [
      {
        zip: "91902",
        lat: 32.674812,
        lon: -117.004755,
        bbox: [
          -117.068301,
          32.646737,
          -116.953826,
          32.70928
        ]
      },
      {
        zip: "91906",
        lat: 32.662331,
        lon: -116.472533,
        bbox: [
          -116.605923,
          32.583919,
          -116.341002,
          32.777808
        ]
      },
      {
        zip: "91910",
        lat: 32.636537,
        lon: -117.062978,
        bbox: [
          -117.121418,
          32.607534,
          -116.990459,
          32.659079
        ]
      },
      {
        zip: "91911",
        lat: 32.606851,
        lon: -117.04989,
        bbox: [
          -117.105895,
          32.586742,
          -116.965413,
          32.629002
        ]
      },
      {
        zip: "91913",
        lat: 32.621735,
        lon: -116.986083,
        bbox: [
          -117.016251,
          32.587721,
          -116.96391,
          32.665472
        ]
      },
      {
        zip: "91914",
        lat: 32.666039,
        lon: -116.95424,
        bbox: [
          -116.997258,
          32.643161,
          -116.927715,
          32.685613
        ]
      },
      {
        zip: "91915",
        lat: 32.622627,
        lon: -116.950095,
        bbox: [
          -116.971471,
          32.590057,
          -116.926515,
          32.653033
        ]
      },
      {
        zip: "91932",
        lat: 32.567818,
        lon: -117.11946,
        bbox: [
          -117.135263,
          32.534189,
          -117.099574,
          32.591351
        ]
      },
      {
        zip: "91941",
        lat: 32.759658,
        lon: -116.992484,
        bbox: [
          -117.05127,
          32.739284,
          -116.944869,
          32.779856
        ]
      },
      {
        zip: "91942",
        lat: 32.777268,
        lon: -117.021343,
        bbox: [
          -117.053482,
          32.754132,
          -116.98442,
          32.796076
        ]
      },
      {
        zip: "91945",
        lat: 32.733147,
        lon: -117.034068,
        bbox: [
          -117.065746,
          32.715082,
          -117.010391,
          32.753434
        ]
      },
      {
        zip: "91950",
        lat: 32.66952,
        lon: -117.093191,
        bbox: [
          -117.125398,
          32.64538,
          -117.055267,
          32.693292
        ]
      },
      {
        zip: "91963",
        lat: 32.64795,
        lon: -116.596356,
        bbox: [
          -116.680301,
          32.579317,
          -116.499073,
          32.735897
        ]
      },
      {
        zip: "91977",
        lat: 32.723885,
        lon: -116.996336,
        bbox: [
          -117.025233,
          32.686359,
          -116.962476,
          32.758867
        ]
      },
      {
        zip: "91978",
        lat: 32.712111,
        lon: -116.941099,
        bbox: [
          -116.979987,
          32.684232,
          -116.89709,
          32.745844
        ]
      },
      {
        zip: "92003",
        lat: 33.287022,
        lon: -117.199747,
        bbox: [
          -117.262255,
          33.25616,
          -117.149705,
          33.323426
        ]
      },
      {
        zip: "92007",
        lat: 33.021896,
        lon: -117.274722,
        bbox: [
          -117.292284,
          33.001334,
          -117.25565,
          33.036295
        ]
      },
      {
        zip: "92008",
        lat: 33.143631,
        lon: -117.318408,
        bbox: [
          -117.360354,
          33.086974,
          -117.266764,
          33.182024
        ]
      },
      {
        zip: "92009",
        lat: 33.095339,
        lon: -117.245769,
        bbox: [
          -117.273131,
          33.060519,
          -117.215907,
          33.130918
        ]
      },
      {
        zip: "92010",
        lat: 33.156753,
        lon: -117.284236,
        bbox: [
          -117.326839,
          33.128775,
          -117.231039,
          33.182568
        ]
      },
      {
        zip: "92011",
        lat: 33.107049,
        lon: -117.294598,
        bbox: [
          -117.328226,
          33.087763,
          -117.266101,
          33.129532
        ]
      },
      {
        zip: "92014",
        lat: 32.967418,
        lon: -117.250036,
        bbox: [
          -117.27484,
          32.930485,
          -117.211475,
          33.004186
        ]
      },
      {
        zip: "92019",
        lat: 32.778841,
        lon: -116.871418,
        bbox: [
          -116.948197,
          32.725243,
          -116.775772,
          32.836562
        ]
      },
      {
        zip: "92020",
        lat: 32.795605,
        lon: -116.969754,
        bbox: [
          -117.005878,
          32.758322,
          -116.92844,
          32.831042
        ]
      },
      {
        zip: "92021",
        lat: 32.835124,
        lon: -116.874669,
        bbox: [
          -116.96244,
          32.791188,
          -116.795496,
          32.888409
        ]
      },
      {
        zip: "92024",
        lat: 33.057246,
        lon: -117.257786,
        bbox: [
          -117.315825,
          33.009905,
          -117.191266,
          33.091225
        ]
      },
      {
        zip: "92025",
        lat: 33.08497,
        lon: -117.029639,
        bbox: [
          -117.105018,
          33.043089,
          -116.918401,
          33.136099
        ]
      },
      {
        zip: "92026",
        lat: 33.2111,
        lon: -117.111557,
        bbox: [
          -117.16019,
          33.126536,
          -117.049966,
          33.323481
        ]
      },
      {
        zip: "92027",
        lat: 33.1326,
        lon: -116.983346,
        bbox: [
          -117.083239,
          33.065991,
          -116.892648,
          33.200383
        ]
      },
      {
        zip: "92028",
        lat: 33.386144,
        lon: -117.226534,
        bbox: [
          -117.397429,
          33.281346,
          -117.0836,
          33.488249
        ]
      },
      {
        zip: "92029",
        lat: 33.085513,
        lon: -117.128843,
        bbox: [
          -117.195896,
          33.04382,
          -117.068986,
          33.134463
        ]
      },
      {
        zip: "92037",
        lat: 32.854866,
        lon: -117.253202,
        bbox: [
          -117.285013,
          32.800212,
          -117.214032,
          32.939877
        ]
      },
      {
        zip: "92040",
        lat: 32.906641,
        lon: -116.88877,
        bbox: [
          -116.997828,
          32.824056,
          -116.789488,
          32.964163
        ]
      },
      {
        zip: "92054",
        lat: 33.193506,
        lon: -117.357593,
        bbox: [
          -117.404868,
          33.163429,
          -117.322759,
          33.223659
        ]
      },
      {
        zip: "92056",
        lat: 33.20195,
        lon: -117.289337,
        bbox: [
          -117.333539,
          33.153087,
          -117.248864,
          33.248342
        ]
      },
      {
        zip: "92057",
        lat: 33.253247,
        lon: -117.287024,
        bbox: [
          -117.333422,
          33.208619,
          -117.239273,
          33.292757
        ]
      },
      {
        zip: "92058",
        lat: 33.282732,
        lon: -117.343458,
        bbox: [
          -117.441265,
          33.200282,
          -117.265824,
          33.38115
        ]
      },
      {
        zip: "92064",
        lat: 32.980385,
        lon: -117.017471,
        bbox: [
          -117.084295,
          32.899271,
          -116.955803,
          33.064179
        ]
      },
      {
        zip: "92065",
        lat: 33.047343,
        lon: -116.843841,
        bbox: [
          -117.001178,
          32.916379,
          -116.671403,
          33.194299
        ]
      },
      {
        zip: "92067",
        lat: 33.020845,
        lon: -117.1921,
        bbox: [
          -117.242958,
          32.969974,
          -117.121892,
          33.065617
        ]
      },
      {
        zip: "92069",
        lat: 33.175303,
        lon: -117.15762,
        bbox: [
          -117.207111,
          33.128589,
          -117.110166,
          33.231132
        ]
      },
      {
        zip: "92071",
        lat: 32.85047,
        lon: -116.994795,
        bbox: [
          -117.048434,
          32.811771,
          -116.93798,
          32.892339
        ]
      },
      {
        zip: "92075",
        lat: 32.997254,
        lon: -117.259515,
        bbox: [
          -117.280668,
          32.979366,
          -117.237152,
          33.013302
        ]
      },
      {
        zip: "92078",
        lat: 33.118317,
        lon: -117.185521,
        bbox: [
          -117.231039,
          33.08711,
          -117.128641,
          33.157806
        ]
      },
      {
        zip: "92081",
        lat: 33.164549,
        lon: -117.24055,
        bbox: [
          -117.288253,
          33.130918,
          -117.207111,
          33.194785
        ]
      },
      {
        zip: "92082",
        lat: 33.251823,
        lon: -117.002798,
        bbox: [
          -117.145718,
          33.152177,
          -116.843644,
          33.362282
        ]
      },
      {
        zip: "92083",
        lat: 33.19809,
        lon: -117.248364,
        bbox: [
          -117.288253,
          33.157806,
          -117.205084,
          33.235248
        ]
      },
      {
        zip: "92084",
        lat: 33.224493,
        lon: -117.2033,
        bbox: [
          -117.26279,
          33.161781,
          -117.147309,
          33.273879
        ]
      },
      {
        zip: "92091",
        lat: 33.034358,
        lon: -117.196966,
        bbox: [
          -117.217187,
          32.98534,
          -117.177907,
          33.061967
        ]
      },
      {
        zip: "92092",
        lat: 32.875543,
        lon: -117.236144,
        bbox: [
          -117.239151,
          32.871688,
          -117.233271,
          32.879483
        ]
      },
      {
        zip: "92093",
        lat: 32.882119,
        lon: -117.237082,
        bbox: [
          -117.243891,
          32.870093,
          -117.227926,
          32.89185
        ]
      },
      {
        zip: "92096",
        lat: 33.128156,
        lon: -117.156194,
        bbox: [
          -117.165496,
          33.12407,
          -117.148667,
          33.134325
        ]
      },
      {
        zip: "92101",
        lat: 32.716115,
        lon: -117.185839,
        bbox: [
          -117.239908,
          32.671355,
          -117.141672,
          32.744615
        ]
      },
      {
        zip: "92102",
        lat: 32.715981,
        lon: -117.117495,
        bbox: [
          -117.147766,
          32.704068,
          -117.084897,
          32.737438
        ]
      },
      {
        zip: "92103",
        lat: 32.747816,
        lon: -117.167332,
        bbox: [
          -117.196635,
          32.730507,
          -117.143697,
          32.760326
        ]
      },
      {
        zip: "92104",
        lat: 32.741933,
        lon: -117.127814,
        bbox: [
          -117.144999,
          32.722192,
          -117.110402,
          32.757291
        ]
      },
      {
        zip: "92105",
        lat: 32.737563,
        lon: -117.091913,
        bbox: [
          -117.117994,
          32.717181,
          -117.058047,
          32.757154
        ]
      },
      {
        zip: "92106",
        lat: 32.710177,
        lon: -117.237634,
        bbox: [
          -117.25896,
          32.66296,
          -117.208794,
          32.752296
        ]
      },
      {
        zip: "92107",
        lat: 32.739227,
        lon: -117.245592,
        bbox: [
          -117.260718,
          32.713236,
          -117.226532,
          32.757114
        ]
      },
      {
        zip: "92108",
        lat: 32.774249,
        lon: -117.141077,
        bbox: [
          -117.197878,
          32.75765,
          -117.096931,
          32.790433
        ]
      },
      {
        zip: "92109",
        lat: 32.786187,
        lon: -117.234144,
        bbox: [
          -117.262549,
          32.753049,
          -117.204222,
          32.838635
        ]
      },
      {
        zip: "92110",
        lat: 32.765248,
        lon: -117.199662,
        bbox: [
          -117.229697,
          32.740481,
          -117.170148,
          32.798033
        ]
      },
      {
        zip: "92111",
        lat: 32.806482,
        lon: -117.168965,
        bbox: [
          -117.196669,
          32.767112,
          -117.13383,
          32.847347
        ]
      },
      {
        zip: "92113",
        lat: 32.695923,
        lon: -117.120217,
        bbox: [
          -117.155831,
          32.678566,
          -117.085,
          32.709322
        ]
      },
      {
        zip: "92114",
        lat: 32.707752,
        lon: -117.055299,
        bbox: [
          -117.089338,
          32.687851,
          -117.018161,
          32.733953
        ]
      },
      {
        zip: "92115",
        lat: 32.76155,
        lon: -117.071902,
        bbox: [
          -117.101244,
          32.734621,
          -117.038953,
          32.780637
        ]
      },
      {
        zip: "92116",
        lat: 32.764841,
        lon: -117.123124,
        bbox: [
          -117.161465,
          32.754538,
          -117.096992,
          32.777336
        ]
      },
      {
        zip: "92117",
        lat: 32.824883,
        lon: -117.199705,
        bbox: [
          -117.233339,
          32.789283,
          -117.162292,
          32.847354
        ]
      },
      {
        zip: "92118",
        lat: 32.671421,
        lon: -117.168252,
        bbox: [
          -117.227894,
          32.585592,
          -117.122301,
          32.716251
        ]
      },
      {
        zip: "92119",
        lat: 32.80896,
        lon: -117.032323,
        bbox: [
          -117.062761,
          32.781466,
          -117.004075,
          32.833194
        ]
      },
      {
        zip: "92120",
        lat: 32.795286,
        lon: -117.073191,
        bbox: [
          -117.106344,
          32.77344,
          -117.031001,
          32.821798
        ]
      },
      {
        zip: "92121",
        lat: 32.89721,
        lon: -117.20218,
        bbox: [
          -117.2612,
          32.864568,
          -117.150277,
          32.938828
        ]
      },
      {
        zip: "92122",
        lat: 32.856786,
        lon: -117.210161,
        bbox: [
          -117.236659,
          32.838276,
          -117.177878,
          32.875576
        ]
      },
      {
        zip: "92123",
        lat: 32.809615,
        lon: -117.134201,
        bbox: [
          -117.163087,
          32.771526,
          -117.112192,
          32.856998
        ]
      },
      {
        zip: "92124",
        lat: 32.828255,
        lon: -117.085262,
        bbox: [
          -117.121196,
          32.788259,
          -117.047323,
          32.854568
        ]
      },
      {
        zip: "92126",
        lat: 32.911991,
        lon: -117.143421,
        bbox: [
          -117.184811,
          32.879008,
          -117.111599,
          32.940029
        ]
      },
      {
        zip: "92127",
        lat: 33.019125,
        lon: -117.123385,
        bbox: [
          -117.178336,
          32.973856,
          -117.069961,
          33.072207
        ]
      },
      {
        zip: "92128",
        lat: 32.996925,
        lon: -117.073069,
        bbox: [
          -117.110902,
          32.934435,
          -117.041547,
          33.055927
        ]
      },
      {
        zip: "92129",
        lat: 32.963536,
        lon: -117.126221,
        bbox: [
          -117.169761,
          32.93243,
          -117.082916,
          32.997841
        ]
      },
      {
        zip: "92130",
        lat: 32.947616,
        lon: -117.205825,
        bbox: [
          -117.250272,
          32.904493,
          -117.144925,
          32.980731
        ]
      },
      {
        zip: "92131",
        lat: 32.896029,
        lon: -117.057397,
        bbox: [
          -117.120805,
          32.840197,
          -116.980382,
          32.944729
        ]
      },
      {
        zip: "92132",
        lat: 32.713672,
        lon: -117.172039,
        bbox: [
          -117.173122,
          32.711473,
          -117.171057,
          32.715712
        ]
      },
      {
        zip: "92134",
        lat: 32.725055,
        lon: -117.145415,
        bbox: [
          -117.147511,
          32.721349,
          -117.142666,
          32.728086
        ]
      },
      {
        zip: "92135",
        lat: 32.69499,
        lon: -117.194305,
        bbox: [
          -117.211853,
          32.6879,
          -117.186084,
          32.702317
        ]
      },
      {
        zip: "92136",
        lat: 32.682543,
        lon: -117.123078,
        bbox: [
          -117.135989,
          32.671754,
          -117.108971,
          32.692832
        ]
      },
      {
        zip: "92139",
        lat: 32.680031,
        lon: -117.048886,
        bbox: [
          -117.072835,
          32.662415,
          -117.021438,
          32.697862
        ]
      },
      {
        zip: "92140",
        lat: 32.740352,
        lon: -117.198447,
        bbox: [
          -117.209555,
          32.734903,
          -117.187513,
          32.7457
        ]
      },
      {
        zip: "92145",
        lat: 32.862917,
        lon: -117.145777,
        bbox: [
          -117.189688,
          32.837185,
          -117.107659,
          32.889018
        ]
      },
      {
        zip: "92147",
        lat: 32.724745,
        lon: -117.21875,
        bbox: [
          -117.223314,
          32.721796,
          -117.215307,
          32.728125
        ]
      },
      {
        zip: "92154",
        lat: 32.577948,
        lon: -116.966302,
        bbox: [
          -117.118906,
          32.534787,
          -116.840975,
          32.651496
        ]
      },
      {
        zip: "92155",
        lat: 32.661191,
        lon: -117.162129,
        bbox: [
          -117.194756,
          32.636476,
          -117.142762,
          32.685756
        ]
      },
      {
        zip: "92161",
        lat: 32.874072,
        lon: -117.231563,
        bbox: [
          -117.234269,
          32.87164,
          -117.229004,
          32.876857
        ]
      },
      {
        zip: "92173",
        lat: 32.55558,
        lon: -117.051195,
        bbox: [
          -117.076342,
          32.541548,
          -117.026613,
          32.569184
        ]
      },
      {
        zip: "92182",
        lat: 32.774983,
        lon: -117.074228,
        bbox: [
          -117.080882,
          32.770694,
          -117.06847,
          32.778948
        ]
      }
    ]
  },
  {
    id: "ca-san-francisco-county",
    name: "San Francisco County",
    market: "San Francisco",
    status: "Live",
    coverage: "Urban coverage",
    refresh: "Daily",
    bbox: [
      -122.524948,
      37.697919,
      -122.346559,
      37.84517
    ],
    territories: [
      {
        id: "ca-san-francisco-county--san-francisco",
        name: "San Francisco",
        zips: [
          "94005",
          "94014",
          "94015",
          "94102",
          "94103",
          "94104",
          "94105",
          "94107",
          "94108",
          "94109",
          "94110",
          "94111",
          "94112",
          "94114",
          "94115",
          "94116",
          "94117",
          "94118",
          "94121",
          "94122",
          "94123",
          "94124",
          "94127",
          "94129",
          "94130",
          "94131",
          "94132",
          "94133",
          "94134",
          "94158",
          "94188",
          "94501",
          "94607",
          "94801",
          "94920",
          "94965"
        ],
        bbox: [
          -122.524948,
          37.697919,
          -122.346559,
          37.84517
        ]
      }
    ],
    zipPoints: [
      {
        zip: "94005",
        lat: 37.688217,
        lon: -122.40874,
        bbox: [
          -122.441971,
          37.670829,
          -122.381007,
          37.708432
        ]
      },
      {
        zip: "94014",
        lat: 37.690689,
        lon: -122.447721,
        bbox: [
          -122.471813,
          37.665485,
          -122.405292,
          37.708617
        ]
      },
      {
        zip: "94015",
        lat: 37.681316,
        lon: -122.480855,
        bbox: [
          -122.502832,
          37.648505,
          -122.450394,
          37.708231
        ]
      },
      {
        zip: "94102",
        lat: 37.779562,
        lon: -122.419293,
        bbox: [
          -122.430018,
          37.769441,
          -122.404743,
          37.789226
        ]
      },
      {
        zip: "94103",
        lat: 37.772983,
        lon: -122.411343,
        bbox: [
          -122.428657,
          37.763711,
          -122.397812,
          37.78805
        ]
      },
      {
        zip: "94104",
        lat: 37.791412,
        lon: -122.402129,
        bbox: [
          -122.404613,
          37.787776,
          -122.399195,
          37.793987
        ]
      },
      {
        zip: "94105",
        lat: 37.798383,
        lon: -122.399008,
        bbox: [
          -122.421076,
          37.783815,
          -122.383434,
          37.812928
        ]
      },
      {
        zip: "94107",
        lat: 37.765143,
        lon: -122.393018,
        bbox: [
          -122.406493,
          37.749397,
          -122.377981,
          37.787535
        ]
      },
      {
        zip: "94108",
        lat: 37.791886,
        lon: -122.408517,
        bbox: [
          -122.414325,
          37.786615,
          -122.403456,
          37.796302
        ]
      },
      {
        zip: "94109",
        lat: 37.794519,
        lon: -122.421525,
        bbox: [
          -122.430104,
          37.781117,
          -122.411699,
          37.812889
        ]
      },
      {
        zip: "94110",
        lat: 37.749723,
        lon: -122.415314,
        bbox: [
          -122.427185,
          37.731955,
          -122.402978,
          37.765606
        ]
      },
      {
        zip: "94111",
        lat: 37.798443,
        lon: -122.399738,
        bbox: [
          -122.405954,
          37.791058,
          -122.391196,
          37.806674
        ]
      },
      {
        zip: "94112",
        lat: 37.72054,
        lon: -122.44317,
        bbox: [
          -122.468969,
          37.707919,
          -122.419244,
          37.736372
        ]
      },
      {
        zip: "94114",
        lat: 37.758208,
        lon: -122.435556,
        bbox: [
          -122.453769,
          37.746683,
          -122.425321,
          37.770452
        ]
      },
      {
        zip: "94115",
        lat: 37.786029,
        lon: -122.437365,
        bbox: [
          -122.448165,
          37.77655,
          -122.426829,
          37.795463
        ]
      },
      {
        zip: "94116",
        lat: 37.744589,
        lon: -122.486073,
        bbox: [
          -122.508463,
          37.733856,
          -122.458635,
          37.754692
        ]
      },
      {
        zip: "94117",
        lat: 37.770051,
        lon: -122.44428,
        bbox: [
          -122.45909,
          37.758227,
          -122.428049,
          37.778842
        ]
      },
      {
        zip: "94118",
        lat: 37.780141,
        lon: -122.461762,
        bbox: [
          -122.484248,
          37.767537,
          -122.443831,
          37.793122
        ]
      },
      {
        zip: "94121",
        lat: 37.778525,
        lon: -122.495499,
        bbox: [
          -122.514948,
          37.76406,
          -122.475114,
          37.790839
        ]
      },
      {
        zip: "94122",
        lat: 37.761155,
        lon: -122.484308,
        bbox: [
          -122.510435,
          37.748915,
          -122.454834,
          37.772118
        ]
      },
      {
        zip: "94123",
        lat: 37.802676,
        lon: -122.436508,
        bbox: [
          -122.449604,
          37.793317,
          -122.423894,
          37.812628
        ]
      },
      {
        zip: "94124",
        lat: 37.729424,
        lon: -122.381802,
        bbox: [
          -122.407642,
          37.708331,
          -122.356559,
          37.753629
        ]
      },
      {
        zip: "94127",
        lat: 37.736348,
        lon: -122.459685,
        bbox: [
          -122.473112,
          37.721569,
          -122.442504,
          37.751946
        ]
      },
      {
        zip: "94129",
        lat: 37.797429,
        lon: -122.466391,
        bbox: [
          -122.485943,
          37.786782,
          -122.446344,
          37.811025
        ]
      },
      {
        zip: "94130",
        lat: 37.819902,
        lon: -122.368689,
        bbox: [
          -122.381625,
          37.804409,
          -122.35692,
          37.83517
        ]
      },
      {
        zip: "94131",
        lat: 37.745708,
        lon: -122.442444,
        bbox: [
          -122.463773,
          37.728262,
          -122.42427,
          37.764136
        ]
      },
      {
        zip: "94132",
        lat: 37.722144,
        lon: -122.484677,
        bbox: [
          -122.507209,
          37.708073,
          -122.460858,
          37.737957
        ]
      },
      {
        zip: "94133",
        lat: 37.801962,
        lon: -122.411,
        bbox: [
          -122.420743,
          37.794988,
          -122.401907,
          37.80897
        ]
      },
      {
        zip: "94134",
        lat: 37.718907,
        lon: -122.411281,
        bbox: [
          -122.43372,
          37.70816,
          -122.386452,
          37.738002
        ]
      },
      {
        zip: "94158",
        lat: 37.772909,
        lon: -122.388397,
        bbox: [
          -122.400367,
          37.764084,
          -122.379681,
          37.783529
        ]
      },
      {
        zip: "94188",
        lat: 37.74071,
        lon: -122.380921,
        bbox: [
          -122.384748,
          37.73768,
          -122.376847,
          37.743932
        ]
      },
      {
        zip: "94501",
        lat: 37.775067,
        lon: -122.278868,
        bbox: [
          -122.341021,
          37.748549,
          -122.223481,
          37.80183
        ]
      },
      {
        zip: "94607",
        lat: 37.808168,
        lon: -122.30472,
        bbox: [
          -122.346681,
          37.787934,
          -122.259496,
          37.830702
        ]
      },
      {
        zip: "94801",
        lat: 37.941356,
        lon: -122.387296,
        bbox: [
          -122.435855,
          37.883725,
          -122.329919,
          38.012542
        ]
      },
      {
        zip: "94920",
        lat: 37.883596,
        lon: -122.463964,
        bbox: [
          -122.50765,
          37.849401,
          -122.418673,
          37.920984
        ]
      },
      {
        zip: "94965",
        lat: 37.852812,
        lon: -122.52441,
        bbox: [
          -122.60495,
          37.815102,
          -122.469116,
          37.896563
        ]
      }
    ]
  },
  {
    id: "ca-east-bay",
    name: "East Bay",
    market: "Oakland / East Bay",
    status: "Live",
    coverage: "Bay Area coverage",
    refresh: "Daily",
    bbox: [
      -122.519374,
      37.402531,
      -121.391424,
      38.151533
    ],
    territories: [
      {
        id: "ca-east-bay--oakland",
        name: "Oakland",
        zips: [
          "94502",
          "94516",
          "94601",
          "94602",
          "94606",
          "94610",
          "94611",
          "94612",
          "94613",
          "94619",
          "94621"
        ],
        bbox: [
          -122.375168,
          37.611423,
          -122.095506,
          37.905646
        ]
      },
      {
        id: "ca-east-bay--alameda",
        name: "Alameda",
        zips: [
          "94501",
          "94607"
        ],
        bbox: [
          -122.350441,
          37.699532,
          -122.213856,
          37.809408
        ]
      },
      {
        id: "ca-east-bay--berkeley",
        name: "Berkeley",
        zips: [
          "94563",
          "94608",
          "94609",
          "94618",
          "94702",
          "94703",
          "94704",
          "94705",
          "94706",
          "94707",
          "94708",
          "94709",
          "94710",
          "94720"
        ],
        bbox: [
          -122.378469,
          37.830119,
          -122.223491,
          37.911432
        ]
      },
      {
        id: "ca-east-bay--fremont",
        name: "Fremont",
        zips: [
          "94536",
          "94538",
          "94539",
          "94560",
          "94586",
          "95002",
          "95035",
          "95134"
        ],
        bbox: [
          -122.1715,
          37.441987,
          -121.84779,
          37.618878
        ]
      },
      {
        id: "ca-east-bay--hayward",
        name: "Hayward",
        zips: [
          "94541",
          "94542",
          "94544",
          "94545",
          "94546",
          "94552",
          "94555",
          "94587",
          "94588"
        ],
        bbox: [
          -122.242583,
          37.534305,
          -121.896532,
          37.701492
        ]
      },
      {
        id: "ca-east-bay--san-leandro",
        name: "San Leandro",
        zips: [
          "94577",
          "94578",
          "94579",
          "94580",
          "94603",
          "94605"
        ],
        bbox: [
          -122.216703,
          37.661067,
          -122.115533,
          37.748856
        ]
      },
      {
        id: "ca-east-bay--richmond",
        name: "Richmond",
        zips: [
          "94530",
          "94564",
          "94801",
          "94803",
          "94804",
          "94805",
          "94806"
        ],
        bbox: [
          -122.457327,
          37.872172,
          -122.227606,
          38.039689
        ]
      },
      {
        id: "ca-east-bay--concord",
        name: "Concord",
        zips: [
          "94517",
          "94518",
          "94519",
          "94520",
          "94521",
          "94565"
        ],
        bbox: [
          -122.075107,
          37.91595,
          -121.922287,
          38.03065
        ]
      },
      {
        id: "ca-east-bay--walnut-creek",
        name: "Walnut Creek",
        zips: [
          "94507",
          "94556",
          "94583",
          "94595",
          "94596",
          "94598"
        ],
        bbox: [
          -122.109563,
          37.834191,
          -121.971054,
          37.954627
        ]
      },
      {
        id: "ca-east-bay--pleasant-hill",
        name: "Pleasant Hill",
        zips: [
          "94523",
          "94549",
          "94553",
          "94597"
        ],
        bbox: [
          -122.108739,
          37.920689,
          -122.045404,
          37.986963
        ]
      },
      {
        id: "ca-east-bay--antioch",
        name: "Antioch",
        zips: [
          "94509",
          "94513",
          "94531",
          "94561"
        ],
        bbox: [
          -121.87085,
          37.912111,
          -121.722121,
          38.038796
        ]
      }
    ],
    zipPoints: [
      {
        zip: "94501",
        lat: 37.775067,
        lon: -122.278868,
        bbox: [
          -122.341021,
          37.748549,
          -122.223481,
          37.80183
        ]
      },
      {
        zip: "94502",
        lat: 37.736911,
        lon: -122.240978,
        bbox: [
          -122.261172,
          37.719851,
          -122.226443,
          37.748556
        ]
      },
      {
        zip: "94507",
        lat: 37.85429,
        lon: -122.006599,
        bbox: [
          -122.055502,
          37.827215,
          -121.921069,
          37.881677
        ]
      },
      {
        zip: "94509",
        lat: 37.992123,
        lon: -121.814246,
        bbox: [
          -121.86902,
          37.945053,
          -121.750763,
          38.0256
        ]
      },
      {
        zip: "94513",
        lat: 37.925396,
        lon: -121.684569,
        bbox: [
          -121.832389,
          37.838669,
          -121.556408,
          38.029679
        ]
      },
      {
        zip: "94516",
        lat: 37.827495,
        lon: -122.1663,
        bbox: [
          -122.188992,
          37.804632,
          -122.138553,
          37.84516
        ]
      },
      {
        zip: "94517",
        lat: 37.8926,
        lon: -121.882487,
        bbox: [
          -121.990644,
          37.82804,
          -121.751017,
          37.955862
        ]
      },
      {
        zip: "94518",
        lat: 37.950521,
        lon: -122.022078,
        bbox: [
          -122.052287,
          37.930713,
          -121.992234,
          37.975387
        ]
      },
      {
        zip: "94519",
        lat: 37.988804,
        lon: -122.012764,
        bbox: [
          -122.033746,
          37.969,
          -121.984469,
          38.011241
        ]
      },
      {
        zip: "94520",
        lat: 37.993489,
        lon: -122.035246,
        bbox: [
          -122.078952,
          37.947233,
          -121.972107,
          38.032941
        ]
      },
      {
        zip: "94521",
        lat: 37.95291,
        lon: -121.969696,
        bbox: [
          -122.009362,
          37.916105,
          -121.914617,
          37.978821
        ]
      },
      {
        zip: "94523",
        lat: 37.954086,
        lon: -122.076095,
        bbox: [
          -122.104371,
          37.92526,
          -122.049772,
          37.982392
        ]
      },
      {
        zip: "94530",
        lat: 37.920742,
        lon: -122.300635,
        bbox: [
          -122.323321,
          37.89749,
          -122.270847,
          37.946725
        ]
      },
      {
        zip: "94531",
        lat: 37.956648,
        lon: -121.77779,
        bbox: [
          -121.824053,
          37.920848,
          -121.739002,
          37.996119
        ]
      },
      {
        zip: "94536",
        lat: 37.570705,
        lon: -121.985561,
        bbox: [
          -122.038596,
          37.529774,
          -121.925614,
          37.599726
        ]
      },
      {
        zip: "94538",
        lat: 37.50656,
        lon: -121.963649,
        bbox: [
          -122.002543,
          37.454186,
          -121.917097,
          37.564286
        ]
      },
      {
        zip: "94539",
        lat: 37.516292,
        lon: -121.911891,
        bbox: [
          -121.962097,
          37.458473,
          -121.855741,
          37.572744
        ]
      },
      {
        zip: "94541",
        lat: 37.673755,
        lon: -122.087127,
        bbox: [
          -122.14375,
          37.653123,
          -122.040384,
          37.695734
        ]
      },
      {
        zip: "94542",
        lat: 37.65532,
        lon: -122.025826,
        bbox: [
          -122.078024,
          37.627058,
          -121.986532,
          37.680986
        ]
      },
      {
        zip: "94544",
        lat: 37.633507,
        lon: -122.056772,
        bbox: [
          -122.10161,
          37.603907,
          -122.011089,
          37.669851
        ]
      },
      {
        zip: "94545",
        lat: 37.629779,
        lon: -122.124393,
        bbox: [
          -122.167289,
          37.592266,
          -122.07145,
          37.667495
        ]
      },
      {
        zip: "94546",
        lat: 37.734378,
        lon: -122.090514,
        bbox: [
          -122.139289,
          37.678806,
          -122.054432,
          37.804482
        ]
      },
      {
        zip: "94549",
        lat: 37.901296,
        lon: -122.119292,
        bbox: [
          -122.211284,
          37.849266,
          -122.077976,
          37.959237
        ]
      },
      {
        zip: "94552",
        lat: 37.704574,
        lon: -122.013566,
        bbox: [
          -122.121176,
          37.589487,
          -121.927415,
          37.802844
        ]
      },
      {
        zip: "94553",
        lat: 37.979953,
        lon: -122.153704,
        bbox: [
          -122.265716,
          37.903815,
          -122.027461,
          38.047457
        ]
      },
      {
        zip: "94555",
        lat: 37.551054,
        lon: -122.080265,
        bbox: [
          -122.131844,
          37.506721,
          -122.02536,
          37.59263
        ]
      },
      {
        zip: "94556",
        lat: 37.831075,
        lon: -122.104291,
        bbox: [
          -122.158533,
          37.796629,
          -122.042771,
          37.875717
        ]
      },
      {
        zip: "94560",
        lat: 37.507699,
        lon: -122.025215,
        bbox: [
          -122.07089,
          37.465853,
          -121.973381,
          37.563408
        ]
      },
      {
        zip: "94561",
        lat: 37.993119,
        lon: -121.691702,
        bbox: [
          -121.759313,
          37.966151,
          -121.622586,
          38.021084
        ]
      },
      {
        zip: "94563",
        lat: 37.881949,
        lon: -122.194153,
        bbox: [
          -122.255743,
          37.837898,
          -122.139444,
          37.921709
        ]
      },
      {
        zip: "94564",
        lat: 37.98899,
        lon: -122.27018,
        bbox: [
          -122.318536,
          37.964742,
          -122.204969,
          38.015231
        ]
      },
      {
        zip: "94565",
        lat: 38.009244,
        lon: -121.928837,
        bbox: [
          -122.033755,
          37.94635,
          -121.833212,
          38.057236
        ]
      },
      {
        zip: "94577",
        lat: 37.715247,
        lon: -122.167906,
        bbox: [
          -122.209726,
          37.689172,
          -122.120888,
          37.742802
        ]
      },
      {
        zip: "94578",
        lat: 37.706765,
        lon: -122.125565,
        bbox: [
          -122.160971,
          37.688721,
          -122.095885,
          37.729074
        ]
      },
      {
        zip: "94579",
        lat: 37.686501,
        lon: -122.157214,
        bbox: [
          -122.184512,
          37.667748,
          -122.129,
          37.705182
        ]
      },
      {
        zip: "94580",
        lat: 37.678001,
        lon: -122.133367,
        bbox: [
          -122.161705,
          37.662528,
          -122.105536,
          37.699844
        ]
      },
      {
        zip: "94583",
        lat: 37.772398,
        lon: -121.991515,
        bbox: [
          -122.070819,
          37.718531,
          -121.917372,
          37.842983
        ]
      },
      {
        zip: "94586",
        lat: 37.57326,
        lon: -121.854688,
        bbox: [
          -121.967901,
          37.49986,
          -121.764132,
          37.675106
        ]
      },
      {
        zip: "94587",
        lat: 37.590734,
        lon: -122.074401,
        bbox: [
          -122.155013,
          37.558852,
          -121.983483,
          37.630683
        ]
      },
      {
        zip: "94588",
        lat: 37.737932,
        lon: -121.881833,
        bbox: [
          -121.983491,
          37.63153,
          -121.822136,
          37.845871
        ]
      },
      {
        zip: "94595",
        lat: 37.872087,
        lon: -122.06897,
        bbox: [
          -122.091496,
          37.842497,
          -122.050071,
          37.897605
        ]
      },
      {
        zip: "94596",
        lat: 37.889009,
        lon: -122.036778,
        bbox: [
          -122.070896,
          37.865707,
          -121.999808,
          37.917261
        ]
      },
      {
        zip: "94597",
        lat: 37.917697,
        lon: -122.071818,
        bbox: [
          -122.100011,
          37.895822,
          -122.04688,
          37.940474
        ]
      },
      {
        zip: "94598",
        lat: 37.892386,
        lon: -121.9828,
        bbox: [
          -122.05489,
          37.83823,
          -121.893393,
          37.942687
        ]
      },
      {
        zip: "94601",
        lat: 37.7768,
        lon: -122.218214,
        bbox: [
          -122.237421,
          37.754702,
          -122.194948,
          37.795074
        ]
      },
      {
        zip: "94602",
        lat: 37.805235,
        lon: -122.204229,
        bbox: [
          -122.234679,
          37.788651,
          -122.17482,
          37.821077
        ]
      },
      {
        zip: "94603",
        lat: 37.739266,
        lon: -122.175548,
        bbox: [
          -122.199785,
          37.725171,
          -122.148725,
          37.755873
        ]
      },
      {
        zip: "94605",
        lat: 37.760611,
        lon: -122.149024,
        bbox: [
          -122.197348,
          37.728588,
          -122.114793,
          37.786332
        ]
      },
      {
        zip: "94606",
        lat: 37.791823,
        lon: -122.244451,
        bbox: [
          -122.268544,
          37.771696,
          -122.220824,
          37.807558
        ]
      },
      {
        zip: "94607",
        lat: 37.808168,
        lon: -122.30472,
        bbox: [
          -122.346681,
          37.787934,
          -122.259496,
          37.830702
        ]
      },
      {
        zip: "94608",
        lat: 37.836706,
        lon: -122.289874,
        bbox: [
          -122.320248,
          37.818229,
          -122.268057,
          37.850642
        ]
      },
      {
        zip: "94609",
        lat: 37.834816,
        lon: -122.264195,
        bbox: [
          -122.275201,
          37.816261,
          -122.252504,
          37.85304
        ]
      },
      {
        zip: "94610",
        lat: 37.812329,
        lon: -122.240377,
        bbox: [
          -122.262312,
          37.798995,
          -122.215174,
          37.823762
        ]
      },
      {
        zip: "94611",
        lat: 37.831885,
        lon: -122.215934,
        bbox: [
          -122.266208,
          37.808227,
          -122.174159,
          37.868356
        ]
      },
      {
        zip: "94612",
        lat: 37.807897,
        lon: -122.266196,
        bbox: [
          -122.280681,
          37.798132,
          -122.249148,
          37.819135
        ]
      },
      {
        zip: "94613",
        lat: 37.78072,
        lon: -122.183029,
        bbox: [
          -122.188586,
          37.775425,
          -122.175094,
          37.784446
        ]
      },
      {
        zip: "94618",
        lat: 37.844134,
        lon: -122.238669,
        bbox: [
          -122.262361,
          37.829707,
          -122.215561,
          37.860282
        ]
      },
      {
        zip: "94619",
        lat: 37.792612,
        lon: -122.160084,
        bbox: [
          -122.210377,
          37.753796,
          -122.11468,
          37.817952
        ]
      },
      {
        zip: "94621",
        lat: 37.734768,
        lon: -122.210174,
        bbox: [
          -122.256282,
          37.695394,
          -122.166102,
          37.771623
        ]
      },
      {
        zip: "94702",
        lat: 37.866321,
        lon: -122.286348,
        bbox: [
          -122.296416,
          37.846975,
          -122.277766,
          37.881648
        ]
      },
      {
        zip: "94703",
        lat: 37.863715,
        lon: -122.275684,
        bbox: [
          -122.283125,
          37.845867,
          -122.266522,
          37.884755
        ]
      },
      {
        zip: "94704",
        lat: 37.866416,
        lon: -122.260931,
        bbox: [
          -122.273265,
          37.859755,
          -122.238421,
          37.874188
        ]
      },
      {
        zip: "94705",
        lat: 37.865205,
        lon: -122.238384,
        bbox: [
          -122.269455,
          37.850307,
          -122.213559,
          37.885355
        ]
      },
      {
        zip: "94706",
        lat: 37.889698,
        lon: -122.295858,
        bbox: [
          -122.309477,
          37.880135,
          -122.280452,
          37.899561
        ]
      },
      {
        zip: "94707",
        lat: 37.89836,
        lon: -122.27909,
        bbox: [
          -122.291041,
          37.880556,
          -122.265503,
          37.918903
        ]
      },
      {
        zip: "94708",
        lat: 37.902722,
        lon: -122.261932,
        bbox: [
          -122.281388,
          37.878668,
          -122.246439,
          37.92392
        ]
      },
      {
        zip: "94709",
        lat: 37.87829,
        lon: -122.26625,
        bbox: [
          -122.275673,
          37.871872,
          -122.254723,
          37.886186
        ]
      },
      {
        zip: "94710",
        lat: 37.865198,
        lon: -122.309202,
        bbox: [
          -122.332636,
          37.845543,
          -122.286247,
          37.897703
        ]
      },
      {
        zip: "94720",
        lat: 37.871957,
        lon: -122.252197,
        bbox: [
          -122.266285,
          37.862376,
          -122.238987,
          37.881203
        ]
      },
      {
        zip: "94801",
        lat: 37.941356,
        lon: -122.387296,
        bbox: [
          -122.435855,
          37.883725,
          -122.329919,
          38.012542
        ]
      },
      {
        zip: "94803",
        lat: 37.956838,
        lon: -122.282356,
        bbox: [
          -122.330786,
          37.920006,
          -122.237595,
          37.989643
        ]
      },
      {
        zip: "94804",
        lat: 37.914949,
        lon: -122.342599,
        bbox: [
          -122.383387,
          37.887225,
          -122.305005,
          37.954129
        ]
      },
      {
        zip: "94805",
        lat: 37.942209,
        lon: -122.323545,
        bbox: [
          -122.341378,
          37.930887,
          -122.303189,
          37.954923
        ]
      },
      {
        zip: "94806",
        lat: 37.978116,
        lon: -122.336191,
        bbox: [
          -122.358893,
          37.949154,
          -122.307291,
          38.01197
        ]
      },
      {
        zip: "95002",
        lat: 37.440731,
        lon: -122.000465,
        bbox: [
          -122.045672,
          37.411822,
          -121.959392,
          37.464923
        ]
      },
      {
        zip: "95035",
        lat: 37.443196,
        lon: -121.876333,
        bbox: [
          -121.931096,
          37.39611,
          -121.817853,
          37.484637
        ]
      },
      {
        zip: "95134",
        lat: 37.430021,
        lon: -121.945263,
        bbox: [
          -121.976924,
          37.380569,
          -121.915176,
          37.469168
        ]
      }
    ]
  },
  {
    id: "ca-santa-clara-county",
    name: "Santa Clara County",
    market: "San Jose",
    status: "Live",
    coverage: "Bay Area coverage",
    refresh: "Daily",
    bbox: [
      -122.282211,
      36.845643,
      -121.12862,
      37.53197
    ],
    territories: [
      {
        id: "ca-santa-clara-county--san-jose",
        name: "San Jose",
        zips: [
          "94538",
          "95013",
          "95035",
          "95037",
          "95111",
          "95112",
          "95113",
          "95116",
          "95118",
          "95119",
          "95120",
          "95121",
          "95122",
          "95123",
          "95127",
          "95132",
          "95133",
          "95135",
          "95136",
          "95138",
          "95139",
          "95140",
          "95148"
        ],
        bbox: [
          -122.082456,
          37.095463,
          -121.549086,
          37.49685
        ]
      },
      {
        id: "ca-santa-clara-county--santa-clara",
        name: "Santa Clara",
        zips: [
          "95050",
          "95051",
          "95053",
          "95054",
          "95110",
          "95131",
          "95134"
        ],
        bbox: [
          -122.010737,
          37.315395,
          -121.923676,
          37.42668
        ]
      },
      {
        id: "ca-santa-clara-county--palo-alto",
        name: "Palo Alto",
        zips: [
          "94020",
          "94022",
          "94024",
          "94025",
          "94028",
          "94301",
          "94304",
          "94305",
          "94306"
        ],
        bbox: [
          -122.213356,
          37.273051,
          -122.058165,
          37.493007
        ]
      },
      {
        id: "ca-santa-clara-county--sunnyvale",
        name: "Sunnyvale",
        zips: [
          "94085",
          "94086",
          "94089",
          "95002"
        ],
        bbox: [
          -122.071815,
          37.319517,
          -121.975779,
          37.474796
        ]
      },
      {
        id: "ca-santa-clara-county--mountain-view",
        name: "Mountain View",
        zips: [
          "94040",
          "94041",
          "94043",
          "94303"
        ],
        bbox: [
          -122.123433,
          37.344802,
          -122.039168,
          37.479153
        ]
      },
      {
        id: "ca-santa-clara-county--cupertino",
        name: "Cupertino",
        zips: [
          "94087",
          "95014",
          "95070",
          "95129"
        ],
        bbox: [
          -122.100039,
          37.274039,
          -121.98804,
          37.345559
        ]
      },
      {
        id: "ca-santa-clara-county--campbell",
        name: "Campbell",
        zips: [
          "95008",
          "95117",
          "95125",
          "95126",
          "95128",
          "95130"
        ],
        bbox: [
          -121.997999,
          37.250203,
          -121.912124,
          37.3112
        ]
      },
      {
        id: "ca-santa-clara-county--los-gatos",
        name: "Los Gatos",
        zips: [
          "95030",
          "95032",
          "95033",
          "95124"
        ],
        bbox: [
          -122.0044,
          37.193986,
          -121.898219,
          37.270479
        ]
      },
      {
        id: "ca-santa-clara-county--gilroy",
        name: "Gilroy",
        zips: [
          "95020"
        ],
        bbox: [
          -121.653508,
          36.966292,
          -121.508699,
          37.054302
        ]
      }
    ],
    zipPoints: [
      {
        zip: "94020",
        lat: 37.284711,
        lon: -122.219643,
        bbox: [
          -122.311696,
          37.215165,
          -122.15145,
          37.359651
        ]
      },
      {
        zip: "94022",
        lat: 37.35536,
        lon: -122.144935,
        bbox: [
          -122.188736,
          37.297268,
          -122.095976,
          37.406258
        ]
      },
      {
        zip: "94024",
        lat: 37.350388,
        lon: -122.098686,
        bbox: [
          -122.145704,
          37.328539,
          -122.059654,
          37.38553
        ]
      },
      {
        zip: "94025",
        lat: 37.450852,
        lon: -122.182919,
        bbox: [
          -122.229271,
          37.409088,
          -122.139519,
          37.488351
        ]
      },
      {
        zip: "94028",
        lat: 37.374906,
        lon: -122.211364,
        bbox: [
          -122.253952,
          37.320916,
          -122.169786,
          37.425351
        ]
      },
      {
        zip: "94040",
        lat: 37.380272,
        lon: -122.085221,
        bbox: [
          -122.11822,
          37.354068,
          -122.058463,
          37.412699
        ]
      },
      {
        zip: "94041",
        lat: 37.388239,
        lon: -122.075351,
        bbox: [
          -122.095469,
          37.3765,
          -122.0524,
          37.400534
        ]
      },
      {
        zip: "94043",
        lat: 37.411913,
        lon: -122.068919,
        bbox: [
          -122.10831,
          37.38555,
          -122.034672,
          37.436005
        ]
      },
      {
        zip: "94085",
        lat: 37.388617,
        lon: -122.017933,
        bbox: [
          -122.050123,
          37.37645,
          -121.986947,
          37.403006
        ]
      },
      {
        zip: "94086",
        lat: 37.371634,
        lon: -122.023202,
        bbox: [
          -122.060276,
          37.352146,
          -121.982402,
          37.38681
        ]
      },
      {
        zip: "94087",
        lat: 37.351615,
        lon: -122.03668,
        bbox: [
          -122.065192,
          37.33257,
          -121.99578,
          37.375516
        ]
      },
      {
        zip: "94089",
        lat: 37.411916,
        lon: -122.014423,
        bbox: [
          -122.041335,
          37.388448,
          -121.986705,
          37.440952
        ]
      },
      {
        zip: "94301",
        lat: 37.444218,
        lon: -122.149855,
        bbox: [
          -122.171706,
          37.426924,
          -122.130425,
          37.45827
        ]
      },
      {
        zip: "94303",
        lat: 37.450536,
        lon: -122.11936,
        bbox: [
          -122.156522,
          37.415586,
          -122.085199,
          37.487384
        ]
      },
      {
        zip: "94304",
        lat: 37.397253,
        lon: -122.166979,
        bbox: [
          -122.201007,
          37.363359,
          -122.13169,
          37.44678
        ]
      },
      {
        zip: "94305",
        lat: 37.416249,
        lon: -122.170726,
        bbox: [
          -122.194331,
          37.391997,
          -122.14924,
          37.441929
        ]
      },
      {
        zip: "94306",
        lat: 37.4162,
        lon: -122.130858,
        bbox: [
          -122.16021,
          37.38876,
          -122.101295,
          37.43833
        ]
      },
      {
        zip: "94538",
        lat: 37.50656,
        lon: -121.963649,
        bbox: [
          -122.002543,
          37.454186,
          -121.917097,
          37.564286
        ]
      },
      {
        zip: "95002",
        lat: 37.440731,
        lon: -122.000465,
        bbox: [
          -122.045672,
          37.411822,
          -121.959392,
          37.464923
        ]
      },
      {
        zip: "95008",
        lat: 37.279777,
        lon: -121.954822,
        bbox: [
          -121.990884,
          37.256971,
          -121.922452,
          37.301543
        ]
      },
      {
        zip: "95013",
        lat: 37.215315,
        lon: -121.739614,
        bbox: [
          -121.759219,
          37.201129,
          -121.719822,
          37.230303
        ]
      },
      {
        zip: "95014",
        lat: 37.308271,
        lon: -122.079821,
        bbox: [
          -122.143579,
          37.264508,
          -121.995542,
          37.340627
        ]
      },
      {
        zip: "95020",
        lat: 37.014626,
        lon: -121.557198,
        bbox: [
          -121.748345,
          36.892976,
          -121.365438,
          37.120109
        ]
      },
      {
        zip: "95030",
        lat: 37.221646,
        lon: -121.983242,
        bbox: [
          -122.030281,
          37.194693,
          -121.913534,
          37.256128
        ]
      },
      {
        zip: "95032",
        lat: 37.208553,
        lon: -121.923579,
        bbox: [
          -121.99514,
          37.14293,
          -121.863311,
          37.269843
        ]
      },
      {
        zip: "95033",
        lat: 37.157072,
        lon: -121.977697,
        bbox: [
          -122.193062,
          37.064757,
          -121.79596,
          37.323699
        ]
      },
      {
        zip: "95035",
        lat: 37.443196,
        lon: -121.876333,
        bbox: [
          -121.931096,
          37.39611,
          -121.817853,
          37.484637
        ]
      },
      {
        zip: "95037",
        lat: 37.132151,
        lon: -121.678879,
        bbox: [
          -121.84811,
          37.04895,
          -121.480397,
          37.211185
        ]
      },
      {
        zip: "95050",
        lat: 37.350431,
        lon: -121.952405,
        bbox: [
          -121.97029,
          37.32318,
          -121.92968,
          37.37432
        ]
      },
      {
        zip: "95051",
        lat: 37.348311,
        lon: -121.984435,
        bbox: [
          -122.00649,
          37.32291,
          -121.96417,
          37.37778
        ]
      },
      {
        zip: "95053",
        lat: 37.348462,
        lon: -121.937271,
        bbox: [
          -121.94335,
          37.345206,
          -121.93248,
          37.35202
        ]
      },
      {
        zip: "95054",
        lat: 37.393099,
        lon: -121.964796,
        bbox: [
          -121.987117,
          37.37322,
          -121.935639,
          37.419005
        ]
      },
      {
        zip: "95070",
        lat: 37.256255,
        lon: -122.051499,
        bbox: [
          -122.139619,
          37.20799,
          -121.979213,
          37.30016
        ]
      },
      {
        zip: "95110",
        lat: 37.346572,
        lon: -121.909747,
        bbox: [
          -121.94357,
          37.30805,
          -121.867251,
          37.376648
        ]
      },
      {
        zip: "95111",
        lat: 37.284018,
        lon: -121.827288,
        bbox: [
          -121.868117,
          37.25292,
          -121.789016,
          37.31036
        ]
      },
      {
        zip: "95112",
        lat: 37.344599,
        lon: -121.88344,
        bbox: [
          -121.919455,
          37.303478,
          -121.843631,
          37.383411
        ]
      },
      {
        zip: "95113",
        lat: 37.334013,
        lon: -121.890443,
        bbox: [
          -121.899123,
          37.326109,
          -121.881103,
          37.340984
        ]
      },
      {
        zip: "95116",
        lat: 37.350471,
        lon: -121.852554,
        bbox: [
          -121.87426,
          37.329795,
          -121.827006,
          37.368075
        ]
      },
      {
        zip: "95117",
        lat: 37.310072,
        lon: -121.962184,
        bbox: [
          -121.981734,
          37.29431,
          -121.94991,
          37.329937
        ]
      },
      {
        zip: "95118",
        lat: 37.255889,
        lon: -121.889929,
        bbox: [
          -121.910899,
          37.232971,
          -121.868919,
          37.278496
        ]
      },
      {
        zip: "95119",
        lat: 37.227588,
        lon: -121.790843,
        bbox: [
          -121.821589,
          37.207734,
          -121.768706,
          37.255625
        ]
      },
      {
        zip: "95120",
        lat: 37.184287,
        lon: -121.836617,
        bbox: [
          -121.91346,
          37.111889,
          -121.736404,
          37.243775
        ]
      },
      {
        zip: "95121",
        lat: 37.304611,
        lon: -121.809773,
        bbox: [
          -121.843983,
          37.288033,
          -121.771625,
          37.320797
        ]
      },
      {
        zip: "95122",
        lat: 37.329224,
        lon: -121.834821,
        bbox: [
          -121.868262,
          37.310167,
          -121.808001,
          37.350833
        ]
      },
      {
        zip: "95123",
        lat: 37.244811,
        lon: -121.833105,
        bbox: [
          -121.875991,
          37.224098,
          -121.792548,
          37.266045
        ]
      },
      {
        zip: "95124",
        lat: 37.256831,
        lon: -121.922815,
        bbox: [
          -121.95247,
          37.225031,
          -121.896698,
          37.28716
        ]
      },
      {
        zip: "95125",
        lat: 37.295599,
        lon: -121.894071,
        bbox: [
          -121.931686,
          37.271162,
          -121.859869,
          37.32374
        ]
      },
      {
        zip: "95126",
        lat: 37.326922,
        lon: -121.916779,
        bbox: [
          -121.937592,
          37.297222,
          -121.892324,
          37.351219
        ]
      },
      {
        zip: "95127",
        lat: 37.374549,
        lon: -121.787348,
        bbox: [
          -121.846235,
          37.341242,
          -121.72524,
          37.408497
        ]
      },
      {
        zip: "95128",
        lat: 37.315884,
        lon: -121.936431,
        bbox: [
          -121.95351,
          37.29436,
          -121.913856,
          37.338066
        ]
      },
      {
        zip: "95129",
        lat: 37.305958,
        lon: -122.00072,
        bbox: [
          -122.035143,
          37.289476,
          -121.96836,
          37.32312
        ]
      },
      {
        zip: "95130",
        lat: 37.288056,
        lon: -121.981446,
        bbox: [
          -121.994554,
          37.269843,
          -121.961289,
          37.301176
        ]
      },
      {
        zip: "95131",
        lat: 37.387268,
        lon: -121.897948,
        bbox: [
          -121.941725,
          37.368007,
          -121.862864,
          37.406952
        ]
      },
      {
        zip: "95132",
        lat: 37.419953,
        lon: -121.790644,
        bbox: [
          -121.888863,
          37.377957,
          -121.699033,
          37.461911
        ]
      },
      {
        zip: "95133",
        lat: 37.371723,
        lon: -121.860556,
        bbox: [
          -121.891622,
          37.354069,
          -121.836641,
          37.389068
        ]
      },
      {
        zip: "95134",
        lat: 37.430021,
        lon: -121.945263,
        bbox: [
          -121.976924,
          37.380569,
          -121.915176,
          37.469168
        ]
      },
      {
        zip: "95135",
        lat: 37.222842,
        lon: -121.559008,
        bbox: [
          -121.791566,
          37.115994,
          -121.373106,
          37.339345
        ]
      },
      {
        zip: "95136",
        lat: 37.271884,
        lon: -121.852368,
        bbox: [
          -121.878139,
          37.255378,
          -121.810299,
          37.293729
        ]
      },
      {
        zip: "95138",
        lat: 37.246198,
        lon: -121.732841,
        bbox: [
          -121.80951,
          37.200674,
          -121.655503,
          37.299344
        ]
      },
      {
        zip: "95139",
        lat: 37.224877,
        lon: -121.763856,
        bbox: [
          -121.778987,
          37.214341,
          -121.746548,
          37.235438
        ]
      },
      {
        zip: "95140",
        lat: 37.348296,
        lon: -121.640801,
        bbox: [
          -121.770442,
          37.274676,
          -121.52581,
          37.43634
        ]
      },
      {
        zip: "95148",
        lat: 37.332547,
        lon: -121.781403,
        bbox: [
          -121.821871,
          37.311433,
          -121.739125,
          37.353351
        ]
      }
    ]
  },
  {
    id: "wa-king-county",
    name: "King County",
    market: "Seattle",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -122.659718,
      47.028652,
      -120.947888,
      47.836274
    ],
    territories: [
      {
        id: "wa-king-county--seattle",
        name: "Seattle",
        zips: [
          "98101",
          "98102",
          "98103",
          "98104",
          "98105",
          "98106",
          "98107",
          "98108",
          "98109",
          "98112",
          "98116",
          "98117",
          "98118",
          "98119",
          "98121",
          "98122",
          "98126",
          "98133",
          "98134",
          "98136",
          "98144",
          "98146",
          "98154",
          "98155",
          "98164",
          "98168",
          "98174",
          "98177",
          "98195",
          "98199"
        ],
        bbox: [
          -122.47897,
          47.4619,
          -122.200626,
          47.75553
        ]
      },
      {
        id: "wa-king-county--bellevue",
        name: "Bellevue",
        zips: [
          "98004",
          "98005",
          "98006",
          "98007",
          "98008",
          "98027",
          "98040",
          "98075"
        ],
        bbox: [
          -122.234279,
          47.524952,
          -122.067821,
          47.670841
        ]
      },
      {
        id: "wa-king-county--kirkland",
        name: "Kirkland",
        zips: [
          "98011",
          "98028",
          "98033",
          "98034",
          "98039",
          "98072",
          "98115",
          "98125"
        ],
        bbox: [
          -122.283423,
          47.634555,
          -122.139414,
          47.748652
        ]
      },
      {
        id: "wa-king-county--redmond",
        name: "Redmond",
        zips: [
          "98052",
          "98053",
          "98074",
          "98077"
        ],
        bbox: [
          -122.17541,
          47.619972,
          -122.024188,
          47.724207
        ]
      },
      {
        id: "wa-king-county--renton",
        name: "Renton",
        zips: [
          "98031",
          "98032",
          "98055",
          "98056",
          "98057",
          "98058",
          "98059",
          "98178",
          "98188"
        ],
        bbox: [
          -122.264674,
          47.413673,
          -122.109591,
          47.548677
        ]
      }
    ],
    zipPoints: [
      {
        zip: "98004",
        lat: 47.618704,
        lon: -122.205481,
        bbox: [
          -122.235128,
          47.574044,
          -122.180371,
          47.657506
        ]
      },
      {
        zip: "98005",
        lat: 47.614929,
        lon: -122.168091,
        bbox: [
          -122.189192,
          47.579076,
          -122.150794,
          47.66078
        ]
      },
      {
        zip: "98006",
        lat: 47.557721,
        lon: -122.149593,
        bbox: [
          -122.201999,
          47.52482,
          -122.098953,
          47.580251
        ]
      },
      {
        zip: "98007",
        lat: 47.613902,
        lon: -122.143756,
        bbox: [
          -122.15377,
          47.578763,
          -122.128965,
          47.660643
        ]
      },
      {
        zip: "98008",
        lat: 47.605473,
        lon: -122.112172,
        bbox: [
          -122.14029,
          47.564911,
          -122.079301,
          47.64609
        ]
      },
      {
        zip: "98011",
        lat: 47.757351,
        lon: -122.198699,
        bbox: [
          -122.229009,
          47.733001,
          -122.163526,
          47.776745
        ]
      },
      {
        zip: "98027",
        lat: 47.503855,
        lon: -122.001691,
        bbox: [
          -122.136507,
          47.426729,
          -121.883581,
          47.581083
        ]
      },
      {
        zip: "98028",
        lat: 47.751583,
        lon: -122.248948,
        bbox: [
          -122.276137,
          47.725539,
          -122.218452,
          47.777095
        ]
      },
      {
        zip: "98031",
        lat: 47.405554,
        lon: -122.194279,
        bbox: [
          -122.231109,
          47.379656,
          -122.162908,
          47.430282
        ]
      },
      {
        zip: "98032",
        lat: 47.39218,
        lon: -122.258228,
        bbox: [
          -122.309524,
          47.346394,
          -122.217459,
          47.441233
        ]
      },
      {
        zip: "98033",
        lat: 47.676149,
        lon: -122.19265,
        bbox: [
          -122.243423,
          47.641309,
          -122.153855,
          47.704148
        ]
      },
      {
        zip: "98034",
        lat: 47.716102,
        lon: -122.213269,
        bbox: [
          -122.273491,
          47.688545,
          -122.149346,
          47.742854
        ]
      },
      {
        zip: "98039",
        lat: 47.633043,
        lon: -122.239674,
        bbox: [
          -122.263651,
          47.596821,
          -122.209235,
          47.668681
        ]
      },
      {
        zip: "98040",
        lat: 47.566106,
        lon: -122.23199,
        bbox: [
          -122.266832,
          47.517769,
          -122.199007,
          47.613115
        ]
      },
      {
        zip: "98052",
        lat: 47.681444,
        lon: -122.120295,
        bbox: [
          -122.164794,
          47.627183,
          -122.076629,
          47.733618
        ]
      },
      {
        zip: "98053",
        lat: 47.664847,
        lon: -122.020637,
        bbox: [
          -122.08773,
          47.584178,
          -121.949583,
          47.726518
        ]
      },
      {
        zip: "98055",
        lat: 47.44773,
        lon: -122.202048,
        bbox: [
          -122.220274,
          47.422984,
          -122.183631,
          47.473932
        ]
      },
      {
        zip: "98056",
        lat: 47.512805,
        lon: -122.189211,
        bbox: [
          -122.225394,
          47.476805,
          -122.162211,
          47.546094
        ]
      },
      {
        zip: "98057",
        lat: 47.471867,
        lon: -122.219592,
        bbox: [
          -122.253979,
          47.441122,
          -122.174726,
          47.502673
        ]
      },
      {
        zip: "98058",
        lat: 47.440829,
        lon: -122.124942,
        bbox: [
          -122.188918,
          47.390747,
          -122.061204,
          47.477898
        ]
      },
      {
        zip: "98059",
        lat: 47.495634,
        lon: -122.12472,
        bbox: [
          -122.174891,
          47.444337,
          -122.058173,
          47.545478
        ]
      },
      {
        zip: "98072",
        lat: 47.761467,
        lon: -122.131516,
        bbox: [
          -122.180423,
          47.718299,
          -122.079986,
          47.819711
        ]
      },
      {
        zip: "98074",
        lat: 47.62207,
        lon: -122.044353,
        bbox: [
          -122.098154,
          47.598089,
          -121.979225,
          47.657487
        ]
      },
      {
        zip: "98075",
        lat: 47.586827,
        lon: -122.038047,
        bbox: [
          -122.098471,
          47.558959,
          -121.953372,
          47.602915
        ]
      },
      {
        zip: "98077",
        lat: 47.752631,
        lon: -122.057529,
        bbox: [
          -122.122361,
          47.706025,
          -122.007584,
          47.799154
        ]
      },
      {
        zip: "98101",
        lat: 47.610574,
        lon: -122.336134,
        bbox: [
          -122.351255,
          47.603174,
          -122.321353,
          47.618511
        ]
      },
      {
        zip: "98102",
        lat: 47.636303,
        lon: -122.323323,
        bbox: [
          -122.338438,
          47.618467,
          -122.310437,
          47.653024
        ]
      },
      {
        zip: "98103",
        lat: 47.673209,
        lon: -122.342576,
        bbox: [
          -122.358077,
          47.63952,
          -122.325713,
          47.703218
        ]
      },
      {
        zip: "98104",
        lat: 47.600078,
        lon: -122.331815,
        bbox: [
          -122.345442,
          47.590311,
          -122.316783,
          47.611907
        ]
      },
      {
        zip: "98105",
        lat: 47.660947,
        lon: -122.283178,
        bbox: [
          -122.331545,
          47.647176,
          -122.231924,
          47.673985
        ]
      },
      {
        zip: "98106",
        lat: 47.543617,
        lon: -122.353723,
        bbox: [
          -122.372872,
          47.513623,
          -122.3315,
          47.587377
        ]
      },
      {
        zip: "98107",
        lat: 47.667582,
        lon: -122.377963,
        bbox: [
          -122.410879,
          47.649932,
          -122.354463,
          47.676919
        ]
      },
      {
        zip: "98108",
        lat: 47.541138,
        lon: -122.312601,
        bbox: [
          -122.343288,
          47.510158,
          -122.290006,
          47.571987
        ]
      },
      {
        zip: "98109",
        lat: 47.631335,
        lon: -122.344951,
        bbox: [
          -122.358061,
          47.617698,
          -122.326073,
          47.651037
        ]
      },
      {
        zip: "98112",
        lat: 47.632416,
        lon: -122.287263,
        bbox: [
          -122.318654,
          47.613115,
          -122.256908,
          47.647558
        ]
      },
      {
        zip: "98115",
        lat: 47.685436,
        lon: -122.282324,
        bbox: [
          -122.330182,
          47.663757,
          -122.229681,
          47.704308
        ]
      },
      {
        zip: "98116",
        lat: 47.576521,
        lon: -122.397007,
        bbox: [
          -122.425436,
          47.557121,
          -122.374004,
          47.600639
        ]
      },
      {
        zip: "98117",
        lat: 47.688371,
        lon: -122.385469,
        bbox: [
          -122.419548,
          47.673372,
          -122.356917,
          47.706293
        ]
      },
      {
        zip: "98118",
        lat: 47.54236,
        lon: -122.268708,
        bbox: [
          -122.293362,
          47.507142,
          -122.240183,
          47.576115
        ]
      },
      {
        zip: "98119",
        lat: 47.637691,
        lon: -122.370125,
        bbox: [
          -122.387751,
          47.618575,
          -122.356574,
          47.659353
        ]
      },
      {
        zip: "98121",
        lat: 47.614964,
        lon: -122.350186,
        bbox: [
          -122.369576,
          47.60901,
          -122.332975,
          47.618615
        ]
      },
      {
        zip: "98122",
        lat: 47.609854,
        lon: -122.295721,
        bbox: [
          -122.328543,
          47.599995,
          -122.263651,
          47.621242
        ]
      },
      {
        zip: "98125",
        lat: 47.717019,
        lon: -122.299707,
        bbox: [
          -122.330203,
          47.700534,
          -122.262323,
          47.734093
        ]
      },
      {
        zip: "98126",
        lat: 47.550225,
        lon: -122.374024,
        bbox: [
          -122.38268,
          47.51229,
          -122.360053,
          47.591537
        ]
      },
      {
        zip: "98133",
        lat: 47.739909,
        lon: -122.344285,
        bbox: [
          -122.370936,
          47.700515,
          -122.327164,
          47.777794
        ]
      },
      {
        zip: "98134",
        lat: 47.577831,
        lon: -122.337987,
        bbox: [
          -122.360105,
          47.549855,
          -122.316579,
          47.59922
        ]
      },
      {
        zip: "98136",
        lat: 47.53645,
        lon: -122.392692,
        bbox: [
          -122.409757,
          47.512442,
          -122.380735,
          47.560625
        ]
      },
      {
        zip: "98144",
        lat: 47.58585,
        lon: -122.292121,
        bbox: [
          -122.32006,
          47.56899,
          -122.261153,
          47.601745
        ]
      },
      {
        zip: "98146",
        lat: 47.499565,
        lon: -122.360609,
        bbox: [
          -122.399833,
          47.481108,
          -122.333628,
          47.514983
        ]
      },
      {
        zip: "98154",
        lat: 47.606211,
        lon: -122.333792,
        bbox: [
          -122.334674,
          47.605622,
          -122.332911,
          47.606799
        ]
      },
      {
        zip: "98155",
        lat: 47.756087,
        lon: -122.3004,
        bbox: [
          -122.330918,
          47.733403,
          -122.26699,
          47.777687
        ]
      },
      {
        zip: "98164",
        lat: 47.605961,
        lon: -122.332029,
        bbox: [
          -122.332911,
          47.605372,
          -122.331148,
          47.606551
        ]
      },
      {
        zip: "98168",
        lat: 47.488991,
        lon: -122.301909,
        bbox: [
          -122.335985,
          47.466343,
          -122.251569,
          47.514553
        ]
      },
      {
        zip: "98174",
        lat: 47.604569,
        lon: -122.335359,
        bbox: [
          -122.33624,
          47.60398,
          -122.334479,
          47.605158
        ]
      },
      {
        zip: "98177",
        lat: 47.741775,
        lon: -122.373457,
        bbox: [
          -122.398825,
          47.70038,
          -122.355572,
          47.777938
        ]
      },
      {
        zip: "98178",
        lat: 47.499205,
        lon: -122.247435,
        bbox: [
          -122.285645,
          47.474808,
          -122.216305,
          47.521368
        ]
      },
      {
        zip: "98188",
        lat: 47.447557,
        lon: -122.274001,
        bbox: [
          -122.316109,
          47.421503,
          -122.240356,
          47.475007
        ]
      },
      {
        zip: "98195",
        lat: 47.654679,
        lon: -122.307497,
        bbox: [
          -122.312465,
          47.64712,
          -122.301507,
          47.661262
        ]
      },
      {
        zip: "98199",
        lat: 47.651821,
        lon: -122.406329,
        bbox: [
          -122.441231,
          47.625312,
          -122.376224,
          47.678899
        ]
      }
    ]
  },
  {
    id: "nyc-borough-counties",
    name: "New York City",
    market: "NYC",
    status: "Live",
    coverage: "Five-borough coverage",
    refresh: "Daily",
    bbox: [
      -74.303537,
      40.441288,
      -73.655475,
      40.952995
    ],
    territories: [
      {
        id: "nyc-borough-counties--manhattan",
        name: "Manhattan",
        zips: [
          "10001",
          "10002",
          "10003",
          "10004",
          "10005",
          "10006",
          "10007",
          "10009",
          "10010",
          "10011",
          "10012",
          "10013",
          "10014",
          "10016",
          "10017",
          "10018",
          "10019",
          "10020",
          "10021",
          "10022",
          "10023",
          "10024",
          "10025",
          "10026",
          "10027",
          "10028",
          "10029",
          "10030",
          "10031",
          "10032",
          "10033",
          "10034",
          "10035",
          "10036",
          "10037",
          "10038",
          "10039",
          "10040",
          "10044",
          "10065",
          "10069",
          "10075",
          "10103",
          "10110",
          "10111",
          "10112",
          "10115",
          "10119",
          "10128",
          "10152",
          "10153",
          "10154",
          "10162",
          "10165",
          "10167",
          "10168",
          "10169",
          "10170",
          "10171",
          "10172",
          "10173",
          "10174",
          "10177",
          "10199",
          "10271",
          "10278",
          "10279",
          "10280",
          "10282"
        ],
        bbox: [
          -74.058424,
          40.663335,
          -73.895783,
          40.89842
        ]
      },
      {
        id: "nyc-borough-counties--brooklyn",
        name: "Brooklyn",
        zips: [
          "11201",
          "11203",
          "11204",
          "11205",
          "11206",
          "11207",
          "11208",
          "11209",
          "11210",
          "11211",
          "11212",
          "11213",
          "11214",
          "11215",
          "11216",
          "11217",
          "11218",
          "11219",
          "11220",
          "11221",
          "11222",
          "11223",
          "11224",
          "11225",
          "11226",
          "11228",
          "11229",
          "11230",
          "11231",
          "11232",
          "11233",
          "11234",
          "11235",
          "11236",
          "11237",
          "11238",
          "11239",
          "11249"
        ],
        bbox: [
          -74.074517,
          40.535972,
          -73.815154,
          40.754491
        ]
      },
      {
        id: "nyc-borough-counties--queens",
        name: "Queens",
        zips: [
          "11004",
          "11005",
          "11101",
          "11102",
          "11103",
          "11104",
          "11105",
          "11106",
          "11109",
          "11354",
          "11355",
          "11356",
          "11357",
          "11358",
          "11359",
          "11360",
          "11361",
          "11362",
          "11363",
          "11364",
          "11365",
          "11366",
          "11367",
          "11368",
          "11369",
          "11370",
          "11371",
          "11372",
          "11373",
          "11374",
          "11375",
          "11377",
          "11378",
          "11379",
          "11385",
          "11411",
          "11412",
          "11413",
          "11414",
          "11415",
          "11416",
          "11417",
          "11418",
          "11419",
          "11420",
          "11421",
          "11422",
          "11423",
          "11424",
          "11426",
          "11427",
          "11428",
          "11429",
          "11430",
          "11432",
          "11433",
          "11434",
          "11435",
          "11436",
          "11439",
          "11451",
          "11691",
          "11692",
          "11693",
          "11694",
          "11697"
        ],
        bbox: [
          -74.069648,
          40.460495,
          -73.6728,
          40.837729
        ]
      },
      {
        id: "nyc-borough-counties--bronx",
        name: "Bronx",
        zips: [
          "10451",
          "10452",
          "10453",
          "10454",
          "10455",
          "10456",
          "10457",
          "10458",
          "10459",
          "10460",
          "10461",
          "10462",
          "10463",
          "10464",
          "10465",
          "10466",
          "10467",
          "10468",
          "10469",
          "10470",
          "10471",
          "10472",
          "10473",
          "10474",
          "10475"
        ],
        bbox: [
          -73.948668,
          40.774769,
          -73.7332,
          40.928293
        ]
      },
      {
        id: "nyc-borough-counties--staten-island",
        name: "Staten Island",
        zips: [
          "10301",
          "10302",
          "10303",
          "10304",
          "10305",
          "10306",
          "10307",
          "10308",
          "10309",
          "10310",
          "10311",
          "10312",
          "10314"
        ],
        bbox: [
          -74.276787,
          40.462584,
          -74.016603,
          40.6655
        ]
      }
    ],
    zipPoints: [
      {
        zip: "10001",
        lat: 40.750649,
        lon: -73.997298,
        bbox: [
          -74.010148,
          40.743451,
          -73.984076,
          40.759686
        ]
      },
      {
        zip: "10002",
        lat: 40.715969,
        lon: -73.986895,
        bbox: [
          -73.997504,
          40.708895,
          -73.974874,
          40.724136
        ]
      },
      {
        zip: "10003",
        lat: 40.731865,
        lon: -73.989124,
        bbox: [
          -73.999604,
          40.722933,
          -73.979864,
          40.739718
        ]
      },
      {
        zip: "10004",
        lat: 40.693981,
        lon: -74.018256,
        bbox: [
          -74.047207,
          40.68392,
          -74.00745,
          40.707462
        ]
      },
      {
        zip: "10005",
        lat: 40.706215,
        lon: -74.008687,
        bbox: [
          -74.012508,
          40.703189,
          -74.004749,
          40.709294
        ]
      },
      {
        zip: "10006",
        lat: 40.70949,
        lon: -74.013054,
        bbox: [
          -74.016026,
          40.704805,
          -74.009988,
          40.713668
        ]
      },
      {
        zip: "10007",
        lat: 40.713868,
        lon: -74.007866,
        bbox: [
          -74.0137,
          40.709806,
          -74.000746,
          40.717114
        ]
      },
      {
        zip: "10009",
        lat: 40.726392,
        lon: -73.978605,
        bbox: [
          -73.988643,
          40.718612,
          -73.971282,
          40.734975
        ]
      },
      {
        zip: "10010",
        lat: 40.739045,
        lon: -73.982616,
        bbox: [
          -73.994028,
          40.73231,
          -73.971566,
          40.74481
        ]
      },
      {
        zip: "10011",
        lat: 40.74184,
        lon: -74.000528,
        bbox: [
          -74.012359,
          40.731043,
          -73.990798,
          40.751842
        ]
      },
      {
        zip: "10012",
        lat: 40.725625,
        lon: -73.997936,
        bbox: [
          -74.004575,
          40.719782,
          -73.991638,
          40.731828
        ]
      },
      {
        zip: "10013",
        lat: 40.720051,
        lon: -74.004809,
        bbox: [
          -74.016381,
          40.713468,
          -73.994265,
          40.727557
        ]
      },
      {
        zip: "10014",
        lat: 40.734145,
        lon: -74.006026,
        bbox: [
          -74.01238,
          40.725914,
          -73.999555,
          40.742834
        ]
      },
      {
        zip: "10016",
        lat: 40.745182,
        lon: -73.978053,
        bbox: [
          -73.987746,
          40.737686,
          -73.967697,
          40.752197
        ]
      },
      {
        zip: "10017",
        lat: 40.752387,
        lon: -73.972678,
        bbox: [
          -73.981822,
          40.747543,
          -73.964715,
          40.757912
        ]
      },
      {
        zip: "10018",
        lat: 40.755327,
        lon: -73.992696,
        bbox: [
          -74.007203,
          40.749102,
          -73.980888,
          40.762681
        ]
      },
      {
        zip: "10019",
        lat: 40.765815,
        lon: -73.985181,
        bbox: [
          -73.997575,
          40.758645,
          -73.972553,
          40.773325
        ]
      },
      {
        zip: "10020",
        lat: 40.759175,
        lon: -73.980715,
        bbox: [
          -73.98373,
          40.757284,
          -73.977655,
          40.761094
        ]
      },
      {
        zip: "10021",
        lat: 40.76964,
        lon: -73.959018,
        bbox: [
          -73.968441,
          40.764555,
          -73.949042,
          40.775045
        ]
      },
      {
        zip: "10022",
        lat: 40.75857,
        lon: -73.96793,
        bbox: [
          -73.977655,
          40.751717,
          -73.958478,
          40.764898
        ]
      },
      {
        zip: "10023",
        lat: 40.774645,
        lon: -73.978378,
        bbox: [
          -73.996142,
          40.765675,
          -73.963729,
          40.78332
        ]
      },
      {
        zip: "10024",
        lat: 40.785371,
        lon: -73.971335,
        bbox: [
          -73.98814,
          40.776994,
          -73.955778,
          40.79313
        ]
      },
      {
        zip: "10025",
        lat: 40.798251,
        lon: -73.968336,
        bbox: [
          -73.980109,
          40.787815,
          -73.958619,
          40.808806
        ]
      },
      {
        zip: "10026",
        lat: 40.802978,
        lon: -73.953529,
        bbox: [
          -73.961077,
          40.79691,
          -73.944667,
          40.811264
        ]
      },
      {
        zip: "10027",
        lat: 40.811761,
        lon: -73.954606,
        bbox: [
          -73.969222,
          40.803047,
          -73.940404,
          40.82162
        ]
      },
      {
        zip: "10028",
        lat: 40.776447,
        lon: -73.953383,
        bbox: [
          -73.963131,
          40.770121,
          -73.944278,
          40.782213
        ]
      },
      {
        zip: "10029",
        lat: 40.792657,
        lon: -73.947829,
        bbox: [
          -73.964176,
          40.78265,
          -73.931094,
          40.800811
        ]
      },
      {
        zip: "10030",
        lat: 40.818247,
        lon: -73.942834,
        bbox: [
          -73.948677,
          40.812634,
          -73.936227,
          40.824032
        ]
      },
      {
        zip: "10031",
        lat: 40.824804,
        lon: -73.950206,
        bbox: [
          -73.959648,
          40.814187,
          -73.939662,
          40.834326
        ]
      },
      {
        zip: "10032",
        lat: 40.839041,
        lon: -73.942812,
        bbox: [
          -73.950279,
          40.829083,
          -73.934454,
          40.850459
        ]
      },
      {
        zip: "10033",
        lat: 40.847476,
        lon: -73.93551,
        bbox: [
          -73.944069,
          40.830383,
          -73.92708,
          40.856448
        ]
      },
      {
        zip: "10034",
        lat: 40.867444,
        lon: -73.923543,
        bbox: [
          -73.947005,
          40.849755,
          -73.910587,
          40.877645
        ]
      },
      {
        zip: "10035",
        lat: 40.795383,
        lon: -73.929527,
        bbox: [
          -73.947088,
          40.78092,
          -73.913748,
          40.809582
        ]
      },
      {
        zip: "10036",
        lat: 40.759791,
        lon: -73.990685,
        bbox: [
          -74.003767,
          40.754155,
          -73.978116,
          40.765912
        ]
      },
      {
        zip: "10037",
        lat: 40.813027,
        lon: -73.937714,
        bbox: [
          -73.943398,
          40.807026,
          -73.933641,
          40.819144
        ]
      },
      {
        zip: "10038",
        lat: 40.709264,
        lon: -74.002903,
        bbox: [
          -74.010542,
          40.702361,
          -73.996005,
          40.71451
        ]
      },
      {
        zip: "10039",
        lat: 40.826287,
        lon: -73.937526,
        bbox: [
          -73.944031,
          40.817189,
          -73.933982,
          40.835736
        ]
      },
      {
        zip: "10040",
        lat: 40.858097,
        lon: -73.9296,
        bbox: [
          -73.93873,
          40.847026,
          -73.92216,
          40.866836
        ]
      },
      {
        zip: "10044",
        lat: 40.761907,
        lon: -73.949967,
        bbox: [
          -73.961588,
          40.749458,
          -73.940026,
          40.772955
        ]
      },
      {
        zip: "10065",
        lat: 40.764689,
        lon: -73.963264,
        bbox: [
          -73.973214,
          40.75854,
          -73.952308,
          40.770517
        ]
      },
      {
        zip: "10069",
        lat: 40.777382,
        lon: -73.98883,
        bbox: [
          -73.991539,
          40.773974,
          -73.986544,
          40.781041
        ]
      },
      {
        zip: "10075",
        lat: 40.773413,
        lon: -73.956291,
        bbox: [
          -73.965148,
          40.769441,
          -73.947357,
          40.777812
        ]
      },
      {
        zip: "10103",
        lat: 40.76078,
        lon: -73.97767,
        bbox: [
          -73.979513,
          40.759787,
          -73.975831,
          40.761771
        ]
      },
      {
        zip: "10110",
        lat: 40.754499,
        lon: -73.982256,
        bbox: [
          -73.984118,
          40.753481,
          -73.980395,
          40.755516
        ]
      },
      {
        zip: "10111",
        lat: 40.759531,
        lon: -73.978585,
        bbox: [
          -73.980426,
          40.758538,
          -73.976744,
          40.760525
        ]
      },
      {
        zip: "10112",
        lat: 40.758904,
        lon: -73.979044,
        bbox: [
          -73.980886,
          40.757912,
          -73.977201,
          40.759899
        ]
      },
      {
        zip: "10115",
        lat: 40.810852,
        lon: -73.963744,
        bbox: [
          -73.964424,
          40.810373,
          -73.963058,
          40.811331
        ]
      },
      {
        zip: "10119",
        lat: 40.750644,
        lon: -73.992733,
        bbox: [
          -73.994844,
          40.749101,
          -73.990623,
          40.75219
        ]
      },
      {
        zip: "10128",
        lat: 40.781498,
        lon: -73.950199,
        bbox: [
          -73.959921,
          40.773065,
          -73.941937,
          40.787914
        ]
      },
      {
        zip: "10152",
        lat: 40.758404,
        lon: -73.972031,
        bbox: [
          -73.973068,
          40.757749,
          -73.970993,
          40.759059
        ]
      },
      {
        zip: "10153",
        lat: 40.763622,
        lon: -73.972439,
        bbox: [
          -73.973465,
          40.762964,
          -73.971411,
          40.764279
        ]
      },
      {
        zip: "10154",
        lat: 40.757779,
        lon: -73.972487,
        bbox: [
          -73.973524,
          40.757125,
          -73.971451,
          40.758432
        ]
      },
      {
        zip: "10162",
        lat: 40.769267,
        lon: -73.949795,
        bbox: [
          -73.951858,
          40.768263,
          -73.947973,
          40.770085
        ]
      },
      {
        zip: "10165",
        lat: 40.752131,
        lon: -73.978722,
        bbox: [
          -73.979768,
          40.75146,
          -73.977677,
          40.752801
        ]
      },
      {
        zip: "10167",
        lat: 40.754649,
        lon: -73.974771,
        bbox: [
          -73.975807,
          40.753994,
          -73.973735,
          40.755303
        ]
      },
      {
        zip: "10168",
        lat: 40.751448,
        lon: -73.977103,
        bbox: [
          -73.978159,
          40.750775,
          -73.976048,
          40.752119
        ]
      },
      {
        zip: "10169",
        lat: 40.754515,
        lon: -73.976393,
        bbox: [
          -73.976974,
          40.754055,
          -73.975807,
          40.754974
        ]
      },
      {
        zip: "10170",
        lat: 40.752625,
        lon: -73.975877,
        bbox: [
          -73.977107,
          40.751441,
          -73.974648,
          40.753811
        ]
      },
      {
        zip: "10171",
        lat: 40.755899,
        lon: -73.973858,
        bbox: [
          -73.974897,
          40.755243,
          -73.97282,
          40.756556
        ]
      },
      {
        zip: "10172",
        lat: 40.755273,
        lon: -73.974315,
        bbox: [
          -73.975352,
          40.754619,
          -73.973276,
          40.755928
        ]
      },
      {
        zip: "10173",
        lat: 40.754131,
        lon: -73.979364,
        bbox: [
          -73.980395,
          40.753481,
          -73.978332,
          40.754783
        ]
      },
      {
        zip: "10174",
        lat: 40.751441,
        lon: -73.975003,
        bbox: [
          -73.976048,
          40.750766,
          -73.973959,
          40.752116
        ]
      },
      {
        zip: "10177",
        lat: 40.755139,
        lon: -73.975934,
        bbox: [
          -73.976516,
          40.754678,
          -73.975352,
          40.7556
        ]
      },
      {
        zip: "10199",
        lat: 40.751383,
        lon: -73.997152,
        bbox: [
          -74.00143,
          40.750241,
          -73.993948,
          40.752723
        ]
      },
      {
        zip: "10271",
        lat: 40.708236,
        lon: -74.010541,
        bbox: [
          -74.011248,
          40.707694,
          -74.009829,
          40.708797
        ]
      },
      {
        zip: "10278",
        lat: 40.715138,
        lon: -74.003717,
        bbox: [
          -74.00542,
          40.713958,
          -74.002115,
          40.71628
        ]
      },
      {
        zip: "10279",
        lat: 40.712626,
        lon: -74.008669,
        bbox: [
          -74.009668,
          40.711995,
          -74.007666,
          40.713256
        ]
      },
      {
        zip: "10280",
        lat: 40.709705,
        lon: -74.016586,
        bbox: [
          -74.019337,
          40.704201,
          -74.0137,
          40.714767
        ]
      },
      {
        zip: "10282",
        lat: 40.716381,
        lon: -74.015004,
        bbox: [
          -74.017606,
          40.713544,
          -74.012292,
          40.719086
        ]
      },
      {
        zip: "10301",
        lat: 40.627564,
        lon: -74.096141,
        bbox: [
          -74.119669,
          40.600135,
          -74.07,
          40.649077
        ]
      },
      {
        zip: "10302",
        lat: 40.630806,
        lon: -74.137664,
        bbox: [
          -74.148227,
          40.616608,
          -74.126888,
          40.642091
        ]
      },
      {
        zip: "10303",
        lat: 40.632073,
        lon: -74.169074,
        bbox: [
          -74.195988,
          40.609288,
          -74.143086,
          40.645462
        ]
      },
      {
        zip: "10304",
        lat: 40.605467,
        lon: -74.094243,
        bbox: [
          -74.123112,
          40.577581,
          -74.068075,
          40.637972
        ]
      },
      {
        zip: "10305",
        lat: 40.595688,
        lon: -74.0755,
        bbox: [
          -74.101976,
          40.566718,
          -74.052999,
          40.626925
        ]
      },
      {
        zip: "10306",
        lat: 40.571706,
        lon: -74.124466,
        bbox: [
          -74.169835,
          40.546968,
          -74.085802,
          40.602137
        ]
      },
      {
        zip: "10307",
        lat: 40.507728,
        lon: -74.242302,
        bbox: [
          -74.255713,
          40.496044,
          -74.228304,
          40.520223
        ]
      },
      {
        zip: "10308",
        lat: 40.553097,
        lon: -74.151285,
        bbox: [
          -74.165894,
          40.535519,
          -74.133826,
          40.570387
        ]
      },
      {
        zip: "10309",
        lat: 40.530003,
        lon: -74.218979,
        bbox: [
          -74.248007,
          40.501553,
          -74.183168,
          40.558169
        ]
      },
      {
        zip: "10310",
        lat: 40.632612,
        lon: -74.116148,
        bbox: [
          -74.132058,
          40.620688,
          -74.102526,
          40.645982
        ]
      },
      {
        zip: "10311",
        lat: 40.605231,
        lon: -74.179534,
        bbox: [
          -74.182464,
          40.602927,
          -74.176962,
          40.607867
        ]
      },
      {
        zip: "10312",
        lat: 40.545007,
        lon: -74.18088,
        bbox: [
          -74.213164,
          40.519281,
          -74.146095,
          40.576286
        ]
      },
      {
        zip: "10314",
        lat: 40.601048,
        lon: -74.163953,
        bbox: [
          -74.205962,
          40.561078,
          -74.105349,
          40.635172
        ]
      },
      {
        zip: "10451",
        lat: 40.820958,
        lon: -73.923825,
        bbox: [
          -73.933059,
          40.807876,
          -73.908403,
          40.831039
        ]
      },
      {
        zip: "10452",
        lat: 40.837791,
        lon: -73.923339,
        bbox: [
          -73.933459,
          40.826854,
          -73.911143,
          40.846843
        ]
      },
      {
        zip: "10453",
        lat: 40.852508,
        lon: -73.913291,
        bbox: [
          -73.927296,
          40.844976,
          -73.899949,
          40.861017
        ]
      },
      {
        zip: "10454",
        lat: 40.805583,
        lon: -73.916595,
        bbox: [
          -73.931801,
          40.796686,
          -73.902184,
          40.814333
        ]
      },
      {
        zip: "10455",
        lat: 40.814798,
        lon: -73.908601,
        bbox: [
          -73.920913,
          40.808531,
          -73.895428,
          40.821277
        ]
      },
      {
        zip: "10456",
        lat: 40.830669,
        lon: -73.908161,
        bbox: [
          -73.92064,
          40.817925,
          -73.896369,
          40.842753
        ]
      },
      {
        zip: "10457",
        lat: 40.845707,
        lon: -73.897923,
        bbox: [
          -73.913137,
          40.834343,
          -73.88382,
          40.85742
        ]
      },
      {
        zip: "10458",
        lat: 40.862486,
        lon: -73.886448,
        bbox: [
          -73.899949,
          40.850949,
          -73.873927,
          40.878419
        ]
      },
      {
        zip: "10459",
        lat: 40.825692,
        lon: -73.892998,
        bbox: [
          -73.90417,
          40.815683,
          -73.879983,
          40.835397
        ]
      },
      {
        zip: "10460",
        lat: 40.842738,
        lon: -73.878901,
        bbox: [
          -73.896966,
          40.830477,
          -73.862943,
          40.856798
        ]
      },
      {
        zip: "10461",
        lat: 40.846741,
        lon: -73.840788,
        bbox: [
          -73.86192,
          40.829079,
          -73.82539,
          40.858718
        ]
      },
      {
        zip: "10462",
        lat: 40.842959,
        lon: -73.858676,
        bbox: [
          -73.872343,
          40.828447,
          -73.839908,
          40.857983
        ]
      },
      {
        zip: "10463",
        lat: 40.888448,
        lon: -73.899025,
        bbox: [
          -73.924974,
          40.861878,
          -73.878012,
          40.911324
        ]
      },
      {
        zip: "10464",
        lat: 40.868082,
        lon: -73.800682,
        bbox: [
          -73.820461,
          40.836336,
          -73.781314,
          40.888999
        ]
      },
      {
        zip: "10465",
        lat: 40.828344,
        lon: -73.822353,
        bbox: [
          -73.842812,
          40.804148,
          -73.790105,
          40.862482
        ]
      },
      {
        zip: "10466",
        lat: 40.891026,
        lon: -73.846043,
        bbox: [
          -73.86538,
          40.879224,
          -73.819558,
          40.90478
        ]
      },
      {
        zip: "10467",
        lat: 40.875262,
        lon: -73.872027,
        bbox: [
          -73.887331,
          40.855407,
          -73.855691,
          40.896693
        ]
      },
      {
        zip: "10468",
        lat: 40.86815,
        lon: -73.899812,
        bbox: [
          -73.91929,
          40.856774,
          -73.884782,
          40.882906
        ]
      },
      {
        zip: "10469",
        lat: 40.868509,
        lon: -73.846691,
        bbox: [
          -73.86288,
          40.855939,
          -73.826524,
          40.884212
        ]
      },
      {
        zip: "10470",
        lat: 40.89602,
        lon: -73.867979,
        bbox: [
          -73.880492,
          40.879948,
          -73.844901,
          40.910044
        ]
      },
      {
        zip: "10471",
        lat: 40.899984,
        lon: -73.906751,
        bbox: [
          -73.920956,
          40.884867,
          -73.896409,
          40.915282
        ]
      },
      {
        zip: "10472",
        lat: 40.829684,
        lon: -73.869373,
        bbox: [
          -73.884568,
          40.82297,
          -73.845045,
          40.836569
        ]
      },
      {
        zip: "10473",
        lat: 40.818182,
        lon: -73.858831,
        bbox: [
          -73.884411,
          40.804421,
          -73.840073,
          40.828637
        ]
      },
      {
        zip: "10474",
        lat: 40.810554,
        lon: -73.884576,
        bbox: [
          -73.902988,
          40.800811,
          -73.868132,
          40.82297
        ]
      },
      {
        zip: "10475",
        lat: 40.875292,
        lon: -73.82701,
        bbox: [
          -73.838743,
          40.859194,
          -73.815165,
          40.890163
        ]
      },
      {
        zip: "11004",
        lat: 40.746191,
        lon: -73.711507,
        bbox: [
          -73.722934,
          40.736157,
          -73.700925,
          40.756427
        ]
      },
      {
        zip: "11005",
        lat: 40.756643,
        lon: -73.71424,
        bbox: [
          -73.721489,
          40.751912,
          -73.707825,
          40.75973
        ]
      },
      {
        zip: "11101",
        lat: 40.746728,
        lon: -73.939151,
        bbox: [
          -73.96262,
          40.727688,
          -73.909847,
          40.762879
        ]
      },
      {
        zip: "11102",
        lat: 40.771648,
        lon: -73.926126,
        bbox: [
          -73.937858,
          40.763574,
          -73.914247,
          40.778117
        ]
      },
      {
        zip: "11103",
        lat: 40.762596,
        lon: -73.913282,
        bbox: [
          -73.922832,
          40.753304,
          -73.902025,
          40.771523
        ]
      },
      {
        zip: "11104",
        lat: 40.744845,
        lon: -73.920468,
        bbox: [
          -73.928168,
          40.735784,
          -73.909443,
          40.751637
        ]
      },
      {
        zip: "11105",
        lat: 40.779087,
        lon: -73.906522,
        bbox: [
          -73.922002,
          40.767417,
          -73.891196,
          40.790945
        ]
      },
      {
        zip: "11106",
        lat: 40.761935,
        lon: -73.931706,
        bbox: [
          -73.944715,
          40.752847,
          -73.918422,
          40.77173
        ]
      },
      {
        zip: "11109",
        lat: 40.746292,
        lon: -73.957006,
        bbox: [
          -73.959725,
          40.743872,
          -73.954804,
          40.748828
        ]
      },
      {
        zip: "11201",
        lat: 40.694812,
        lon: -73.990124,
        bbox: [
          -74.008425,
          40.683319,
          -73.977098,
          40.705907
        ]
      },
      {
        zip: "11203",
        lat: 40.649569,
        lon: -73.934327,
        bbox: [
          -73.94764,
          40.634767,
          -73.919729,
          40.663904
        ]
      },
      {
        zip: "11204",
        lat: 40.618815,
        lon: -73.984942,
        bbox: [
          -74.000824,
          40.606517,
          -73.972959,
          40.635516
        ]
      },
      {
        zip: "11205",
        lat: 40.696584,
        lon: -73.968056,
        bbox: [
          -73.980729,
          40.687415,
          -73.951444,
          40.709378
        ]
      },
      {
        zip: "11206",
        lat: 40.70187,
        lon: -73.942552,
        bbox: [
          -73.957843,
          40.691599,
          -73.927588,
          40.712834
        ]
      },
      {
        zip: "11207",
        lat: 40.670157,
        lon: -73.893835,
        bbox: [
          -73.916046,
          40.645095,
          -73.873384,
          40.693405
        ]
      },
      {
        zip: "11208",
        lat: 40.674847,
        lon: -73.87248,
        bbox: [
          -73.889607,
          40.657125,
          -73.855685,
          40.69515
        ]
      },
      {
        zip: "11209",
        lat: 40.621803,
        lon: -74.03015,
        bbox: [
          -74.041916,
          40.602828,
          -74.015499,
          40.638821
        ]
      },
      {
        zip: "11210",
        lat: 40.62806,
        lon: -73.946309,
        bbox: [
          -73.9584,
          40.611037,
          -73.933612,
          40.640344
        ]
      },
      {
        zip: "11211",
        lat: 40.714257,
        lon: -73.946015,
        bbox: [
          -73.964849,
          40.700822,
          -73.922711,
          40.725233
        ]
      },
      {
        zip: "11212",
        lat: 40.662905,
        lon: -73.913071,
        bbox: [
          -73.931607,
          40.654135,
          -73.898807,
          40.675507
        ]
      },
      {
        zip: "11213",
        lat: 40.671155,
        lon: -73.936266,
        bbox: [
          -73.948025,
          40.663192,
          -73.924389,
          40.680814
        ]
      },
      {
        zip: "11214",
        lat: 40.59969,
        lon: -73.996372,
        bbox: [
          -74.014775,
          40.579646,
          -73.980274,
          40.616314
        ]
      },
      {
        zip: "11215",
        lat: 40.662568,
        lon: -73.986851,
        bbox: [
          -74.002144,
          40.644119,
          -73.970409,
          40.680033
        ]
      },
      {
        zip: "11216",
        lat: 40.680844,
        lon: -73.949222,
        bbox: [
          -73.957974,
          40.669705,
          -73.937398,
          40.692403
        ]
      },
      {
        zip: "11217",
        lat: 40.682454,
        lon: -73.979515,
        bbox: [
          -73.990867,
          40.673293,
          -73.97064,
          40.689863
        ]
      },
      {
        zip: "11218",
        lat: 40.64312,
        lon: -73.976446,
        bbox: [
          -73.991929,
          40.630253,
          -73.965027,
          40.658723
        ]
      },
      {
        zip: "11219",
        lat: 40.63262,
        lon: -73.99677,
        bbox: [
          -74.012702,
          40.619677,
          -73.981181,
          40.647101
        ]
      },
      {
        zip: "11220",
        lat: 40.641026,
        lon: -74.016688,
        bbox: [
          -74.038471,
          40.628656,
          -73.997734,
          40.652453
        ]
      },
      {
        zip: "11221",
        lat: 40.691426,
        lon: -73.927626,
        bbox: [
          -73.945642,
          40.683601,
          -73.908853,
          40.701762
        ]
      },
      {
        zip: "11222",
        lat: 40.728611,
        lon: -73.947654,
        bbox: [
          -73.962672,
          40.718047,
          -73.927171,
          40.739421
        ]
      },
      {
        zip: "11223",
        lat: 40.597091,
        lon: -73.973469,
        bbox: [
          -73.98748,
          40.582784,
          -73.959061,
          40.609986
        ]
      },
      {
        zip: "11224",
        lat: 40.57657,
        lon: -73.989012,
        bbox: [
          -74.013131,
          40.569596,
          -73.959414,
          40.583333
        ]
      },
      {
        zip: "11225",
        lat: 40.663119,
        lon: -73.953867,
        bbox: [
          -73.965025,
          40.654871,
          -73.939978,
          40.671352
        ]
      },
      {
        zip: "11226",
        lat: 40.646409,
        lon: -73.956663,
        bbox: [
          -73.967546,
          40.634065,
          -73.945522,
          40.656599
        ]
      },
      {
        zip: "11228",
        lat: 40.616725,
        lon: -74.013432,
        bbox: [
          -74.028972,
          40.602014,
          -73.997871,
          40.631033
        ]
      },
      {
        zip: "11229",
        lat: 40.600483,
        lon: -73.944564,
        bbox: [
          -73.96238,
          40.58458,
          -73.917656,
          40.616046
        ]
      },
      {
        zip: "11230",
        lat: 40.622089,
        lon: -73.96519,
        bbox: [
          -73.979405,
          40.608814,
          -73.953099,
          40.636688
        ]
      },
      {
        zip: "11231",
        lat: 40.677611,
        lon: -74.004723,
        bbox: [
          -74.02002,
          40.664651,
          -73.98808,
          40.687956
        ]
      },
      {
        zip: "11232",
        lat: 40.655909,
        lon: -74.005827,
        bbox: [
          -74.024406,
          40.64341,
          -73.991673,
          40.671568
        ]
      },
      {
        zip: "11233",
        lat: 40.678302,
        lon: -73.919932,
        bbox: [
          -73.938223,
          40.666827,
          -73.902535,
          40.687213
        ]
      },
      {
        zip: "11234",
        lat: 40.607223,
        lon: -73.911098,
        bbox: [
          -73.944827,
          40.576643,
          -73.876695,
          40.642725
        ]
      },
      {
        zip: "11235",
        lat: 40.584072,
        lon: -73.943443,
        bbox: [
          -73.974638,
          40.573438,
          -73.89695,
          40.595603
        ]
      },
      {
        zip: "11236",
        lat: 40.639491,
        lon: -73.900967,
        bbox: [
          -73.921696,
          40.621851,
          -73.8763,
          40.657372
        ]
      },
      {
        zip: "11237",
        lat: 40.704259,
        lon: -73.921069,
        bbox: [
          -73.934802,
          40.689863,
          -73.90159,
          40.716478
        ]
      },
      {
        zip: "11238",
        lat: 40.671103,
        lon: -73.966347,
        bbox: [
          -73.98023,
          40.648258,
          -73.954801,
          40.690142
        ]
      },
      {
        zip: "11239",
        lat: 40.647324,
        lon: -73.87138,
        bbox: [
          -73.891252,
          40.633773,
          -73.855021,
          40.660452
        ]
      },
      {
        zip: "11249",
        lat: 40.711304,
        lon: -73.963166,
        bbox: [
          -73.969941,
          40.697636,
          -73.954183,
          40.725097
        ]
      },
      {
        zip: "11354",
        lat: 40.768577,
        lon: -73.827389,
        bbox: [
          -73.851301,
          40.754541,
          -73.803985,
          40.778617
        ]
      },
      {
        zip: "11355",
        lat: 40.751435,
        lon: -73.821227,
        bbox: [
          -73.837917,
          40.738909,
          -73.807506,
          40.763153
        ]
      },
      {
        zip: "11356",
        lat: 40.784871,
        lon: -73.841527,
        bbox: [
          -73.859529,
          40.771434,
          -73.825285,
          40.798505
        ]
      },
      {
        zip: "11357",
        lat: 40.786316,
        lon: -73.811001,
        bbox: [
          -73.832149,
          40.773482,
          -73.790583,
          40.801011
        ]
      },
      {
        zip: "11358",
        lat: 40.760363,
        lon: -73.796525,
        bbox: [
          -73.809549,
          40.748366,
          -73.780088,
          40.774848
        ]
      },
      {
        zip: "11359",
        lat: 40.791605,
        lon: -73.776724,
        bbox: [
          -73.78332,
          40.786297,
          -73.770631,
          40.79674
        ]
      },
      {
        zip: "11360",
        lat: 40.780419,
        lon: -73.781838,
        bbox: [
          -73.795086,
          40.769967,
          -73.76402,
          40.791749
        ]
      },
      {
        zip: "11361",
        lat: 40.763905,
        lon: -73.772961,
        bbox: [
          -73.789576,
          40.751507,
          -73.756256,
          40.774474
        ]
      },
      {
        zip: "11362",
        lat: 40.758986,
        lon: -73.735849,
        bbox: [
          -73.759206,
          40.743645,
          -73.713325,
          40.772449
        ]
      },
      {
        zip: "11363",
        lat: 40.772583,
        lon: -73.746471,
        bbox: [
          -73.755573,
          40.76408,
          -73.733962,
          40.782643
        ]
      },
      {
        zip: "11364",
        lat: 40.746251,
        lon: -73.756062,
        bbox: [
          -73.779806,
          40.732583,
          -73.732703,
          40.759455
        ]
      },
      {
        zip: "11365",
        lat: 40.739836,
        lon: -73.795024,
        bbox: [
          -73.814309,
          40.727172,
          -73.772861,
          40.751895
        ]
      },
      {
        zip: "11366",
        lat: 40.731121,
        lon: -73.780458,
        bbox: [
          -73.810886,
          40.719912,
          -73.756774,
          40.74583
        ]
      },
      {
        zip: "11367",
        lat: 40.730474,
        lon: -73.822749,
        bbox: [
          -73.837696,
          40.716063,
          -73.806323,
          40.743381
        ]
      },
      {
        zip: "11368",
        lat: 40.749614,
        lon: -73.852604,
        bbox: [
          -73.872716,
          40.734271,
          -73.832181,
          40.765428
        ]
      },
      {
        zip: "11369",
        lat: 40.763491,
        lon: -73.872219,
        bbox: [
          -73.887731,
          40.755932,
          -73.85464,
          40.771871
        ]
      },
      {
        zip: "11370",
        lat: 40.77555,
        lon: -73.887632,
        bbox: [
          -73.902025,
          40.754389,
          -73.870786,
          40.798404
        ]
      },
      {
        zip: "11371",
        lat: 40.774411,
        lon: -73.873272,
        bbox: [
          -73.889424,
          40.763729,
          -73.855048,
          40.786038
        ]
      },
      {
        zip: "11372",
        lat: 40.751719,
        lon: -73.88367,
        bbox: [
          -73.897309,
          40.746231,
          -73.869739,
          40.758464
        ]
      },
      {
        zip: "11373",
        lat: 40.738945,
        lon: -73.878561,
        bbox: [
          -73.891829,
          40.727869,
          -73.864577,
          40.748925
        ]
      },
      {
        zip: "11374",
        lat: 40.726457,
        lon: -73.861459,
        bbox: [
          -73.873589,
          40.710347,
          -73.851137,
          40.736954
        ]
      },
      {
        zip: "11375",
        lat: 40.723146,
        lon: -73.843696,
        bbox: [
          -73.858522,
          40.706395,
          -73.825705,
          40.743334
        ]
      },
      {
        zip: "11377",
        lat: 40.744775,
        lon: -73.90516,
        bbox: [
          -73.925834,
          40.72855,
          -73.888566,
          40.767417
        ]
      },
      {
        zip: "11378",
        lat: 40.724909,
        lon: -73.910249,
        bbox: [
          -73.93742,
          40.712857,
          -73.886199,
          40.736826
        ]
      },
      {
        zip: "11379",
        lat: 40.717061,
        lon: -73.880519,
        bbox: [
          -73.902854,
          40.706371,
          -73.859632,
          40.730724
        ]
      },
      {
        zip: "11385",
        lat: 40.701068,
        lon: -73.890135,
        bbox: [
          -73.92404,
          40.682397,
          -73.852151,
          40.714008
        ]
      },
      {
        zip: "11411",
        lat: 40.694064,
        lon: -73.736265,
        bbox: [
          -73.749152,
          40.683223,
          -73.725798,
          40.70296
        ]
      },
      {
        zip: "11412",
        lat: 40.69802,
        lon: -73.759081,
        bbox: [
          -73.775693,
          40.682775,
          -73.745599,
          40.710317
        ]
      },
      {
        zip: "11413",
        lat: 40.669993,
        lon: -73.751172,
        bbox: [
          -73.768189,
          40.645358,
          -73.732403,
          40.690131
        ]
      },
      {
        zip: "11414",
        lat: 40.658144,
        lon: -73.844803,
        bbox: [
          -73.863171,
          40.644232,
          -73.82641,
          40.675021
        ]
      },
      {
        zip: "11415",
        lat: 40.708085,
        lon: -73.828044,
        bbox: [
          -73.835977,
          40.700765,
          -73.818313,
          40.716063
        ]
      },
      {
        zip: "11416",
        lat: 40.684586,
        lon: -73.849713,
        bbox: [
          -73.866295,
          40.679073,
          -73.834791,
          40.691297
        ]
      },
      {
        zip: "11417",
        lat: 40.676406,
        lon: -73.844595,
        bbox: [
          -73.862484,
          40.666759,
          -73.83094,
          40.685682
        ]
      },
      {
        zip: "11418",
        lat: 40.700315,
        lon: -73.836019,
        bbox: [
          -73.854746,
          40.689162,
          -73.813719,
          40.711825
        ]
      },
      {
        zip: "11419",
        lat: 40.688612,
        lon: -73.823062,
        bbox: [
          -73.837776,
          40.679418,
          -73.808017,
          40.697153
        ]
      },
      {
        zip: "11420",
        lat: 40.673502,
        lon: -73.817702,
        bbox: [
          -73.836981,
          40.662806,
          -73.801221,
          40.68706
        ]
      },
      {
        zip: "11421",
        lat: 40.694035,
        lon: -73.858659,
        bbox: [
          -73.870802,
          40.683189,
          -73.844315,
          40.703392
        ]
      },
      {
        zip: "11422",
        lat: 40.660618,
        lon: -73.736488,
        bbox: [
          -73.752019,
          40.634631,
          -73.724787,
          40.685121
        ]
      },
      {
        zip: "11423",
        lat: 40.715669,
        lon: -73.768299,
        bbox: [
          -73.782016,
          40.705087,
          -73.752901,
          40.730193
        ]
      },
      {
        zip: "11424",
        lat: 40.713968,
        lon: -73.828087,
        bbox: [
          -73.83073,
          40.712712,
          -73.826322,
          40.715074
        ]
      },
      {
        zip: "11426",
        lat: 40.736407,
        lon: -73.722357,
        bbox: [
          -73.732911,
          40.722595,
          -73.710485,
          40.754128
        ]
      },
      {
        zip: "11427",
        lat: 40.730942,
        lon: -73.745716,
        bbox: [
          -73.766244,
          40.717934,
          -73.726112,
          40.743854
        ]
      },
      {
        zip: "11428",
        lat: 40.720993,
        lon: -73.742203,
        bbox: [
          -73.757642,
          40.713325,
          -73.729503,
          40.729358
        ]
      },
      {
        zip: "11429",
        lat: 40.709556,
        lon: -73.73848,
        bbox: [
          -73.753708,
          40.696886,
          -73.726503,
          40.720483
        ]
      },
      {
        zip: "11430",
        lat: 40.646996,
        lon: -73.787081,
        bbox: [
          -73.832705,
          40.619234,
          -73.746153,
          40.666333
        ]
      },
      {
        zip: "11432",
        lat: 40.714934,
        lon: -73.792955,
        bbox: [
          -73.811769,
          40.70146,
          -73.773571,
          40.728425
        ]
      },
      {
        zip: "11433",
        lat: 40.69809,
        lon: -73.786752,
        bbox: [
          -73.804129,
          40.686812,
          -73.769895,
          40.708596
        ]
      },
      {
        zip: "11434",
        lat: 40.676836,
        lon: -73.77623,
        bbox: [
          -73.802162,
          40.65616,
          -73.758004,
          40.69665
        ]
      },
      {
        zip: "11435",
        lat: 40.70108,
        lon: -73.80964,
        bbox: [
          -73.825705,
          40.682897,
          -73.793464,
          40.719062
        ]
      },
      {
        zip: "11436",
        lat: 40.675864,
        lon: -73.796647,
        bbox: [
          -73.805891,
          40.666545,
          -73.788085,
          40.686461
        ]
      },
      {
        zip: "11439",
        lat: 40.721935,
        lon: -73.794587,
        bbox: [
          -73.799001,
          40.717543,
          -73.790293,
          40.725776
        ]
      },
      {
        zip: "11451",
        lat: 40.701188,
        lon: -73.795778,
        bbox: [
          -73.799341,
          40.698199,
          -73.792368,
          40.704032
        ]
      },
      {
        zip: "11691",
        lat: 40.601611,
        lon: -73.76178,
        bbox: [
          -73.789262,
          40.590723,
          -73.737977,
          40.614291
        ]
      },
      {
        zip: "11692",
        lat: 40.593569,
        lon: -73.791917,
        bbox: [
          -73.805401,
          40.585397,
          -73.769639,
          40.605621
        ]
      },
      {
        zip: "11693",
        lat: 40.596541,
        lon: -73.816692,
        bbox: [
          -73.834847,
          40.582807,
          -73.801338,
          40.615244
        ]
      },
      {
        zip: "11694",
        lat: 40.575314,
        lon: -73.851235,
        bbox: [
          -73.883131,
          40.561837,
          -73.815635,
          40.588048
        ]
      },
      {
        zip: "11697",
        lat: 40.557132,
        lon: -73.913722,
        bbox: [
          -73.940737,
          40.54182,
          -73.879379,
          40.568906
        ]
      }
    ]
  },
  {
    id: "ca-riverside-san-bernardino",
    name: "Inland Empire",
    market: "Riverside / San Bernardino",
    status: "Live",
    coverage: "Strong coverage",
    refresh: "Daily",
    bbox: [
      -118.096245,
      33.235269,
      -113.837505,
      35.9999
    ],
    territories: [
      {
        id: "ca-riverside-san-bernardino--riverside",
        name: "Riverside",
        zips: [
          "92501",
          "92503",
          "92504",
          "92505",
          "92506",
          "92507",
          "92508",
          "92509",
          "92518",
          "92521",
          "92553",
          "92557"
        ],
        bbox: [
          -117.543461,
          33.86085,
          -117.259335,
          34.031108
        ]
      },
      {
        id: "ca-riverside-san-bernardino--san-bernardino",
        name: "San Bernardino",
        zips: [
          "92324",
          "92346",
          "92354",
          "92369",
          "92374",
          "92376",
          "92385",
          "92401",
          "92404",
          "92405",
          "92407",
          "92408",
          "92410",
          "92411",
          "92415"
        ],
        bbox: [
          -117.46536,
          34.035139,
          -117.142824,
          34.25794
        ]
      },
      {
        id: "ca-riverside-san-bernardino--ontario",
        name: "Ontario",
        zips: [
          "91752",
          "91761",
          "91762",
          "91764",
          "91786",
          "92337"
        ],
        bbox: [
          -117.695663,
          33.965879,
          -117.511285,
          34.102657
        ]
      },
      {
        id: "ca-riverside-san-bernardino--corona",
        name: "Corona",
        zips: [
          "92860",
          "92879",
          "92880",
          "92881",
          "92882",
          "92883",
          "92887"
        ],
        bbox: [
          -117.688373,
          33.790791,
          -117.468403,
          33.925482
        ]
      },
      {
        id: "ca-riverside-san-bernardino--rancho-cucamonga",
        name: "Rancho Cucamonga",
        zips: [
          "91701",
          "91730",
          "91737",
          "91739",
          "91784",
          "92335",
          "92336",
          "92358"
        ],
        bbox: [
          -117.650543,
          34.068989,
          -117.465942,
          34.187757
        ]
      },
      {
        id: "ca-riverside-san-bernardino--palm-springs",
        name: "Palm Springs",
        zips: [
          "92234",
          "92240",
          "92258",
          "92260",
          "92262",
          "92264",
          "92270",
          "92276",
          "92282",
          "92549",
          "92561"
        ],
        bbox: [
          -116.704076,
          33.58685,
          -116.423459,
          33.957646
        ]
      },
      {
        id: "ca-riverside-san-bernardino--chino",
        name: "Chino",
        zips: [
          "91708",
          "91709",
          "91710",
          "91763",
          "91766"
        ],
        bbox: [
          -117.746187,
          33.914133,
          -117.588959,
          34.058303
        ]
      },
      {
        id: "ca-riverside-san-bernardino--temecula",
        name: "Temecula",
        zips: [
          "92028",
          "92590",
          "92591",
          "92592"
        ],
        bbox: [
          -117.218668,
          33.422372,
          -117.042596,
          33.564205
        ]
      },
      {
        id: "ca-riverside-san-bernardino--murrieta",
        name: "Murrieta",
        zips: [
          "92562",
          "92563",
          "92595"
        ],
        bbox: [
          -117.292978,
          33.503179,
          -117.105527,
          33.651795
        ]
      },
      {
        id: "ca-riverside-san-bernardino--menifee",
        name: "Menifee",
        zips: [
          "92532",
          "92548",
          "92570",
          "92571",
          "92584",
          "92585",
          "92586",
          "92587",
          "92596"
        ],
        bbox: [
          -117.269197,
          33.616491,
          -117.107719,
          33.768253
        ]
      }
    ],
    zipPoints: [
      {
        zip: "91701",
        lat: 34.137833,
        lon: -117.600347,
        bbox: [
          -117.636916,
          34.121461,
          -117.545262,
          34.165182
        ]
      },
      {
        zip: "91708",
        lat: 33.951286,
        lon: -117.645094,
        bbox: [
          -117.687292,
          33.924388,
          -117.610911,
          33.97345
        ]
      },
      {
        zip: "91709",
        lat: 33.950959,
        lon: -117.725453,
        bbox: [
          -117.802539,
          33.871067,
          -117.654296,
          34.024815
        ]
      },
      {
        zip: "91710",
        lat: 34.005097,
        lon: -117.682524,
        bbox: [
          -117.746005,
          33.967592,
          -117.599802,
          34.04836
        ]
      },
      {
        zip: "91730",
        lat: 34.100233,
        lon: -117.581102,
        bbox: [
          -117.628575,
          34.077208,
          -117.532643,
          34.121601
        ]
      },
      {
        zip: "91737",
        lat: 34.155238,
        lon: -117.578098,
        bbox: [
          -117.612551,
          34.132423,
          -117.540807,
          34.179741
        ]
      },
      {
        zip: "91739",
        lat: 34.162149,
        lon: -117.515554,
        bbox: [
          -117.558661,
          34.07718,
          -117.449105,
          34.209083
        ]
      },
      {
        zip: "91752",
        lat: 33.995737,
        lon: -117.533988,
        bbox: [
          -117.558429,
          33.94575,
          -117.502324,
          34.033496
        ]
      },
      {
        zip: "91761",
        lat: 34.035401,
        lon: -117.591496,
        bbox: [
          -117.650911,
          33.985674,
          -117.524085,
          34.067708
        ]
      },
      {
        zip: "91762",
        lat: 34.027639,
        lon: -117.643031,
        bbox: [
          -117.703405,
          33.975312,
          -117.566976,
          34.087441
        ]
      },
      {
        zip: "91763",
        lat: 34.07206,
        lon: -117.698288,
        bbox: [
          -117.720698,
          34.046672,
          -117.680815,
          34.096744
        ]
      },
      {
        zip: "91764",
        lat: 34.075349,
        lon: -117.601522,
        bbox: [
          -117.650954,
          34.063363,
          -117.524001,
          34.092519
        ]
      },
      {
        zip: "91766",
        lat: 34.041932,
        lon: -117.75702,
        bbox: [
          -117.801921,
          34.018554,
          -117.706727,
          34.059736
        ]
      },
      {
        zip: "91784",
        lat: 34.141041,
        lon: -117.658371,
        bbox: [
          -117.693563,
          34.120958,
          -117.620054,
          34.167377
        ]
      },
      {
        zip: "91786",
        lat: 34.10525,
        lon: -117.66207,
        bbox: [
          -117.704356,
          34.087012,
          -117.623451,
          34.121641
        ]
      },
      {
        zip: "92028",
        lat: 33.386144,
        lon: -117.226534,
        bbox: [
          -117.397429,
          33.281346,
          -117.0836,
          33.488249
        ]
      },
      {
        zip: "92234",
        lat: 33.813807,
        lon: -116.466624,
        bbox: [
          -116.493477,
          33.75609,
          -116.422961,
          33.867515
        ]
      },
      {
        zip: "92240",
        lat: 33.952862,
        lon: -116.519419,
        bbox: [
          -116.599847,
          33.879752,
          -116.443817,
          34.000488
        ]
      },
      {
        zip: "92258",
        lat: 33.917935,
        lon: -116.560038,
        bbox: [
          -116.610299,
          33.893673,
          -116.519764,
          33.946892
        ]
      },
      {
        zip: "92260",
        lat: 33.698407,
        lon: -116.405271,
        bbox: [
          -116.460303,
          33.641593,
          -116.355948,
          33.772692
        ]
      },
      {
        zip: "92262",
        lat: 33.862871,
        lon: -116.557493,
        bbox: [
          -116.632671,
          33.815803,
          -116.492918,
          33.903516
        ]
      },
      {
        zip: "92264",
        lat: 33.735614,
        lon: -116.505376,
        bbox: [
          -116.580451,
          33.612422,
          -116.444928,
          33.844917
        ]
      },
      {
        zip: "92270",
        lat: 33.764035,
        lon: -116.427019,
        bbox: [
          -116.477924,
          33.714079,
          -116.388151,
          33.830642
        ]
      },
      {
        zip: "92276",
        lat: 33.832316,
        lon: -116.386415,
        bbox: [
          -116.505761,
          33.772755,
          -116.30095,
          33.891382
        ]
      },
      {
        zip: "92282",
        lat: 33.962575,
        lon: -116.658296,
        bbox: [
          -116.772178,
          33.859045,
          -116.57502,
          34.033824
        ]
      },
      {
        zip: "92324",
        lat: 34.033982,
        lon: -117.290142,
        bbox: [
          -117.370313,
          33.961136,
          -117.174091,
          34.096113
        ]
      },
      {
        zip: "92335",
        lat: 34.087333,
        lon: -117.465158,
        bbox: [
          -117.524091,
          34.065663,
          -117.400929,
          34.111952
        ]
      },
      {
        zip: "92336",
        lat: 34.136862,
        lon: -117.460336,
        bbox: [
          -117.514657,
          34.106353,
          -117.403112,
          34.185836
        ]
      },
      {
        zip: "92337",
        lat: 34.049665,
        lon: -117.471471,
        bbox: [
          -117.524313,
          34.033454,
          -117.409453,
          34.067899
        ]
      },
      {
        zip: "92346",
        lat: 34.126269,
        lon: -117.179187,
        bbox: [
          -117.237112,
          34.084456,
          -117.100346,
          34.181906
        ]
      },
      {
        zip: "92354",
        lat: 34.049316,
        lon: -117.251126,
        bbox: [
          -117.287122,
          34.032782,
          -117.219255,
          34.073521
        ]
      },
      {
        zip: "92358",
        lat: 34.246232,
        lon: -117.567638,
        bbox: [
          -117.656251,
          34.165116,
          -117.439046,
          34.338924
        ]
      },
      {
        zip: "92369",
        lat: 34.139411,
        lon: -117.219664,
        bbox: [
          -117.226223,
          34.135793,
          -117.213111,
          34.143062
        ]
      },
      {
        zip: "92374",
        lat: 34.067389,
        lon: -117.174855,
        bbox: [
          -117.243973,
          34.027915,
          -117.107346,
          34.099231
        ]
      },
      {
        zip: "92376",
        lat: 34.110537,
        lon: -117.380021,
        bbox: [
          -117.431682,
          34.068603,
          -117.346452,
          34.136573
        ]
      },
      {
        zip: "92385",
        lat: 34.213444,
        lon: -117.230588,
        bbox: [
          -117.270628,
          34.180485,
          -117.163649,
          34.243701
        ]
      },
      {
        zip: "92401",
        lat: 34.105906,
        lon: -117.291814,
        bbox: [
          -117.300644,
          34.092148,
          -117.285141,
          34.11674
        ]
      },
      {
        zip: "92404",
        lat: 34.178631,
        lon: -117.238925,
        bbox: [
          -117.312915,
          34.121308,
          -117.16369,
          34.232615
        ]
      },
      {
        zip: "92405",
        lat: 34.145781,
        lon: -117.302217,
        bbox: [
          -117.333213,
          34.121334,
          -117.283431,
          34.168779
        ]
      },
      {
        zip: "92407",
        lat: 34.223966,
        lon: -117.38837,
        bbox: [
          -117.541044,
          34.134619,
          -117.242206,
          34.315876
        ]
      },
      {
        zip: "92408",
        lat: 34.084449,
        lon: -117.265335,
        bbox: [
          -117.306583,
          34.050166,
          -117.208775,
          34.106788
        ]
      },
      {
        zip: "92410",
        lat: 34.106559,
        lon: -117.295766,
        bbox: [
          -117.35072,
          34.079898,
          -117.234882,
          34.123332
        ]
      },
      {
        zip: "92411",
        lat: 34.12216,
        lon: -117.322928,
        bbox: [
          -117.349262,
          34.103354,
          -117.302215,
          34.144701
        ]
      },
      {
        zip: "92415",
        lat: 34.105054,
        lon: -117.286848,
        bbox: [
          -117.289679,
          34.102717,
          -117.285155,
          34.10833
        ]
      },
      {
        zip: "92501",
        lat: 33.99504,
        lon: -117.373494,
        bbox: [
          -117.427721,
          33.968061,
          -117.340031,
          34.01951
        ]
      },
      {
        zip: "92503",
        lat: 33.883094,
        lon: -117.452212,
        bbox: [
          -117.523353,
          33.823569,
          -117.366777,
          33.969891
        ]
      },
      {
        zip: "92504",
        lat: 33.906146,
        lon: -117.398566,
        bbox: [
          -117.466055,
          33.835857,
          -117.344883,
          33.975502
        ]
      },
      {
        zip: "92505",
        lat: 33.926666,
        lon: -117.492804,
        bbox: [
          -117.523866,
          33.896035,
          -117.456899,
          33.960953
        ]
      },
      {
        zip: "92506",
        lat: 33.934761,
        lon: -117.366882,
        bbox: [
          -117.409851,
          33.885885,
          -117.31395,
          33.977791
        ]
      },
      {
        zip: "92507",
        lat: 33.974681,
        lon: -117.32235,
        bbox: [
          -117.377615,
          33.916747,
          -117.27893,
          34.021873
        ]
      },
      {
        zip: "92508",
        lat: 33.890389,
        lon: -117.328257,
        bbox: [
          -117.358348,
          33.851879,
          -117.289184,
          33.927614
        ]
      },
      {
        zip: "92509",
        lat: 34.002918,
        lon: -117.445448,
        bbox: [
          -117.507928,
          33.964347,
          -117.366432,
          34.034286
        ]
      },
      {
        zip: "92518",
        lat: 33.896025,
        lon: -117.277152,
        bbox: [
          -117.319417,
          33.867132,
          -117.243534,
          33.916795
        ]
      },
      {
        zip: "92521",
        lat: 33.967905,
        lon: -117.327224,
        bbox: [
          -117.338899,
          33.961124,
          -117.31668,
          33.975718
        ]
      },
      {
        zip: "92532",
        lat: 33.690559,
        lon: -117.302441,
        bbox: [
          -117.357713,
          33.654187,
          -117.216812,
          33.761477
        ]
      },
      {
        zip: "92548",
        lat: 33.763908,
        lon: -117.109032,
        bbox: [
          -117.14276,
          33.731753,
          -117.067013,
          33.801288
        ]
      },
      {
        zip: "92549",
        lat: 33.808837,
        lon: -116.712201,
        bbox: [
          -116.817657,
          33.687495,
          -116.580321,
          33.921414
        ]
      },
      {
        zip: "92553",
        lat: 33.92335,
        lon: -117.245333,
        bbox: [
          -117.28882,
          33.902774,
          -117.205484,
          33.942739
        ]
      },
      {
        zip: "92557",
        lat: 33.96855,
        lon: -117.257034,
        bbox: [
          -117.298444,
          33.939296,
          -117.20746,
          34.007351
        ]
      },
      {
        zip: "92561",
        lat: 33.637032,
        lon: -116.574361,
        bbox: [
          -116.783683,
          33.528276,
          -116.384047,
          33.773008
        ]
      },
      {
        zip: "92562",
        lat: 33.535805,
        lon: -117.351052,
        bbox: [
          -117.510004,
          33.444634,
          -117.168241,
          33.627037
        ]
      },
      {
        zip: "92563",
        lat: 33.584343,
        lon: -117.144571,
        bbox: [
          -117.180782,
          33.537608,
          -117.090539,
          33.641546
        ]
      },
      {
        zip: "92570",
        lat: 33.783779,
        lon: -117.317359,
        bbox: [
          -117.465378,
          33.687751,
          -117.189342,
          33.866223
        ]
      },
      {
        zip: "92571",
        lat: 33.841829,
        lon: -117.195227,
        bbox: [
          -117.313883,
          33.74297,
          -117.120892,
          33.904636
        ]
      },
      {
        zip: "92584",
        lat: 33.661661,
        lon: -117.180796,
        bbox: [
          -117.254391,
          33.608973,
          -117.117514,
          33.709764
        ]
      },
      {
        zip: "92585",
        lat: 33.742165,
        lon: -117.167238,
        bbox: [
          -117.22357,
          33.699595,
          -117.129735,
          33.796304
        ]
      },
      {
        zip: "92586",
        lat: 33.707678,
        lon: -117.200433,
        bbox: [
          -117.228318,
          33.685028,
          -117.171311,
          33.728821
        ]
      },
      {
        zip: "92587",
        lat: 33.694672,
        lon: -117.251939,
        bbox: [
          -117.284019,
          33.670339,
          -117.222676,
          33.723325
        ]
      },
      {
        zip: "92590",
        lat: 33.483938,
        lon: -117.220758,
        bbox: [
          -117.322116,
          33.431928,
          -117.135533,
          33.546315
        ]
      },
      {
        zip: "92591",
        lat: 33.534332,
        lon: -117.109211,
        bbox: [
          -117.173087,
          33.498217,
          -117.034656,
          33.57122
        ]
      },
      {
        zip: "92592",
        lat: 33.51093,
        lon: -117.024152,
        bbox: [
          -117.151535,
          33.426869,
          -116.928549,
          33.650892
        ]
      },
      {
        zip: "92595",
        lat: 33.616349,
        lon: -117.260346,
        bbox: [
          -117.31097,
          33.578727,
          -117.206326,
          33.656077
        ]
      },
      {
        zip: "92596",
        lat: 33.647393,
        lon: -117.076408,
        bbox: [
          -117.136754,
          33.552207,
          -117.004376,
          33.732843
        ]
      },
      {
        zip: "92860",
        lat: 33.926175,
        lon: -117.549232,
        bbox: [
          -117.607384,
          33.89373,
          -117.498989,
          33.973288
        ]
      },
      {
        zip: "92879",
        lat: 33.879798,
        lon: -117.535704,
        bbox: [
          -117.569923,
          33.84979,
          -117.500447,
          33.909294
        ]
      },
      {
        zip: "92880",
        lat: 33.920989,
        lon: -117.610458,
        bbox: [
          -117.67628,
          33.857499,
          -117.558191,
          33.98842
        ]
      },
      {
        zip: "92881",
        lat: 33.821634,
        lon: -117.567617,
        bbox: [
          -117.663985,
          33.760112,
          -117.460213,
          33.865972
        ]
      },
      {
        zip: "92882",
        lat: 33.863678,
        lon: -117.59986,
        bbox: [
          -117.650974,
          33.824251,
          -117.565233,
          33.891297
        ]
      },
      {
        zip: "92883",
        lat: 33.759913,
        lon: -117.478236,
        bbox: [
          -117.555659,
          33.688954,
          -117.398359,
          33.829252
        ]
      },
      {
        zip: "92887",
        lat: 33.887223,
        lon: -117.733924,
        bbox: [
          -117.78563,
          33.864424,
          -117.671608,
          33.91726
        ]
      }
    ]
  },
  {
    id: "ca-ventura-county",
    name: "Ventura County",
    market: "Ventura",
    status: "Expanding",
    coverage: "Coastal coverage",
    refresh: "Ongoing",
    bbox: [
      -119.716607,
      33.024479,
      -118.552189,
      35.040185
    ],
    territories: [
      {
        id: "ca-ventura-county--ventura",
        name: "Ventura",
        zips: [
          "93001",
          "93003",
          "93004",
          "93060"
        ],
        bbox: [
          -119.365052,
          34.222967,
          -119.128983,
          34.382491
        ]
      },
      {
        id: "ca-ventura-county--oxnard",
        name: "Oxnard",
        zips: [
          "93030",
          "93033",
          "93035",
          "93036",
          "93041",
          "93042"
        ],
        bbox: [
          -119.353233,
          34.106486,
          -119.102277,
          34.272441
        ]
      },
      {
        id: "ca-ventura-county--thousand-oaks",
        name: "Thousand Oaks",
        zips: [
          "91320",
          "91360",
          "91361",
          "91362",
          "91377",
          "93021"
        ],
        bbox: [
          -119.019671,
          34.114697,
          -118.758459,
          34.260859
        ]
      },
      {
        id: "ca-ventura-county--camarillo",
        name: "Camarillo",
        zips: [
          "93010",
          "93012",
          "93066"
        ],
        bbox: [
          -119.121595,
          34.186467,
          -118.945704,
          34.2575
        ]
      },
      {
        id: "ca-ventura-county--simi-valley",
        name: "Simi Valley",
        zips: [
          "91311",
          "93063",
          "93064",
          "93065"
        ],
        bbox: [
          -118.847001,
          34.199233,
          -118.61666,
          34.331792
        ]
      }
    ],
    zipPoints: [
      {
        zip: "91311",
        lat: 34.290113,
        lon: -118.607732,
        bbox: [
          -118.670593,
          34.224739,
          -118.540821,
          34.360692
        ]
      },
      {
        zip: "91320",
        lat: 34.173377,
        lon: -118.947977,
        bbox: [
          -119.019491,
          34.134036,
          -118.885558,
          34.215885
        ]
      },
      {
        zip: "91360",
        lat: 34.214758,
        lon: -118.877363,
        bbox: [
          -118.929896,
          34.176171,
          -118.815377,
          34.250779
        ]
      },
      {
        zip: "91361",
        lat: 34.140155,
        lon: -118.883991,
        bbox: [
          -118.977504,
          34.109202,
          -118.792807,
          34.18127
        ]
      },
      {
        zip: "91362",
        lat: 34.192431,
        lon: -118.819486,
        bbox: [
          -118.862497,
          34.146042,
          -118.776474,
          34.246217
        ]
      },
      {
        zip: "91377",
        lat: 34.184724,
        lon: -118.766517,
        bbox: [
          -118.788889,
          34.167975,
          -118.740157,
          34.205918
        ]
      },
      {
        zip: "93001",
        lat: 34.352004,
        lon: -119.320015,
        bbox: [
          -119.477219,
          34.234491,
          -119.173746,
          34.44123
        ]
      },
      {
        zip: "93003",
        lat: 34.284358,
        lon: -119.222565,
        bbox: [
          -119.268357,
          34.234735,
          -119.177173,
          34.34074
        ]
      },
      {
        zip: "93004",
        lat: 34.279008,
        lon: -119.165361,
        bbox: [
          -119.195243,
          34.242315,
          -119.129132,
          34.301559
        ]
      },
      {
        zip: "93010",
        lat: 34.230072,
        lon: -119.074348,
        bbox: [
          -119.142637,
          34.196381,
          -119.007941,
          34.267995
        ]
      },
      {
        zip: "93012",
        lat: 34.205178,
        lon: -118.993139,
        bbox: [
          -119.096646,
          34.12763,
          -118.865029,
          34.270203
        ]
      },
      {
        zip: "93021",
        lat: 34.304172,
        lon: -118.882774,
        bbox: [
          -118.959469,
          34.243451,
          -118.803391,
          34.360432
        ]
      },
      {
        zip: "93030",
        lat: 34.205097,
        lon: -119.17532,
        bbox: [
          -119.253688,
          34.173185,
          -119.099775,
          34.222514
        ]
      },
      {
        zip: "93033",
        lat: 34.153845,
        lon: -119.12324,
        bbox: [
          -119.196632,
          34.093202,
          -119.036993,
          34.196869
        ]
      },
      {
        zip: "93035",
        lat: 34.189528,
        lon: -119.23009,
        bbox: [
          -119.266891,
          34.14426,
          -119.194757,
          34.235374
        ]
      },
      {
        zip: "93036",
        lat: 34.249127,
        lon: -119.159787,
        bbox: [
          -119.256516,
          34.210942,
          -119.073407,
          34.329733
        ]
      },
      {
        zip: "93041",
        lat: 34.148809,
        lon: -119.175784,
        bbox: [
          -119.221454,
          34.110265,
          -119.082285,
          34.181312
        ]
      },
      {
        zip: "93042",
        lat: 33.41363,
        lon: -119.430941,
        bbox: [
          -119.581553,
          33.212774,
          -119.060871,
          34.12947
        ]
      },
      {
        zip: "93060",
        lat: 34.365427,
        lon: -119.095674,
        bbox: [
          -119.216671,
          34.287919,
          -118.964146,
          34.452112
        ]
      },
      {
        zip: "93063",
        lat: 34.309171,
        lon: -118.690418,
        bbox: [
          -118.770838,
          34.241484,
          -118.632533,
          34.376471
        ]
      },
      {
        zip: "93064",
        lat: 34.245272,
        lon: -118.699849,
        bbox: [
          -118.727068,
          34.225097,
          -118.670133,
          34.264521
        ]
      },
      {
        zip: "93065",
        lat: 34.26202,
        lon: -118.771562,
        bbox: [
          -118.831202,
          34.211885,
          -118.715495,
          34.32265
        ]
      },
      {
        zip: "93066",
        lat: 34.288512,
        lon: -119.028511,
        bbox: [
          -119.133719,
          34.245697,
          -118.930632,
          34.339931
        ]
      }
    ]
  },
  {
    id: "ca-central-coast",
    name: "Central Coast",
    market: "Santa Barbara / San Luis Obispo",
    status: "Early",
    coverage: "Central Coast coverage",
    refresh: "Rolling verification",
    bbox: [
      -121.636212,
      33.220174,
      -118.764692,
      35.987505
    ],
    territories: [
      {
        id: "ca-central-coast--santa-barbara",
        name: "Santa Barbara",
        zips: [
          "93101",
          "93103",
          "93105",
          "93108",
          "93109",
          "93110"
        ],
        bbox: [
          -119.877381,
          34.34314,
          -119.62233,
          34.472771
        ]
      },
      {
        id: "ca-central-coast--goleta",
        name: "Goleta",
        zips: [
          "93106",
          "93111",
          "93117"
        ],
        bbox: [
          -119.931205,
          34.41026,
          -119.795952,
          34.462363
        ]
      },
      {
        id: "ca-central-coast--carpinteria",
        name: "Carpinteria",
        zips: [
          "93013"
        ],
        bbox: [
          -119.549346,
          34.344142,
          -119.474965,
          34.418759
        ]
      },
      {
        id: "ca-central-coast--santa-maria",
        name: "Santa Maria",
        zips: [
          "93454",
          "93455",
          "93458"
        ],
        bbox: [
          -120.520692,
          34.866696,
          -120.343095,
          34.998286
        ]
      },
      {
        id: "ca-central-coast--lompoc",
        name: "Lompoc",
        zips: [
          "93436",
          "93437"
        ],
        bbox: [
          -120.526032,
          34.576771,
          -120.425272,
          34.700458
        ]
      },
      {
        id: "ca-central-coast--san-luis-obispo",
        name: "San Luis Obispo",
        zips: [
          "93401",
          "93405",
          "93410"
        ],
        bbox: [
          -120.731595,
          35.226705,
          -120.609365,
          35.317752
        ]
      },
      {
        id: "ca-central-coast--paso-robles",
        name: "Paso Robles",
        zips: [
          "93446"
        ],
        bbox: [
          -120.721867,
          35.567462,
          -120.515179,
          35.701524
        ]
      },
      {
        id: "ca-central-coast--atascadero",
        name: "Atascadero",
        zips: [
          "93422",
          "93432",
          "93453",
          "93465"
        ],
        bbox: [
          -120.754804,
          35.430101,
          -120.608809,
          35.540208
        ]
      },
      {
        id: "ca-central-coast--arroyo-grande",
        name: "Arroyo Grande",
        zips: [
          "93420",
          "93433",
          "93445",
          "93449"
        ],
        bbox: [
          -120.614184,
          35.098176,
          -120.546613,
          35.150429
        ]
      }
    ],
    zipPoints: [
      {
        zip: "93013",
        lat: 34.426742,
        lon: -119.480537,
        bbox: [
          -119.593483,
          34.35113,
          -119.381657,
          34.467106
        ]
      },
      {
        zip: "93101",
        lat: 34.419259,
        lon: -119.708049,
        bbox: [
          -119.733529,
          34.403148,
          -119.680383,
          34.435956
        ]
      },
      {
        zip: "93103",
        lat: 34.438653,
        lon: -119.681596,
        bbox: [
          -119.713127,
          34.407092,
          -119.650205,
          34.464911
        ]
      },
      {
        zip: "93105",
        lat: 34.52704,
        lon: -119.760782,
        bbox: [
          -120.017161,
          34.412842,
          -119.540202,
          34.650911
        ]
      },
      {
        zip: "93106",
        lat: 34.417259,
        lon: -119.851302,
        bbox: [
          -119.869692,
          34.408708,
          -119.838607,
          34.424314
        ]
      },
      {
        zip: "93108",
        lat: 34.449253,
        lon: -119.604028,
        bbox: [
          -119.680477,
          34.415281,
          -119.528607,
          34.487126
        ]
      },
      {
        zip: "93109",
        lat: 34.406047,
        lon: -119.726027,
        bbox: [
          -119.756074,
          34.394719,
          -119.684825,
          34.422469
        ]
      },
      {
        zip: "93110",
        lat: 34.438903,
        lon: -119.766652,
        bbox: [
          -119.796489,
          34.404741,
          -119.741428,
          34.47183
        ]
      },
      {
        zip: "93111",
        lat: 34.448939,
        lon: -119.802288,
        bbox: [
          -119.83015,
          34.415602,
          -119.771745,
          34.491904
        ]
      },
      {
        zip: "93117",
        lat: 34.490739,
        lon: -120.082291,
        bbox: [
          -120.417246,
          34.403528,
          -119.812786,
          34.599271
        ]
      },
      {
        zip: "93401",
        lat: 35.235356,
        lon: -120.618348,
        bbox: [
          -120.701578,
          35.162146,
          -120.524667,
          35.3518
        ]
      },
      {
        zip: "93405",
        lat: 35.29669,
        lon: -120.726193,
        bbox: [
          -120.827615,
          35.176164,
          -120.620241,
          35.382945
        ]
      },
      {
        zip: "93410",
        lat: 35.304456,
        lon: -120.656938,
        bbox: [
          -120.664116,
          35.29603,
          -120.650606,
          35.313501
        ]
      },
      {
        zip: "93420",
        lat: 35.166811,
        lon: -120.466183,
        bbox: [
          -120.627901,
          35.032138,
          -120.243063,
          35.323958
        ]
      },
      {
        zip: "93422",
        lat: 35.463798,
        lon: -120.690063,
        bbox: [
          -120.8024,
          35.383202,
          -120.566959,
          35.543192
        ]
      },
      {
        zip: "93432",
        lat: 35.476819,
        lon: -120.472303,
        bbox: [
          -120.623742,
          35.384908,
          -120.350659,
          35.534353
        ]
      },
      {
        zip: "93433",
        lat: 35.120628,
        lon: -120.619497,
        bbox: [
          -120.640144,
          35.105481,
          -120.604383,
          35.134368
        ]
      },
      {
        zip: "93436",
        lat: 34.60849,
        lon: -120.400361,
        bbox: [
          -120.565028,
          34.441539,
          -120.24292,
          34.756123
        ]
      },
      {
        zip: "93437",
        lat: 34.76047,
        lon: -120.511055,
        bbox: [
          -120.575476,
          34.676532,
          -120.439757,
          34.837479
        ]
      },
      {
        zip: "93445",
        lat: 35.034162,
        lon: -120.620979,
        bbox: [
          -120.65058,
          34.960722,
          -120.587007,
          35.122335
        ]
      },
      {
        zip: "93446",
        lat: 35.658723,
        lon: -120.718732,
        bbox: [
          -121.185056,
          35.509613,
          -120.355772,
          35.794161
        ]
      },
      {
        zip: "93449",
        lat: 35.157699,
        lon: -120.651909,
        bbox: [
          -120.719403,
          35.128383,
          -120.600215,
          35.184306
        ]
      },
      {
        zip: "93453",
        lat: 35.313462,
        lon: -120.164989,
        bbox: [
          -120.739825,
          34.971476,
          -119.668495,
          35.534745
        ]
      },
      {
        zip: "93454",
        lat: 34.948259,
        lon: -120.234247,
        bbox: [
          -120.44056,
          34.761273,
          -120.021022,
          35.1505
        ]
      },
      {
        zip: "93455",
        lat: 34.841904,
        lon: -120.455137,
        bbox: [
          -120.645316,
          34.725758,
          -120.286254,
          34.948211
        ]
      },
      {
        zip: "93458",
        lat: 34.954784,
        lon: -120.490449,
        bbox: [
          -120.558455,
          34.899498,
          -120.431346,
          34.993155
        ]
      },
      {
        zip: "93465",
        lat: 35.542698,
        lon: -120.734162,
        bbox: [
          -120.921918,
          35.484547,
          -120.560708,
          35.599478
        ]
      }
    ]
  },
  {
    id: "ca-kern-and-south-valley",
    name: "Kern & South Valley",
    market: "Bakersfield / Visalia",
    status: "Expanding",
    coverage: "Central Valley coverage",
    refresh: "Ongoing",
    bbox: [
      -120.400597,
      34.632162,
      -117.410289,
      36.901309
    ],
    territories: [
      {
        id: "ca-kern-and-south-valley--bakersfield",
        name: "Bakersfield",
        zips: [
          "93203",
          "93220",
          "93263",
          "93301",
          "93304",
          "93305",
          "93306",
          "93307",
          "93308",
          "93309",
          "93311",
          "93312",
          "93313",
          "93314"
        ],
        bbox: [
          -119.304727,
          35.173659,
          -118.733248,
          35.468295
        ]
      },
      {
        id: "ca-kern-and-south-valley--delano",
        name: "Delano",
        zips: [
          "93215",
          "93250"
        ],
        bbox: [
          -119.344104,
          35.708138,
          -119.195119,
          35.796599
        ]
      },
      {
        id: "ca-kern-and-south-valley--wasco",
        name: "Wasco",
        zips: [
          "93280"
        ],
        bbox: [
          -119.428345,
          35.548717,
          -119.314994,
          35.621024
        ]
      },
      {
        id: "ca-kern-and-south-valley--tehachapi",
        name: "Tehachapi",
        zips: [
          "93561",
          "93581"
        ],
        bbox: [
          -118.608799,
          35.093464,
          -118.380759,
          35.163242
        ]
      },
      {
        id: "ca-kern-and-south-valley--ridgecrest",
        name: "Ridgecrest",
        zips: [
          "93555"
        ],
        bbox: [
          -117.713039,
          35.554523,
          -117.609367,
          35.690362
        ]
      },
      {
        id: "ca-kern-and-south-valley--visalia",
        name: "Visalia",
        zips: [
          "93230",
          "93277",
          "93291",
          "93292"
        ],
        bbox: [
          -119.494103,
          36.261304,
          -119.214527,
          36.379137
        ]
      },
      {
        id: "ca-kern-and-south-valley--tulare",
        name: "Tulare",
        zips: [
          "93274"
        ],
        bbox: [
          -119.402047,
          36.113531,
          -119.268632,
          36.2576
        ]
      },
      {
        id: "ca-kern-and-south-valley--porterville",
        name: "Porterville",
        zips: [
          "93257"
        ],
        bbox: [
          -119.108914,
          35.999019,
          -118.953123,
          36.125052
        ]
      }
    ],
    zipPoints: [
      {
        zip: "93203",
        lat: 35.121495,
        lon: -118.846806,
        bbox: [
          -118.967614,
          34.938223,
          -118.732843,
          35.329566
        ]
      },
      {
        zip: "93215",
        lat: 35.776418,
        lon: -119.188335,
        bbox: [
          -119.370157,
          35.659262,
          -118.980684,
          35.870025
        ]
      },
      {
        zip: "93220",
        lat: 35.370539,
        lon: -118.783684,
        bbox: [
          -118.878672,
          35.311142,
          -118.701379,
          35.442439
        ]
      },
      {
        zip: "93230",
        lat: 36.289592,
        lon: -119.625159,
        bbox: [
          -119.774504,
          36.097968,
          -119.474354,
          36.44311
        ]
      },
      {
        zip: "93250",
        lat: 35.664552,
        lon: -119.202735,
        bbox: [
          -119.330565,
          35.558483,
          -119.077608,
          35.76136
        ]
      },
      {
        zip: "93257",
        lat: 35.987065,
        lon: -118.894823,
        bbox: [
          -119.214661,
          35.790101,
          -118.62707,
          36.139315
        ]
      },
      {
        zip: "93263",
        lat: 35.487248,
        lon: -119.278324,
        bbox: [
          -119.439375,
          35.441421,
          -119.098811,
          35.558142
        ]
      },
      {
        zip: "93274",
        lat: 36.179804,
        lon: -119.379457,
        bbox: [
          -119.564918,
          36.079877,
          -119.179027,
          36.27642
        ]
      },
      {
        zip: "93277",
        lat: 36.299658,
        lon: -119.381395,
        bbox: [
          -119.475366,
          36.263,
          -119.287169,
          36.327957
        ]
      },
      {
        zip: "93280",
        lat: 35.652004,
        lon: -119.447144,
        bbox: [
          -119.653502,
          35.500427,
          -119.24101,
          35.790279
        ]
      },
      {
        zip: "93291",
        lat: 36.389311,
        lon: -119.368384,
        bbox: [
          -119.475481,
          36.320849,
          -119.283205,
          36.487122
        ]
      },
      {
        zip: "93292",
        lat: 36.37623,
        lon: -119.221841,
        bbox: [
          -119.288903,
          36.218364,
          -119.134368,
          36.514122
        ]
      },
      {
        zip: "93301",
        lat: 35.384279,
        lon: -119.02062,
        bbox: [
          -119.044604,
          35.355053,
          -119.002546,
          35.407484
        ]
      },
      {
        zip: "93304",
        lat: 35.339439,
        lon: -119.023655,
        bbox: [
          -119.042844,
          35.295817,
          -119.002918,
          35.372314
        ]
      },
      {
        zip: "93305",
        lat: 35.389875,
        lon: -118.98518,
        bbox: [
          -119.008331,
          35.368433,
          -118.967421,
          35.42572
        ]
      },
      {
        zip: "93306",
        lat: 35.465949,
        lon: -118.784622,
        bbox: [
          -118.970357,
          35.354325,
          -118.585447,
          35.614842
        ]
      },
      {
        zip: "93307",
        lat: 35.24863,
        lon: -118.932551,
        bbox: [
          -119.030652,
          35.016128,
          -118.770794,
          35.405413
        ]
      },
      {
        zip: "93308",
        lat: 35.549834,
        lon: -118.934024,
        bbox: [
          -119.277509,
          35.36341,
          -118.637798,
          35.699636
        ]
      },
      {
        zip: "93309",
        lat: 35.342663,
        lon: -119.064602,
        bbox: [
          -119.092241,
          35.31062,
          -119.036374,
          35.379006
        ]
      },
      {
        zip: "93311",
        lat: 35.153656,
        lon: -119.165647,
        bbox: [
          -119.314042,
          34.905137,
          -119.064622,
          35.363872
        ]
      },
      {
        zip: "93312",
        lat: 35.391844,
        lon: -119.119548,
        bbox: [
          -119.145545,
          35.35339,
          -119.091762,
          35.4271
        ]
      },
      {
        zip: "93313",
        lat: 35.163558,
        lon: -119.047125,
        bbox: [
          -119.133341,
          35.020678,
          -118.958054,
          35.318242
        ]
      },
      {
        zip: "93314",
        lat: 35.384984,
        lon: -119.237422,
        bbox: [
          -119.341316,
          35.303247,
          -119.074528,
          35.453338
        ]
      },
      {
        zip: "93555",
        lat: 35.585943,
        lon: -117.684414,
        bbox: [
          -117.800717,
          35.469157,
          -117.594935,
          35.680736
        ]
      },
      {
        zip: "93561",
        lat: 35.109056,
        lon: -118.520183,
        bbox: [
          -118.752887,
          34.952115,
          -118.268491,
          35.238443
        ]
      },
      {
        zip: "93581",
        lat: 35.112885,
        lon: -118.570333,
        bbox: [
          -118.593072,
          35.098276,
          -118.553049,
          35.123597
        ]
      }
    ]
  },
  {
    id: "ca-sacramento-placer-yolo",
    name: "Sacramento Valley",
    market: "Sacramento",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -122.615615,
      37.914575,
      -119.808894,
      39.420342
    ],
    territories: [
      {
        id: "ca-sacramento-placer-yolo--sacramento",
        name: "Sacramento",
        zips: [
          "95605",
          "95612",
          "95652",
          "95660",
          "95673",
          "95691",
          "95811",
          "95814",
          "95815",
          "95816",
          "95817",
          "95818",
          "95819",
          "95820",
          "95821",
          "95822",
          "95823",
          "95824",
          "95825",
          "95826",
          "95831",
          "95833",
          "95834",
          "95835",
          "95837",
          "95838",
          "95841",
          "95864"
        ],
        bbox: [
          -121.57591,
          38.418077,
          -121.34695,
          38.70542
        ]
      },
      {
        id: "ca-sacramento-placer-yolo--roseville",
        name: "Roseville",
        zips: [
          "95610",
          "95621",
          "95626",
          "95661",
          "95668",
          "95677",
          "95678",
          "95747",
          "95765",
          "95843"
        ],
        bbox: [
          -121.465061,
          38.707528,
          -121.198073,
          38.833051
        ]
      },
      {
        id: "ca-sacramento-placer-yolo--folsom",
        name: "Folsom",
        zips: [
          "95628",
          "95630",
          "95662",
          "95664",
          "95670",
          "95671",
          "95683",
          "95742",
          "95746",
          "95762"
        ],
        bbox: [
          -121.220627,
          38.601584,
          -121.068605,
          38.726476
        ]
      },
      {
        id: "ca-sacramento-placer-yolo--elk-grove",
        name: "Elk Grove",
        zips: [
          "95624",
          "95639",
          "95757",
          "95758",
          "95828",
          "95829",
          "95830",
          "95832"
        ],
        bbox: [
          -121.506,
          38.354044,
          -121.251811,
          38.460236
        ]
      },
      {
        id: "ca-sacramento-placer-yolo--davis",
        name: "Davis",
        zips: [
          "95616",
          "95618",
          "95695"
        ],
        bbox: [
          -121.803393,
          38.527778,
          -121.666324,
          38.579094
        ]
      }
    ],
    zipPoints: [
      {
        zip: "95605",
        lat: 38.592881,
        lon: -121.539291,
        bbox: [
          -121.582767,
          38.578729,
          -121.506269,
          38.604604
        ]
      },
      {
        zip: "95610",
        lat: 38.694923,
        lon: -121.272207,
        bbox: [
          -121.299944,
          38.663612,
          -121.242795,
          38.721502
        ]
      },
      {
        zip: "95612",
        lat: 38.386426,
        lon: -121.581155,
        bbox: [
          -121.673358,
          38.229049,
          -121.501017,
          38.504473
        ]
      },
      {
        zip: "95616",
        lat: 38.5582,
        lon: -121.800497,
        bbox: [
          -121.877265,
          38.517295,
          -121.726113,
          38.590784
        ]
      },
      {
        zip: "95618",
        lat: 38.543441,
        lon: -121.691709,
        bbox: [
          -121.771033,
          38.494925,
          -121.631113,
          38.589937
        ]
      },
      {
        zip: "95621",
        lat: 38.695494,
        lon: -121.308624,
        bbox: [
          -121.334698,
          38.663545,
          -121.290271,
          38.723076
        ]
      },
      {
        zip: "95624",
        lat: 38.432022,
        lon: -121.30508,
        bbox: [
          -121.410373,
          38.357622,
          -121.18809,
          38.505756
        ]
      },
      {
        zip: "95626",
        lat: 38.733794,
        lon: -121.489007,
        bbox: [
          -121.600247,
          38.685482,
          -121.397388,
          38.795303
        ]
      },
      {
        zip: "95628",
        lat: 38.652093,
        lon: -121.254369,
        bbox: [
          -121.315334,
          38.620573,
          -121.192558,
          38.682855
        ]
      },
      {
        zip: "95630",
        lat: 38.665573,
        lon: -121.140965,
        bbox: [
          -121.207063,
          38.614613,
          -121.0793,
          38.717863
        ]
      },
      {
        zip: "95639",
        lat: 38.392032,
        lon: -121.495994,
        bbox: [
          -121.522475,
          38.362343,
          -121.477044,
          38.423529
        ]
      },
      {
        zip: "95652",
        lat: 38.662638,
        lon: -121.400828,
        bbox: [
          -121.41992,
          38.63862,
          -121.382833,
          38.690593
        ]
      },
      {
        zip: "95660",
        lat: 38.678867,
        lon: -121.3805,
        bbox: [
          -121.406793,
          38.637239,
          -121.354819,
          38.70442
        ]
      },
      {
        zip: "95661",
        lat: 38.741274,
        lon: -121.249266,
        bbox: [
          -121.293841,
          38.716802,
          -121.217839,
          38.770825
        ]
      },
      {
        zip: "95662",
        lat: 38.689164,
        lon: -121.219862,
        bbox: [
          -121.262401,
          38.650104,
          -121.188181,
          38.718241
        ]
      },
      {
        zip: "95664",
        lat: 38.797533,
        lon: -121.051385,
        bbox: [
          -121.141595,
          38.705374,
          -120.962334,
          38.872713
        ]
      },
      {
        zip: "95668",
        lat: 38.827039,
        lon: -121.493765,
        bbox: [
          -121.580734,
          38.750114,
          -121.400066,
          38.92604
        ]
      },
      {
        zip: "95670",
        lat: 38.604569,
        lon: -121.279629,
        bbox: [
          -121.330792,
          38.566616,
          -121.206226,
          38.640449
        ]
      },
      {
        zip: "95671",
        lat: 38.695306,
        lon: -121.156683,
        bbox: [
          -121.167458,
          38.681881,
          -121.14286,
          38.707682
        ]
      },
      {
        zip: "95673",
        lat: 38.690309,
        lon: -121.466097,
        bbox: [
          -121.540133,
          38.663027,
          -121.401318,
          38.714802
        ]
      },
      {
        zip: "95677",
        lat: 38.792969,
        lon: -121.231303,
        bbox: [
          -121.278183,
          38.770319,
          -121.19151,
          38.839414
        ]
      },
      {
        zip: "95678",
        lat: 38.765353,
        lon: -121.288473,
        bbox: [
          -121.318809,
          38.721792,
          -121.247359,
          38.810154
        ]
      },
      {
        zip: "95683",
        lat: 38.510167,
        lon: -121.0989,
        bbox: [
          -121.223267,
          38.403079,
          -121.027199,
          38.632857
        ]
      },
      {
        zip: "95691",
        lat: 38.623801,
        lon: -121.58263,
        bbox: [
          -121.664287,
          38.501939,
          -121.508266,
          38.785371
        ]
      },
      {
        zip: "95695",
        lat: 38.688431,
        lon: -121.856699,
        bbox: [
          -121.958912,
          38.561111,
          -121.721476,
          38.812358
        ]
      },
      {
        zip: "95742",
        lat: 38.573464,
        lon: -121.198482,
        bbox: [
          -121.27048,
          38.501436,
          -121.142963,
          38.642835
        ]
      },
      {
        zip: "95746",
        lat: 38.750081,
        lon: -121.167119,
        bbox: [
          -121.226569,
          38.711395,
          -121.101197,
          38.796888
        ]
      },
      {
        zip: "95747",
        lat: 38.779607,
        lon: -121.367966,
        bbox: [
          -121.435529,
          38.72279,
          -121.301801,
          38.844638
        ]
      },
      {
        zip: "95757",
        lat: 38.338836,
        lon: -121.436456,
        bbox: [
          -121.512584,
          38.241509,
          -121.343672,
          38.40907
        ]
      },
      {
        zip: "95758",
        lat: 38.42933,
        lon: -121.446037,
        bbox: [
          -121.494642,
          38.40159,
          -121.383911,
          38.465204
        ]
      },
      {
        zip: "95762",
        lat: 38.67693,
        lon: -121.05751,
        bbox: [
          -121.11866,
          38.573153,
          -120.994192,
          38.773229
        ]
      },
      {
        zip: "95765",
        lat: 38.819827,
        lon: -121.277702,
        bbox: [
          -121.344448,
          38.793241,
          -121.224651,
          38.843165
        ]
      },
      {
        zip: "95811",
        lat: 38.587601,
        lon: -121.49071,
        bbox: [
          -121.510665,
          38.565121,
          -121.473469,
          38.602618
        ]
      },
      {
        zip: "95814",
        lat: 38.580595,
        lon: -121.494885,
        bbox: [
          -121.511566,
          38.570573,
          -121.480191,
          38.590027
        ]
      },
      {
        zip: "95815",
        lat: 38.60541,
        lon: -121.444998,
        bbox: [
          -121.49084,
          38.581383,
          -121.41409,
          38.630521
        ]
      },
      {
        zip: "95816",
        lat: 38.575542,
        lon: -121.465391,
        bbox: [
          -121.482854,
          38.55816,
          -121.447198,
          38.592956
        ]
      },
      {
        zip: "95817",
        lat: 38.550604,
        lon: -121.457026,
        bbox: [
          -121.478577,
          38.540304,
          -121.422374,
          38.562553
        ]
      },
      {
        zip: "95818",
        lat: 38.555755,
        lon: -121.496678,
        bbox: [
          -121.520965,
          38.538135,
          -121.473435,
          38.575563
        ]
      },
      {
        zip: "95819",
        lat: 38.56818,
        lon: -121.437694,
        bbox: [
          -121.459061,
          38.550326,
          -121.418439,
          38.58773
        ]
      },
      {
        zip: "95820",
        lat: 38.53491,
        lon: -121.444202,
        bbox: [
          -121.484323,
          38.52358,
          -121.407582,
          38.55088
        ]
      },
      {
        zip: "95821",
        lat: 38.625391,
        lon: -121.384804,
        bbox: [
          -121.419979,
          38.606594,
          -121.346539,
          38.646121
        ]
      },
      {
        zip: "95822",
        lat: 38.51272,
        lon: -121.495539,
        bbox: [
          -121.530976,
          38.481339,
          -121.466354,
          38.545695
        ]
      },
      {
        zip: "95823",
        lat: 38.474726,
        lon: -121.442635,
        bbox: [
          -121.475265,
          38.437675,
          -121.404761,
          38.510507
        ]
      },
      {
        zip: "95824",
        lat: 38.517435,
        lon: -121.44144,
        bbox: [
          -121.479541,
          38.503324,
          -121.402188,
          38.525077
        ]
      },
      {
        zip: "95825",
        lat: 38.590065,
        lon: -121.406449,
        bbox: [
          -121.42314,
          38.559629,
          -121.377866,
          38.610826
        ]
      },
      {
        zip: "95826",
        lat: 38.545528,
        lon: -121.378828,
        bbox: [
          -121.424163,
          38.521014,
          -121.343804,
          38.571325
        ]
      },
      {
        zip: "95828",
        lat: 38.489426,
        lon: -121.395969,
        bbox: [
          -121.435862,
          38.452554,
          -121.369864,
          38.525245
        ]
      },
      {
        zip: "95829",
        lat: 38.487591,
        lon: -121.333247,
        bbox: [
          -121.374783,
          38.443873,
          -121.274502,
          38.52876
        ]
      },
      {
        zip: "95830",
        lat: 38.494175,
        lon: -121.27229,
        bbox: [
          -121.297884,
          38.448998,
          -121.242185,
          38.535831
        ]
      },
      {
        zip: "95831",
        lat: 38.495992,
        lon: -121.529502,
        bbox: [
          -121.559036,
          38.469563,
          -121.503591,
          38.52325
        ]
      },
      {
        zip: "95832",
        lat: 38.439856,
        lon: -121.49887,
        bbox: [
          -121.536913,
          38.346664,
          -121.460806,
          38.484224
        ]
      },
      {
        zip: "95833",
        lat: 38.615293,
        lon: -121.515587,
        bbox: [
          -121.563929,
          38.596803,
          -121.466334,
          38.634559
        ]
      },
      {
        zip: "95834",
        lat: 38.642081,
        lon: -121.519681,
        bbox: [
          -121.57661,
          38.624427,
          -121.469519,
          38.656552
        ]
      },
      {
        zip: "95835",
        lat: 38.67089,
        lon: -121.524626,
        bbox: [
          -121.576563,
          38.655234,
          -121.474322,
          38.685698
        ]
      },
      {
        zip: "95837",
        lat: 38.689304,
        lon: -121.595382,
        bbox: [
          -121.634158,
          38.642405,
          -121.550055,
          38.780613
        ]
      },
      {
        zip: "95838",
        lat: 38.647051,
        lon: -121.443094,
        bbox: [
          -121.476083,
          38.61974,
          -121.405313,
          38.669225
        ]
      },
      {
        zip: "95841",
        lat: 38.660272,
        lon: -121.348164,
        bbox: [
          -121.382008,
          38.639268,
          -121.326572,
          38.692105
        ]
      },
      {
        zip: "95843",
        lat: 38.71533,
        lon: -121.363675,
        bbox: [
          -121.403482,
          38.700264,
          -121.312896,
          38.728906
        ]
      },
      {
        zip: "95864",
        lat: 38.585076,
        lon: -121.376569,
        bbox: [
          -121.409268,
          38.560278,
          -121.346142,
          38.610365
        ]
      }
    ]
  },
  {
    id: "tn-davidson-county",
    name: "Nashville",
    market: "Davidson County",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -87.097834,
      35.932768,
      -86.47246,
      36.440513
    ],
    territories: [
      {
        id: "tn-davidson-county--davidson-county",
        name: "Davidson County",
        zips: [
          "37013",
          "37072",
          "37076",
          "37080",
          "37115",
          "37138",
          "37189",
          "37201",
          "37203",
          "37204",
          "37205",
          "37206",
          "37207",
          "37208",
          "37209",
          "37210",
          "37211",
          "37212",
          "37213",
          "37214",
          "37215",
          "37216",
          "37217",
          "37218",
          "37219",
          "37220",
          "37221",
          "37228",
          "37232",
          "37238"
        ],
        bbox: [
          -87.097834,
          35.932768,
          -86.47246,
          36.440513
        ]
      }
    ],
    zipPoints: [
      {
        zip: "37013",
        lat: 36.046569,
        lon: -86.634408,
        bbox: [
          -86.712982,
          35.984296,
          -86.560677,
          36.13206
        ]
      },
      {
        zip: "37072",
        lat: 36.356897,
        lon: -86.744962,
        bbox: [
          -86.89059,
          36.276901,
          -86.634872,
          36.432513
        ]
      },
      {
        zip: "37076",
        lat: 36.145147,
        lon: -86.579745,
        bbox: [
          -86.667208,
          36.054333,
          -86.509777,
          36.226321
        ]
      },
      {
        zip: "37080",
        lat: 36.329019,
        lon: -86.916336,
        bbox: [
          -87.010912,
          36.254628,
          -86.833833,
          36.390486
        ]
      },
      {
        zip: "37115",
        lat: 36.254427,
        lon: -86.696372,
        bbox: [
          -86.757934,
          36.192761,
          -86.63892,
          36.3182
        ]
      },
      {
        zip: "37138",
        lat: 36.246558,
        lon: -86.619452,
        bbox: [
          -86.687155,
          36.198441,
          -86.547977,
          36.301112
        ]
      },
      {
        zip: "37189",
        lat: 36.278755,
        lon: -86.82983,
        bbox: [
          -86.89543,
          36.233972,
          -86.767469,
          36.32683
        ]
      },
      {
        zip: "37201",
        lat: 36.166488,
        lon: -86.777905,
        bbox: [
          -86.786528,
          36.15596,
          -86.769523,
          36.175963
        ]
      },
      {
        zip: "37203",
        lat: 36.149363,
        lon: -86.789826,
        bbox: [
          -86.822819,
          36.131972,
          -86.759564,
          36.169637
        ]
      },
      {
        zip: "37204",
        lat: 36.106644,
        lon: -86.774591,
        bbox: [
          -86.802939,
          36.081073,
          -86.746299,
          36.134898
        ]
      },
      {
        zip: "37205",
        lat: 36.110753,
        lon: -86.872711,
        bbox: [
          -86.922549,
          36.069819,
          -86.816625,
          36.147928
        ]
      },
      {
        zip: "37206",
        lat: 36.180864,
        lon: -86.73113,
        bbox: [
          -86.770807,
          36.162098,
          -86.689908,
          36.200522
        ]
      },
      {
        zip: "37207",
        lat: 36.23279,
        lon: -86.777651,
        bbox: [
          -86.829441,
          36.174433,
          -86.739825,
          36.292986
        ]
      },
      {
        zip: "37208",
        lat: 36.176958,
        lon: -86.808972,
        bbox: [
          -86.837765,
          36.158162,
          -86.780591,
          36.193606
        ]
      },
      {
        zip: "37209",
        lat: 36.155887,
        lon: -86.916484,
        bbox: [
          -86.995654,
          36.088928,
          -86.803969,
          36.209566
        ]
      },
      {
        zip: "37210",
        lat: 36.144239,
        lon: -86.733696,
        bbox: [
          -86.774604,
          36.109707,
          -86.690858,
          36.167567
        ]
      },
      {
        zip: "37211",
        lat: 36.067017,
        lon: -86.723419,
        bbox: [
          -86.765834,
          36.00217,
          -86.673583,
          36.13367
        ]
      },
      {
        zip: "37212",
        lat: 36.133773,
        lon: -86.801688,
        bbox: [
          -86.821431,
          36.116116,
          -86.786698,
          36.15049
        ]
      },
      {
        zip: "37213",
        lat: 36.166518,
        lon: -86.76732,
        bbox: [
          -86.780591,
          36.158872,
          -86.744085,
          36.176962
        ]
      },
      {
        zip: "37214",
        lat: 36.167916,
        lon: -86.662959,
        bbox: [
          -86.712976,
          36.112006,
          -86.609517,
          36.246315
        ]
      },
      {
        zip: "37215",
        lat: 36.081955,
        lon: -86.834904,
        bbox: [
          -86.885215,
          36.042605,
          -86.79171,
          36.12976
        ]
      },
      {
        zip: "37216",
        lat: 36.215884,
        lon: -86.726771,
        bbox: [
          -86.758182,
          36.194895,
          -86.695162,
          36.240678
        ]
      },
      {
        zip: "37217",
        lat: 36.108352,
        lon: -86.661808,
        bbox: [
          -86.728158,
          36.06332,
          -86.586196,
          36.144421
        ]
      },
      {
        zip: "37218",
        lat: 36.208124,
        lon: -86.891604,
        bbox: [
          -86.988205,
          36.135589,
          -86.808715,
          36.274509
        ]
      },
      {
        zip: "37219",
        lat: 36.166282,
        lon: -86.782951,
        bbox: [
          -86.788703,
          36.1608,
          -86.775968,
          36.174677
        ]
      },
      {
        zip: "37220",
        lat: 36.067601,
        lon: -86.781242,
        bbox: [
          -86.817724,
          36.039114,
          -86.74498,
          36.090115
        ]
      },
      {
        zip: "37221",
        lat: 36.059918,
        lon: -86.971929,
        bbox: [
          -87.054705,
          35.997062,
          -86.866836,
          36.117575
        ]
      },
      {
        zip: "37228",
        lat: 36.195194,
        lon: -86.804235,
        bbox: [
          -86.827591,
          36.186613,
          -86.782977,
          36.202526
        ]
      },
      {
        zip: "37232",
        lat: 36.141117,
        lon: -86.802888,
        bbox: [
          -86.805161,
          36.138747,
          -86.80003,
          36.143236
        ]
      },
      {
        zip: "37238",
        lat: 36.165697,
        lon: -86.779462,
        bbox: [
          -86.780334,
          36.165052,
          -86.7786,
          36.166343
        ]
      }
    ]
  },
  {
    id: "ky-jefferson-county",
    name: "Louisville",
    market: "Jefferson County",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -85.99048,
      37.966568,
      -85.361523,
      38.410881
    ],
    territories: [
      {
        id: "ky-jefferson-county--jefferson-county",
        name: "Jefferson County",
        zips: [
          "40023",
          "40025",
          "40041",
          "40118",
          "40202",
          "40203",
          "40204",
          "40205",
          "40206",
          "40207",
          "40208",
          "40209",
          "40210",
          "40211",
          "40212",
          "40213",
          "40214",
          "40215",
          "40216",
          "40217",
          "40218",
          "40219",
          "40220",
          "40221",
          "40222",
          "40223",
          "40228",
          "40229",
          "40231",
          "40241",
          "40242",
          "40243",
          "40245",
          "40258",
          "40272",
          "40280",
          "40291",
          "40299"
        ],
        bbox: [
          -85.99048,
          37.966568,
          -85.361523,
          38.410881
        ]
      }
    ],
    zipPoints: [
      {
        zip: "40023",
        lat: 38.162721,
        lon: -85.423704,
        bbox: [
          -85.475129,
          38.097206,
          -85.365043,
          38.237023
        ]
      },
      {
        zip: "40025",
        lat: 38.301391,
        lon: -85.651942,
        bbox: [
          -85.667439,
          38.290874,
          -85.637777,
          38.315338
        ]
      },
      {
        zip: "40041",
        lat: 38.256127,
        lon: -85.664767,
        bbox: [
          -85.669479,
          38.25333,
          -85.659385,
          38.2597
        ]
      },
      {
        zip: "40118",
        lat: 38.098041,
        lon: -85.755724,
        bbox: [
          -85.807354,
          38.061082,
          -85.701074,
          38.128986
        ]
      },
      {
        zip: "40202",
        lat: 38.252811,
        lon: -85.751946,
        bbox: [
          -85.773058,
          38.242941,
          -85.736577,
          38.263385
        ]
      },
      {
        zip: "40203",
        lat: 38.247255,
        lon: -85.765041,
        bbox: [
          -85.791246,
          38.227279,
          -85.739142,
          38.277035
        ]
      },
      {
        zip: "40204",
        lat: 38.238766,
        lon: -85.720765,
        bbox: [
          -85.741235,
          38.224143,
          -85.687634,
          38.252786
        ]
      },
      {
        zip: "40205",
        lat: 38.22316,
        lon: -85.682687,
        bbox: [
          -85.724535,
          38.200286,
          -85.636167,
          38.242333
        ]
      },
      {
        zip: "40206",
        lat: 38.25788,
        lon: -85.701964,
        bbox: [
          -85.742043,
          38.239384,
          -85.664309,
          38.281061
        ]
      },
      {
        zip: "40207",
        lat: 38.263612,
        lon: -85.655389,
        bbox: [
          -85.702137,
          38.228261,
          -85.61895,
          38.296264
        ]
      },
      {
        zip: "40208",
        lat: 38.217617,
        lon: -85.765881,
        bbox: [
          -85.786697,
          38.198622,
          -85.744377,
          38.23354
        ]
      },
      {
        zip: "40209",
        lat: 38.184971,
        lon: -85.74373,
        bbox: [
          -85.761004,
          38.153592,
          -85.724785,
          38.213264
        ]
      },
      {
        zip: "40210",
        lat: 38.231567,
        lon: -85.78598,
        bbox: [
          -85.81128,
          38.215163,
          -85.767346,
          38.24911
        ]
      },
      {
        zip: "40211",
        lat: 38.234228,
        lon: -85.821553,
        bbox: [
          -85.86186,
          38.205224,
          -85.785725,
          38.266568
        ]
      },
      {
        zip: "40212",
        lat: 38.267922,
        lon: -85.802519,
        bbox: [
          -85.829762,
          38.253691,
          -85.766204,
          38.283739
        ]
      },
      {
        zip: "40213",
        lat: 38.177002,
        lon: -85.71571,
        bbox: [
          -85.75091,
          38.129945,
          -85.668896,
          38.218589
        ]
      },
      {
        zip: "40214",
        lat: 38.151392,
        lon: -85.7829,
        bbox: [
          -85.834993,
          38.120197,
          -85.740638,
          38.205216
        ]
      },
      {
        zip: "40215",
        lat: 38.190523,
        lon: -85.785576,
        bbox: [
          -85.808922,
          38.169784,
          -85.76828,
          38.214122
        ]
      },
      {
        zip: "40216",
        lat: 38.187066,
        lon: -85.83736,
        bbox: [
          -85.895324,
          38.149603,
          -85.785521,
          38.221085
        ]
      },
      {
        zip: "40217",
        lat: 38.216897,
        lon: -85.737268,
        bbox: [
          -85.753545,
          38.203409,
          -85.714869,
          38.230801
        ]
      },
      {
        zip: "40218",
        lat: 38.190388,
        lon: -85.657004,
        bbox: [
          -85.705136,
          38.164528,
          -85.612196,
          38.21527
        ]
      },
      {
        zip: "40219",
        lat: 38.139059,
        lon: -85.688788,
        bbox: [
          -85.747039,
          38.114023,
          -85.638084,
          38.174169
        ]
      },
      {
        zip: "40220",
        lat: 38.215352,
        lon: -85.617932,
        bbox: [
          -85.663269,
          38.193069,
          -85.577061,
          38.237894
        ]
      },
      {
        zip: "40221",
        lat: 38.186504,
        lon: -85.753072,
        bbox: [
          -85.756692,
          38.181452,
          -85.750216,
          38.190135
        ]
      },
      {
        zip: "40222",
        lat: 38.2644,
        lon: -85.611762,
        bbox: [
          -85.673106,
          38.223398,
          -85.57477,
          38.317481
        ]
      },
      {
        zip: "40223",
        lat: 38.261532,
        lon: -85.543254,
        bbox: [
          -85.59103,
          38.22267,
          -85.500234,
          38.290064
        ]
      },
      {
        zip: "40228",
        lat: 38.139409,
        lon: -85.629535,
        bbox: [
          -85.662391,
          38.096605,
          -85.592518,
          38.185924
        ]
      },
      {
        zip: "40229",
        lat: 38.090745,
        lon: -85.655994,
        bbox: [
          -85.717705,
          38.054912,
          -85.588187,
          38.122148
        ]
      },
      {
        zip: "40231",
        lat: 38.1955,
        lon: -85.695227,
        bbox: [
          -85.698146,
          38.193039,
          -85.692514,
          38.197714
        ]
      },
      {
        zip: "40241",
        lat: 38.303395,
        lon: -85.577386,
        bbox: [
          -85.646634,
          38.275938,
          -85.513679,
          38.331989
        ]
      },
      {
        zip: "40242",
        lat: 38.276386,
        lon: -85.590396,
        bbox: [
          -85.621772,
          38.246737,
          -85.565195,
          38.300379
        ]
      },
      {
        zip: "40243",
        lat: 38.239163,
        lon: -85.531903,
        bbox: [
          -85.562144,
          38.223813,
          -85.503859,
          38.258068
        ]
      },
      {
        zip: "40245",
        lat: 38.265777,
        lon: -85.453236,
        bbox: [
          -85.540057,
          38.198642,
          -85.365223,
          38.31795
        ]
      },
      {
        zip: "40258",
        lat: 38.145166,
        lon: -85.872571,
        bbox: [
          -85.903593,
          38.11608,
          -85.823604,
          38.178545
        ]
      },
      {
        zip: "40272",
        lat: 38.082893,
        lon: -85.853162,
        bbox: [
          -85.920599,
          38.019997,
          -85.780768,
          38.135422
        ]
      },
      {
        zip: "40280",
        lat: 38.247682,
        lon: -85.686881,
        bbox: [
          -85.691698,
          38.245147,
          -85.683187,
          38.249983
        ]
      },
      {
        zip: "40291",
        lat: 38.127472,
        lon: -85.57824,
        bbox: [
          -85.633001,
          38.073841,
          -85.527596,
          38.185441
        ]
      },
      {
        zip: "40299",
        lat: 38.163183,
        lon: -85.516117,
        bbox: [
          -85.616079,
          38.083864,
          -85.425836,
          38.231315
        ]
      }
    ]
  },
  {
    id: "oh-hamilton-county",
    name: "Cincinnati",
    market: "Hamilton County",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -84.865423,
      38.998292,
      -84.211215,
      39.335298
    ],
    territories: [
      {
        id: "oh-hamilton-county--hamilton-county",
        name: "Hamilton County",
        zips: [
          "45001",
          "45002",
          "45030",
          "45033",
          "45041",
          "45051",
          "45052",
          "45111",
          "45174",
          "45202",
          "45203",
          "45204",
          "45205",
          "45206",
          "45207",
          "45208",
          "45209",
          "45211",
          "45212",
          "45213",
          "45214",
          "45215",
          "45216",
          "45217",
          "45218",
          "45219",
          "45220",
          "45223",
          "45224",
          "45225",
          "45226",
          "45227",
          "45229",
          "45230",
          "45231",
          "45232",
          "45233",
          "45236",
          "45237",
          "45238",
          "45239",
          "45240",
          "45241",
          "45242",
          "45243",
          "45244",
          "45246",
          "45247",
          "45248",
          "45249",
          "45251",
          "45252",
          "45255",
          "45267"
        ],
        bbox: [
          -84.865423,
          38.998292,
          -84.211215,
          39.335298
        ]
      }
    ],
    zipPoints: [
      {
        zip: "45001",
        lat: 39.137087,
        lon: -84.710465,
        bbox: [
          -84.72641,
          39.124992,
          -84.693803,
          39.144936
        ]
      },
      {
        zip: "45002",
        lat: 39.198712,
        lon: -84.734241,
        bbox: [
          -84.792758,
          39.152175,
          -84.666147,
          39.247514
        ]
      },
      {
        zip: "45030",
        lat: 39.256198,
        lon: -84.762885,
        bbox: [
          -84.820159,
          39.168111,
          -84.641814,
          39.305654
        ]
      },
      {
        zip: "45033",
        lat: 39.179645,
        lon: -84.764695,
        bbox: [
          -84.7707,
          39.174741,
          -84.758894,
          39.183633
        ]
      },
      {
        zip: "45041",
        lat: 39.211137,
        lon: -84.702937,
        bbox: [
          -84.708187,
          39.206428,
          -84.696789,
          39.216276
        ]
      },
      {
        zip: "45051",
        lat: 39.099843,
        lon: -84.655127,
        bbox: [
          -84.670574,
          39.094468,
          -84.642032,
          39.103326
        ]
      },
      {
        zip: "45052",
        lat: 39.145105,
        lon: -84.778689,
        bbox: [
          -84.820305,
          39.105419,
          -84.687223,
          39.183618
        ]
      },
      {
        zip: "45111",
        lat: 39.200344,
        lon: -84.287416,
        bbox: [
          -84.296725,
          39.186487,
          -84.276198,
          39.213607
        ]
      },
      {
        zip: "45174",
        lat: 39.158728,
        lon: -84.310677,
        bbox: [
          -84.324039,
          39.146493,
          -84.295241,
          39.170693
        ]
      },
      {
        zip: "45202",
        lat: 39.108854,
        lon: -84.502893,
        bbox: [
          -84.524132,
          39.092205,
          -84.453392,
          39.127355
        ]
      },
      {
        zip: "45203",
        lat: 39.104072,
        lon: -84.533295,
        bbox: [
          -84.5456,
          39.092194,
          -84.520437,
          39.124573
        ]
      },
      {
        zip: "45204",
        lat: 39.095324,
        lon: -84.572525,
        bbox: [
          -84.62871,
          39.073304,
          -84.542543,
          39.124523
        ]
      },
      {
        zip: "45205",
        lat: 39.110461,
        lon: -84.575085,
        bbox: [
          -84.596893,
          39.094356,
          -84.558335,
          39.128373
        ]
      },
      {
        zip: "45206",
        lat: 39.12732,
        lon: -84.484568,
        bbox: [
          -84.501915,
          39.112868,
          -84.463464,
          39.141224
        ]
      },
      {
        zip: "45207",
        lat: 39.141955,
        lon: -84.471226,
        bbox: [
          -84.483909,
          39.133246,
          -84.454135,
          39.157201
        ]
      },
      {
        zip: "45208",
        lat: 39.13523,
        lon: -84.43391,
        bbox: [
          -84.465247,
          39.119857,
          -84.4038,
          39.152473
        ]
      },
      {
        zip: "45209",
        lat: 39.153397,
        lon: -84.42757,
        bbox: [
          -84.455641,
          39.143287,
          -84.405992,
          39.166291
        ]
      },
      {
        zip: "45211",
        lat: 39.15747,
        lon: -84.59886,
        bbox: [
          -84.632828,
          39.128694,
          -84.564618,
          39.188104
        ]
      },
      {
        zip: "45212",
        lat: 39.16402,
        lon: -84.451781,
        bbox: [
          -84.473695,
          39.145835,
          -84.431459,
          39.18246
        ]
      },
      {
        zip: "45213",
        lat: 39.181181,
        lon: -84.420046,
        bbox: [
          -84.444529,
          39.164685,
          -84.397009,
          39.195746
        ]
      },
      {
        zip: "45214",
        lat: 39.122703,
        lon: -84.544419,
        bbox: [
          -84.577597,
          39.10687,
          -84.518211,
          39.137615
        ]
      },
      {
        zip: "45215",
        lat: 39.235399,
        lon: -84.462189,
        bbox: [
          -84.505609,
          39.20178,
          -84.414436,
          39.266062
        ]
      },
      {
        zip: "45216",
        lat: 39.200543,
        lon: -84.4811,
        bbox: [
          -84.501365,
          39.179937,
          -84.460609,
          39.218014
        ]
      },
      {
        zip: "45217",
        lat: 39.167206,
        lon: -84.498064,
        bbox: [
          -84.512774,
          39.149456,
          -84.482292,
          39.183715
        ]
      },
      {
        zip: "45218",
        lat: 39.266233,
        lon: -84.519763,
        bbox: [
          -84.535454,
          39.257055,
          -84.505218,
          39.275396
        ]
      },
      {
        zip: "45219",
        lat: 39.126624,
        lon: -84.512017,
        bbox: [
          -84.532105,
          39.114274,
          -84.496886,
          39.13778
        ]
      },
      {
        zip: "45220",
        lat: 39.147359,
        lon: -84.521022,
        bbox: [
          -84.539078,
          39.128548,
          -84.502198,
          39.163997
        ]
      },
      {
        zip: "45223",
        lat: 39.169631,
        lon: -84.553564,
        bbox: [
          -84.580362,
          39.142856,
          -84.520259,
          39.192759
        ]
      },
      {
        zip: "45224",
        lat: 39.20218,
        lon: -84.53224,
        bbox: [
          -84.565576,
          39.180739,
          -84.483276,
          39.217857
        ]
      },
      {
        zip: "45225",
        lat: 39.143357,
        lon: -84.552602,
        bbox: [
          -84.574444,
          39.124228,
          -84.523479,
          39.161912
        ]
      },
      {
        zip: "45226",
        lat: 39.111235,
        lon: -84.420091,
        bbox: [
          -84.462174,
          39.073471,
          -84.374759,
          39.139781
        ]
      },
      {
        zip: "45227",
        lat: 39.154095,
        lon: -84.385322,
        bbox: [
          -84.422889,
          39.134868,
          -84.321538,
          39.187379
        ]
      },
      {
        zip: "45229",
        lat: 39.153472,
        lon: -84.486186,
        bbox: [
          -84.505757,
          39.134539,
          -84.465984,
          39.174077
        ]
      },
      {
        zip: "45230",
        lat: 39.074456,
        lon: -84.390955,
        bbox: [
          -84.433666,
          39.044096,
          -84.351063,
          39.110702
        ]
      },
      {
        zip: "45231",
        lat: 39.246158,
        lon: -84.538292,
        bbox: [
          -84.579978,
          39.207685,
          -84.487594,
          39.30809
        ]
      },
      {
        zip: "45232",
        lat: 39.181813,
        lon: -84.516774,
        bbox: [
          -84.539845,
          39.160784,
          -84.491316,
          39.201225
        ]
      },
      {
        zip: "45233",
        lat: 39.119029,
        lon: -84.665749,
        bbox: [
          -84.712395,
          39.074523,
          -84.623605,
          39.145201
        ]
      },
      {
        zip: "45236",
        lat: 39.209512,
        lon: -84.397024,
        bbox: [
          -84.435991,
          39.180414,
          -84.356849,
          39.23702
        ]
      },
      {
        zip: "45237",
        lat: 39.19297,
        lon: -84.452478,
        bbox: [
          -84.492054,
          39.167959,
          -84.411059,
          39.21461
        ]
      },
      {
        zip: "45238",
        lat: 39.109298,
        lon: -84.610531,
        bbox: [
          -84.637647,
          39.077514,
          -84.575493,
          39.141184
        ]
      },
      {
        zip: "45239",
        lat: 39.204419,
        lon: -84.579804,
        bbox: [
          -84.601948,
          39.17364,
          -84.548863,
          39.227017
        ]
      },
      {
        zip: "45240",
        lat: 39.284341,
        lon: -84.526073,
        bbox: [
          -84.564423,
          39.255793,
          -84.47032,
          39.308079
        ]
      },
      {
        zip: "45241",
        lat: 39.276619,
        lon: -84.401726,
        bbox: [
          -84.446432,
          39.231024,
          -84.345064,
          39.317738
        ]
      },
      {
        zip: "45242",
        lat: 39.243491,
        lon: -84.356229,
        bbox: [
          -84.39668,
          39.213362,
          -84.300767,
          39.282378
        ]
      },
      {
        zip: "45243",
        lat: 39.183813,
        lon: -84.341675,
        bbox: [
          -84.395919,
          39.139959,
          -84.292818,
          39.226046
        ]
      },
      {
        zip: "45244",
        lat: 39.120095,
        lon: -84.327624,
        bbox: [
          -84.401598,
          39.08567,
          -84.253637,
          39.156482
        ]
      },
      {
        zip: "45246",
        lat: 39.290628,
        lon: -84.466157,
        bbox: [
          -84.50396,
          39.260599,
          -84.438444,
          39.317722
        ]
      },
      {
        zip: "45247",
        lat: 39.220491,
        lon: -84.651726,
        bbox: [
          -84.717356,
          39.177379,
          -84.592851,
          39.264893
        ]
      },
      {
        zip: "45248",
        lat: 39.164388,
        lon: -84.662306,
        bbox: [
          -84.705289,
          39.133244,
          -84.61732,
          39.210958
        ]
      },
      {
        zip: "45249",
        lat: 39.276153,
        lon: -84.327715,
        bbox: [
          -84.366224,
          39.240646,
          -84.289673,
          39.306352
        ]
      },
      {
        zip: "45251",
        lat: 39.267896,
        lon: -84.594218,
        bbox: [
          -84.633551,
          39.223831,
          -84.570979,
          39.312056
        ]
      },
      {
        zip: "45252",
        lat: 39.273552,
        lon: -84.632132,
        bbox: [
          -84.665116,
          39.235034,
          -84.600916,
          39.311978
        ]
      },
      {
        zip: "45255",
        lat: 39.058623,
        lon: -84.326736,
        bbox: [
          -84.396681,
          39.021534,
          -84.287344,
          39.092307
        ]
      },
      {
        zip: "45267",
        lat: 39.138086,
        lon: -84.503156,
        bbox: [
          -84.50544,
          39.136617,
          -84.500652,
          39.139709
        ]
      }
    ]
  },
  {
    id: "ca-san-mateo-county",
    name: "San Mateo County",
    market: "Peninsula",
    status: "Expanding",
    coverage: "Bay Area coverage",
    refresh: "Ongoing",
    bbox: [
      -122.530852,
      37.308795,
      -122.129519,
      37.748002
    ],
    territories: [
      {
        id: "ca-san-mateo-county--daly-city",
        name: "Daly City",
        zips: [
          "94005",
          "94014",
          "94015",
          "94112",
          "94132",
          "94134"
        ],
        bbox: [
          -122.508521,
          37.643643,
          -122.397485,
          37.714142
        ]
      },
      {
        id: "ca-san-mateo-county--san-mateo",
        name: "San Mateo",
        zips: [
          "94002",
          "94010",
          "94401",
          "94402",
          "94403",
          "94404"
        ],
        bbox: [
          -122.361401,
          37.505423,
          -122.268572,
          37.609299
        ]
      },
      {
        id: "ca-san-mateo-county--redwood-city",
        name: "Redwood City",
        zips: [
          "94025",
          "94027",
          "94061",
          "94062",
          "94063",
          "94065",
          "94070"
        ],
        bbox: [
          -122.303245,
          37.437418,
          -122.127666,
          37.57932
        ]
      },
      {
        id: "ca-san-mateo-county--south-san-francisco",
        name: "South San Francisco",
        zips: [
          "94128"
        ],
        bbox: [
          -122.491971,
          37.630716,
          -122.334988,
          37.676526
        ]
      },
      {
        id: "ca-san-mateo-county--san-bruno",
        name: "San Bruno",
        zips: [
          "94030",
          "94044",
          "94066",
          "94080"
        ],
        bbox: [
          -122.478538,
          37.601476,
          -122.394181,
          37.645516
        ]
      }
    ],
    zipPoints: [
      {
        zip: "94002",
        lat: 37.513649,
        lon: -122.298597,
        bbox: [
          -122.338565,
          37.494008,
          -122.260675,
          37.534223
        ]
      },
      {
        zip: "94005",
        lat: 37.688217,
        lon: -122.40874,
        bbox: [
          -122.441971,
          37.670829,
          -122.381007,
          37.708432
        ]
      },
      {
        zip: "94010",
        lat: 37.573111,
        lon: -122.378219,
        bbox: [
          -122.451445,
          37.530051,
          -122.328455,
          37.622144
        ]
      },
      {
        zip: "94014",
        lat: 37.690689,
        lon: -122.447721,
        bbox: [
          -122.471813,
          37.665485,
          -122.405292,
          37.708617
        ]
      },
      {
        zip: "94015",
        lat: 37.681316,
        lon: -122.480855,
        bbox: [
          -122.502832,
          37.648505,
          -122.450394,
          37.708231
        ]
      },
      {
        zip: "94025",
        lat: 37.450852,
        lon: -122.182919,
        bbox: [
          -122.229271,
          37.409088,
          -122.139519,
          37.488351
        ]
      },
      {
        zip: "94027",
        lat: 37.453997,
        lon: -122.203149,
        bbox: [
          -122.233663,
          37.424114,
          -122.167865,
          37.476758
        ]
      },
      {
        zip: "94030",
        lat: 37.599711,
        lon: -122.4033,
        bbox: [
          -122.428368,
          37.581612,
          -122.376906,
          37.614982
        ]
      },
      {
        zip: "94044",
        lat: 37.605351,
        lon: -122.479843,
        bbox: [
          -122.520852,
          37.562138,
          -122.443921,
          37.666757
        ]
      },
      {
        zip: "94061",
        lat: 37.461368,
        lon: -122.237233,
        bbox: [
          -122.270747,
          37.443857,
          -122.211288,
          37.482109
        ]
      },
      {
        zip: "94062",
        lat: 37.425608,
        lon: -122.296511,
        bbox: [
          -122.399112,
          37.318795,
          -122.188385,
          37.557905
        ]
      },
      {
        zip: "94063",
        lat: 37.493953,
        lon: -122.208157,
        bbox: [
          -122.245134,
          37.467227,
          -122.177528,
          37.532953
        ]
      },
      {
        zip: "94065",
        lat: 37.535075,
        lon: -122.246772,
        bbox: [
          -122.270002,
          37.515238,
          -122.222905,
          37.553596
        ]
      },
      {
        zip: "94066",
        lat: 37.625389,
        lon: -122.432356,
        bbox: [
          -122.47272,
          37.604676,
          -122.396466,
          37.642316
        ]
      },
      {
        zip: "94070",
        lat: 37.497403,
        lon: -122.270151,
        bbox: [
          -122.303036,
          37.474789,
          -122.238135,
          37.521272
        ]
      },
      {
        zip: "94080",
        lat: 37.65504,
        lon: -122.417654,
        bbox: [
          -122.471864,
          37.633792,
          -122.370187,
          37.68297
        ]
      },
      {
        zip: "94112",
        lat: 37.72054,
        lon: -122.44317,
        bbox: [
          -122.468969,
          37.707919,
          -122.419244,
          37.736372
        ]
      },
      {
        zip: "94128",
        lat: 37.621955,
        lon: -122.383797,
        bbox: [
          -122.403661,
          37.604481,
          -122.354988,
          37.640274
        ]
      },
      {
        zip: "94132",
        lat: 37.722144,
        lon: -122.484677,
        bbox: [
          -122.507209,
          37.708073,
          -122.460858,
          37.737957
        ]
      },
      {
        zip: "94134",
        lat: 37.718907,
        lon: -122.411281,
        bbox: [
          -122.43372,
          37.70816,
          -122.386452,
          37.738002
        ]
      },
      {
        zip: "94401",
        lat: 37.574463,
        lon: -122.319332,
        bbox: [
          -122.347063,
          37.556498,
          -122.291643,
          37.592397
        ]
      },
      {
        zip: "94402",
        lat: 37.540285,
        lon: -122.333888,
        bbox: [
          -122.363928,
          37.507042,
          -122.296278,
          37.573163
        ]
      },
      {
        zip: "94403",
        lat: 37.538431,
        lon: -122.304559,
        bbox: [
          -122.332738,
          37.513167,
          -122.274974,
          37.568005
        ]
      },
      {
        zip: "94404",
        lat: 37.556136,
        lon: -122.269157,
        bbox: [
          -122.294323,
          37.533401,
          -122.245156,
          37.575822
        ]
      }
    ]
  },
  {
    id: "ca-north-bay",
    name: "North Bay",
    market: "Sonoma / Marin",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -123.7353,
      37.732077,
      -122.244651,
      38.935941
    ],
    territories: [
      {
        id: "ca-north-bay--santa-rosa",
        name: "Santa Rosa",
        zips: [
          "95401",
          "95403",
          "95404",
          "95405",
          "95407",
          "95409",
          "95439",
          "95452",
          "95472"
        ],
        bbox: [
          -122.855589,
          38.352778,
          -122.548887,
          38.519687
        ]
      },
      {
        id: "ca-north-bay--petaluma",
        name: "Petaluma",
        zips: [
          "94952",
          "94954"
        ],
        bbox: [
          -122.691583,
          38.199057,
          -122.558491,
          38.289126
        ]
      },
      {
        id: "ca-north-bay--sonoma",
        name: "Sonoma",
        zips: [
          "95476"
        ],
        bbox: [
          -122.487151,
          38.271236,
          -122.410821,
          38.310944
        ]
      },
      {
        id: "ca-north-bay--rohnert-park",
        name: "Rohnert Park",
        zips: [
          "94928",
          "94931",
          "94951"
        ],
        bbox: [
          -122.73719,
          38.30966,
          -122.661452,
          38.377065
        ]
      },
      {
        id: "ca-north-bay--san-rafael",
        name: "San Rafael",
        zips: [
          "94901",
          "94903",
          "94904",
          "94957",
          "94960",
          "94964"
        ],
        bbox: [
          -122.602101,
          37.929442,
          -122.422604,
          38.036478
        ]
      },
      {
        id: "ca-north-bay--novato",
        name: "Novato",
        zips: [
          "94945",
          "94947",
          "94949"
        ],
        bbox: [
          -122.635046,
          38.030712,
          -122.46998,
          38.156494
        ]
      },
      {
        id: "ca-north-bay--mill-valley",
        name: "Mill Valley",
        zips: [
          "94925",
          "94939",
          "94941"
        ],
        bbox: [
          -122.582075,
          37.882934,
          -122.508942,
          37.932904
        ]
      }
    ],
    zipPoints: [
      {
        zip: "94901",
        lat: 37.98001,
        lon: -122.496791,
        bbox: [
          -122.559514,
          37.942103,
          -122.442814,
          38.01716
        ]
      },
      {
        zip: "94903",
        lat: 38.025054,
        lon: -122.550431,
        bbox: [
          -122.624601,
          37.986715,
          -122.485361,
          38.061302
        ]
      },
      {
        zip: "94904",
        lat: 37.948435,
        lon: -122.552695,
        bbox: [
          -122.597493,
          37.929963,
          -122.505507,
          37.965533
        ]
      },
      {
        zip: "94925",
        lat: 37.925353,
        lon: -122.50928,
        bbox: [
          -122.546487,
          37.907825,
          -122.481763,
          37.94222
        ]
      },
      {
        zip: "94928",
        lat: 38.34593,
        lon: -122.693507,
        bbox: [
          -122.731967,
          38.314289,
          -122.666675,
          38.372416
        ]
      },
      {
        zip: "94931",
        lat: 38.322314,
        lon: -122.714972,
        bbox: [
          -122.751739,
          38.281509,
          -122.66663,
          38.354357
        ]
      },
      {
        zip: "94939",
        lat: 37.937216,
        lon: -122.535087,
        bbox: [
          -122.559446,
          37.923096,
          -122.501383,
          37.951875
        ]
      },
      {
        zip: "94941",
        lat: 37.925426,
        lon: -122.60036,
        bbox: [
          -122.720282,
          37.849972,
          -122.491384,
          38.004595
        ]
      },
      {
        zip: "94945",
        lat: 38.12561,
        lon: -122.553799,
        bbox: [
          -122.624418,
          38.08008,
          -122.482661,
          38.188783
        ]
      },
      {
        zip: "94947",
        lat: 38.107016,
        lon: -122.628047,
        bbox: [
          -122.700199,
          38.045396,
          -122.539561,
          38.149231
        ]
      },
      {
        zip: "94949",
        lat: 38.066046,
        lon: -122.528541,
        bbox: [
          -122.594202,
          38.039387,
          -122.47966,
          38.099271
        ]
      },
      {
        zip: "94951",
        lat: 38.322548,
        lon: -122.644894,
        bbox: [
          -122.704757,
          38.278878,
          -122.583505,
          38.357743
        ]
      },
      {
        zip: "94952",
        lat: 38.230268,
        lon: -122.764442,
        bbox: [
          -123.005061,
          38.092135,
          -122.531752,
          38.356127
        ]
      },
      {
        zip: "94954",
        lat: 38.24622,
        lon: -122.566246,
        bbox: [
          -122.678668,
          38.112331,
          -122.445434,
          38.358447
        ]
      },
      {
        zip: "94957",
        lat: 37.963421,
        lon: -122.561808,
        bbox: [
          -122.582632,
          37.955262,
          -122.540474,
          37.972875
        ]
      },
      {
        zip: "94960",
        lat: 37.997023,
        lon: -122.578338,
        bbox: [
          -122.61316,
          37.966527,
          -122.550267,
          38.029232
        ]
      },
      {
        zip: "94964",
        lat: 37.940872,
        lon: -122.489014,
        bbox: [
          -122.5029,
          37.93298,
          -122.471933,
          37.947828
        ]
      },
      {
        zip: "95401",
        lat: 38.449219,
        lon: -122.793079,
        bbox: [
          -122.856848,
          38.409319,
          -122.71119,
          38.485383
        ]
      },
      {
        zip: "95403",
        lat: 38.503271,
        lon: -122.753575,
        bbox: [
          -122.821459,
          38.448438,
          -122.703017,
          38.558313
        ]
      },
      {
        zip: "95404",
        lat: 38.464869,
        lon: -122.657081,
        bbox: [
          -122.740522,
          38.332228,
          -122.54808,
          38.583422
        ]
      },
      {
        zip: "95405",
        lat: 38.439279,
        lon: -122.669102,
        bbox: [
          -122.702814,
          38.416902,
          -122.648003,
          38.45827
        ]
      },
      {
        zip: "95407",
        lat: 38.394656,
        lon: -122.745932,
        bbox: [
          -122.816399,
          38.349779,
          -122.686902,
          38.433493
        ]
      },
      {
        zip: "95409",
        lat: 38.461153,
        lon: -122.604168,
        bbox: [
          -122.695108,
          38.402613,
          -122.529625,
          38.50392
        ]
      },
      {
        zip: "95439",
        lat: 38.490556,
        lon: -122.775906,
        bbox: [
          -122.790368,
          38.472766,
          -122.756431,
          38.508917
        ]
      },
      {
        zip: "95452",
        lat: 38.429598,
        lon: -122.536744,
        bbox: [
          -122.600663,
          38.391591,
          -122.479827,
          38.471405
        ]
      },
      {
        zip: "95472",
        lat: 38.39736,
        lon: -122.866673,
        bbox: [
          -123.008761,
          38.325946,
          -122.748492,
          38.482013
        ]
      },
      {
        zip: "95476",
        lat: 38.252641,
        lon: -122.460816,
        bbox: [
          -122.574684,
          38.110575,
          -122.349564,
          38.370496
        ]
      }
    ]
  },
  {
    id: "il-cook-county",
    name: "Chicago",
    market: "Chicago",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -87.973412,
      41.613978,
      -87.490346,
      42.053443
    ],
    territories: [
      {
        id: "il-cook-county--chicago",
        name: "Chicago",
        zips: [
          "60007",
          "60018",
          "60068",
          "60171",
          "60176",
          "60406",
          "60409",
          "60419",
          "60453",
          "60456",
          "60459",
          "60501",
          "60601",
          "60602",
          "60603",
          "60604",
          "60605",
          "60606",
          "60607",
          "60608",
          "60609",
          "60610",
          "60611",
          "60612",
          "60613",
          "60614",
          "60615",
          "60616",
          "60617",
          "60618",
          "60619",
          "60620",
          "60621",
          "60622",
          "60623",
          "60624",
          "60625",
          "60628",
          "60629",
          "60630",
          "60631",
          "60632",
          "60633",
          "60634",
          "60636",
          "60637",
          "60638",
          "60640",
          "60641",
          "60642",
          "60643",
          "60647",
          "60649",
          "60652",
          "60653",
          "60654",
          "60655",
          "60656",
          "60657",
          "60659",
          "60660",
          "60661",
          "60706",
          "60803",
          "60805",
          "60827"
        ],
        bbox: [
          -87.973412,
          41.613978,
          -87.490346,
          42.053443
        ]
      }
    ],
    zipPoints: [
      {
        zip: "60007",
        lat: 42.014344,
        lon: -87.99831,
        bbox: [
          -88.060568,
          41.983265,
          -87.932052,
          42.052127
        ]
      },
      {
        zip: "60018",
        lat: 41.996282,
        lon: -87.898439,
        bbox: [
          -87.950018,
          41.950961,
          -87.855503,
          42.031697
        ]
      },
      {
        zip: "60068",
        lat: 42.012763,
        lon: -87.844352,
        bbox: [
          -87.87467,
          41.984509,
          -87.816269,
          42.04717
        ]
      },
      {
        zip: "60171",
        lat: 41.925059,
        lon: -87.838334,
        bbox: [
          -87.852609,
          41.910029,
          -87.825441,
          41.93775
        ]
      },
      {
        zip: "60176",
        lat: 41.958324,
        lon: -87.869655,
        bbox: [
          -87.890763,
          41.945386,
          -87.853893,
          41.973359
        ]
      },
      {
        zip: "60406",
        lat: 41.655084,
        lon: -87.681857,
        bbox: [
          -87.709557,
          41.626263,
          -87.650564,
          41.677419
        ]
      },
      {
        zip: "60409",
        lat: 41.612995,
        lon: -87.55142,
        bbox: [
          -87.579101,
          41.581361,
          -87.525052,
          41.644729
        ]
      },
      {
        zip: "60419",
        lat: 41.627485,
        lon: -87.598691,
        bbox: [
          -87.633973,
          41.606856,
          -87.57343,
          41.644614
        ]
      },
      {
        zip: "60453",
        lat: 41.714116,
        lon: -87.752771,
        bbox: [
          -87.798757,
          41.683384,
          -87.720317,
          41.734524
        ]
      },
      {
        zip: "60456",
        lat: 41.731248,
        lon: -87.731134,
        bbox: [
          -87.741208,
          41.727419,
          -87.721435,
          41.734862
        ]
      },
      {
        zip: "60459",
        lat: 41.744389,
        lon: -87.768598,
        bbox: [
          -87.799744,
          41.733529,
          -87.740928,
          41.756561
        ]
      },
      {
        zip: "60501",
        lat: 41.779813,
        lon: -87.82392,
        bbox: [
          -87.861769,
          41.750034,
          -87.800867,
          41.804913
        ]
      },
      {
        zip: "60601",
        lat: 41.885216,
        lon: -87.621727,
        bbox: [
          -87.633967,
          41.880825,
          -87.612715,
          41.88893
        ]
      },
      {
        zip: "60602",
        lat: 41.88304,
        lon: -87.629079,
        bbox: [
          -87.633895,
          41.880743,
          -87.624452,
          41.884503
        ]
      },
      {
        zip: "60603",
        lat: 41.880262,
        lon: -87.627396,
        bbox: [
          -87.633824,
          41.878225,
          -87.620677,
          41.882109
        ]
      },
      {
        zip: "60604",
        lat: 41.878113,
        lon: -87.629071,
        bbox: [
          -87.633759,
          41.87685,
          -87.624348,
          41.879553
        ]
      },
      {
        zip: "60605",
        lat: 41.86815,
        lon: -87.61717,
        bbox: [
          -87.634615,
          41.852714,
          -87.6043,
          41.882334
        ]
      },
      {
        zip: "60606",
        lat: 41.881638,
        lon: -87.637185,
        bbox: [
          -87.641378,
          41.874448,
          -87.633629,
          41.889081
        ]
      },
      {
        zip: "60607",
        lat: 41.874675,
        lon: -87.651862,
        bbox: [
          -87.669522,
          41.85991,
          -87.633056,
          41.889033
        ]
      },
      {
        zip: "60608",
        lat: 41.848892,
        lon: -87.671432,
        bbox: [
          -87.703045,
          41.830238,
          -87.63856,
          41.869295
        ]
      },
      {
        zip: "60609",
        lat: 41.812625,
        lon: -87.655561,
        bbox: [
          -87.686945,
          41.79382,
          -87.625224,
          41.832388
        ]
      },
      {
        zip: "60610",
        lat: 41.904529,
        lon: -87.635137,
        bbox: [
          -87.648284,
          41.892526,
          -87.613754,
          41.913044
        ]
      },
      {
        zip: "60611",
        lat: 41.894026,
        lon: -87.614248,
        bbox: [
          -87.628678,
          41.882261,
          -87.595863,
          41.904578
        ]
      },
      {
        zip: "60612",
        lat: 41.880511,
        lon: -87.687867,
        bbox: [
          -87.71081,
          41.865922,
          -87.666414,
          41.895743
        ]
      },
      {
        zip: "60613",
        lat: 41.956527,
        lon: -87.652923,
        bbox: [
          -87.678965,
          41.945528,
          -87.627754,
          41.969819
        ]
      },
      {
        zip: "60614",
        lat: 41.922228,
        lon: -87.647138,
        bbox: [
          -87.678284,
          41.910785,
          -87.613754,
          41.936843
        ]
      },
      {
        zip: "60615",
        lat: 41.802418,
        lon: -87.596726,
        bbox: [
          -87.626032,
          41.793358,
          -87.566651,
          41.812433
        ]
      },
      {
        zip: "60616",
        lat: 41.844493,
        lon: -87.624041,
        bbox: [
          -87.64658,
          41.829844,
          -87.592614,
          41.867407
        ]
      },
      {
        zip: "60617",
        lat: 41.713522,
        lon: -87.555661,
        bbox: [
          -87.599436,
          41.665654,
          -87.523992,
          41.751977
        ]
      },
      {
        zip: "60618",
        lat: 41.94696,
        lon: -87.702542,
        bbox: [
          -87.727828,
          41.931799,
          -87.677525,
          41.963204
        ]
      },
      {
        zip: "60619",
        lat: 41.743439,
        lon: -87.605318,
        bbox: [
          -87.624907,
          41.716247,
          -87.584542,
          41.767418
        ]
      },
      {
        zip: "60620",
        lat: 41.740974,
        lon: -87.652558,
        bbox: [
          -87.687556,
          41.721246,
          -87.623938,
          41.758237
        ]
      },
      {
        zip: "60621",
        lat: 41.776232,
        lon: -87.639527,
        bbox: [
          -87.654865,
          41.756154,
          -87.624626,
          41.794646
        ]
      },
      {
        zip: "60622",
        lat: 41.902636,
        lon: -87.683551,
        bbox: [
          -87.707005,
          41.88872,
          -87.665454,
          41.918282
        ]
      },
      {
        zip: "60623",
        lat: 41.847913,
        lon: -87.717539,
        bbox: [
          -87.73985,
          41.823272,
          -87.694963,
          41.866511
        ]
      },
      {
        zip: "60624",
        lat: 41.880419,
        lon: -87.723667,
        bbox: [
          -87.741203,
          41.862298,
          -87.705669,
          41.895507
        ]
      },
      {
        zip: "60625",
        lat: 41.973172,
        lon: -87.699598,
        bbox: [
          -87.728233,
          41.960947,
          -87.6746,
          41.990763
        ]
      },
      {
        zip: "60628",
        lat: 41.691618,
        lon: -87.618306,
        bbox: [
          -87.653889,
          41.655334,
          -87.584871,
          41.729042
        ]
      },
      {
        zip: "60629",
        lat: 41.775395,
        lon: -87.712414,
        bbox: [
          -87.746935,
          41.756414,
          -87.683192,
          41.793877
        ]
      },
      {
        zip: "60630",
        lat: 41.972229,
        lon: -87.757583,
        bbox: [
          -87.789069,
          41.960467,
          -87.727265,
          41.990135
        ]
      },
      {
        zip: "60631",
        lat: 41.994769,
        lon: -87.813104,
        bbox: [
          -87.856727,
          41.979531,
          -87.787524,
          42.018965
        ]
      },
      {
        zip: "60632",
        lat: 41.811435,
        lon: -87.713461,
        bbox: [
          -87.743497,
          41.792353,
          -87.684178,
          41.834632
        ]
      },
      {
        zip: "60633",
        lat: 41.663154,
        lon: -87.56043,
        bbox: [
          -87.601954,
          41.629925,
          -87.52466,
          41.706899
        ]
      },
      {
        zip: "60634",
        lat: 41.946284,
        lon: -87.806378,
        bbox: [
          -87.858884,
          41.930868,
          -87.765648,
          41.962288
        ]
      },
      {
        zip: "60636",
        lat: 41.775789,
        lon: -87.669071,
        bbox: [
          -87.686682,
          41.757379,
          -87.652439,
          41.79421
        ]
      },
      {
        zip: "60637",
        lat: 41.781526,
        lon: -87.60341,
        bbox: [
          -87.625701,
          41.765514,
          -87.57506,
          41.798613
        ]
      },
      {
        zip: "60638",
        lat: 41.78176,
        lon: -87.770581,
        bbox: [
          -87.804781,
          41.751781,
          -87.739368,
          41.816723
        ]
      },
      {
        zip: "60640",
        lat: 41.972874,
        lon: -87.661552,
        bbox: [
          -87.679568,
          41.961495,
          -87.634217,
          41.984231
        ]
      },
      {
        zip: "60641",
        lat: 41.946718,
        lon: -87.746887,
        bbox: [
          -87.767258,
          41.93131,
          -87.72583,
          41.962531
        ]
      },
      {
        zip: "60642",
        lat: 41.901957,
        lon: -87.657999,
        bbox: [
          -87.668627,
          41.888718,
          -87.643299,
          41.922101
        ]
      },
      {
        zip: "60643",
        lat: 41.700286,
        lon: -87.663044,
        bbox: [
          -87.685979,
          41.65698,
          -87.641224,
          41.73565
        ]
      },
      {
        zip: "60647",
        lat: 41.920747,
        lon: -87.701975,
        bbox: [
          -87.727075,
          41.903247,
          -87.674618,
          41.933087
        ]
      },
      {
        zip: "60649",
        lat: 41.759769,
        lon: -87.556603,
        bbox: [
          -87.590428,
          41.729635,
          -87.523661,
          41.786663
        ]
      },
      {
        zip: "60652",
        lat: 41.747432,
        lon: -87.714403,
        bbox: [
          -87.741899,
          41.734524,
          -87.682679,
          41.767001
        ]
      },
      {
        zip: "60653",
        lat: 41.819901,
        lon: -87.606142,
        bbox: [
          -87.626251,
          41.807538,
          -87.582092,
          41.831477
        ]
      },
      {
        zip: "60654",
        lat: 41.892083,
        lon: -87.636681,
        bbox: [
          -87.647727,
          41.886456,
          -87.626691,
          41.898009
        ]
      },
      {
        zip: "60655",
        lat: 41.694771,
        lon: -87.703761,
        bbox: [
          -87.73973,
          41.677048,
          -87.680978,
          41.713668
        ]
      },
      {
        zip: "60656",
        lat: 41.974258,
        lon: -87.827052,
        bbox: [
          -87.868608,
          41.959263,
          -87.787735,
          41.984439
        ]
      },
      {
        zip: "60657",
        lat: 41.939506,
        lon: -87.650687,
        bbox: [
          -87.678484,
          41.925894,
          -87.62516,
          41.949765
        ]
      },
      {
        zip: "60659",
        lat: 41.989464,
        lon: -87.706645,
        bbox: [
          -87.728899,
          41.975532,
          -87.679102,
          41.999242
        ]
      },
      {
        zip: "60660",
        lat: 41.991215,
        lon: -87.663696,
        bbox: [
          -87.681413,
          41.981768,
          -87.648855,
          41.998997
        ]
      },
      {
        zip: "60661",
        lat: 41.882997,
        lon: -87.644114,
        bbox: [
          -87.648725,
          41.876672,
          -87.639627,
          41.889049
        ]
      },
      {
        zip: "60706",
        lat: 41.963885,
        lon: -87.816788,
        bbox: [
          -87.846564,
          41.952164,
          -87.786742,
          41.975397
        ]
      },
      {
        zip: "60803",
        lat: 41.672306,
        lon: -87.736524,
        bbox: [
          -87.778832,
          41.651233,
          -87.695354,
          41.690948
        ]
      },
      {
        zip: "60805",
        lat: 41.722001,
        lon: -87.702446,
        bbox: [
          -87.721738,
          41.706079,
          -87.681843,
          41.735444
        ]
      },
      {
        zip: "60827",
        lat: 41.649662,
        lon: -87.630131,
        bbox: [
          -87.672051,
          41.629834,
          -87.578452,
          41.677544
        ]
      }
    ]
  },
  {
    id: "il-chicago-suburbs",
    name: "Chicago Suburbs",
    market: "Cook / DuPage suburbs",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -88.280969,
      41.633805,
      -87.619448,
      42.104171
    ],
    territories: [
      {
        id: "il-chicago-suburbs--evanston",
        name: "Evanston",
        zips: [
          "60091",
          "60201",
          "60202",
          "60203",
          "60208",
          "60626",
          "60645"
        ],
        bbox: [
          -87.737847,
          42.014926,
          -87.659679,
          42.07594
        ]
      },
      {
        id: "il-chicago-suburbs--oak-park",
        name: "Oak Park",
        zips: [
          "60130",
          "60301",
          "60302",
          "60304",
          "60305",
          "60639",
          "60644",
          "60651",
          "60707"
        ],
        bbox: [
          -87.808948,
          41.861435,
          -87.770939,
          41.912796
        ]
      },
      {
        id: "il-chicago-suburbs--skokie",
        name: "Skokie",
        zips: [
          "60025",
          "60053",
          "60076",
          "60077",
          "60646",
          "60712",
          "60714"
        ],
        bbox: [
          -87.78666,
          41.998388,
          -87.702883,
          42.069977
        ]
      },
      {
        id: "il-chicago-suburbs--cicero",
        name: "Cicero",
        zips: [
          "60402",
          "60804"
        ],
        bbox: [
          -87.78228,
          41.81797,
          -87.735422,
          41.869515
        ]
      },
      {
        id: "il-chicago-suburbs--elmhurst",
        name: "Elmhurst",
        zips: [
          "60106",
          "60126",
          "60131",
          "60163",
          "60164",
          "60181",
          "60523"
        ],
        bbox: [
          -87.973243,
          41.852816,
          -87.914338,
          41.937407
        ]
      },
      {
        id: "il-chicago-suburbs--lombard",
        name: "Lombard",
        zips: [
          "60101",
          "60137",
          "60148",
          "60515"
        ],
        bbox: [
          -88.056167,
          41.824731,
          -87.981887,
          41.921753
        ]
      },
      {
        id: "il-chicago-suburbs--naperville",
        name: "Naperville",
        zips: [
          "60189",
          "60440",
          "60490",
          "60503",
          "60504",
          "60532",
          "60540",
          "60555",
          "60563",
          "60564",
          "60565",
          "60585"
        ],
        bbox: [
          -88.247094,
          41.653794,
          -88.076766,
          41.834321
        ]
      }
    ],
    zipPoints: [
      {
        zip: "60025",
        lat: 42.074671,
        lon: -87.812026,
        bbox: [
          -87.878519,
          42.054765,
          -87.758658,
          42.10552
        ]
      },
      {
        zip: "60053",
        lat: 42.042239,
        lon: -87.788928,
        bbox: [
          -87.825819,
          42.02276,
          -87.76194,
          42.055394
        ]
      },
      {
        zip: "60076",
        lat: 42.034134,
        lon: -87.729445,
        bbox: [
          -87.747816,
          42.011754,
          -87.708661,
          42.064837
        ]
      },
      {
        zip: "60077",
        lat: 42.036154,
        lon: -87.756328,
        bbox: [
          -87.780566,
          42.004553,
          -87.735769,
          42.06504
        ]
      },
      {
        zip: "60091",
        lat: 42.078789,
        lon: -87.720327,
        bbox: [
          -87.778457,
          42.064666,
          -87.669758,
          42.101725
        ]
      },
      {
        zip: "60101",
        lat: 41.931022,
        lon: -88.010807,
        bbox: [
          -88.063676,
          41.905198,
          -87.959844,
          41.958252
        ]
      },
      {
        zip: "60106",
        lat: 41.961143,
        lon: -87.941974,
        bbox: [
          -87.970795,
          41.930073,
          -87.920113,
          41.993886
        ]
      },
      {
        zip: "60126",
        lat: 41.896259,
        lon: -87.941941,
        bbox: [
          -87.97038,
          41.847681,
          -87.912577,
          41.931662
        ]
      },
      {
        zip: "60130",
        lat: 41.867031,
        lon: -87.817935,
        bbox: [
          -87.833696,
          41.849911,
          -87.802657,
          41.886983
        ]
      },
      {
        zip: "60131",
        lat: 41.937783,
        lon: -87.883025,
        bbox: [
          -87.920288,
          41.912708,
          -87.849588,
          41.958165
        ]
      },
      {
        zip: "60137",
        lat: 41.865294,
        lon: -88.062219,
        bbox: [
          -88.090917,
          41.817782,
          -88.026986,
          41.915504
        ]
      },
      {
        zip: "60148",
        lat: 41.874992,
        lon: -88.018578,
        bbox: [
          -88.052148,
          41.831655,
          -87.985115,
          41.923777
        ]
      },
      {
        zip: "60163",
        lat: 41.88793,
        lon: -87.909467,
        bbox: [
          -87.920633,
          41.873114,
          -87.883518,
          41.897316
        ]
      },
      {
        zip: "60164",
        lat: 41.916691,
        lon: -87.901182,
        bbox: [
          -87.920624,
          41.889673,
          -87.864639,
          41.936802
        ]
      },
      {
        zip: "60181",
        lat: 41.877998,
        lon: -87.97629,
        bbox: [
          -88.004718,
          41.844638,
          -87.948596,
          41.917291
        ]
      },
      {
        zip: "60189",
        lat: 41.839575,
        lon: -88.121285,
        bbox: [
          -88.185304,
          41.81473,
          -88.070886,
          41.8592
        ]
      },
      {
        zip: "60201",
        lat: 42.055588,
        lon: -87.693031,
        bbox: [
          -87.732456,
          42.03381,
          -87.659799,
          42.071732
        ]
      },
      {
        zip: "60202",
        lat: 42.029542,
        lon: -87.68518,
        bbox: [
          -87.709904,
          42.012881,
          -87.655356,
          42.041282
        ]
      },
      {
        zip: "60203",
        lat: 42.049035,
        lon: -87.717455,
        bbox: [
          -87.72761,
          42.040929,
          -87.708834,
          42.055374
        ]
      },
      {
        zip: "60208",
        lat: 42.055855,
        lon: -87.670056,
        bbox: [
          -87.67857,
          42.048788,
          -87.661433,
          42.063475
        ]
      },
      {
        zip: "60301",
        lat: 41.888654,
        lon: -87.796538,
        bbox: [
          -87.805097,
          41.886701,
          -87.787915,
          41.891657
        ]
      },
      {
        zip: "60302",
        lat: 41.894772,
        lon: -87.789825,
        bbox: [
          -87.805748,
          41.878158,
          -87.774658,
          41.909254
        ]
      },
      {
        zip: "60304",
        lat: 41.872468,
        lon: -87.789331,
        bbox: [
          -87.804668,
          41.864977,
          -87.774139,
          41.880151
        ]
      },
      {
        zip: "60305",
        lat: 41.895011,
        lon: -87.819435,
        bbox: [
          -87.834747,
          41.879175,
          -87.804986,
          41.908907
        ]
      },
      {
        zip: "60402",
        lat: 41.832369,
        lon: -87.789834,
        bbox: [
          -87.804199,
          41.797847,
          -87.75946,
          41.865392
        ]
      },
      {
        zip: "60440",
        lat: 41.701231,
        lon: -88.075705,
        bbox: [
          -88.128012,
          41.661602,
          -88.029581,
          41.735937
        ]
      },
      {
        zip: "60490",
        lat: 41.675738,
        lon: -88.141175,
        bbox: [
          -88.179663,
          41.64483,
          -88.091182,
          41.711108
        ]
      },
      {
        zip: "60503",
        lat: 41.707876,
        lon: -88.254749,
        bbox: [
          -88.284689,
          41.679889,
          -88.235176,
          41.724929
        ]
      },
      {
        zip: "60504",
        lat: 41.746514,
        lon: -88.239526,
        bbox: [
          -88.287762,
          41.719654,
          -88.186949,
          41.784543
        ]
      },
      {
        zip: "60515",
        lat: 41.809891,
        lon: -88.024691,
        bbox: [
          -88.075036,
          41.783583,
          -87.984753,
          41.839078
        ]
      },
      {
        zip: "60523",
        lat: 41.837114,
        lon: -87.954054,
        bbox: [
          -88.003663,
          41.81294,
          -87.918512,
          41.862293
        ]
      },
      {
        zip: "60532",
        lat: 41.791537,
        lon: -88.08575,
        bbox: [
          -88.119169,
          41.755519,
          -88.05203,
          41.81848
        ]
      },
      {
        zip: "60540",
        lat: 41.763603,
        lon: -88.144745,
        bbox: [
          -88.206097,
          41.747245,
          -88.059208,
          41.793189
        ]
      },
      {
        zip: "60555",
        lat: 41.822629,
        lon: -88.188553,
        bbox: [
          -88.236993,
          41.796941,
          -88.146536,
          41.850584
        ]
      },
      {
        zip: "60563",
        lat: 41.799317,
        lon: -88.168848,
        bbox: [
          -88.240742,
          41.776657,
          -88.100095,
          41.831375
        ]
      },
      {
        zip: "60564",
        lat: 41.709009,
        lon: -88.1996,
        bbox: [
          -88.235659,
          41.666411,
          -88.16606,
          41.747618
        ]
      },
      {
        zip: "60565",
        lat: 41.7297,
        lon: -88.123137,
        bbox: [
          -88.167524,
          41.690405,
          -88.056687,
          41.750985
        ]
      },
      {
        zip: "60585",
        lat: 41.658633,
        lon: -88.223403,
        bbox: [
          -88.288623,
          41.631687,
          -88.164363,
          41.711478
        ]
      },
      {
        zip: "60626",
        lat: 42.008777,
        lon: -87.667695,
        bbox: [
          -87.680763,
          41.997938,
          -87.650803,
          42.023135
        ]
      },
      {
        zip: "60639",
        lat: 41.920598,
        lon: -87.755942,
        bbox: [
          -87.790638,
          41.905988,
          -87.724876,
          41.93707
        ]
      },
      {
        zip: "60644",
        lat: 41.880139,
        lon: -87.757548,
        bbox: [
          -87.775113,
          41.865459,
          -87.739932,
          41.895095
        ]
      },
      {
        zip: "60645",
        lat: 42.008603,
        lon: -87.694579,
        bbox: [
          -87.709369,
          41.997389,
          -87.679044,
          42.019531
        ]
      },
      {
        zip: "60646",
        lat: 41.99365,
        lon: -87.761325,
        bbox: [
          -87.790766,
          41.978166,
          -87.718655,
          42.015539
        ]
      },
      {
        zip: "60651",
        lat: 41.902006,
        lon: -87.741016,
        bbox: [
          -87.775586,
          41.892971,
          -87.706556,
          41.910147
        ]
      },
      {
        zip: "60707",
        lat: 41.921752,
        lon: -87.807437,
        bbox: [
          -87.826254,
          41.908545,
          -87.785002,
          41.937992
        ]
      },
      {
        zip: "60712",
        lat: 42.00543,
        lon: -87.732959,
        bbox: [
          -87.76227,
          41.997232,
          -87.709057,
          42.015423
        ]
      },
      {
        zip: "60714",
        lat: 42.028351,
        lon: -87.811304,
        bbox: [
          -87.855014,
          41.999985,
          -87.767142,
          42.062016
        ]
      },
      {
        zip: "60804",
        lat: 41.840033,
        lon: -87.759255,
        bbox: [
          -87.782691,
          41.814341,
          -87.738534,
          41.86596
        ]
      }
    ]
  },
  {
    id: "ga-fulton-dekalb",
    name: "Atlanta",
    market: "Atlanta",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -84.917354,
      33.447812,
      -83.957517,
      34.240991
    ],
    territories: [
      {
        id: "ga-fulton-dekalb--atlanta",
        name: "Atlanta",
        zips: [
          "30032",
          "30126",
          "30288",
          "30297",
          "30303",
          "30305",
          "30306",
          "30308",
          "30309",
          "30310",
          "30311",
          "30312",
          "30313",
          "30314",
          "30315",
          "30316",
          "30318",
          "30322",
          "30324",
          "30326",
          "30327",
          "30331",
          "30332",
          "30334",
          "30336",
          "30337",
          "30339",
          "30344",
          "30349",
          "30354",
          "30363"
        ],
        bbox: [
          -84.571758,
          33.628834,
          -84.268656,
          33.905933
        ]
      },
      {
        id: "ga-fulton-dekalb--decatur",
        name: "Decatur",
        zips: [
          "30030",
          "30033",
          "30307",
          "30317"
        ],
        bbox: [
          -84.319876,
          33.747555,
          -84.271817,
          33.797063
        ]
      },
      {
        id: "ga-fulton-dekalb--sandy-springs",
        name: "Sandy Springs",
        zips: [
          "30068",
          "30092",
          "30328",
          "30338",
          "30342",
          "30346",
          "30350"
        ],
        bbox: [
          -84.462906,
          33.866273,
          -84.242917,
          34.020794
        ]
      },
      {
        id: "ga-fulton-dekalb--alpharetta",
        name: "Alpharetta",
        zips: [
          "30004",
          "30005",
          "30009",
          "30022",
          "30075",
          "30076"
        ],
        bbox: [
          -84.372092,
          34.020915,
          -84.188561,
          34.126673
        ]
      },
      {
        id: "ga-fulton-dekalb--marietta",
        name: "Marietta",
        zips: [
          "30008",
          "30060",
          "30062",
          "30064",
          "30066",
          "30067",
          "30080",
          "30090",
          "30144",
          "30152"
        ],
        bbox: [
          -84.629133,
          33.886694,
          -84.455987,
          34.015995
        ]
      },
      {
        id: "ga-fulton-dekalb--chamblee",
        name: "Chamblee",
        zips: [
          "30319",
          "30329",
          "30340",
          "30341",
          "30345",
          "30360"
        ],
        bbox: [
          -84.326434,
          33.834228,
          -84.269055,
          33.926227
        ]
      }
    ],
    zipPoints: [
      {
        zip: "30004",
        lat: 34.143565,
        lon: -84.299288,
        bbox: [
          -84.379957,
          34.072783,
          -84.210515,
          34.220588
        ]
      },
      {
        zip: "30005",
        lat: 34.08577,
        lon: -84.221608,
        bbox: [
          -84.27626,
          34.054777,
          -84.16437,
          34.129448
        ]
      },
      {
        zip: "30008",
        lat: 33.896518,
        lon: -84.588552,
        bbox: [
          -84.641231,
          33.85626,
          -84.542383,
          33.943627
        ]
      },
      {
        zip: "30009",
        lat: 34.077125,
        lon: -84.302837,
        bbox: [
          -84.339483,
          34.033559,
          -84.268959,
          34.114845
        ]
      },
      {
        zip: "30022",
        lat: 34.02746,
        lon: -84.246439,
        bbox: [
          -84.315699,
          33.97223,
          -84.185539,
          34.066862
        ]
      },
      {
        zip: "30030",
        lat: 33.772073,
        lon: -84.29131,
        bbox: [
          -84.320292,
          33.747975,
          -84.264755,
          33.793744
        ]
      },
      {
        zip: "30032",
        lat: 33.739863,
        lon: -84.264114,
        bbox: [
          -84.319195,
          33.712225,
          -84.230281,
          33.787046
        ]
      },
      {
        zip: "30033",
        lat: 33.813429,
        lon: -84.283468,
        bbox: [
          -84.318426,
          33.787102,
          -84.25172,
          33.845022
        ]
      },
      {
        zip: "30060",
        lat: 33.920896,
        lon: -84.543012,
        bbox: [
          -84.592282,
          33.863193,
          -84.487334,
          33.98986
        ]
      },
      {
        zip: "30062",
        lat: 33.999749,
        lon: -84.469006,
        bbox: [
          -84.572241,
          33.949112,
          -84.394229,
          34.061962
        ]
      },
      {
        zip: "30064",
        lat: 33.938124,
        lon: -84.616947,
        bbox: [
          -84.690111,
          33.852071,
          -84.548985,
          33.983397
        ]
      },
      {
        zip: "30066",
        lat: 34.033973,
        lon: -84.508013,
        bbox: [
          -84.577382,
          33.972731,
          -84.423513,
          34.076051
        ]
      },
      {
        zip: "30067",
        lat: 33.932867,
        lon: -84.461815,
        bbox: [
          -84.520518,
          33.896998,
          -84.405194,
          33.966447
        ]
      },
      {
        zip: "30068",
        lat: 33.968851,
        lon: -84.432761,
        bbox: [
          -84.507065,
          33.941601,
          -84.374666,
          34.002714
        ]
      },
      {
        zip: "30075",
        lat: 34.052874,
        lon: -84.387402,
        bbox: [
          -84.434783,
          33.992528,
          -84.324414,
          34.119914
        ]
      },
      {
        zip: "30076",
        lat: 34.027754,
        lon: -84.317207,
        bbox: [
          -84.361129,
          33.971728,
          -84.262654,
          34.077773
        ]
      },
      {
        zip: "30080",
        lat: 33.878653,
        lon: -84.50528,
        bbox: [
          -84.547051,
          33.825236,
          -84.470087,
          33.914155
        ]
      },
      {
        zip: "30090",
        lat: 33.953141,
        lon: -84.548159,
        bbox: [
          -84.548994,
          33.951843,
          -84.547023,
          33.954598
        ]
      },
      {
        zip: "30092",
        lat: 33.971461,
        lon: -84.235355,
        bbox: [
          -84.269376,
          33.931041,
          -84.184364,
          34.004126
        ]
      },
      {
        zip: "30126",
        lat: 33.815888,
        lon: -84.551789,
        bbox: [
          -84.612452,
          33.778178,
          -84.487526,
          33.848844
        ]
      },
      {
        zip: "30144",
        lat: 34.036738,
        lon: -84.59175,
        bbox: [
          -84.675536,
          33.990097,
          -84.520518,
          34.075999
        ]
      },
      {
        zip: "30152",
        lat: 33.994375,
        lon: -84.647405,
        bbox: [
          -84.72229,
          33.949127,
          -84.568811,
          34.034607
        ]
      },
      {
        zip: "30288",
        lat: 33.655077,
        lon: -84.32816,
        bbox: [
          -84.354102,
          33.623741,
          -84.290972,
          33.680495
        ]
      },
      {
        zip: "30297",
        lat: 33.615201,
        lon: -84.371455,
        bbox: [
          -84.403865,
          33.574157,
          -84.338895,
          33.648184
        ]
      },
      {
        zip: "30303",
        lat: 33.752845,
        lon: -84.390226,
        bbox: [
          -84.408283,
          33.740814,
          -84.376596,
          33.76228
        ]
      },
      {
        zip: "30305",
        lat: 33.83521,
        lon: -84.389289,
        bbox: [
          -84.416953,
          33.809945,
          -84.36009,
          33.863284
        ]
      },
      {
        zip: "30306",
        lat: 33.78864,
        lon: -84.351281,
        bbox: [
          -84.377886,
          33.764594,
          -84.327725,
          33.810633
        ]
      },
      {
        zip: "30307",
        lat: 33.770574,
        lon: -84.334127,
        bbox: [
          -84.365599,
          33.752469,
          -84.307378,
          33.795223
        ]
      },
      {
        zip: "30308",
        lat: 33.770959,
        lon: -84.377736,
        bbox: [
          -84.391114,
          33.758341,
          -84.360878,
          33.782108
        ]
      },
      {
        zip: "30309",
        lat: 33.797968,
        lon: -84.38764,
        bbox: [
          -84.407849,
          33.777716,
          -84.368686,
          33.818801
        ]
      },
      {
        zip: "30310",
        lat: 33.726909,
        lon: -84.427289,
        bbox: [
          -84.46719,
          33.696383,
          -84.394404,
          33.754244
        ]
      },
      {
        zip: "30311",
        lat: 33.72345,
        lon: -84.474441,
        bbox: [
          -84.502593,
          33.68956,
          -84.433816,
          33.765005
        ]
      },
      {
        zip: "30312",
        lat: 33.744616,
        lon: -84.375814,
        bbox: [
          -84.408184,
          33.717059,
          -84.35827,
          33.767637
        ]
      },
      {
        zip: "30313",
        lat: 33.763613,
        lon: -84.39767,
        bbox: [
          -84.409999,
          33.742623,
          -84.389836,
          33.781541
        ]
      },
      {
        zip: "30314",
        lat: 33.757861,
        lon: -84.431963,
        bbox: [
          -84.468406,
          33.743093,
          -84.402728,
          33.773225
        ]
      },
      {
        zip: "30315",
        lat: 33.703114,
        lon: -84.382734,
        bbox: [
          -84.418327,
          33.672925,
          -84.346048,
          33.741619
        ]
      },
      {
        zip: "30316",
        lat: 33.712792,
        lon: -84.332189,
        bbox: [
          -84.368165,
          33.67275,
          -84.281589,
          33.756565
        ]
      },
      {
        zip: "30317",
        lat: 33.749166,
        lon: -84.315439,
        bbox: [
          -84.353737,
          33.737454,
          -84.281287,
          33.765101
        ]
      },
      {
        zip: "30318",
        lat: 33.792415,
        lon: -84.44835,
        bbox: [
          -84.496052,
          33.754464,
          -84.391142,
          33.832056
        ]
      },
      {
        zip: "30319",
        lat: 33.878655,
        lon: -84.335934,
        bbox: [
          -84.359288,
          33.832964,
          -84.309436,
          33.920202
        ]
      },
      {
        zip: "30322",
        lat: 33.794605,
        lon: -84.325247,
        bbox: [
          -84.336107,
          33.788232,
          -84.316535,
          33.803761
        ]
      },
      {
        zip: "30324",
        lat: 33.819535,
        lon: -84.357251,
        bbox: [
          -84.386405,
          33.791208,
          -84.333851,
          33.848619
        ]
      },
      {
        zip: "30326",
        lat: 33.849615,
        lon: -84.363508,
        bbox: [
          -84.373818,
          33.840241,
          -84.350975,
          33.857545
        ]
      },
      {
        zip: "30327",
        lat: 33.867089,
        lon: -84.423633,
        bbox: [
          -84.4607,
          33.813689,
          -84.387176,
          33.915869
        ]
      },
      {
        zip: "30328",
        lat: 33.931949,
        lon: -84.386159,
        bbox: [
          -84.447734,
          33.90157,
          -84.347439,
          33.963344
        ]
      },
      {
        zip: "30329",
        lat: 33.826198,
        lon: -84.322757,
        bbox: [
          -84.344602,
          33.796616,
          -84.303243,
          33.858167
        ]
      },
      {
        zip: "30331",
        lat: 33.706291,
        lon: -84.544377,
        bbox: [
          -84.663281,
          33.64541,
          -84.486538,
          33.808721
        ]
      },
      {
        zip: "30332",
        lat: 33.777618,
        lon: -84.404348,
        bbox: [
          -84.40754,
          33.773838,
          -84.401339,
          33.780573
        ]
      },
      {
        zip: "30334",
        lat: 33.748652,
        lon: -84.387894,
        bbox: [
          -84.390906,
          33.7469,
          -84.385214,
          33.750471
        ]
      },
      {
        zip: "30336",
        lat: 33.737121,
        lon: -84.567856,
        bbox: [
          -84.63287,
          33.691354,
          -84.508626,
          33.789231
        ]
      },
      {
        zip: "30337",
        lat: 33.640173,
        lon: -84.4496,
        bbox: [
          -84.489934,
          33.616364,
          -84.397401,
          33.670341
        ]
      },
      {
        zip: "30338",
        lat: 33.943712,
        lon: -84.317977,
        bbox: [
          -84.354243,
          33.916373,
          -84.282878,
          33.970929
        ]
      },
      {
        zip: "30339",
        lat: 33.868068,
        lon: -84.464822,
        bbox: [
          -84.489661,
          33.813136,
          -84.413581,
          33.918871
        ]
      },
      {
        zip: "30340",
        lat: 33.898044,
        lon: -84.251103,
        bbox: [
          -84.289114,
          33.867539,
          -84.218302,
          33.929876
        ]
      },
      {
        zip: "30341",
        lat: 33.887113,
        lon: -84.289933,
        bbox: [
          -84.322477,
          33.859596,
          -84.232856,
          33.920409
        ]
      },
      {
        zip: "30342",
        lat: 33.882308,
        lon: -84.374236,
        bbox: [
          -84.40951,
          33.848513,
          -84.347878,
          33.91501
        ]
      },
      {
        zip: "30344",
        lat: 33.675045,
        lon: -84.460314,
        bbox: [
          -84.51562,
          33.62812,
          -84.415049,
          33.705707
        ]
      },
      {
        zip: "30345",
        lat: 33.850884,
        lon: -84.283149,
        bbox: [
          -84.315495,
          33.820808,
          -84.246496,
          33.871651
        ]
      },
      {
        zip: "30346",
        lat: 33.924273,
        lon: -84.338776,
        bbox: [
          -84.347896,
          33.91501,
          -84.327678,
          33.931775
        ]
      },
      {
        zip: "30349",
        lat: 33.62347,
        lon: -84.525841,
        bbox: [
          -84.645794,
          33.561296,
          -84.401269,
          33.679109
        ]
      },
      {
        zip: "30350",
        lat: 33.978838,
        lon: -84.333681,
        bbox: [
          -84.384606,
          33.95602,
          -84.264729,
          34.010137
        ]
      },
      {
        zip: "30354",
        lat: 33.660575,
        lon: -84.386134,
        bbox: [
          -84.437962,
          33.631019,
          -84.349693,
          33.68826
        ]
      },
      {
        zip: "30360",
        lat: 33.93196,
        lon: -84.273042,
        bbox: [
          -84.293385,
          33.897315,
          -84.238307,
          33.965159
        ]
      },
      {
        zip: "30363",
        lat: 33.791478,
        lon: -84.398892,
        bbox: [
          -84.407666,
          33.787012,
          -84.392101,
          33.797076
        ]
      }
    ]
  },
  {
    id: "tx-travis-williamson",
    name: "Austin Metro",
    market: "Austin",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -98.254398,
      29.952974,
      -97.073798,
      30.974891
    ],
    territories: [
      {
        id: "tx-travis-williamson--austin",
        name: "Austin",
        zips: [
          "78610",
          "78612",
          "78617",
          "78652",
          "78653",
          "78701",
          "78702",
          "78703",
          "78704",
          "78705",
          "78712",
          "78719",
          "78721",
          "78722",
          "78723",
          "78724",
          "78725",
          "78727",
          "78729",
          "78730",
          "78731",
          "78732",
          "78733",
          "78734",
          "78735",
          "78736",
          "78737",
          "78738",
          "78739",
          "78741",
          "78742",
          "78744",
          "78745",
          "78746",
          "78747",
          "78748",
          "78749",
          "78751",
          "78752",
          "78753",
          "78754",
          "78756",
          "78757",
          "78758",
          "78759"
        ],
        bbox: [
          -97.971215,
          30.04029,
          -97.494725,
          30.551938
        ]
      },
      {
        id: "tx-travis-williamson--round-rock",
        name: "Round Rock",
        zips: [
          "78634",
          "78660",
          "78664",
          "78665",
          "78681",
          "78728"
        ],
        bbox: [
          -97.780881,
          30.457419,
          -97.55027,
          30.613444
        ]
      },
      {
        id: "tx-travis-williamson--georgetown",
        name: "Georgetown",
        zips: [
          "76527",
          "78626",
          "78628",
          "78633"
        ],
        bbox: [
          -97.852529,
          30.556208,
          -97.56537,
          30.767295
        ]
      },
      {
        id: "tx-travis-williamson--cedar-park",
        name: "Cedar Park",
        zips: [
          "78613",
          "78641",
          "78717",
          "78726",
          "78750"
        ],
        bbox: [
          -97.900089,
          30.43789,
          -97.734041,
          30.565865
        ]
      }
    ],
    zipPoints: [
      {
        zip: "76527",
        lat: 30.837907,
        lon: -97.795324,
        bbox: [
          -97.939845,
          30.74976,
          -97.666049,
          30.931179
        ]
      },
      {
        zip: "78610",
        lat: 30.07964,
        lon: -97.840449,
        bbox: [
          -98.016372,
          30.025953,
          -97.653693,
          30.154872
        ]
      },
      {
        zip: "78612",
        lat: 30.092984,
        lon: -97.490176,
        bbox: [
          -97.583828,
          29.988408,
          -97.383548,
          30.212647
        ]
      },
      {
        zip: "78613",
        lat: 30.506824,
        lon: -97.819385,
        bbox: [
          -97.882934,
          30.448298,
          -97.745444,
          30.55054
        ]
      },
      {
        zip: "78617",
        lat: 30.1508,
        lon: -97.599266,
        bbox: [
          -97.673975,
          30.061613,
          -97.501431,
          30.229336
        ]
      },
      {
        zip: "78626",
        lat: 30.666612,
        lon: -97.598791,
        bbox: [
          -97.692996,
          30.570766,
          -97.460971,
          30.77621
        ]
      },
      {
        zip: "78628",
        lat: 30.639796,
        lon: -97.746409,
        bbox: [
          -97.847552,
          30.552745,
          -97.652258,
          30.725472
        ]
      },
      {
        zip: "78633",
        lat: 30.738032,
        lon: -97.754647,
        bbox: [
          -97.87706,
          30.66655,
          -97.625927,
          30.808213
        ]
      },
      {
        zip: "78634",
        lat: 30.559983,
        lon: -97.544036,
        bbox: [
          -97.626151,
          30.474646,
          -97.482479,
          30.636293
        ]
      },
      {
        zip: "78641",
        lat: 30.558484,
        lon: -97.914727,
        bbox: [
          -98.066699,
          30.422215,
          -97.762756,
          30.646584
        ]
      },
      {
        zip: "78652",
        lat: 30.134626,
        lon: -97.860639,
        bbox: [
          -97.915514,
          30.101912,
          -97.801555,
          30.1643
        ]
      },
      {
        zip: "78653",
        lat: 30.337792,
        lon: -97.520079,
        bbox: [
          -97.637169,
          30.197759,
          -97.419361,
          30.485265
        ]
      },
      {
        zip: "78660",
        lat: 30.443617,
        lon: -97.595569,
        bbox: [
          -97.671594,
          30.383341,
          -97.523051,
          30.500864
        ]
      },
      {
        zip: "78664",
        lat: 30.504654,
        lon: -97.645775,
        bbox: [
          -97.692605,
          30.45709,
          -97.584456,
          30.553707
        ]
      },
      {
        zip: "78665",
        lat: 30.550377,
        lon: -97.636809,
        bbox: [
          -97.692855,
          30.496311,
          -97.586304,
          30.593933
        ]
      },
      {
        zip: "78681",
        lat: 30.535477,
        lon: -97.71979,
        bbox: [
          -97.764977,
          30.472309,
          -97.67424,
          30.607654
        ]
      },
      {
        zip: "78701",
        lat: 30.270257,
        lon: -97.742497,
        bbox: [
          -97.753843,
          30.250611,
          -97.731522,
          30.284144
        ]
      },
      {
        zip: "78702",
        lat: 30.263379,
        lon: -97.714402,
        bbox: [
          -97.737298,
          30.245176,
          -97.69098,
          30.285939
        ]
      },
      {
        zip: "78703",
        lat: 30.293845,
        lon: -97.765539,
        bbox: [
          -97.785977,
          30.264186,
          -97.74711,
          30.327346
        ]
      },
      {
        zip: "78704",
        lat: 30.242963,
        lon: -97.765369,
        bbox: [
          -97.802487,
          30.215613,
          -97.735021,
          30.267526
        ]
      },
      {
        zip: "78705",
        lat: 30.294713,
        lon: -97.738978,
        bbox: [
          -97.754524,
          30.279967,
          -97.72013,
          30.313464
        ]
      },
      {
        zip: "78712",
        lat: 30.283916,
        lon: -97.732937,
        bbox: [
          -97.742222,
          30.274725,
          -97.72508,
          30.29264
        ]
      },
      {
        zip: "78717",
        lat: 30.489883,
        lon: -97.753969,
        bbox: [
          -97.809048,
          30.455835,
          -97.70034,
          30.519669
        ]
      },
      {
        zip: "78719",
        lat: 30.144625,
        lon: -97.671472,
        bbox: [
          -97.696965,
          30.056021,
          -97.638726,
          30.223181
        ]
      },
      {
        zip: "78721",
        lat: 30.271276,
        lon: -97.683455,
        bbox: [
          -97.703036,
          30.249453,
          -97.66526,
          30.286809
        ]
      },
      {
        zip: "78722",
        lat: 30.290085,
        lon: -97.714582,
        bbox: [
          -97.727401,
          30.279475,
          -97.698568,
          30.306487
        ]
      },
      {
        zip: "78723",
        lat: 30.304238,
        lon: -97.68575,
        bbox: [
          -97.712541,
          30.282572,
          -97.660709,
          30.32572
        ]
      },
      {
        zip: "78724",
        lat: 30.294727,
        lon: -97.614365,
        bbox: [
          -97.673228,
          30.240764,
          -97.560725,
          30.341855
        ]
      },
      {
        zip: "78725",
        lat: 30.235527,
        lon: -97.608596,
        bbox: [
          -97.69172,
          30.206061,
          -97.541556,
          30.28562
        ]
      },
      {
        zip: "78726",
        lat: 30.428935,
        lon: -97.842557,
        bbox: [
          -97.886432,
          30.393782,
          -97.807771,
          30.464296
        ]
      },
      {
        zip: "78727",
        lat: 30.428981,
        lon: -97.717404,
        bbox: [
          -97.765454,
          30.408931,
          -97.676015,
          30.453219
        ]
      },
      {
        zip: "78728",
        lat: 30.455366,
        lon: -97.689474,
        bbox: [
          -97.721246,
          30.424418,
          -97.666275,
          30.48079
        ]
      },
      {
        zip: "78729",
        lat: 30.457413,
        lon: -97.75516,
        bbox: [
          -97.79526,
          30.432401,
          -97.719742,
          30.477321
        ]
      },
      {
        zip: "78730",
        lat: 30.3632,
        lon: -97.838425,
        bbox: [
          -97.898142,
          30.323921,
          -97.791352,
          30.404395
        ]
      },
      {
        zip: "78731",
        lat: 30.347731,
        lon: -97.768712,
        bbox: [
          -97.796826,
          30.307121,
          -97.743419,
          30.390829
        ]
      },
      {
        zip: "78732",
        lat: 30.380152,
        lon: -97.892921,
        bbox: [
          -97.934688,
          30.326003,
          -97.849333,
          30.429019
        ]
      },
      {
        zip: "78733",
        lat: 30.323414,
        lon: -97.877602,
        bbox: [
          -97.922586,
          30.286481,
          -97.841346,
          30.354703
        ]
      },
      {
        zip: "78734",
        lat: 30.380815,
        lon: -97.94677,
        bbox: [
          -98.014807,
          30.330047,
          -97.899215,
          30.437463
        ]
      },
      {
        zip: "78735",
        lat: 30.266357,
        lon: -97.86776,
        bbox: [
          -97.926981,
          30.231309,
          -97.802911,
          30.307093
        ]
      },
      {
        zip: "78736",
        lat: 30.24836,
        lon: -97.949745,
        bbox: [
          -98.02973,
          30.217338,
          -97.871693,
          30.289178
        ]
      },
      {
        zip: "78737",
        lat: 30.189325,
        lon: -97.960618,
        bbox: [
          -98.037536,
          30.120807,
          -97.886888,
          30.240339
        ]
      },
      {
        zip: "78738",
        lat: 30.306693,
        lon: -97.989985,
        bbox: [
          -98.074751,
          30.248618,
          -97.906814,
          30.368042
        ]
      },
      {
        zip: "78739",
        lat: 30.175967,
        lon: -97.890894,
        bbox: [
          -97.92927,
          30.143471,
          -97.854857,
          30.203774
        ]
      },
      {
        zip: "78741",
        lat: 30.230062,
        lon: -97.713893,
        bbox: [
          -97.751925,
          30.210681,
          -97.676472,
          30.250611
        ]
      },
      {
        zip: "78742",
        lat: 30.243738,
        lon: -97.658676,
        bbox: [
          -97.69128,
          30.217904,
          -97.625719,
          30.26327
        ]
      },
      {
        zip: "78744",
        lat: 30.180254,
        lon: -97.728896,
        bbox: [
          -97.791497,
          30.12898,
          -97.681536,
          30.221947
        ]
      },
      {
        zip: "78745",
        lat: 30.207424,
        lon: -97.798244,
        bbox: [
          -97.849049,
          30.166975,
          -97.751925,
          30.244692
        ]
      },
      {
        zip: "78746",
        lat: 30.297587,
        lon: -97.81137,
        bbox: [
          -97.869274,
          30.239543,
          -97.760657,
          30.352277
        ]
      },
      {
        zip: "78747",
        lat: 30.125203,
        lon: -97.741129,
        bbox: [
          -97.804351,
          30.080311,
          -97.67872,
          30.165551
        ]
      },
      {
        zip: "78748",
        lat: 30.161405,
        lon: -97.822711,
        bbox: [
          -97.862078,
          30.09868,
          -97.781978,
          30.195341
        ]
      },
      {
        zip: "78749",
        lat: 30.21332,
        lon: -97.857364,
        bbox: [
          -97.894326,
          30.177382,
          -97.820568,
          30.236788
        ]
      },
      {
        zip: "78750",
        lat: 30.416844,
        lon: -97.802217,
        bbox: [
          -97.83904,
          30.359289,
          -97.769209,
          30.468348
        ]
      },
      {
        zip: "78751",
        lat: 30.310756,
        lon: -97.722767,
        bbox: [
          -97.737643,
          30.294284,
          -97.706858,
          30.32596
        ]
      },
      {
        zip: "78752",
        lat: 30.331428,
        lon: -97.703643,
        bbox: [
          -97.727604,
          30.320311,
          -97.673228,
          30.347805
        ]
      },
      {
        zip: "78753",
        lat: 30.383591,
        lon: -97.673349,
        bbox: [
          -97.712439,
          30.332839,
          -97.637857,
          30.430411
        ]
      },
      {
        zip: "78754",
        lat: 30.356329,
        lon: -97.63928,
        bbox: [
          -97.687272,
          30.32572,
          -97.583651,
          30.403749
        ]
      },
      {
        zip: "78756",
        lat: 30.322255,
        lon: -97.740163,
        bbox: [
          -97.749749,
          30.305195,
          -97.726326,
          30.336253
        ]
      },
      {
        zip: "78757",
        lat: 30.35167,
        lon: -97.732666,
        bbox: [
          -97.755277,
          30.328526,
          -97.713083,
          30.378682
        ]
      },
      {
        zip: "78758",
        lat: 30.387697,
        lon: -97.706655,
        bbox: [
          -97.736176,
          30.346837,
          -97.678166,
          30.421035
        ]
      },
      {
        zip: "78759",
        lat: 30.402705,
        lon: -97.760938,
        bbox: [
          -97.811669,
          30.361297,
          -97.708412,
          30.436819
        ]
      }
    ]
  },
  {
    id: "tx-dallas-tarrant",
    name: "Dallas-Fort Worth",
    market: "Dallas-Fort Worth",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -97.651024,
      32.474395,
      -96.194615,
      33.501269
    ],
    territories: [
      {
        id: "tx-dallas-tarrant--dallas",
        name: "Dallas",
        zips: [
          "75001",
          "75032",
          "75041",
          "75042",
          "75043",
          "75054",
          "75080",
          "75081",
          "75087",
          "75088",
          "75089",
          "75098",
          "75104",
          "75115",
          "75116",
          "75126",
          "75134",
          "75137",
          "75141",
          "75149",
          "75150",
          "75159",
          "75166",
          "75180",
          "75181",
          "75182",
          "75201",
          "75202",
          "75203",
          "75204",
          "75205",
          "75206",
          "75207",
          "75208",
          "75209",
          "75210",
          "75211",
          "75214",
          "75215",
          "75216",
          "75217",
          "75218",
          "75219",
          "75223",
          "75224",
          "75225",
          "75226",
          "75227",
          "75228",
          "75230",
          "75231",
          "75232",
          "75233",
          "75235",
          "75236",
          "75237",
          "75238",
          "75240",
          "75241",
          "75243",
          "75244",
          "75246",
          "75248",
          "75249",
          "75251",
          "75253",
          "75254",
          "75270",
          "75390"
        ],
        bbox: [
          -97.043424,
          32.58037,
          -96.420768,
          33.056638
        ]
      },
      {
        id: "tx-dallas-tarrant--fort-worth",
        name: "Fort Worth",
        zips: [
          "76008",
          "76020",
          "76028",
          "76036",
          "76039",
          "76052",
          "76053",
          "76102",
          "76103",
          "76104",
          "76105",
          "76106",
          "76107",
          "76108",
          "76109",
          "76110",
          "76111",
          "76114",
          "76115",
          "76116",
          "76117",
          "76118",
          "76119",
          "76123",
          "76126",
          "76127",
          "76129",
          "76131",
          "76132",
          "76133",
          "76134",
          "76135",
          "76137",
          "76148",
          "76164",
          "76177",
          "76179",
          "76244",
          "76248",
          "76262"
        ],
        bbox: [
          -97.645455,
          32.510703,
          -96.988535,
          33.08905
        ]
      },
      {
        id: "tx-dallas-tarrant--arlington",
        name: "Arlington",
        zips: [
          "75051",
          "75052",
          "76001",
          "76002",
          "76005",
          "76006",
          "76010",
          "76011",
          "76012",
          "76013",
          "76014",
          "76015",
          "76016",
          "76017",
          "76018",
          "76040",
          "76060",
          "76063",
          "76112",
          "76120",
          "76140"
        ],
        bbox: [
          -97.249591,
          32.56847,
          -97.02146,
          32.83554
        ]
      },
      {
        id: "tx-dallas-tarrant--plano",
        name: "Plano",
        zips: [
          "75002",
          "75007",
          "75010",
          "75013",
          "75023",
          "75024",
          "75025",
          "75074",
          "75075",
          "75082",
          "75093",
          "75094",
          "75252",
          "75287"
        ],
        bbox: [
          -96.879864,
          32.986999,
          -96.593261,
          33.135682
        ]
      },
      {
        id: "tx-dallas-tarrant--irving",
        name: "Irving",
        zips: [
          "75006",
          "75019",
          "75038",
          "75039",
          "75050",
          "75060",
          "75061",
          "75062",
          "75063",
          "75212",
          "75220",
          "75229",
          "75234",
          "75247",
          "75261",
          "76051",
          "76155"
        ],
        bbox: [
          -97.045808,
          32.757436,
          -96.877871,
          32.967194
        ]
      },
      {
        id: "tx-dallas-tarrant--frisco",
        name: "Frisco",
        zips: [
          "75033",
          "75034",
          "75035",
          "75036",
          "75056",
          "75068"
        ],
        bbox: [
          -96.938044,
          33.069736,
          -96.717552,
          33.230478
        ]
      },
      {
        id: "tx-dallas-tarrant--mckinney",
        name: "McKinney",
        zips: [
          "75069",
          "75070",
          "75071",
          "75072",
          "75407",
          "75454"
        ],
        bbox: [
          -96.786236,
          33.110838,
          -96.520422,
          33.320552
        ]
      },
      {
        id: "tx-dallas-tarrant--denton",
        name: "Denton",
        zips: [
          "76201",
          "76203",
          "76205",
          "76207",
          "76208",
          "76209",
          "76210",
          "76226",
          "76227",
          "76247",
          "76249",
          "76259",
          "76266"
        ],
        bbox: [
          -97.285896,
          33.098259,
          -97.00451,
          33.377399
        ]
      },
      {
        id: "tx-dallas-tarrant--celina",
        name: "Celina",
        zips: [
          "75009",
          "75058",
          "75078",
          "76258"
        ],
        bbox: [
          -96.908657,
          33.239557,
          -96.699318,
          33.417796
        ]
      }
    ],
    zipPoints: [
      {
        zip: "75001",
        lat: 32.960134,
        lon: -96.838084,
        bbox: [
          -96.855951,
          32.933377,
          -96.82115,
          32.98737
        ]
      },
      {
        zip: "75002",
        lat: 33.08946,
        lon: -96.60642,
        bbox: [
          -96.685506,
          33.033737,
          -96.528223,
          33.137983
        ]
      },
      {
        zip: "75006",
        lat: 32.961642,
        lon: -96.897185,
        bbox: [
          -96.944445,
          32.913766,
          -96.838539,
          32.988618
        ]
      },
      {
        zip: "75007",
        lat: 33.005002,
        lon: -96.895907,
        bbox: [
          -96.948531,
          32.980763,
          -96.839115,
          33.027534
        ]
      },
      {
        zip: "75009",
        lat: 33.3384,
        lon: -96.751882,
        bbox: [
          -96.892761,
          33.262605,
          -96.618347,
          33.405504
        ]
      },
      {
        zip: "75010",
        lat: 33.030567,
        lon: -96.901594,
        bbox: [
          -96.95158,
          33.005003,
          -96.852286,
          33.055229
        ]
      },
      {
        zip: "75013",
        lat: 33.114627,
        lon: -96.694119,
        bbox: [
          -96.736575,
          33.073791,
          -96.645543,
          33.157801
        ]
      },
      {
        zip: "75019",
        lat: 32.961816,
        lon: -96.984008,
        bbox: [
          -97.031707,
          32.923703,
          -96.932727,
          32.993486
        ]
      },
      {
        zip: "75023",
        lat: 33.056584,
        lon: -96.732868,
        bbox: [
          -96.772039,
          33.037581,
          -96.690021,
          33.074135
        ]
      },
      {
        zip: "75024",
        lat: 33.077112,
        lon: -96.808298,
        bbox: [
          -96.863163,
          33.054654,
          -96.76802,
          33.112402
        ]
      },
      {
        zip: "75025",
        lat: 33.090582,
        lon: -96.740628,
        bbox: [
          -96.772039,
          33.066077,
          -96.686229,
          33.125301
        ]
      },
      {
        zip: "75032",
        lat: 32.857587,
        lon: -96.428614,
        bbox: [
          -96.51897,
          32.813242,
          -96.312064,
          32.923553
        ]
      },
      {
        zip: "75033",
        lat: 33.184703,
        lon: -96.84402,
        bbox: [
          -96.899554,
          33.145709,
          -96.8019,
          33.219392
        ]
      },
      {
        zip: "75034",
        lat: 33.120824,
        lon: -96.837787,
        bbox: [
          -96.891525,
          33.08133,
          -96.797817,
          33.153026
        ]
      },
      {
        zip: "75035",
        lat: 33.158141,
        lon: -96.773398,
        bbox: [
          -96.805587,
          33.099424,
          -96.732758,
          33.218943
        ]
      },
      {
        zip: "75036",
        lat: 33.133386,
        lon: -96.914513,
        bbox: [
          -96.970945,
          33.099585,
          -96.86412,
          33.164375
        ]
      },
      {
        zip: "75038",
        lat: 32.872344,
        lon: -96.979467,
        bbox: [
          -97.021289,
          32.855091,
          -96.94371,
          32.895636
        ]
      },
      {
        zip: "75039",
        lat: 32.885973,
        lon: -96.940491,
        bbox: [
          -96.975296,
          32.840548,
          -96.906172,
          32.918956
        ]
      },
      {
        zip: "75041",
        lat: 32.881026,
        lon: -96.651473,
        bbox: [
          -96.6939,
          32.855953,
          -96.602214,
          32.896168
        ]
      },
      {
        zip: "75042",
        lat: 32.914016,
        lon: -96.674622,
        bbox: [
          -96.705904,
          32.894348,
          -96.648156,
          32.934523
        ]
      },
      {
        zip: "75043",
        lat: 32.857121,
        lon: -96.579855,
        bbox: [
          -96.648839,
          32.830294,
          -96.518547,
          32.894013
        ]
      },
      {
        zip: "75050",
        lat: 32.774267,
        lon: -97.003687,
        bbox: [
          -97.062952,
          32.739069,
          -96.924017,
          32.8164
        ]
      },
      {
        zip: "75051",
        lat: 32.726341,
        lon: -96.993847,
        bbox: [
          -97.056698,
          32.691896,
          -96.9264,
          32.74936
        ]
      },
      {
        zip: "75052",
        lat: 32.664557,
        lon: -97.028081,
        bbox: [
          -97.078516,
          32.590187,
          -96.970768,
          32.711134
        ]
      },
      {
        zip: "75054",
        lat: 32.600387,
        lon: -97.034087,
        bbox: [
          -97.075387,
          32.548666,
          -96.996111,
          32.639722
        ]
      },
      {
        zip: "75056",
        lat: 33.075404,
        lon: -96.909815,
        bbox: [
          -96.965153,
          33.02393,
          -96.842367,
          33.126708
        ]
      },
      {
        zip: "75058",
        lat: 33.447307,
        lon: -96.735426,
        bbox: [
          -96.834953,
          33.401331,
          -96.627078,
          33.49664
        ]
      },
      {
        zip: "75060",
        lat: 32.797731,
        lon: -96.952966,
        bbox: [
          -97.002536,
          32.771902,
          -96.898522,
          32.815855
        ]
      },
      {
        zip: "75061",
        lat: 32.826092,
        lon: -96.965669,
        bbox: [
          -97.034233,
          32.812816,
          -96.890595,
          32.837421
        ]
      },
      {
        zip: "75062",
        lat: 32.847003,
        lon: -96.958114,
        bbox: [
          -97.022138,
          32.830489,
          -96.888782,
          32.868861
        ]
      },
      {
        zip: "75063",
        lat: 32.907973,
        lon: -96.996144,
        bbox: [
          -97.033857,
          32.837083,
          -96.930244,
          32.955001
        ]
      },
      {
        zip: "75068",
        lat: 33.177103,
        lon: -96.952295,
        bbox: [
          -97.02006,
          33.1177,
          -96.880345,
          33.22321
        ]
      },
      {
        zip: "75069",
        lat: 33.168067,
        lon: -96.596712,
        bbox: [
          -96.659641,
          33.121608,
          -96.527811,
          33.239865
        ]
      },
      {
        zip: "75070",
        lat: 33.155866,
        lon: -96.697439,
        bbox: [
          -96.733449,
          33.125301,
          -96.640567,
          33.17807
        ]
      },
      {
        zip: "75071",
        lat: 33.245581,
        lon: -96.62952,
        bbox: [
          -96.767702,
          33.189961,
          -96.474734,
          33.319615
        ]
      },
      {
        zip: "75072",
        lat: 33.187489,
        lon: -96.700953,
        bbox: [
          -96.767904,
          33.167859,
          -96.639554,
          33.203704
        ]
      },
      {
        zip: "75074",
        lat: 33.032971,
        lon: -96.673039,
        bbox: [
          -96.709838,
          32.996975,
          -96.631847,
          33.075364
        ]
      },
      {
        zip: "75075",
        lat: 33.02162,
        lon: -96.740449,
        bbox: [
          -96.786411,
          32.999065,
          -96.704263,
          33.04131
        ]
      },
      {
        zip: "75078",
        lat: 33.245264,
        lon: -96.807907,
        bbox: [
          -96.89805,
          33.218531,
          -96.732486,
          33.286948
        ]
      },
      {
        zip: "75080",
        lat: 32.973819,
        lon: -96.741609,
        bbox: [
          -96.769025,
          32.938314,
          -96.70696,
          33.003869
        ]
      },
      {
        zip: "75081",
        lat: 32.949692,
        lon: -96.708994,
        bbox: [
          -96.748384,
          32.923074,
          -96.682502,
          32.979577
        ]
      },
      {
        zip: "75082",
        lat: 32.992127,
        lon: -96.66528,
        bbox: [
          -96.716221,
          32.973165,
          -96.612881,
          33.005063
        ]
      },
      {
        zip: "75087",
        lat: 32.945823,
        lon: -96.441388,
        bbox: [
          -96.509794,
          32.889465,
          -96.361571,
          32.994038
        ]
      },
      {
        zip: "75088",
        lat: 32.893689,
        lon: -96.539295,
        bbox: [
          -96.593432,
          32.867023,
          -96.488942,
          32.924967
        ]
      },
      {
        zip: "75089",
        lat: 32.931946,
        lon: -96.544393,
        bbox: [
          -96.593365,
          32.907479,
          -96.496794,
          32.96568
        ]
      },
      {
        zip: "75093",
        lat: 33.035221,
        lon: -96.809474,
        bbox: [
          -96.860229,
          32.999598,
          -96.766627,
          33.065615
        ]
      },
      {
        zip: "75094",
        lat: 33.01876,
        lon: -96.614787,
        bbox: [
          -96.643084,
          32.98663,
          -96.594653,
          33.041013
        ]
      },
      {
        zip: "75098",
        lat: 33.014313,
        lon: -96.535301,
        bbox: [
          -96.595649,
          32.944274,
          -96.475459,
          33.079763
        ]
      },
      {
        zip: "75104",
        lat: 32.582946,
        lon: -96.967106,
        bbox: [
          -97.038685,
          32.535955,
          -96.89958,
          32.6433
        ]
      },
      {
        zip: "75115",
        lat: 32.59831,
        lon: -96.864332,
        bbox: [
          -96.908399,
          32.56501,
          -96.822206,
          32.647512
        ]
      },
      {
        zip: "75116",
        lat: 32.660117,
        lon: -96.914003,
        bbox: [
          -96.943248,
          32.645083,
          -96.891392,
          32.676495
        ]
      },
      {
        zip: "75126",
        lat: 32.743625,
        lon: -96.45285,
        bbox: [
          -96.521163,
          32.64807,
          -96.37129,
          32.835419
        ]
      },
      {
        zip: "75134",
        lat: 32.623073,
        lon: -96.780049,
        bbox: [
          -96.823347,
          32.603848,
          -96.702394,
          32.649311
        ]
      },
      {
        zip: "75137",
        lat: 32.634193,
        lon: -96.91226,
        bbox: [
          -96.943347,
          32.618718,
          -96.883189,
          32.647512
        ]
      },
      {
        zip: "75141",
        lat: 32.639842,
        lon: -96.692545,
        bbox: [
          -96.745404,
          32.60831,
          -96.622198,
          32.676405
        ]
      },
      {
        zip: "75149",
        lat: 32.769956,
        lon: -96.615112,
        bbox: [
          -96.685076,
          32.734617,
          -96.564107,
          32.79973
        ]
      },
      {
        zip: "75150",
        lat: 32.815472,
        lon: -96.630767,
        bbox: [
          -96.676428,
          32.790115,
          -96.592858,
          32.849263
        ]
      },
      {
        zip: "75159",
        lat: 32.606552,
        lon: -96.539396,
        bbox: [
          -96.64546,
          32.49695,
          -96.471949,
          32.70017
        ]
      },
      {
        zip: "75166",
        lat: 33.016724,
        lon: -96.449451,
        bbox: [
          -96.489673,
          32.98236,
          -96.378916,
          33.05331
        ]
      },
      {
        zip: "75180",
        lat: 32.719344,
        lon: -96.61844,
        bbox: [
          -96.639141,
          32.690427,
          -96.585868,
          32.748732
        ]
      },
      {
        zip: "75181",
        lat: 32.727016,
        lon: -96.554928,
        bbox: [
          -96.610112,
          32.68348,
          -96.519698,
          32.764955
        ]
      },
      {
        zip: "75182",
        lat: 32.800346,
        lon: -96.554236,
        bbox: [
          -96.604503,
          32.754388,
          -96.518869,
          32.834702
        ]
      },
      {
        zip: "75201",
        lat: 32.788309,
        lon: -96.799572,
        bbox: [
          -96.815007,
          32.77351,
          -96.784847,
          32.803714
        ]
      },
      {
        zip: "75202",
        lat: 32.778463,
        lon: -96.803735,
        bbox: [
          -96.811653,
          32.768042,
          -96.795307,
          32.789357
        ]
      },
      {
        zip: "75203",
        lat: 32.744375,
        lon: -96.802097,
        bbox: [
          -96.825309,
          32.719265,
          -96.777533,
          32.766985
        ]
      },
      {
        zip: "75204",
        lat: 32.80219,
        lon: -96.78889,
        bbox: [
          -96.80532,
          32.784067,
          -96.769311,
          32.819382
        ]
      },
      {
        zip: "75205",
        lat: 32.83656,
        lon: -96.796165,
        bbox: [
          -96.81635,
          32.81559,
          -96.771571,
          32.851188
        ]
      },
      {
        zip: "75206",
        lat: 32.831607,
        lon: -96.770314,
        bbox: [
          -96.78961,
          32.802084,
          -96.753803,
          32.865603
        ]
      },
      {
        zip: "75207",
        lat: 32.786927,
        lon: -96.821826,
        bbox: [
          -96.8536,
          32.753273,
          -96.787714,
          32.812341
        ]
      },
      {
        zip: "75208",
        lat: 32.754071,
        lon: -96.839458,
        bbox: [
          -96.857786,
          32.72533,
          -96.81252,
          32.779989
        ]
      },
      {
        zip: "75209",
        lat: 32.84873,
        lon: -96.825701,
        bbox: [
          -96.853551,
          32.821523,
          -96.811347,
          32.866901
        ]
      },
      {
        zip: "75210",
        lat: 32.771404,
        lon: -96.746131,
        bbox: [
          -96.769781,
          32.755308,
          -96.728128,
          32.783786
        ]
      },
      {
        zip: "75211",
        lat: 32.736492,
        lon: -96.902165,
        bbox: [
          -96.966132,
          32.705527,
          -96.856677,
          32.767952
        ]
      },
      {
        zip: "75212",
        lat: 32.78204,
        lon: -96.878468,
        bbox: [
          -96.927505,
          32.765629,
          -96.822425,
          32.798198
        ]
      },
      {
        zip: "75214",
        lat: 32.828969,
        lon: -96.743479,
        bbox: [
          -96.771553,
          32.793428,
          -96.719777,
          32.859626
        ]
      },
      {
        zip: "75215",
        lat: 32.752575,
        lon: -96.760732,
        bbox: [
          -96.800761,
          32.723506,
          -96.727203,
          32.778942
        ]
      },
      {
        zip: "75216",
        lat: 32.711567,
        lon: -96.78251,
        bbox: [
          -96.824225,
          32.679049,
          -96.713051,
          32.749913
        ]
      },
      {
        zip: "75217",
        lat: 32.712911,
        lon: -96.682433,
        bbox: [
          -96.738078,
          32.637464,
          -96.635627,
          32.76601
        ]
      },
      {
        zip: "75218",
        lat: 32.84131,
        lon: -96.703565,
        bbox: [
          -96.726356,
          32.804378,
          -96.668053,
          32.870985
        ]
      },
      {
        zip: "75219",
        lat: 32.810905,
        lon: -96.813203,
        bbox: [
          -96.83001,
          32.784185,
          -96.798337,
          32.826775
        ]
      },
      {
        zip: "75220",
        lat: 32.86687,
        lon: -96.875906,
        bbox: [
          -96.932083,
          32.83643,
          -96.809741,
          32.888624
        ]
      },
      {
        zip: "75223",
        lat: 32.792565,
        lon: -96.745584,
        bbox: [
          -96.769777,
          32.777715,
          -96.728868,
          32.809818
        ]
      },
      {
        zip: "75224",
        lat: 32.71116,
        lon: -96.839516,
        bbox: [
          -96.865824,
          32.687101,
          -96.8216,
          32.734313
        ]
      },
      {
        zip: "75225",
        lat: 32.865106,
        lon: -96.791113,
        bbox: [
          -96.813168,
          32.850246,
          -96.770349,
          32.880183
        ]
      },
      {
        zip: "75226",
        lat: 32.783102,
        lon: -96.776627,
        bbox: [
          -96.790999,
          32.772318,
          -96.761406,
          32.795665
        ]
      },
      {
        zip: "75227",
        lat: 32.770443,
        lon: -96.688265,
        bbox: [
          -96.734201,
          32.748732,
          -96.639012,
          32.793565
        ]
      },
      {
        zip: "75228",
        lat: 32.824559,
        lon: -96.680493,
        bbox: [
          -96.73185,
          32.789034,
          -96.634854,
          32.868126
        ]
      },
      {
        zip: "75229",
        lat: 32.893879,
        lon: -96.865128,
        bbox: [
          -96.931853,
          32.873885,
          -96.808459,
          32.909672
        ]
      },
      {
        zip: "75230",
        lat: 32.902039,
        lon: -96.79224,
        bbox: [
          -96.818827,
          32.879043,
          -96.768789,
          32.925547
        ]
      },
      {
        zip: "75231",
        lat: 32.876954,
        lon: -96.749693,
        bbox: [
          -96.772628,
          32.851753,
          -96.721868,
          32.898713
        ]
      },
      {
        zip: "75232",
        lat: 32.658759,
        lon: -96.839668,
        bbox: [
          -96.857216,
          32.624035,
          -96.818753,
          32.691358
        ]
      },
      {
        zip: "75233",
        lat: 32.704448,
        lon: -96.872704,
        bbox: [
          -96.891544,
          32.689285,
          -96.857069,
          32.72533
        ]
      },
      {
        zip: "75234",
        lat: 32.924238,
        lon: -96.889034,
        bbox: [
          -96.937507,
          32.895634,
          -96.855788,
          32.953381
        ]
      },
      {
        zip: "75235",
        lat: 32.832182,
        lon: -96.84798,
        bbox: [
          -96.873903,
          32.805675,
          -96.81799,
          32.860089
        ]
      },
      {
        zip: "75236",
        lat: 32.686586,
        lon: -96.934572,
        bbox: [
          -96.990102,
          32.652057,
          -96.880864,
          32.720523
        ]
      },
      {
        zip: "75237",
        lat: 32.664916,
        lon: -96.872401,
        bbox: [
          -96.891562,
          32.633069,
          -96.857104,
          32.691282
        ]
      },
      {
        zip: "75238",
        lat: 32.878511,
        lon: -96.707852,
        bbox: [
          -96.734071,
          32.855181,
          -96.674309,
          32.904055
        ]
      },
      {
        zip: "75240",
        lat: 32.931945,
        lon: -96.789223,
        bbox: [
          -96.82552,
          32.921469,
          -96.751932,
          32.94081
        ]
      },
      {
        zip: "75241",
        lat: 32.666989,
        lon: -96.758993,
        bbox: [
          -96.823338,
          32.618564,
          -96.689826,
          32.717473
        ]
      },
      {
        zip: "75243",
        lat: 32.91234,
        lon: -96.736308,
        bbox: [
          -96.771802,
          32.889043,
          -96.69784,
          32.939978
        ]
      },
      {
        zip: "75244",
        lat: 32.925428,
        lon: -96.836702,
        bbox: [
          -96.85616,
          32.908309,
          -96.814629,
          32.951238
        ]
      },
      {
        zip: "75246",
        lat: 32.792961,
        lon: -96.773273,
        bbox: [
          -96.782866,
          32.78636,
          -96.764208,
          32.800345
        ]
      },
      {
        zip: "75247",
        lat: 32.814138,
        lon: -96.878062,
        bbox: [
          -96.906158,
          32.78965,
          -96.834447,
          32.842053
        ]
      },
      {
        zip: "75248",
        lat: 32.969584,
        lon: -96.795401,
        bbox: [
          -96.830244,
          32.949775,
          -96.76818,
          32.987938
        ]
      },
      {
        zip: "75249",
        lat: 32.644895,
        lon: -96.962576,
        bbox: [
          -96.99854,
          32.620787,
          -96.942808,
          32.666134
        ]
      },
      {
        zip: "75251",
        lat: 32.919855,
        lon: -96.773067,
        bbox: [
          -96.786314,
          32.909714,
          -96.764269,
          32.927926
        ]
      },
      {
        zip: "75252",
        lat: 32.996942,
        lon: -96.789817,
        bbox: [
          -96.817194,
          32.977296,
          -96.755095,
          33.013368
        ]
      },
      {
        zip: "75253",
        lat: 32.672814,
        lon: -96.611636,
        bbox: [
          -96.670692,
          32.636566,
          -96.555271,
          32.704427
        ]
      },
      {
        zip: "75254",
        lat: 32.945721,
        lon: -96.801282,
        bbox: [
          -96.830196,
          32.935821,
          -96.768963,
          32.960417
        ]
      },
      {
        zip: "75261",
        lat: 32.885672,
        lon: -97.054181,
        bbox: [
          -97.092359,
          32.836916,
          -97.032237,
          32.92635
        ]
      },
      {
        zip: "75270",
        lat: 32.78126,
        lon: -96.801922,
        bbox: [
          -96.802646,
          32.780776,
          -96.801192,
          32.781746
        ]
      },
      {
        zip: "75287",
        lat: 33.000155,
        lon: -96.840733,
        bbox: [
          -96.87478,
          32.987041,
          -96.811786,
          33.016499
        ]
      },
      {
        zip: "75390",
        lat: 32.813992,
        lon: -96.842808,
        bbox: [
          -96.845547,
          32.811847,
          -96.839475,
          32.815984
        ]
      },
      {
        zip: "75407",
        lat: 33.151167,
        lon: -96.48808,
        bbox: [
          -96.549569,
          33.043064,
          -96.420604,
          33.249392
        ]
      },
      {
        zip: "75454",
        lat: 33.283001,
        lon: -96.560701,
        bbox: [
          -96.623521,
          33.235171,
          -96.494703,
          33.319031
        ]
      },
      {
        zip: "76001",
        lat: 32.630765,
        lon: -97.154062,
        bbox: [
          -97.194577,
          32.608527,
          -97.115306,
          32.65609
        ]
      },
      {
        zip: "76002",
        lat: 32.622364,
        lon: -97.092655,
        bbox: [
          -97.117917,
          32.586889,
          -97.06555,
          32.644855
        ]
      },
      {
        zip: "76005",
        lat: 32.800554,
        lon: -97.080008,
        bbox: [
          -97.099528,
          32.781553,
          -97.056575,
          32.817121
        ]
      },
      {
        zip: "76006",
        lat: 32.785113,
        lon: -97.100243,
        bbox: [
          -97.140201,
          32.759768,
          -97.059949,
          32.80876
        ]
      },
      {
        zip: "76008",
        lat: 32.681808,
        lon: -97.62739,
        bbox: [
          -97.741713,
          32.579412,
          -97.503742,
          32.777178
        ]
      },
      {
        zip: "76010",
        lat: 32.722709,
        lon: -97.080681,
        bbox: [
          -97.115858,
          32.705917,
          -97.045731,
          32.742899
        ]
      },
      {
        zip: "76011",
        lat: 32.754301,
        lon: -97.082239,
        bbox: [
          -97.114544,
          32.736751,
          -97.037013,
          32.775677
        ]
      },
      {
        zip: "76012",
        lat: 32.754576,
        lon: -97.138997,
        bbox: [
          -97.17978,
          32.731129,
          -97.113715,
          32.78839
        ]
      },
      {
        zip: "76013",
        lat: 32.720258,
        lon: -97.156512,
        bbox: [
          -97.21003,
          32.70306,
          -97.114525,
          32.737899
        ]
      },
      {
        zip: "76014",
        lat: 32.691998,
        lon: -97.088113,
        bbox: [
          -97.115052,
          32.677202,
          -97.062729,
          32.706336
        ]
      },
      {
        zip: "76015",
        lat: 32.692039,
        lon: -97.133445,
        bbox: [
          -97.155535,
          32.674317,
          -97.112169,
          32.706792
        ]
      },
      {
        zip: "76016",
        lat: 32.689063,
        lon: -97.18873,
        bbox: [
          -97.233509,
          32.667955,
          -97.149196,
          32.713348
        ]
      },
      {
        zip: "76017",
        lat: 32.662257,
        lon: -97.162396,
        bbox: [
          -97.224452,
          32.644472,
          -97.115041,
          32.682467
        ]
      },
      {
        zip: "76018",
        lat: 32.660738,
        lon: -97.089674,
        bbox: [
          -97.123316,
          32.635506,
          -97.056138,
          32.682628
        ]
      },
      {
        zip: "76020",
        lat: 32.900987,
        lon: -97.56487,
        bbox: [
          -97.676799,
          32.793516,
          -97.493281,
          33.008833
        ]
      },
      {
        zip: "76028",
        lat: 32.526035,
        lon: -97.304933,
        bbox: [
          -97.429416,
          32.449748,
          -97.185626,
          32.599263
        ]
      },
      {
        zip: "76036",
        lat: 32.573662,
        lon: -97.414343,
        bbox: [
          -97.503641,
          32.514913,
          -97.325252,
          32.633477
        ]
      },
      {
        zip: "76039",
        lat: 32.859219,
        lon: -97.084225,
        bbox: [
          -97.109206,
          32.837011,
          -97.061269,
          32.881659
        ]
      },
      {
        zip: "76040",
        lat: 32.821332,
        lon: -97.104847,
        bbox: [
          -97.155933,
          32.802684,
          -97.058901,
          32.83869
        ]
      },
      {
        zip: "76051",
        lat: 32.941876,
        lon: -97.07892,
        bbox: [
          -97.129828,
          32.881091,
          -97.020416,
          32.987902
        ]
      },
      {
        zip: "76052",
        lat: 32.982031,
        lon: -97.380374,
        bbox: [
          -97.461008,
          32.924099,
          -97.316932,
          33.045899
        ]
      },
      {
        zip: "76053",
        lat: 32.816859,
        lon: -97.178936,
        bbox: [
          -97.212398,
          32.797418,
          -97.134695,
          32.839636
        ]
      },
      {
        zip: "76060",
        lat: 32.639898,
        lon: -97.21609,
        bbox: [
          -97.248332,
          32.607998,
          -97.180984,
          32.668077
        ]
      },
      {
        zip: "76063",
        lat: 32.569095,
        lon: -97.143706,
        bbox: [
          -97.222029,
          32.517736,
          -97.046801,
          32.61945
        ]
      },
      {
        zip: "76102",
        lat: 32.757993,
        lon: -97.328601,
        bbox: [
          -97.360339,
          32.732802,
          -97.303166,
          32.784519
        ]
      },
      {
        zip: "76103",
        lat: 32.752831,
        lon: -97.266319,
        bbox: [
          -97.306302,
          32.732383,
          -97.240526,
          32.778962
        ]
      },
      {
        zip: "76104",
        lat: 32.728448,
        lon: -97.318134,
        bbox: [
          -97.358787,
          32.6986,
          -97.293018,
          32.745306
        ]
      },
      {
        zip: "76105",
        lat: 32.723287,
        lon: -97.270008,
        bbox: [
          -97.299808,
          32.706396,
          -97.236443,
          32.743811
        ]
      },
      {
        zip: "76106",
        lat: 32.81423,
        lon: -97.352192,
        bbox: [
          -97.407872,
          32.776203,
          -97.313008,
          32.84286
        ]
      },
      {
        zip: "76107",
        lat: 32.74177,
        lon: -97.381974,
        bbox: [
          -97.421805,
          32.710009,
          -97.337065,
          32.776175
        ]
      },
      {
        zip: "76108",
        lat: 32.779444,
        lon: -97.518103,
        bbox: [
          -97.599419,
          32.724128,
          -97.413277,
          32.829316
        ]
      },
      {
        zip: "76109",
        lat: 32.701131,
        lon: -97.383822,
        bbox: [
          -97.424185,
          32.67509,
          -97.351895,
          32.725912
        ]
      },
      {
        zip: "76110",
        lat: 32.706767,
        lon: -97.338459,
        bbox: [
          -97.366061,
          32.684331,
          -97.311099,
          32.734049
        ]
      },
      {
        zip: "76111",
        lat: 32.78045,
        lon: -97.301265,
        bbox: [
          -97.322185,
          32.748362,
          -97.273218,
          32.810712
        ]
      },
      {
        zip: "76112",
        lat: 32.748302,
        lon: -97.218333,
        bbox: [
          -97.261697,
          32.713174,
          -97.181116,
          32.782735
        ]
      },
      {
        zip: "76114",
        lat: 32.773617,
        lon: -97.4042,
        bbox: [
          -97.445871,
          32.743412,
          -97.3513,
          32.813187
        ]
      },
      {
        zip: "76115",
        lat: 32.678598,
        lon: -97.331171,
        bbox: [
          -97.357215,
          32.663977,
          -97.304546,
          32.700013
        ]
      },
      {
        zip: "76116",
        lat: 32.72128,
        lon: -97.447654,
        bbox: [
          -97.519026,
          32.692085,
          -97.411705,
          32.753976
        ]
      },
      {
        zip: "76117",
        lat: 32.803756,
        lon: -97.267675,
        bbox: [
          -97.290757,
          32.765352,
          -97.232367,
          32.840308
        ]
      },
      {
        zip: "76118",
        lat: 32.796063,
        lon: -97.197191,
        bbox: [
          -97.249258,
          32.771838,
          -97.14011,
          32.823822
        ]
      },
      {
        zip: "76119",
        lat: 32.690257,
        lon: -97.261763,
        bbox: [
          -97.31294,
          32.661327,
          -97.20883,
          32.720684
        ]
      },
      {
        zip: "76120",
        lat: 32.767384,
        lon: -97.18281,
        bbox: [
          -97.214164,
          32.730759,
          -97.148557,
          32.795558
        ]
      },
      {
        zip: "76123",
        lat: 32.622976,
        lon: -97.402602,
        bbox: [
          -97.447829,
          32.593958,
          -97.353957,
          32.646656
        ]
      },
      {
        zip: "76126",
        lat: 32.643695,
        lon: -97.517672,
        bbox: [
          -97.600481,
          32.555351,
          -97.425002,
          32.730098
        ]
      },
      {
        zip: "76127",
        lat: 32.776618,
        lon: -97.430502,
        bbox: [
          -97.443176,
          32.763427,
          -97.413226,
          32.791254
        ]
      },
      {
        zip: "76129",
        lat: 32.709324,
        lon: -97.36269,
        bbox: [
          -97.365302,
          32.707047,
          -97.360436,
          32.711713
        ]
      },
      {
        zip: "76131",
        lat: 32.882232,
        lon: -97.348907,
        bbox: [
          -97.39199,
          32.838358,
          -97.312501,
          32.925217
        ]
      },
      {
        zip: "76132",
        lat: 32.667437,
        lon: -97.418265,
        bbox: [
          -97.450451,
          32.644793,
          -97.381166,
          32.696424
        ]
      },
      {
        zip: "76133",
        lat: 32.653784,
        lon: -97.377472,
        bbox: [
          -97.41362,
          32.627933,
          -97.35259,
          32.689332
        ]
      },
      {
        zip: "76134",
        lat: 32.643314,
        lon: -97.331015,
        bbox: [
          -97.35767,
          32.608198,
          -97.291222,
          32.66967
        ]
      },
      {
        zip: "76135",
        lat: 32.837091,
        lon: -97.466216,
        bbox: [
          -97.539694,
          32.788696,
          -97.39022,
          32.893769
        ]
      },
      {
        zip: "76137",
        lat: 32.858632,
        lon: -97.291357,
        bbox: [
          -97.317444,
          32.809713,
          -97.258885,
          32.894831
        ]
      },
      {
        zip: "76140",
        lat: 32.620118,
        lon: -97.270355,
        bbox: [
          -97.331328,
          32.568887,
          -97.214999,
          32.66967
        ]
      },
      {
        zip: "76148",
        lat: 32.867855,
        lon: -97.251977,
        bbox: [
          -97.269461,
          32.839371,
          -97.237724,
          32.894764
        ]
      },
      {
        zip: "76155",
        lat: 32.823991,
        lon: -97.049116,
        bbox: [
          -97.072201,
          32.788482,
          -97.03386,
          32.838687
        ]
      },
      {
        zip: "76164",
        lat: 32.780783,
        lon: -97.354102,
        bbox: [
          -97.383463,
          32.759056,
          -97.330953,
          32.797535
        ]
      },
      {
        zip: "76177",
        lat: 32.969901,
        lon: -97.306141,
        bbox: [
          -97.34882,
          32.886742,
          -97.23525,
          33.047165
        ]
      },
      {
        zip: "76179",
        lat: 32.913955,
        lon: -97.439464,
        bbox: [
          -97.514403,
          32.822272,
          -97.35253,
          32.993935
        ]
      },
      {
        zip: "76201",
        lat: 33.221222,
        lon: -97.147147,
        bbox: [
          -97.173892,
          33.196247,
          -97.126654,
          33.242318
        ]
      },
      {
        zip: "76203",
        lat: 33.212131,
        lon: -97.151813,
        bbox: [
          -97.1529,
          33.21157,
          -97.15073,
          33.21269
        ]
      },
      {
        zip: "76205",
        lat: 33.190708,
        lon: -97.12893,
        bbox: [
          -97.16172,
          33.16146,
          -97.090996,
          33.216352
        ]
      },
      {
        zip: "76207",
        lat: 33.221693,
        lon: -97.185094,
        bbox: [
          -97.26649,
          33.130999,
          -97.092386,
          33.31505
        ]
      },
      {
        zip: "76208",
        lat: 33.209115,
        lon: -97.057826,
        bbox: [
          -97.11266,
          33.12988,
          -97.000464,
          33.285213
        ]
      },
      {
        zip: "76209",
        lat: 33.231499,
        lon: -97.109986,
        bbox: [
          -97.132799,
          33.204023,
          -97.086591,
          33.2603
        ]
      },
      {
        zip: "76210",
        lat: 33.149905,
        lon: -97.096259,
        bbox: [
          -97.152567,
          33.114714,
          -97.03902,
          33.190393
        ]
      },
      {
        zip: "76226",
        lat: 33.107747,
        lon: -97.171931,
        bbox: [
          -97.265302,
          33.050882,
          -97.060992,
          33.17936
        ]
      },
      {
        zip: "76227",
        lat: 33.274616,
        lon: -96.990722,
        bbox: [
          -97.123906,
          33.188336,
          -96.863538,
          33.357867
        ]
      },
      {
        zip: "76244",
        lat: 32.930989,
        lon: -97.280768,
        bbox: [
          -97.311128,
          32.890741,
          -97.246617,
          32.971938
        ]
      },
      {
        zip: "76247",
        lat: 33.096581,
        lon: -97.331396,
        bbox: [
          -97.419356,
          33.005081,
          -97.226825,
          33.179577
        ]
      },
      {
        zip: "76248",
        lat: 32.929874,
        lon: -97.229744,
        bbox: [
          -97.265551,
          32.892363,
          -97.176891,
          32.990954
        ]
      },
      {
        zip: "76249",
        lat: 33.279939,
        lon: -97.302609,
        bbox: [
          -97.42659,
          33.203572,
          -97.19647,
          33.356749
        ]
      },
      {
        zip: "76258",
        lat: 33.37207,
        lon: -96.920457,
        bbox: [
          -97.0372,
          33.288322,
          -96.815242,
          33.449421
        ]
      },
      {
        zip: "76259",
        lat: 33.199835,
        lon: -97.316082,
        bbox: [
          -97.409481,
          33.127498,
          -97.187904,
          33.266388
        ]
      },
      {
        zip: "76262",
        lat: 33.011217,
        lon: -97.220784,
        bbox: [
          -97.308828,
          32.941665,
          -97.088162,
          33.095791
        ]
      },
      {
        zip: "76266",
        lat: 33.368178,
        lon: -97.215082,
        bbox: [
          -97.385545,
          33.278295,
          -97.036074,
          33.457186
        ]
      }
    ]
  },
  {
    id: "tx-harris-fort-bend",
    name: "Houston",
    market: "Houston",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -96.183346,
      29.153174,
      -94.814058,
      30.7397
    ],
    territories: [
      {
        id: "tx-harris-fort-bend--houston",
        name: "Houston",
        zips: [
          "77002",
          "77003",
          "77004",
          "77005",
          "77006",
          "77007",
          "77008",
          "77009",
          "77010",
          "77011",
          "77012",
          "77013",
          "77014",
          "77015",
          "77016",
          "77018",
          "77019",
          "77020",
          "77021",
          "77022",
          "77023",
          "77024",
          "77025",
          "77026",
          "77027",
          "77028",
          "77029",
          "77030",
          "77031",
          "77032",
          "77033",
          "77035",
          "77036",
          "77037",
          "77038",
          "77039",
          "77040",
          "77041",
          "77042",
          "77043",
          "77044",
          "77045",
          "77046",
          "77047",
          "77048",
          "77049",
          "77050",
          "77051",
          "77053",
          "77054",
          "77055",
          "77056",
          "77057",
          "77060",
          "77061",
          "77062",
          "77063",
          "77064",
          "77065",
          "77066",
          "77067",
          "77068",
          "77069",
          "77070",
          "77071",
          "77072",
          "77073",
          "77074",
          "77075",
          "77076",
          "77077",
          "77078",
          "77079",
          "77080",
          "77081",
          "77082",
          "77083",
          "77084",
          "77085",
          "77086",
          "77087",
          "77088",
          "77089",
          "77090",
          "77091",
          "77092",
          "77093",
          "77094",
          "77095",
          "77096",
          "77098",
          "77204",
          "77336",
          "77338",
          "77339",
          "77345",
          "77346",
          "77357",
          "77365",
          "77373",
          "77377",
          "77379",
          "77386",
          "77388",
          "77396",
          "77401",
          "77407",
          "77429",
          "77433",
          "77441",
          "77447",
          "77449",
          "77450",
          "77484",
          "77489",
          "77493",
          "77494",
          "77520",
          "77530",
          "77532",
          "77545",
          "77546",
          "77547",
          "77581",
          "77584",
          "77598"
        ],
        bbox: [
          -95.981511,
          29.465112,
          -94.940869,
          30.207078
        ]
      },
      {
        id: "tx-harris-fort-bend--pasadena",
        name: "Pasadena",
        zips: [
          "77017",
          "77034",
          "77058",
          "77059",
          "77502",
          "77503",
          "77504",
          "77505",
          "77506",
          "77507",
          "77536",
          "77571",
          "77586",
          "77587"
        ],
        bbox: [
          -95.254697,
          29.543244,
          -94.962451,
          29.754834
        ]
      },
      {
        id: "tx-harris-fort-bend--sugar-land",
        name: "Sugar Land",
        zips: [
          "77099",
          "77406",
          "77459",
          "77469",
          "77477",
          "77478",
          "77479",
          "77498"
        ],
        bbox: [
          -95.707794,
          29.500565,
          -95.571036,
          29.673943
        ]
      },
      {
        id: "tx-harris-fort-bend--the-woodlands",
        name: "The Woodlands",
        zips: [
          "77354",
          "77375",
          "77380",
          "77381",
          "77382",
          "77384",
          "77385",
          "77389"
        ],
        bbox: [
          -95.614359,
          30.093036,
          -95.420885,
          30.240746
        ]
      },
      {
        id: "tx-harris-fort-bend--conroe",
        name: "Conroe",
        zips: [
          "77301",
          "77302",
          "77303",
          "77304",
          "77306",
          "77316",
          "77318",
          "77356",
          "77378"
        ],
        bbox: [
          -95.690938,
          30.185463,
          -95.368677,
          30.437496
        ]
      }
    ],
    zipPoints: [
      {
        zip: "77002",
        lat: 29.756332,
        lon: -95.36544,
        bbox: [
          -95.388543,
          29.727851,
          -95.346103,
          29.77295
        ]
      },
      {
        zip: "77003",
        lat: 29.749592,
        lon: -95.345289,
        bbox: [
          -95.369085,
          29.731823,
          -95.323854,
          29.766536
        ]
      },
      {
        zip: "77004",
        lat: 29.724763,
        lon: -95.364996,
        bbox: [
          -95.391407,
          29.707533,
          -95.332917,
          29.745696
        ]
      },
      {
        zip: "77005",
        lat: 29.718254,
        lon: -95.424147,
        bbox: [
          -95.44787,
          29.705922,
          -95.389607,
          29.728847
        ]
      },
      {
        zip: "77006",
        lat: 29.740861,
        lon: -95.391303,
        bbox: [
          -95.404459,
          29.725687,
          -95.37348,
          29.753113
        ]
      },
      {
        zip: "77007",
        lat: 29.771519,
        lon: -95.409248,
        bbox: [
          -95.448665,
          29.753595,
          -95.357865,
          29.787634
        ]
      },
      {
        zip: "77008",
        lat: 29.79856,
        lon: -95.417684,
        bbox: [
          -95.45074,
          29.781218,
          -95.387321,
          29.813876
        ]
      },
      {
        zip: "77009",
        lat: 29.794983,
        lon: -95.367603,
        bbox: [
          -95.391618,
          29.76726,
          -95.345925,
          29.813976
        ]
      },
      {
        zip: "77010",
        lat: 29.753615,
        lon: -95.359737,
        bbox: [
          -95.364051,
          29.749765,
          -95.35545,
          29.757155
        ]
      },
      {
        zip: "77011",
        lat: 29.742978,
        lon: -95.30778,
        bbox: [
          -95.333109,
          29.722377,
          -95.281791,
          29.759583
        ]
      },
      {
        zip: "77012",
        lat: 29.719034,
        lon: -95.274471,
        bbox: [
          -95.294899,
          29.697449,
          -95.243021,
          29.74316
        ]
      },
      {
        zip: "77013",
        lat: 29.795139,
        lon: -95.238922,
        bbox: [
          -95.279895,
          29.77072,
          -95.203705,
          29.824259
        ]
      },
      {
        zip: "77014",
        lat: 29.980289,
        lon: -95.463643,
        bbox: [
          -95.498292,
          29.964316,
          -95.422915,
          30.004064
        ]
      },
      {
        zip: "77015",
        lat: 29.764787,
        lon: -95.172137,
        bbox: [
          -95.229747,
          29.724128,
          -95.092993,
          29.809779
        ]
      },
      {
        zip: "77016",
        lat: 29.861491,
        lon: -95.299495,
        bbox: [
          -95.3355,
          29.819891,
          -95.257285,
          29.891419
        ]
      },
      {
        zip: "77017",
        lat: 29.691533,
        lon: -95.250936,
        bbox: [
          -95.288732,
          29.645633,
          -95.220012,
          29.725849
        ]
      },
      {
        zip: "77018",
        lat: 29.827068,
        lon: -95.42574,
        bbox: [
          -95.461025,
          29.808874,
          -95.391618,
          29.844113
        ]
      },
      {
        zip: "77019",
        lat: 29.753231,
        lon: -95.411992,
        bbox: [
          -95.448401,
          29.742068,
          -95.373205,
          29.763937
        ]
      },
      {
        zip: "77020",
        lat: 29.768445,
        lon: -95.308832,
        bbox: [
          -95.352081,
          29.724646,
          -95.265466,
          29.799291
        ]
      },
      {
        zip: "77021",
        lat: 29.697149,
        lon: -95.357546,
        bbox: [
          -95.386993,
          29.675222,
          -95.326664,
          29.714899
        ]
      },
      {
        zip: "77022",
        lat: 29.830589,
        lon: -95.376827,
        bbox: [
          -95.403017,
          29.812546,
          -95.350458,
          29.851911
        ]
      },
      {
        zip: "77023",
        lat: 29.721623,
        lon: -95.3183,
        bbox: [
          -95.342687,
          29.695466,
          -95.285111,
          29.745164
        ]
      },
      {
        zip: "77024",
        lat: 29.77071,
        lon: -95.508686,
        bbox: [
          -95.566629,
          29.742625,
          -95.438212,
          29.793962
        ]
      },
      {
        zip: "77025",
        lat: 29.685825,
        lon: -95.435088,
        bbox: [
          -95.44753,
          29.653899,
          -95.413152,
          29.712416
        ]
      },
      {
        zip: "77026",
        lat: 29.800102,
        lon: -95.329347,
        bbox: [
          -95.352373,
          29.773552,
          -95.289942,
          29.819994
        ]
      },
      {
        zip: "77027",
        lat: 29.739187,
        lon: -95.446083,
        bbox: [
          -95.460442,
          29.726212,
          -95.427958,
          29.759957
        ]
      },
      {
        zip: "77028",
        lat: 29.824722,
        lon: -95.286672,
        bbox: [
          -95.329767,
          29.793982,
          -95.261488,
          29.851746
        ]
      },
      {
        zip: "77029",
        lat: 29.763817,
        lon: -95.263267,
        bbox: [
          -95.294474,
          29.720601,
          -95.213594,
          29.80258
        ]
      },
      {
        zip: "77030",
        lat: 29.706023,
        lon: -95.402485,
        bbox: [
          -95.423018,
          29.693244,
          -95.38212,
          29.723756
        ]
      },
      {
        zip: "77031",
        lat: 29.654354,
        lon: -95.546222,
        bbox: [
          -95.571363,
          29.639372,
          -95.528008,
          29.67336
        ]
      },
      {
        zip: "77032",
        lat: 29.965189,
        lon: -95.340038,
        bbox: [
          -95.390285,
          29.918432,
          -95.295926,
          30.015421
        ]
      },
      {
        zip: "77033",
        lat: 29.668005,
        lon: -95.338019,
        bbox: [
          -95.363205,
          29.644296,
          -95.316584,
          29.695466
        ]
      },
      {
        zip: "77034",
        lat: 29.615232,
        lon: -95.192375,
        bbox: [
          -95.253757,
          29.557118,
          -95.142208,
          29.652776
        ]
      },
      {
        zip: "77035",
        lat: 29.652697,
        lon: -95.476857,
        bbox: [
          -95.509543,
          29.630619,
          -95.439253,
          29.674733
        ]
      },
      {
        zip: "77036",
        lat: 29.701227,
        lon: -95.536536,
        bbox: [
          -95.559984,
          29.663841,
          -95.497329,
          29.723129
        ]
      },
      {
        zip: "77037",
        lat: 29.891775,
        lon: -95.394376,
        bbox: [
          -95.412999,
          29.869866,
          -95.367035,
          29.931814
        ]
      },
      {
        zip: "77038",
        lat: 29.919071,
        lon: -95.441256,
        bbox: [
          -95.483261,
          29.897619,
          -95.411984,
          29.940933
        ]
      },
      {
        zip: "77039",
        lat: 29.909226,
        lon: -95.341365,
        bbox: [
          -95.381737,
          29.88815,
          -95.295601,
          29.933383
        ]
      },
      {
        zip: "77040",
        lat: 29.875358,
        lon: -95.5286,
        bbox: [
          -95.584805,
          29.834805,
          -95.486772,
          29.902822
        ]
      },
      {
        zip: "77041",
        lat: 29.862025,
        lon: -95.581827,
        bbox: [
          -95.626195,
          29.830194,
          -95.50472,
          29.914685
        ]
      },
      {
        zip: "77042",
        lat: 29.741273,
        lon: -95.560197,
        bbox: [
          -95.589368,
          29.717062,
          -95.538871,
          29.767021
        ]
      },
      {
        zip: "77043",
        lat: 29.811226,
        lon: -95.579827,
        bbox: [
          -95.617577,
          29.784635,
          -95.543977,
          29.849893
        ]
      },
      {
        zip: "77044",
        lat: 29.898088,
        lon: -95.176874,
        bbox: [
          -95.240685,
          29.82456,
          -95.095375,
          29.987667
        ]
      },
      {
        zip: "77045",
        lat: 29.636356,
        lon: -95.4328,
        bbox: [
          -95.465269,
          29.605794,
          -95.38728,
          29.670708
        ]
      },
      {
        zip: "77046",
        lat: 29.734427,
        lon: -95.433099,
        bbox: [
          -95.43848,
          29.730813,
          -95.429265,
          29.738337
        ]
      },
      {
        zip: "77047",
        lat: 29.608445,
        lon: -95.386596,
        bbox: [
          -95.430974,
          29.580675,
          -95.351082,
          29.648215
        ]
      },
      {
        zip: "77048",
        lat: 29.621557,
        lon: -95.329846,
        bbox: [
          -95.356286,
          29.585455,
          -95.297157,
          29.661574
        ]
      },
      {
        zip: "77049",
        lat: 29.834124,
        lon: -95.148303,
        bbox: [
          -95.23096,
          29.798299,
          -95.06121,
          29.880235
        ]
      },
      {
        zip: "77050",
        lat: 29.902864,
        lon: -95.270116,
        bbox: [
          -95.30659,
          29.882542,
          -95.236879,
          29.922962
        ]
      },
      {
        zip: "77051",
        lat: 29.655861,
        lon: -95.380227,
        bbox: [
          -95.410448,
          29.629275,
          -95.355408,
          29.680921
        ]
      },
      {
        zip: "77053",
        lat: 29.585519,
        lon: -95.459914,
        bbox: [
          -95.506381,
          29.554084,
          -95.419592,
          29.61363
        ]
      },
      {
        zip: "77054",
        lat: 29.681056,
        lon: -95.404217,
        bbox: [
          -95.436708,
          29.660462,
          -95.375419,
          29.700994
        ]
      },
      {
        zip: "77055",
        lat: 29.797589,
        lon: -95.492796,
        bbox: [
          -95.544712,
          29.780937,
          -95.446689,
          29.826002
        ]
      },
      {
        zip: "77056",
        lat: 29.748461,
        lon: -95.468054,
        bbox: [
          -95.480338,
          29.725599,
          -95.455652,
          29.773385
        ]
      },
      {
        zip: "77057",
        lat: 29.74519,
        lon: -95.488863,
        bbox: [
          -95.504602,
          29.722793,
          -95.476367,
          29.773378
        ]
      },
      {
        zip: "77058",
        lat: 29.563063,
        lon: -95.092944,
        bbox: [
          -95.128251,
          29.528923,
          -95.067073,
          29.596823
        ]
      },
      {
        zip: "77059",
        lat: 29.609308,
        lon: -95.124143,
        bbox: [
          -95.154028,
          29.583363,
          -95.089742,
          29.633477
        ]
      },
      {
        zip: "77060",
        lat: 29.935706,
        lon: -95.396964,
        bbox: [
          -95.425863,
          29.902084,
          -95.372971,
          29.965983
        ]
      },
      {
        zip: "77061",
        lat: 29.654365,
        lon: -95.284767,
        bbox: [
          -95.314646,
          29.626523,
          -95.251806,
          29.680346
        ]
      },
      {
        zip: "77062",
        lat: 29.575869,
        lon: -95.134051,
        bbox: [
          -95.168365,
          29.549219,
          -95.10364,
          29.595352
        ]
      },
      {
        zip: "77063",
        lat: 29.735628,
        lon: -95.521612,
        bbox: [
          -95.546752,
          29.719711,
          -95.500664,
          29.760407
        ]
      },
      {
        zip: "77064",
        lat: 29.922729,
        lon: -95.546705,
        bbox: [
          -95.584691,
          29.894687,
          -95.500748,
          29.96601
        ]
      },
      {
        zip: "77065",
        lat: 29.926731,
        lon: -95.60323,
        bbox: [
          -95.632157,
          29.890383,
          -95.579658,
          29.952535
        ]
      },
      {
        zip: "77066",
        lat: 29.957134,
        lon: -95.502786,
        bbox: [
          -95.538462,
          29.936903,
          -95.466058,
          29.985781
        ]
      },
      {
        zip: "77067",
        lat: 29.952808,
        lon: -95.447231,
        bbox: [
          -95.483088,
          29.937528,
          -95.416024,
          29.966844
        ]
      },
      {
        zip: "77068",
        lat: 30.006287,
        lon: -95.486979,
        bbox: [
          -95.512028,
          29.98729,
          -95.463791,
          30.024559
        ]
      },
      {
        zip: "77069",
        lat: 29.986248,
        lon: -95.524006,
        bbox: [
          -95.553531,
          29.963977,
          -95.494939,
          30.006695
        ]
      },
      {
        zip: "77070",
        lat: 29.977835,
        lon: -95.573729,
        bbox: [
          -95.615222,
          29.930457,
          -95.53545,
          30.022776
        ]
      },
      {
        zip: "77071",
        lat: 29.652626,
        lon: -95.520467,
        bbox: [
          -95.538571,
          29.626586,
          -95.507542,
          29.681882
        ]
      },
      {
        zip: "77072",
        lat: 29.700091,
        lon: -95.585393,
        bbox: [
          -95.614781,
          29.683792,
          -95.557154,
          29.718261
        ]
      },
      {
        zip: "77073",
        lat: 29.998549,
        lon: -95.398032,
        bbox: [
          -95.429367,
          29.957254,
          -95.356721,
          30.040306
        ]
      },
      {
        zip: "77074",
        lat: 29.688182,
        lon: -95.516355,
        bbox: [
          -95.565779,
          29.65375,
          -95.490683,
          29.723631
        ]
      },
      {
        zip: "77075",
        lat: 29.621183,
        lon: -95.267505,
        bbox: [
          -95.306879,
          29.595412,
          -95.221171,
          29.652293
        ]
      },
      {
        zip: "77076",
        lat: 29.860001,
        lon: -95.383253,
        bbox: [
          -95.412111,
          29.845413,
          -95.360334,
          29.879761
        ]
      },
      {
        zip: "77077",
        lat: 29.753753,
        lon: -95.641897,
        bbox: [
          -95.705921,
          29.73285,
          -95.57363,
          29.782721
        ]
      },
      {
        zip: "77078",
        lat: 29.852912,
        lon: -95.250893,
        bbox: [
          -95.289038,
          29.810916,
          -95.228243,
          29.89864
        ]
      },
      {
        zip: "77079",
        lat: 29.776303,
        lon: -95.603658,
        bbox: [
          -95.660288,
          29.759238,
          -95.558336,
          29.79066
        ]
      },
      {
        zip: "77080",
        lat: 29.816616,
        lon: -95.523778,
        bbox: [
          -95.547351,
          29.794114,
          -95.493681,
          29.840211
        ]
      },
      {
        zip: "77081",
        lat: 29.712167,
        lon: -95.480278,
        bbox: [
          -95.498898,
          29.688946,
          -95.447771,
          29.72727
        ]
      },
      {
        zip: "77082",
        lat: 29.723845,
        lon: -95.641257,
        bbox: [
          -95.709553,
          29.707645,
          -95.571446,
          29.736616
        ]
      },
      {
        zip: "77083",
        lat: 29.693155,
        lon: -95.64858,
        bbox: [
          -95.68803,
          29.670411,
          -95.614324,
          29.713411
        ]
      },
      {
        zip: "77084",
        lat: 29.827017,
        lon: -95.661189,
        bbox: [
          -95.720403,
          29.78501,
          -95.604814,
          29.879942
        ]
      },
      {
        zip: "77085",
        lat: 29.624671,
        lon: -95.484117,
        bbox: [
          -95.521049,
          29.604046,
          -95.46347,
          29.64749
        ]
      },
      {
        zip: "77086",
        lat: 29.918584,
        lon: -95.490647,
        bbox: [
          -95.521719,
          29.889163,
          -95.457469,
          29.938157
        ]
      },
      {
        zip: "77087",
        lat: 29.686309,
        lon: -95.303413,
        bbox: [
          -95.326664,
          29.655004,
          -95.272872,
          29.716739
        ]
      },
      {
        zip: "77088",
        lat: 29.881487,
        lon: -95.453148,
        bbox: [
          -95.495687,
          29.863144,
          -95.409672,
          29.899722
        ]
      },
      {
        zip: "77089",
        lat: 29.586984,
        lon: -95.225696,
        bbox: [
          -95.286413,
          29.554979,
          -95.180946,
          29.620582
        ]
      },
      {
        zip: "77090",
        lat: 30.008428,
        lon: -95.443175,
        bbox: [
          -95.476371,
          29.962576,
          -95.415687,
          30.03775
        ]
      },
      {
        zip: "77091",
        lat: 29.85386,
        lon: -95.439747,
        bbox: [
          -95.487134,
          29.839901,
          -95.402967,
          29.87267
        ]
      },
      {
        zip: "77092",
        lat: 29.83154,
        lon: -95.475193,
        bbox: [
          -95.506341,
          29.794562,
          -95.440882,
          29.865752
        ]
      },
      {
        zip: "77093",
        lat: 29.862309,
        lon: -95.340982,
        bbox: [
          -95.370535,
          29.819696,
          -95.30659,
          29.89477
        ]
      },
      {
        zip: "77094",
        lat: 29.773854,
        lon: -95.699552,
        bbox: [
          -95.718932,
          29.746167,
          -95.644761,
          29.788871
        ]
      },
      {
        zip: "77095",
        lat: 29.908328,
        lon: -95.654922,
        bbox: [
          -95.686392,
          29.869443,
          -95.619481,
          29.953075
        ]
      },
      {
        zip: "77096",
        lat: 29.674661,
        lon: -95.479615,
        bbox: [
          -95.511908,
          29.655994,
          -95.446722,
          29.691115
        ]
      },
      {
        zip: "77098",
        lat: 29.734897,
        lon: -95.415319,
        bbox: [
          -95.430231,
          29.72549,
          -95.40194,
          29.743732
        ]
      },
      {
        zip: "77099",
        lat: 29.670691,
        lon: -95.584829,
        bbox: [
          -95.619202,
          29.648725,
          -95.555321,
          29.685239
        ]
      },
      {
        zip: "77204",
        lat: 29.721691,
        lon: -95.343516,
        bbox: [
          -95.352559,
          29.711313,
          -95.337109,
          29.729467
        ]
      },
      {
        zip: "77301",
        lat: 30.308955,
        lon: -95.432801,
        bbox: [
          -95.477701,
          30.265255,
          -95.384441,
          30.350175
        ]
      },
      {
        zip: "77302",
        lat: 30.226246,
        lon: -95.360132,
        bbox: [
          -95.457585,
          30.159767,
          -95.267992,
          30.293612
        ]
      },
      {
        zip: "77303",
        lat: 30.3757,
        lon: -95.379455,
        bbox: [
          -95.486692,
          30.324351,
          -95.273084,
          30.438708
        ]
      },
      {
        zip: "77304",
        lat: 30.330922,
        lon: -95.515507,
        bbox: [
          -95.594834,
          30.244957,
          -95.456795,
          30.402485
        ]
      },
      {
        zip: "77306",
        lat: 30.279955,
        lon: -95.313397,
        bbox: [
          -95.399032,
          30.192922,
          -95.242438,
          30.344448
        ]
      },
      {
        zip: "77316",
        lat: 30.309726,
        lon: -95.685314,
        bbox: [
          -95.833542,
          30.232437,
          -95.493642,
          30.389268
        ]
      },
      {
        zip: "77318",
        lat: 30.447072,
        lon: -95.543632,
        bbox: [
          -95.599157,
          30.357997,
          -95.486692,
          30.50898
        ]
      },
      {
        zip: "77336",
        lat: 30.068424,
        lon: -95.103054,
        bbox: [
          -95.155777,
          29.987788,
          -95.048295,
          30.139272
        ]
      },
      {
        zip: "77338",
        lat: 30.00859,
        lon: -95.283481,
        bbox: [
          -95.388562,
          29.969168,
          -95.184301,
          30.040436
        ]
      },
      {
        zip: "77339",
        lat: 30.047859,
        lon: -95.221361,
        bbox: [
          -95.271331,
          30.018749,
          -95.174097,
          30.087321
        ]
      },
      {
        zip: "77345",
        lat: 30.05391,
        lon: -95.158825,
        bbox: [
          -95.191998,
          30.02093,
          -95.122908,
          30.088388
        ]
      },
      {
        zip: "77346",
        lat: 29.99028,
        lon: -95.177784,
        bbox: [
          -95.218709,
          29.931911,
          -95.12951,
          30.036614
        ]
      },
      {
        zip: "77354",
        lat: 30.211114,
        lon: -95.650041,
        bbox: [
          -95.804306,
          30.126311,
          -95.522519,
          30.280451
        ]
      },
      {
        zip: "77356",
        lat: 30.448038,
        lon: -95.703573,
        bbox: [
          -95.838934,
          30.343414,
          -95.56871,
          30.546209
        ]
      },
      {
        zip: "77357",
        lat: 30.156963,
        lon: -95.181737,
        bbox: [
          -95.301426,
          30.08083,
          -95.054375,
          30.229927
        ]
      },
      {
        zip: "77365",
        lat: 30.116374,
        lon: -95.274652,
        bbox: [
          -95.374861,
          30.042868,
          -95.164942,
          30.182581
        ]
      },
      {
        zip: "77373",
        lat: 30.061447,
        lon: -95.38419,
        bbox: [
          -95.437178,
          30.026281,
          -95.30924,
          30.115615
        ]
      },
      {
        zip: "77375",
        lat: 30.093939,
        lon: -95.591011,
        bbox: [
          -95.647475,
          30.012928,
          -95.53598,
          30.170606
        ]
      },
      {
        zip: "77377",
        lat: 30.061431,
        lon: -95.676111,
        bbox: [
          -95.765641,
          29.996611,
          -95.583529,
          30.118107
        ]
      },
      {
        zip: "77378",
        lat: 30.458744,
        lon: -95.37455,
        bbox: [
          -95.49659,
          30.379743,
          -95.237607,
          30.54441
        ]
      },
      {
        zip: "77379",
        lat: 30.039676,
        lon: -95.533048,
        bbox: [
          -95.586712,
          29.987108,
          -95.476123,
          30.093915
        ]
      },
      {
        zip: "77380",
        lat: 30.136482,
        lon: -95.468643,
        bbox: [
          -95.505792,
          30.103223,
          -95.436642,
          30.178263
        ]
      },
      {
        zip: "77381",
        lat: 30.177921,
        lon: -95.502664,
        bbox: [
          -95.541399,
          30.14512,
          -95.451972,
          30.207816
        ]
      },
      {
        zip: "77382",
        lat: 30.199611,
        lon: -95.545506,
        bbox: [
          -95.590963,
          30.168995,
          -95.479345,
          30.229653
        ]
      },
      {
        zip: "77384",
        lat: 30.2345,
        lon: -95.496741,
        bbox: [
          -95.547788,
          30.184477,
          -95.452624,
          30.274863
        ]
      },
      {
        zip: "77385",
        lat: 30.189394,
        lon: -95.422635,
        bbox: [
          -95.458858,
          30.136924,
          -95.37456,
          30.248623
        ]
      },
      {
        zip: "77386",
        lat: 30.101535,
        lon: -95.356091,
        bbox: [
          -95.449506,
          30.027748,
          -95.263677,
          30.164607
        ]
      },
      {
        zip: "77388",
        lat: 30.059548,
        lon: -95.467614,
        bbox: [
          -95.525514,
          30.024457,
          -95.429353,
          30.085588
        ]
      },
      {
        zip: "77389",
        lat: 30.115115,
        lon: -95.507569,
        bbox: [
          -95.554465,
          30.079057,
          -95.435325,
          30.170279
        ]
      },
      {
        zip: "77396",
        lat: 29.947791,
        lon: -95.261294,
        bbox: [
          -95.331395,
          29.89864,
          -95.206385,
          29.982777
        ]
      },
      {
        zip: "77401",
        lat: 29.704041,
        lon: -95.461967,
        bbox: [
          -95.484572,
          29.689306,
          -95.447054,
          29.725811
        ]
      },
      {
        zip: "77406",
        lat: 29.645698,
        lon: -95.791808,
        bbox: [
          -95.904913,
          29.571221,
          -95.683972,
          29.701876
        ]
      },
      {
        zip: "77407",
        lat: 29.676629,
        lon: -95.714521,
        bbox: [
          -95.77547,
          29.603894,
          -95.679144,
          29.723524
        ]
      },
      {
        zip: "77429",
        lat: 29.990672,
        lon: -95.658078,
        bbox: [
          -95.732169,
          29.921177,
          -95.585285,
          30.050426
        ]
      },
      {
        zip: "77433",
        lat: 29.949183,
        lon: -95.739792,
        bbox: [
          -95.808348,
          29.874913,
          -95.673343,
          30.046523
        ]
      },
      {
        zip: "77441",
        lat: 29.695494,
        lon: -95.908937,
        bbox: [
          -95.977959,
          29.637032,
          -95.845917,
          29.734551
        ]
      },
      {
        zip: "77447",
        lat: 30.051733,
        lon: -95.828672,
        bbox: [
          -95.909576,
          29.919817,
          -95.734945,
          30.189591
        ]
      },
      {
        zip: "77449",
        lat: 29.836736,
        lon: -95.73548,
        bbox: [
          -95.777517,
          29.785168,
          -95.678828,
          29.879941
        ]
      },
      {
        zip: "77450",
        lat: 29.747512,
        lon: -95.73693,
        bbox: [
          -95.777523,
          29.701848,
          -95.684997,
          29.785524
        ]
      },
      {
        zip: "77459",
        lat: 29.526871,
        lon: -95.534033,
        bbox: [
          -95.584683,
          29.458431,
          -95.472934,
          29.606224
        ]
      },
      {
        zip: "77469",
        lat: 29.4923,
        lon: -95.7057,
        bbox: [
          -95.820671,
          29.393584,
          -95.552709,
          29.610268
        ]
      },
      {
        zip: "77477",
        lat: 29.626212,
        lon: -95.567166,
        bbox: [
          -95.597877,
          29.590649,
          -95.527225,
          29.665938
        ]
      },
      {
        zip: "77478",
        lat: 29.618952,
        lon: -95.607714,
        bbox: [
          -95.64911,
          29.580582,
          -95.580552,
          29.661986
        ]
      },
      {
        zip: "77479",
        lat: 29.565014,
        lon: -95.634596,
        bbox: [
          -95.720676,
          29.502638,
          -95.553432,
          29.608969
        ]
      },
      {
        zip: "77484",
        lat: 30.079113,
        lon: -95.928136,
        bbox: [
          -96.031444,
          29.907714,
          -95.817696,
          30.255484
        ]
      },
      {
        zip: "77489",
        lat: 29.600678,
        lon: -95.516052,
        bbox: [
          -95.550049,
          29.564798,
          -95.476633,
          29.639568
        ]
      },
      {
        zip: "77493",
        lat: 29.851905,
        lon: -95.830244,
        bbox: [
          -95.890715,
          29.78484,
          -95.761024,
          29.950712
        ]
      },
      {
        zip: "77494",
        lat: 29.745667,
        lon: -95.82301,
        bbox: [
          -95.901358,
          29.694699,
          -95.760167,
          29.788128
        ]
      },
      {
        zip: "77498",
        lat: 29.642249,
        lon: -95.652433,
        bbox: [
          -95.685229,
          29.601532,
          -95.612759,
          29.677189
        ]
      },
      {
        zip: "77502",
        lat: 29.679854,
        lon: -95.199591,
        bbox: [
          -95.234542,
          29.664871,
          -95.172344,
          29.693948
        ]
      },
      {
        zip: "77503",
        lat: 29.690723,
        lon: -95.157834,
        bbox: [
          -95.174941,
          29.665303,
          -95.13512,
          29.719688
        ]
      },
      {
        zip: "77504",
        lat: 29.647692,
        lon: -95.190077,
        bbox: [
          -95.210595,
          29.625005,
          -95.167954,
          29.670946
        ]
      },
      {
        zip: "77505",
        lat: 29.648939,
        lon: -95.142854,
        bbox: [
          -95.175427,
          29.626693,
          -95.108234,
          29.669224
        ]
      },
      {
        zip: "77506",
        lat: 29.717848,
        lon: -95.190191,
        bbox: [
          -95.22821,
          29.690563,
          -95.146064,
          29.746995
        ]
      },
      {
        zip: "77507",
        lat: 29.623326,
        lon: -95.065816,
        bbox: [
          -95.122179,
          29.590489,
          -94.996627,
          29.651807
        ]
      },
      {
        zip: "77520",
        lat: 29.739744,
        lon: -94.999066,
        bbox: [
          -95.082685,
          29.673754,
          -94.909715,
          29.792727
        ]
      },
      {
        zip: "77530",
        lat: 29.789445,
        lon: -95.111565,
        bbox: [
          -95.161221,
          29.755652,
          -95.056668,
          29.824542
        ]
      },
      {
        zip: "77532",
        lat: 29.931744,
        lon: -95.055997,
        bbox: [
          -95.149827,
          29.841732,
          -94.968144,
          30.038172
        ]
      },
      {
        zip: "77536",
        lat: 29.690215,
        lon: -95.118911,
        bbox: [
          -95.153372,
          29.663732,
          -95.088403,
          29.720813
        ]
      },
      {
        zip: "77545",
        lat: 29.537327,
        lon: -95.472382,
        bbox: [
          -95.516053,
          29.507687,
          -95.431534,
          29.581694
        ]
      },
      {
        zip: "77546",
        lat: 29.513164,
        lon: -95.193543,
        bbox: [
          -95.239341,
          29.453997,
          -95.141824,
          29.572993
        ]
      },
      {
        zip: "77547",
        lat: 29.740164,
        lon: -95.238369,
        bbox: [
          -95.254304,
          29.719087,
          -95.212983,
          29.759697
        ]
      },
      {
        zip: "77571",
        lat: 29.692812,
        lon: -95.059156,
        bbox: [
          -95.14838,
          29.610385,
          -94.978845,
          29.764138
        ]
      },
      {
        zip: "77581",
        lat: 29.562413,
        lon: -95.279814,
        bbox: [
          -95.351952,
          29.50258,
          -95.214553,
          29.599116
        ]
      },
      {
        zip: "77584",
        lat: 29.545776,
        lon: -95.350121,
        bbox: [
          -95.444461,
          29.496941,
          -95.261697,
          29.588377
        ]
      },
      {
        zip: "77586",
        lat: 29.582654,
        lon: -95.034054,
        bbox: [
          -95.091063,
          29.547449,
          -94.982683,
          29.617871
        ]
      },
      {
        zip: "77587",
        lat: 29.661173,
        lon: -95.228639,
        bbox: [
          -95.251439,
          29.65089,
          -95.207833,
          29.670376
        ]
      },
      {
        zip: "77598",
        lat: 29.537643,
        lon: -95.137041,
        bbox: [
          -95.18413,
          29.498471,
          -95.093624,
          29.596412
        ]
      }
    ]
  },
  {
    id: "tx-bexar-comal",
    name: "San Antonio",
    market: "San Antonio",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -98.871134,
      29.04055,
      -97.934689,
      30.111879
    ],
    territories: [
      {
        id: "tx-bexar-comal--san-antonio",
        name: "San Antonio",
        zips: [
          "78015",
          "78023",
          "78056",
          "78073",
          "78109",
          "78112",
          "78152",
          "78154",
          "78201",
          "78202",
          "78203",
          "78204",
          "78205",
          "78207",
          "78208",
          "78209",
          "78210",
          "78211",
          "78212",
          "78213",
          "78214",
          "78215",
          "78216",
          "78217",
          "78218",
          "78219",
          "78220",
          "78221",
          "78222",
          "78223",
          "78224",
          "78225",
          "78226",
          "78227",
          "78228",
          "78229",
          "78230",
          "78231",
          "78232",
          "78233",
          "78234",
          "78235",
          "78236",
          "78237",
          "78238",
          "78239",
          "78240",
          "78242",
          "78243",
          "78244",
          "78245",
          "78247",
          "78248",
          "78249",
          "78250",
          "78251",
          "78252",
          "78253",
          "78254",
          "78255",
          "78256",
          "78257",
          "78258",
          "78259",
          "78260",
          "78261",
          "78263",
          "78264",
          "78266"
        ],
        bbox: [
          -98.860709,
          29.140076,
          -98.175449,
          29.774853
        ]
      },
      {
        id: "tx-bexar-comal--new-braunfels",
        name: "New Braunfels",
        zips: [
          "78124",
          "78130",
          "78132"
        ],
        bbox: [
          -98.265747,
          29.617787,
          -98.010066,
          29.788811
        ]
      }
    ],
    zipPoints: [
      {
        zip: "78015",
        lat: 29.743864,
        lon: -98.6478,
        bbox: [
          -98.70725,
          29.676481,
          -98.606793,
          29.790495
        ]
      },
      {
        zip: "78023",
        lat: 29.615497,
        lon: -98.754414,
        bbox: [
          -98.881983,
          29.531689,
          -98.643901,
          29.713495
        ]
      },
      {
        zip: "78056",
        lat: 29.53895,
        lon: -98.941844,
        bbox: [
          -99.0854,
          29.441861,
          -98.805578,
          29.628372
        ]
      },
      {
        zip: "78073",
        lat: 29.245649,
        lon: -98.621292,
        bbox: [
          -98.703949,
          29.151706,
          -98.560601,
          29.339108
        ]
      },
      {
        zip: "78109",
        lat: 29.479758,
        lon: -98.292987,
        bbox: [
          -98.360756,
          29.431754,
          -98.194424,
          29.538637
        ]
      },
      {
        zip: "78112",
        lat: 29.21352,
        lon: -98.372668,
        bbox: [
          -98.431298,
          29.114435,
          -98.28702,
          29.29663
        ]
      },
      {
        zip: "78124",
        lat: 29.558484,
        lon: -98.151735,
        bbox: [
          -98.210835,
          29.439391,
          -98.078645,
          29.66076
        ]
      },
      {
        zip: "78130",
        lat: 29.69226,
        lon: -98.068778,
        bbox: [
          -98.162662,
          29.587451,
          -97.985638,
          29.808884
        ]
      },
      {
        zip: "78132",
        lat: 29.762948,
        lon: -98.190054,
        bbox: [
          -98.349253,
          29.616318,
          -98.017565,
          29.928291
        ]
      },
      {
        zip: "78152",
        lat: 29.430518,
        lon: -98.201751,
        bbox: [
          -98.270218,
          29.366982,
          -98.138033,
          29.485938
        ]
      },
      {
        zip: "78154",
        lat: 29.547719,
        lon: -98.265738,
        bbox: [
          -98.341751,
          29.468045,
          -98.186312,
          29.633356
        ]
      },
      {
        zip: "78201",
        lat: 29.468975,
        lon: -98.52856,
        bbox: [
          -98.566638,
          29.4409,
          -98.503847,
          29.500823
        ]
      },
      {
        zip: "78202",
        lat: 29.428224,
        lon: -98.460787,
        bbox: [
          -98.481736,
          29.419429,
          -98.442597,
          29.436629
        ]
      },
      {
        zip: "78203",
        lat: 29.415125,
        lon: -98.459335,
        bbox: [
          -98.476233,
          29.406941,
          -98.443068,
          29.42115
        ]
      },
      {
        zip: "78204",
        lat: 29.403246,
        lon: -98.503665,
        bbox: [
          -98.531057,
          29.387316,
          -98.486124,
          29.424124
        ]
      },
      {
        zip: "78205",
        lat: 29.423617,
        lon: -98.486392,
        bbox: [
          -98.498038,
          29.412011,
          -98.470238,
          29.436469
        ]
      },
      {
        zip: "78207",
        lat: 29.422251,
        lon: -98.525426,
        bbox: [
          -98.549002,
          29.396979,
          -98.496094,
          29.445622
        ]
      },
      {
        zip: "78208",
        lat: 29.439875,
        lon: -98.458106,
        bbox: [
          -98.47572,
          29.435029,
          -98.441133,
          29.447275
        ]
      },
      {
        zip: "78209",
        lat: 29.489014,
        lon: -98.456741,
        bbox: [
          -98.484138,
          29.450772,
          -98.426508,
          29.519708
        ]
      },
      {
        zip: "78210",
        lat: 29.395974,
        lon: -98.464366,
        bbox: [
          -98.498882,
          29.374093,
          -98.422923,
          29.417751
        ]
      },
      {
        zip: "78211",
        lat: 29.346432,
        lon: -98.563273,
        bbox: [
          -98.614378,
          29.315675,
          -98.513163,
          29.384803
        ]
      },
      {
        zip: "78212",
        lat: 29.46453,
        lon: -98.4922,
        bbox: [
          -98.511061,
          29.430842,
          -98.466557,
          29.493808
        ]
      },
      {
        zip: "78213",
        lat: 29.517431,
        lon: -98.523595,
        bbox: [
          -98.548963,
          29.484857,
          -98.504987,
          29.559847
        ]
      },
      {
        zip: "78214",
        lat: 29.349384,
        lon: -98.479633,
        bbox: [
          -98.516836,
          29.302804,
          -98.441393,
          29.388843
        ]
      },
      {
        zip: "78215",
        lat: 29.440446,
        lon: -98.480293,
        bbox: [
          -98.493598,
          29.427162,
          -98.469532,
          29.456154
        ]
      },
      {
        zip: "78216",
        lat: 29.536392,
        lon: -98.489975,
        bbox: [
          -98.524882,
          29.48935,
          -98.442173,
          29.58258
        ]
      },
      {
        zip: "78217",
        lat: 29.540768,
        lon: -98.420991,
        bbox: [
          -98.467966,
          29.513088,
          -98.384814,
          29.584747
        ]
      },
      {
        zip: "78218",
        lat: 29.493557,
        lon: -98.39949,
        bbox: [
          -98.435478,
          29.458458,
          -98.356054,
          29.52349
        ]
      },
      {
        zip: "78219",
        lat: 29.441372,
        lon: -98.384594,
        bbox: [
          -98.443091,
          29.418345,
          -98.317137,
          29.479232
        ]
      },
      {
        zip: "78220",
        lat: 29.413094,
        lon: -98.401531,
        bbox: [
          -98.446567,
          29.398241,
          -98.336051,
          29.428451
        ]
      },
      {
        zip: "78221",
        lat: 29.281001,
        lon: -98.475297,
        bbox: [
          -98.532961,
          29.213191,
          -98.405394,
          29.370415
        ]
      },
      {
        zip: "78222",
        lat: 29.367891,
        lon: -98.383345,
        bbox: [
          -98.429397,
          29.306554,
          -98.337615,
          29.422347
        ]
      },
      {
        zip: "78223",
        lat: 29.311005,
        lon: -98.386736,
        bbox: [
          -98.480015,
          29.235921,
          -98.244088,
          29.38754
        ]
      },
      {
        zip: "78224",
        lat: 29.308314,
        lon: -98.537537,
        bbox: [
          -98.57503,
          29.263835,
          -98.491365,
          29.361633
        ]
      },
      {
        zip: "78225",
        lat: 29.387967,
        lon: -98.525846,
        bbox: [
          -98.543763,
          29.378813,
          -98.511286,
          29.397954
        ]
      },
      {
        zip: "78226",
        lat: 29.384395,
        lon: -98.568856,
        bbox: [
          -98.602836,
          29.355349,
          -98.531057,
          29.407439
        ]
      },
      {
        zip: "78227",
        lat: 29.396511,
        lon: -98.640241,
        bbox: [
          -98.690154,
          29.346252,
          -98.58629,
          29.437688
        ]
      },
      {
        zip: "78228",
        lat: 29.460749,
        lon: -98.572022,
        bbox: [
          -98.607556,
          29.434603,
          -98.539075,
          29.489281
        ]
      },
      {
        zip: "78229",
        lat: 29.505579,
        lon: -98.572577,
        bbox: [
          -98.596128,
          29.482473,
          -98.548963,
          29.531069
        ]
      },
      {
        zip: "78230",
        lat: 29.54548,
        lon: -98.555706,
        bbox: [
          -98.593533,
          29.500823,
          -98.527557,
          29.579721
        ]
      },
      {
        zip: "78231",
        lat: 29.579779,
        lon: -98.545053,
        bbox: [
          -98.570337,
          29.541364,
          -98.514853,
          29.601736
        ]
      },
      {
        zip: "78232",
        lat: 29.587879,
        lon: -98.47501,
        bbox: [
          -98.517797,
          29.555513,
          -98.435375,
          29.614926
        ]
      },
      {
        zip: "78233",
        lat: 29.554829,
        lon: -98.36327,
        bbox: [
          -98.411052,
          29.52253,
          -98.318913,
          29.591735
        ]
      },
      {
        zip: "78234",
        lat: 29.461081,
        lon: -98.437131,
        bbox: [
          -98.473862,
          29.439831,
          -98.409005,
          29.484866
        ]
      },
      {
        zip: "78235",
        lat: 29.342433,
        lon: -98.439335,
        bbox: [
          -98.456705,
          29.332869,
          -98.421343,
          29.35185
        ]
      },
      {
        zip: "78236",
        lat: 29.385897,
        lon: -98.622521,
        bbox: [
          -98.664213,
          29.36639,
          -98.59412,
          29.405994
        ]
      },
      {
        zip: "78237",
        lat: 29.420782,
        lon: -98.568335,
        bbox: [
          -98.59962,
          29.398058,
          -98.544089,
          29.44178
        ]
      },
      {
        zip: "78238",
        lat: 29.470818,
        lon: -98.619241,
        bbox: [
          -98.645489,
          29.43206,
          -98.587672,
          29.515177
        ]
      },
      {
        zip: "78239",
        lat: 29.516678,
        lon: -98.362527,
        bbox: [
          -98.397901,
          29.491437,
          -98.327421,
          29.541156
        ]
      },
      {
        zip: "78240",
        lat: 29.524416,
        lon: -98.608097,
        bbox: [
          -98.6521,
          29.486052,
          -98.562251,
          29.549924
        ]
      },
      {
        zip: "78242",
        lat: 29.350653,
        lon: -98.607496,
        bbox: [
          -98.636768,
          29.320197,
          -98.57054,
          29.377045
        ]
      },
      {
        zip: "78243",
        lat: 29.372141,
        lon: -98.593553,
        bbox: [
          -98.603292,
          29.364109,
          -98.579006,
          29.384752
        ]
      },
      {
        zip: "78244",
        lat: 29.47701,
        lon: -98.350825,
        bbox: [
          -98.381217,
          29.443085,
          -98.322146,
          29.512058
        ]
      },
      {
        zip: "78245",
        lat: 29.401031,
        lon: -98.73557,
        bbox: [
          -98.805002,
          29.329241,
          -98.638607,
          29.449519
        ]
      },
      {
        zip: "78247",
        lat: 29.580067,
        lon: -98.411934,
        bbox: [
          -98.472386,
          29.539278,
          -98.339617,
          29.614261
        ]
      },
      {
        zip: "78248",
        lat: 29.5902,
        lon: -98.525503,
        bbox: [
          -98.546606,
          29.563857,
          -98.508046,
          29.608762
        ]
      },
      {
        zip: "78249",
        lat: 29.567531,
        lon: -98.613991,
        bbox: [
          -98.670057,
          29.541472,
          -98.562423,
          29.597347
        ]
      },
      {
        zip: "78250",
        lat: 29.503427,
        lon: -98.666625,
        bbox: [
          -98.704889,
          29.477039,
          -98.632285,
          29.550401
        ]
      },
      {
        zip: "78251",
        lat: 29.462907,
        lon: -98.677653,
        bbox: [
          -98.719485,
          29.434998,
          -98.628472,
          29.495019
        ]
      },
      {
        zip: "78252",
        lat: 29.341652,
        lon: -98.696815,
        bbox: [
          -98.78018,
          29.286145,
          -98.619455,
          29.384988
        ]
      },
      {
        zip: "78253",
        lat: 29.469002,
        lon: -98.788888,
        bbox: [
          -98.88641,
          29.417597,
          -98.70427,
          29.528496
        ]
      },
      {
        zip: "78254",
        lat: 29.530099,
        lon: -98.728036,
        bbox: [
          -98.805799,
          29.494102,
          -98.637311,
          29.577969
        ]
      },
      {
        zip: "78255",
        lat: 29.648151,
        lon: -98.664058,
        bbox: [
          -98.716246,
          29.577562,
          -98.62764,
          29.693434
        ]
      },
      {
        zip: "78256",
        lat: 29.622749,
        lon: -98.626245,
        bbox: [
          -98.661284,
          29.58724,
          -98.598592,
          29.664197
        ]
      },
      {
        zip: "78257",
        lat: 29.643708,
        lon: -98.57714,
        bbox: [
          -98.657163,
          29.590911,
          -98.518202,
          29.707034
        ]
      },
      {
        zip: "78258",
        lat: 29.635741,
        lon: -98.492834,
        bbox: [
          -98.559742,
          29.602174,
          -98.443598,
          29.693578
        ]
      },
      {
        zip: "78259",
        lat: 29.625107,
        lon: -98.420332,
        bbox: [
          -98.468491,
          29.600077,
          -98.366232,
          29.662713
        ]
      },
      {
        zip: "78260",
        lat: 29.697382,
        lon: -98.492125,
        bbox: [
          -98.551179,
          29.634253,
          -98.442542,
          29.742856
        ]
      },
      {
        zip: "78261",
        lat: 29.691908,
        lon: -98.400681,
        bbox: [
          -98.452064,
          29.639853,
          -98.338006,
          29.749
        ]
      },
      {
        zip: "78263",
        lat: 29.350797,
        lon: -98.31217,
        bbox: [
          -98.360839,
          29.275114,
          -98.253657,
          29.444386
        ]
      },
      {
        zip: "78264",
        lat: 29.198674,
        lon: -98.505297,
        bbox: [
          -98.617234,
          29.103355,
          -98.404343,
          29.282126
        ]
      },
      {
        zip: "78266",
        lat: 29.656097,
        lon: -98.329515,
        bbox: [
          -98.397864,
          29.581218,
          -98.254819,
          29.728025
        ]
      }
    ]
  },
  {
    id: "fl-miami-dade-county",
    name: "Miami-Dade County",
    market: "Miami",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -80.938465,
      25.070059,
      -79.997925,
      26.046795
    ],
    territories: [
      {
        id: "fl-miami-dade-county--miami",
        name: "Miami",
        zips: [
          "33101",
          "33125",
          "33127",
          "33128",
          "33129",
          "33130",
          "33131",
          "33134",
          "33135",
          "33136",
          "33138",
          "33142",
          "33144",
          "33145",
          "33147",
          "33149",
          "33150"
        ],
        bbox: [
          -80.333522,
          25.697302,
          -80.117265,
          25.867526
        ]
      },
      {
        id: "fl-miami-dade-county--miami-beach",
        name: "Miami Beach",
        zips: [
          "33109",
          "33132",
          "33137",
          "33139",
          "33140",
          "33141"
        ],
        bbox: [
          -80.173074,
          25.750025,
          -80.11472,
          25.881702
        ]
      },
      {
        id: "fl-miami-dade-county--coral-gables",
        name: "Coral Gables",
        zips: [
          "33133",
          "33143",
          "33146",
          "33155",
          "33156",
          "33157",
          "33158"
        ],
        bbox: [
          -80.309754,
          25.597039,
          -80.187172,
          25.784802
        ]
      },
      {
        id: "fl-miami-dade-county--hialeah",
        name: "Hialeah",
        zips: [
          "33010",
          "33012",
          "33013",
          "33014",
          "33016",
          "33018",
          "33054",
          "33166"
        ],
        bbox: [
          -80.383396,
          25.796202,
          -80.243321,
          25.937676
        ]
      },
      {
        id: "fl-miami-dade-county--homestead",
        name: "Homestead",
        zips: [
          "33030",
          "33033",
          "33034",
          "33035"
        ],
        bbox: [
          -80.516261,
          25.435831,
          -80.395419,
          25.504304
        ]
      },
      {
        id: "fl-miami-dade-county--doral",
        name: "Doral",
        zips: [
          "33122",
          "33126",
          "33172",
          "33178"
        ],
        bbox: [
          -80.392553,
          25.776726,
          -80.315546,
          25.861072
        ]
      },
      {
        id: "fl-miami-dade-county--aventura",
        name: "Aventura",
        zips: [
          "33009",
          "33160",
          "33180"
        ],
        bbox: [
          -80.153799,
          25.927712,
          -80.120107,
          25.978613
        ]
      },
      {
        id: "fl-miami-dade-county--north-miami",
        name: "North Miami",
        zips: [
          "33154",
          "33161",
          "33162",
          "33167",
          "33168",
          "33169",
          "33181"
        ],
        bbox: [
          -80.235679,
          25.877077,
          -80.117713,
          25.934148
        ]
      }
    ],
    zipPoints: [
      {
        zip: "33009",
        lat: 25.985146,
        lon: -80.145593,
        bbox: [
          -80.175339,
          25.973569,
          -80.112705,
          25.999216
        ]
      },
      {
        zip: "33010",
        lat: 25.833099,
        lon: -80.279014,
        bbox: [
          -80.322573,
          25.808468,
          -80.258642,
          25.854168
        ]
      },
      {
        zip: "33012",
        lat: 25.865837,
        lon: -80.302465,
        bbox: [
          -80.323404,
          25.846177,
          -80.278557,
          25.884415
        ]
      },
      {
        zip: "33013",
        lat: 25.862076,
        lon: -80.270308,
        bbox: [
          -80.283551,
          25.837873,
          -80.259052,
          25.88206
        ]
      },
      {
        zip: "33014",
        lat: 25.903321,
        lon: -80.301742,
        bbox: [
          -80.325161,
          25.880279,
          -80.260375,
          25.925367
        ]
      },
      {
        zip: "33016",
        lat: 25.893616,
        lon: -80.331855,
        bbox: [
          -80.341766,
          25.853659,
          -80.322553,
          25.928079
        ]
      },
      {
        zip: "33018",
        lat: 25.919988,
        lon: -80.392748,
        bbox: [
          -80.453859,
          25.867059,
          -80.338952,
          25.957171
        ]
      },
      {
        zip: "33030",
        lat: 25.484812,
        lon: -80.50855,
        bbox: [
          -80.562668,
          25.462105,
          -80.456756,
          25.507279
        ]
      },
      {
        zip: "33033",
        lat: 25.478624,
        lon: -80.405793,
        bbox: [
          -80.465138,
          25.44799,
          -80.333832,
          25.518291
        ]
      },
      {
        zip: "33034",
        lat: 25.418636,
        lon: -80.862438,
        bbox: [
          -81.293787,
          25.131571,
          -80.433478,
          25.804217
        ]
      },
      {
        zip: "33035",
        lat: 25.421594,
        lon: -80.403638,
        bbox: [
          -80.460799,
          25.381804,
          -80.316936,
          25.462708
        ]
      },
      {
        zip: "33054",
        lat: 25.907757,
        lon: -80.257542,
        bbox: [
          -80.292645,
          25.883121,
          -80.218443,
          25.926885
        ]
      },
      {
        zip: "33101",
        lat: 25.779764,
        lon: -80.198763,
        bbox: [
          -80.199653,
          25.778783,
          -80.197881,
          25.780718
        ]
      },
      {
        zip: "33109",
        lat: 25.76032,
        lon: -80.135708,
        bbox: [
          -80.154968,
          25.747677,
          -80.123667,
          25.771992
        ]
      },
      {
        zip: "33122",
        lat: 25.805262,
        lon: -80.317049,
        bbox: [
          -80.33739,
          25.784154,
          -80.300431,
          25.839091
        ]
      },
      {
        zip: "33125",
        lat: 25.783938,
        lon: -80.237344,
        bbox: [
          -80.264482,
          25.771834,
          -80.214562,
          25.79493
        ]
      },
      {
        zip: "33126",
        lat: 25.780633,
        lon: -80.30055,
        bbox: [
          -80.336875,
          25.769605,
          -80.255508,
          25.797103
        ]
      },
      {
        zip: "33127",
        lat: 25.81306,
        lon: -80.205525,
        bbox: [
          -80.217191,
          25.793216,
          -80.192804,
          25.832525
        ]
      },
      {
        zip: "33128",
        lat: 25.776623,
        lon: -80.204113,
        bbox: [
          -80.215492,
          25.773039,
          -80.192016,
          25.780306
        ]
      },
      {
        zip: "33129",
        lat: 25.752771,
        lon: -80.200558,
        bbox: [
          -80.21981,
          25.738303,
          -80.178375,
          25.76377
        ]
      },
      {
        zip: "33130",
        lat: 25.768089,
        lon: -80.202879,
        bbox: [
          -80.215253,
          25.758009,
          -80.191719,
          25.775108
        ]
      },
      {
        zip: "33131",
        lat: 25.764123,
        lon: -80.18456,
        bbox: [
          -80.193623,
          25.751303,
          -80.173469,
          25.780322
        ]
      },
      {
        zip: "33132",
        lat: 25.777196,
        lon: -80.173938,
        bbox: [
          -80.194813,
          25.764277,
          -80.13908,
          25.797149
        ]
      },
      {
        zip: "33133",
        lat: 25.730801,
        lon: -80.233514,
        bbox: [
          -80.261723,
          25.70203,
          -80.178914,
          25.749361
        ]
      },
      {
        zip: "33134",
        lat: 25.753431,
        lon: -80.271204,
        bbox: [
          -80.288131,
          25.734039,
          -80.254014,
          25.774641
        ]
      },
      {
        zip: "33135",
        lat: 25.766611,
        lon: -80.235036,
        bbox: [
          -80.255457,
          25.757378,
          -80.214284,
          25.774514
        ]
      },
      {
        zip: "33136",
        lat: 25.786992,
        lon: -80.204395,
        bbox: [
          -80.21717,
          25.778289,
          -80.192123,
          25.795623
        ]
      },
      {
        zip: "33137",
        lat: 25.815383,
        lon: -80.177972,
        bbox: [
          -80.196468,
          25.794815,
          -80.159397,
          25.833383
        ]
      },
      {
        zip: "33138",
        lat: 25.8539,
        lon: -80.178438,
        bbox: [
          -80.197913,
          25.832377,
          -80.154928,
          25.874729
        ]
      },
      {
        zip: "33139",
        lat: 25.785114,
        lon: -80.149055,
        bbox: [
          -80.189107,
          25.76416,
          -80.121655,
          25.804121
        ]
      },
      {
        zip: "33140",
        lat: 25.816527,
        lon: -80.135561,
        bbox: [
          -80.163865,
          25.794753,
          -80.110192,
          25.846439
        ]
      },
      {
        zip: "33141",
        lat: 25.851092,
        lon: -80.138548,
        bbox: [
          -80.163468,
          25.825313,
          -80.110807,
          25.872644
        ]
      },
      {
        zip: "33142",
        lat: 25.806654,
        lon: -80.255154,
        bbox: [
          -80.309113,
          25.783714,
          -80.215108,
          25.831979
        ]
      },
      {
        zip: "33143",
        lat: 25.70253,
        lon: -80.297873,
        bbox: [
          -80.334871,
          25.688077,
          -80.245025,
          25.71884
        ]
      },
      {
        zip: "33144",
        lat: 25.763368,
        lon: -80.312208,
        bbox: [
          -80.336426,
          25.754949,
          -80.287497,
          25.773422
        ]
      },
      {
        zip: "33145",
        lat: 25.753247,
        lon: -80.234512,
        bbox: [
          -80.254978,
          25.744565,
          -80.211705,
          25.76191
        ]
      },
      {
        zip: "33146",
        lat: 25.720595,
        lon: -80.272737,
        bbox: [
          -80.286539,
          25.70478,
          -80.251457,
          25.73571
        ]
      },
      {
        zip: "33147",
        lat: 25.85104,
        lon: -80.238624,
        bbox: [
          -80.260293,
          25.829743,
          -80.209412,
          25.872558
        ]
      },
      {
        zip: "33149",
        lat: 25.717686,
        lon: -80.16085,
        bbox: [
          -80.185034,
          25.661011,
          -80.131367,
          25.769776
        ]
      },
      {
        zip: "33150",
        lat: 25.851876,
        lon: -80.206984,
        bbox: [
          -80.218243,
          25.828645,
          -80.195572,
          25.876542
        ]
      },
      {
        zip: "33154",
        lat: 25.88591,
        lon: -80.131362,
        bbox: [
          -80.156701,
          25.870587,
          -80.115224,
          25.921322
        ]
      },
      {
        zip: "33155",
        lat: 25.736717,
        lon: -80.31117,
        bbox: [
          -80.33592,
          25.715832,
          -80.285887,
          25.757171
        ]
      },
      {
        zip: "33156",
        lat: 25.667674,
        lon: -80.29723,
        bbox: [
          -80.335475,
          25.627212,
          -80.249353,
          25.694057
        ]
      },
      {
        zip: "33157",
        lat: 25.606696,
        lon: -80.343147,
        bbox: [
          -80.381997,
          25.576306,
          -80.287641,
          25.642427
        ]
      },
      {
        zip: "33158",
        lat: 25.637421,
        lon: -80.309428,
        bbox: [
          -80.335345,
          25.629192,
          -80.282378,
          25.645301
        ]
      },
      {
        zip: "33160",
        lat: 25.933597,
        lon: -80.13291,
        bbox: [
          -80.160568,
          25.899348,
          -80.113781,
          25.975361
        ]
      },
      {
        zip: "33161",
        lat: 25.893588,
        lon: -80.182856,
        bbox: [
          -80.202299,
          25.872314,
          -80.164216,
          25.915856
        ]
      },
      {
        zip: "33162",
        lat: 25.928431,
        lon: -80.178398,
        bbox: [
          -80.208824,
          25.912117,
          -80.15425,
          25.946071
        ]
      },
      {
        zip: "33166",
        lat: 25.825322,
        lon: -80.310471,
        bbox: [
          -80.341114,
          25.804336,
          -80.261872,
          25.867303
        ]
      },
      {
        zip: "33167",
        lat: 25.884795,
        lon: -80.236328,
        bbox: [
          -80.260508,
          25.868545,
          -80.218238,
          25.913647
        ]
      },
      {
        zip: "33168",
        lat: 25.89314,
        lon: -80.209318,
        bbox: [
          -80.223653,
          25.869239,
          -80.196356,
          25.916908
        ]
      },
      {
        zip: "33169",
        lat: 25.942999,
        lon: -80.214692,
        bbox: [
          -80.230642,
          25.905633,
          -80.193009,
          25.972905
        ]
      },
      {
        zip: "33172",
        lat: 25.786563,
        lon: -80.362266,
        bbox: [
          -80.38608,
          25.768163,
          -80.329006,
          25.811684
        ]
      },
      {
        zip: "33178",
        lat: 25.83577,
        lon: -80.421333,
        bbox: [
          -80.49842,
          25.760828,
          -80.325842,
          25.942854
        ]
      },
      {
        zip: "33180",
        lat: 25.961479,
        lon: -80.141539,
        bbox: [
          -80.160487,
          25.946171,
          -80.123307,
          25.975103
        ]
      },
      {
        zip: "33181",
        lat: 25.897181,
        lon: -80.153085,
        bbox: [
          -80.169986,
          25.874387,
          -80.130504,
          25.915645
        ]
      }
    ]
  },
  {
    id: "fl-broward-county",
    name: "Broward County",
    market: "Fort Lauderdale",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -80.950566,
      25.924846,
      -79.945995,
      26.387451
    ],
    territories: [
      {
        id: "fl-broward-county--fort-lauderdale",
        name: "Fort Lauderdale",
        zips: [
          "33301",
          "33304",
          "33305",
          "33306",
          "33311",
          "33315",
          "33316",
          "33319"
        ],
        bbox: [
          -80.212329,
          26.059189,
          -80.08728,
          26.223242
        ]
      },
      {
        id: "fl-broward-county--pompano-beach",
        name: "Pompano Beach",
        zips: [
          "33060",
          "33062",
          "33064",
          "33069",
          "33073",
          "33441"
        ],
        bbox: [
          -80.204729,
          26.198641,
          -80.072164,
          26.305002
        ]
      },
      {
        id: "fl-broward-county--davie",
        name: "Davie",
        zips: [
          "33024",
          "33026",
          "33028",
          "33314",
          "33317",
          "33323",
          "33324",
          "33325",
          "33326",
          "33328",
          "33330",
          "33331"
        ],
        bbox: [
          -80.384341,
          26.022057,
          -80.169219,
          26.130546
        ]
      },
      {
        id: "fl-broward-county--oakland-park",
        name: "Oakland Park",
        zips: [
          "33308",
          "33309",
          "33334"
        ],
        bbox: [
          -80.201922,
          26.14664,
          -80.110711,
          26.213953
        ]
      },
      {
        id: "fl-broward-county--hollywood",
        name: "Hollywood",
        zips: [
          "33004",
          "33009",
          "33019",
          "33020",
          "33021",
          "33022",
          "33023",
          "33312"
        ],
        bbox: [
          -80.260358,
          25.97781,
          -80.09078,
          26.101875
        ]
      },
      {
        id: "fl-broward-county--coral-springs",
        name: "Coral Springs",
        zips: [
          "33063",
          "33065",
          "33067",
          "33068",
          "33071",
          "33076",
          "33321"
        ],
        bbox: [
          -80.305135,
          26.222921,
          -80.194151,
          26.317596
        ]
      }
    ],
    zipPoints: [
      {
        zip: "33004",
        lat: 26.060697,
        lon: -80.133778,
        bbox: [
          -80.168623,
          26.033496,
          -80.102475,
          26.093319
        ]
      },
      {
        zip: "33009",
        lat: 25.985146,
        lon: -80.145593,
        bbox: [
          -80.175339,
          25.973569,
          -80.112705,
          25.999216
        ]
      },
      {
        zip: "33019",
        lat: 26.023939,
        lon: -80.121649,
        bbox: [
          -80.13612,
          25.986366,
          -80.106855,
          26.054873
        ]
      },
      {
        zip: "33020",
        lat: 26.019116,
        lon: -80.152538,
        bbox: [
          -80.168296,
          25.996206,
          -80.133948,
          26.048208
        ]
      },
      {
        zip: "33021",
        lat: 26.022725,
        lon: -80.187442,
        bbox: [
          -80.21458,
          25.99206,
          -80.165334,
          26.047836
        ]
      },
      {
        zip: "33022",
        lat: 26.013848,
        lon: -80.144066,
        bbox: [
          -80.145057,
          26.013372,
          -80.143075,
          26.014333
        ]
      },
      {
        zip: "33023",
        lat: 25.988108,
        lon: -80.212652,
        bbox: [
          -80.247806,
          25.971875,
          -80.172946,
          26.010318
        ]
      },
      {
        zip: "33024",
        lat: 26.025008,
        lon: -80.244752,
        bbox: [
          -80.28097,
          25.994816,
          -80.207674,
          26.046361
        ]
      },
      {
        zip: "33026",
        lat: 26.025716,
        lon: -80.296228,
        bbox: [
          -80.313068,
          26.002517,
          -80.278979,
          26.044608
        ]
      },
      {
        zip: "33028",
        lat: 26.018519,
        lon: -80.344886,
        bbox: [
          -80.377248,
          26.007731,
          -80.312016,
          26.02962
        ]
      },
      {
        zip: "33060",
        lat: 26.235118,
        lon: -80.120841,
        bbox: [
          -80.138198,
          26.205976,
          -80.100471,
          26.26078
        ]
      },
      {
        zip: "33062",
        lat: 26.245289,
        lon: -80.090223,
        bbox: [
          -80.114569,
          26.204531,
          -80.072167,
          26.30539
        ]
      },
      {
        zip: "33063",
        lat: 26.251387,
        lon: -80.210133,
        bbox: [
          -80.234244,
          26.230131,
          -80.184195,
          26.274113
        ]
      },
      {
        zip: "33064",
        lat: 26.278064,
        lon: -80.115209,
        bbox: [
          -80.152073,
          26.258791,
          -80.08029,
          26.304648
        ]
      },
      {
        zip: "33065",
        lat: 26.273175,
        lon: -80.260279,
        bbox: [
          -80.297862,
          26.256985,
          -80.213132,
          26.287382
        ]
      },
      {
        zip: "33067",
        lat: 26.306991,
        lon: -80.225698,
        bbox: [
          -80.253393,
          26.271291,
          -80.201805,
          26.334661
        ]
      },
      {
        zip: "33068",
        lat: 26.216421,
        lon: -80.215402,
        bbox: [
          -80.24434,
          26.19744,
          -80.177921,
          26.23076
        ]
      },
      {
        zip: "33069",
        lat: 26.235655,
        lon: -80.158068,
        bbox: [
          -80.195587,
          26.209003,
          -80.133298,
          26.274541
        ]
      },
      {
        zip: "33071",
        lat: 26.243959,
        lon: -80.266264,
        bbox: [
          -80.298184,
          26.229439,
          -80.233745,
          26.258644
        ]
      },
      {
        zip: "33073",
        lat: 26.298184,
        lon: -80.182687,
        bbox: [
          -80.203064,
          26.270859,
          -80.149973,
          26.32787
        ]
      },
      {
        zip: "33076",
        lat: 26.31791,
        lon: -80.27431,
        bbox: [
          -80.297813,
          26.273052,
          -80.227104,
          26.355547
        ]
      },
      {
        zip: "33301",
        lat: 26.121231,
        lon: -80.127439,
        bbox: [
          -80.14645,
          26.110556,
          -80.107817,
          26.130749
        ]
      },
      {
        zip: "33304",
        lat: 26.139422,
        lon: -80.119537,
        bbox: [
          -80.144655,
          26.119697,
          -80.095427,
          26.157545
        ]
      },
      {
        zip: "33305",
        lat: 26.153785,
        lon: -80.123194,
        bbox: [
          -80.146392,
          26.137723,
          -80.099315,
          26.167534
        ]
      },
      {
        zip: "33306",
        lat: 26.165508,
        lon: -80.114094,
        bbox: [
          -80.126107,
          26.159783,
          -80.104296,
          26.172082
        ]
      },
      {
        zip: "33308",
        lat: 26.188139,
        lon: -80.106249,
        bbox: [
          -80.12306,
          26.157331,
          -80.08875,
          26.211813
        ]
      },
      {
        zip: "33309",
        lat: 26.187942,
        lon: -80.173843,
        bbox: [
          -80.203951,
          26.164873,
          -80.138198,
          26.211928
        ]
      },
      {
        zip: "33311",
        lat: 26.144124,
        lon: -80.173204,
        bbox: [
          -80.203172,
          26.121132,
          -80.142792,
          26.168225
        ]
      },
      {
        zip: "33312",
        lat: 26.088334,
        lon: -80.181712,
        bbox: [
          -80.202911,
          26.046949,
          -80.143345,
          26.126773
        ]
      },
      {
        zip: "33314",
        lat: 26.068213,
        lon: -80.223954,
        bbox: [
          -80.252437,
          26.043003,
          -80.192663,
          26.094142
        ]
      },
      {
        zip: "33315",
        lat: 26.087005,
        lon: -80.152976,
        bbox: [
          -80.169382,
          26.06352,
          -80.135638,
          26.119241
        ]
      },
      {
        zip: "33316",
        lat: 26.101527,
        lon: -80.120717,
        bbox: [
          -80.143661,
          26.078272,
          -80.098362,
          26.138056
        ]
      },
      {
        zip: "33317",
        lat: 26.112681,
        lon: -80.226065,
        bbox: [
          -80.25238,
          26.085771,
          -80.200379,
          26.137538
        ]
      },
      {
        zip: "33319",
        lat: 26.182611,
        lon: -80.226408,
        bbox: [
          -80.252002,
          26.164831,
          -80.199585,
          26.201181
        ]
      },
      {
        zip: "33321",
        lat: 26.212109,
        lon: -80.269732,
        bbox: [
          -80.298333,
          26.193585,
          -80.236031,
          26.230031
        ]
      },
      {
        zip: "33323",
        lat: 26.149911,
        lon: -80.322206,
        bbox: [
          -80.3667,
          26.122779,
          -80.297688,
          26.187851
        ]
      },
      {
        zip: "33324",
        lat: 26.112039,
        lon: -80.274676,
        bbox: [
          -80.298039,
          26.084818,
          -80.248816,
          26.135731
        ]
      },
      {
        zip: "33325",
        lat: 26.110321,
        lon: -80.322559,
        bbox: [
          -80.360394,
          26.087514,
          -80.293576,
          26.137281
        ]
      },
      {
        zip: "33326",
        lat: 26.110313,
        lon: -80.373993,
        bbox: [
          -80.403458,
          26.087611,
          -80.346221,
          26.135528
        ]
      },
      {
        zip: "33328",
        lat: 26.066707,
        lon: -80.273014,
        bbox: [
          -80.297966,
          26.044128,
          -80.24761,
          26.090832
        ]
      },
      {
        zip: "33330",
        lat: 26.060324,
        lon: -80.323327,
        bbox: [
          -80.352964,
          26.028492,
          -80.296666,
          26.087714
        ]
      },
      {
        zip: "33331",
        lat: 26.058707,
        lon: -80.369898,
        bbox: [
          -80.395731,
          26.029346,
          -80.344287,
          26.094018
        ]
      },
      {
        zip: "33334",
        lat: 26.183216,
        lon: -80.134526,
        bbox: [
          -80.148097,
          26.159197,
          -80.121437,
          26.209003
        ]
      },
      {
        zip: "33441",
        lat: 26.31113,
        lon: -80.097396,
        bbox: [
          -80.12213,
          26.293629,
          -80.070493,
          26.327865
        ]
      }
    ]
  },
  {
    id: "fl-palm-beach-county",
    name: "Palm Beach County",
    market: "Palm Beach",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -80.958993,
      26.26874,
      -79.901366,
      27.022958
    ],
    territories: [
      {
        id: "fl-palm-beach-county--west-palm-beach",
        name: "West Palm Beach",
        zips: [
          "33401",
          "33404",
          "33405",
          "33406",
          "33407",
          "33409",
          "33411",
          "33417",
          "33460",
          "33480"
        ],
        bbox: [
          -80.228368,
          26.628867,
          -80.029139,
          26.8536
        ]
      },
      {
        id: "fl-palm-beach-county--palm-beach-gardens",
        name: "Palm Beach Gardens",
        zips: [
          "33403",
          "33408",
          "33410",
          "33412",
          "33418",
          "33458",
          "33477",
          "33478"
        ],
        bbox: [
          -80.286354,
          26.771109,
          -80.040254,
          26.907399
        ]
      },
      {
        id: "fl-palm-beach-county--boca-raton",
        name: "Boca Raton",
        zips: [
          "33431",
          "33432",
          "33433",
          "33434",
          "33441",
          "33442",
          "33486",
          "33487",
          "33496"
        ],
        bbox: [
          -80.180009,
          26.31245,
          -80.053357,
          26.43287
        ]
      },
      {
        id: "fl-palm-beach-county--delray-beach",
        name: "Delray Beach",
        zips: [
          "33444",
          "33445",
          "33483",
          "33484"
        ],
        bbox: [
          -80.136298,
          26.414875,
          -80.049186,
          26.497159
        ]
      },
      {
        id: "fl-palm-beach-county--boynton-beach",
        name: "Boynton Beach",
        zips: [
          "33426",
          "33435",
          "33436",
          "33462"
        ],
        bbox: [
          -80.120162,
          26.476594,
          -80.04409,
          26.579411
        ]
      },
      {
        id: "fl-palm-beach-county--wellington",
        name: "Wellington",
        zips: [
          "33414",
          "33449",
          "33467",
          "33470"
        ],
        bbox: [
          -80.378936,
          26.584478,
          -80.159319,
          26.701235
        ]
      }
    ],
    zipPoints: [
      {
        zip: "33401",
        lat: 26.718064,
        lon: -80.068524,
        bbox: [
          -80.091352,
          26.690206,
          -80.04632,
          26.749624
        ]
      },
      {
        zip: "33403",
        lat: 26.803177,
        lon: -80.07561,
        bbox: [
          -80.098412,
          26.791746,
          -80.04725,
          26.817664
        ]
      },
      {
        zip: "33404",
        lat: 26.78335,
        lon: -80.063112,
        bbox: [
          -80.107528,
          26.763291,
          -80.027109,
          26.814741
        ]
      },
      {
        zip: "33405",
        lat: 26.667777,
        lon: -80.058409,
        bbox: [
          -80.073564,
          26.644366,
          -80.042879,
          26.693955
        ]
      },
      {
        zip: "33406",
        lat: 26.665012,
        lon: -80.090921,
        bbox: [
          -80.112749,
          26.631705,
          -80.068764,
          26.696024
        ]
      },
      {
        zip: "33407",
        lat: 26.758404,
        lon: -80.091879,
        bbox: [
          -80.134266,
          26.724224,
          -80.046903,
          26.795378
        ]
      },
      {
        zip: "33408",
        lat: 26.842787,
        lon: -80.055054,
        bbox: [
          -80.081592,
          26.803596,
          -80.031121,
          26.893896
        ]
      },
      {
        zip: "33409",
        lat: 26.716106,
        lon: -80.096519,
        bbox: [
          -80.118934,
          26.690932,
          -80.068003,
          26.750523
        ]
      },
      {
        zip: "33410",
        lat: 26.846292,
        lon: -80.088227,
        bbox: [
          -80.114996,
          26.778703,
          -80.065032,
          26.903329
        ]
      },
      {
        zip: "33411",
        lat: 26.715174,
        lon: -80.20305,
        bbox: [
          -80.265189,
          26.650708,
          -80.134266,
          26.766176
        ]
      },
      {
        zip: "33412",
        lat: 26.805581,
        lon: -80.215498,
        bbox: [
          -80.294255,
          26.722359,
          -80.131647,
          26.902859
        ]
      },
      {
        zip: "33414",
        lat: 26.648295,
        lon: -80.24946,
        bbox: [
          -80.30826,
          26.607446,
          -80.173664,
          26.683137
        ]
      },
      {
        zip: "33417",
        lat: 26.719964,
        lon: -80.12494,
        bbox: [
          -80.147353,
          26.692127,
          -80.109321,
          26.751734
        ]
      },
      {
        zip: "33418",
        lat: 26.860761,
        lon: -80.166414,
        bbox: [
          -80.277941,
          26.779214,
          -80.103679,
          26.928373
        ]
      },
      {
        zip: "33426",
        lat: 26.533567,
        lon: -80.082956,
        bbox: [
          -80.098635,
          26.483806,
          -80.07029,
          26.572326
        ]
      },
      {
        zip: "33431",
        lat: 26.379692,
        lon: -80.10065,
        bbox: [
          -80.137844,
          26.360655,
          -80.062092,
          26.396451
        ]
      },
      {
        zip: "33432",
        lat: 26.344476,
        lon: -80.08159,
        bbox: [
          -80.099141,
          26.320755,
          -80.064279,
          26.369447
        ]
      },
      {
        zip: "33433",
        lat: 26.347076,
        lon: -80.159189,
        bbox: [
          -80.188483,
          26.327718,
          -80.128329,
          26.368862
        ]
      },
      {
        zip: "33434",
        lat: 26.381408,
        lon: -80.169131,
        bbox: [
          -80.203724,
          26.363954,
          -80.137298,
          26.39755
        ]
      },
      {
        zip: "33435",
        lat: 26.525745,
        lon: -80.061192,
        bbox: [
          -80.085162,
          26.483814,
          -80.037645,
          26.572251
        ]
      },
      {
        zip: "33436",
        lat: 26.524211,
        lon: -80.107586,
        bbox: [
          -80.131318,
          26.483685,
          -80.089691,
          26.572161
        ]
      },
      {
        zip: "33441",
        lat: 26.31113,
        lon: -80.097396,
        bbox: [
          -80.12213,
          26.293629,
          -80.070493,
          26.327865
        ]
      },
      {
        zip: "33442",
        lat: 26.31012,
        lon: -80.145029,
        bbox: [
          -80.170149,
          26.288833,
          -80.116369,
          26.327953
        ]
      },
      {
        zip: "33444",
        lat: 26.457806,
        lon: -80.080014,
        bbox: [
          -80.091099,
          26.422631,
          -80.065554,
          26.491545
        ]
      },
      {
        zip: "33445",
        lat: 26.454797,
        lon: -80.106301,
        bbox: [
          -80.122759,
          26.424344,
          -80.085162,
          26.484047
        ]
      },
      {
        zip: "33449",
        lat: 26.592718,
        lon: -80.233878,
        bbox: [
          -80.288507,
          26.557063,
          -80.204031,
          26.631927
        ]
      },
      {
        zip: "33458",
        lat: 26.934775,
        lon: -80.12906,
        bbox: [
          -80.190638,
          26.882856,
          -80.09047,
          26.992978
        ]
      },
      {
        zip: "33460",
        lat: 26.618763,
        lon: -80.055311,
        bbox: [
          -80.072164,
          26.592079,
          -80.036365,
          26.646533
        ]
      },
      {
        zip: "33462",
        lat: 26.579167,
        lon: -80.070914,
        bbox: [
          -80.114508,
          26.544876,
          -80.033071,
          26.603683
        ]
      },
      {
        zip: "33467",
        lat: 26.594701,
        lon: -80.175662,
        bbox: [
          -80.205794,
          26.556885,
          -80.144019,
          26.634219
        ]
      },
      {
        zip: "33470",
        lat: 26.783194,
        lon: -80.380608,
        bbox: [
          -80.580122,
          26.607519,
          -80.240956,
          26.927205
        ]
      },
      {
        zip: "33477",
        lat: 26.914601,
        lon: -80.077971,
        bbox: [
          -80.095367,
          26.882486,
          -80.052488,
          26.94739
        ]
      },
      {
        zip: "33478",
        lat: 26.937769,
        lon: -80.263062,
        bbox: [
          -80.385096,
          26.893717,
          -80.150929,
          26.999292
        ]
      },
      {
        zip: "33480",
        lat: 26.6913,
        lon: -80.038209,
        bbox: [
          -80.049576,
          26.583994,
          -80.027909,
          26.773113
        ]
      },
      {
        zip: "33483",
        lat: 26.462682,
        lon: -80.061425,
        bbox: [
          -80.07634,
          26.42055,
          -80.046587,
          26.507476
        ]
      },
      {
        zip: "33484",
        lat: 26.454311,
        lon: -80.134344,
        bbox: [
          -80.147159,
          26.42412,
          -80.122054,
          26.484036
        ]
      },
      {
        zip: "33486",
        lat: 26.347267,
        lon: -80.114444,
        bbox: [
          -80.137519,
          26.324692,
          -80.095576,
          26.368283
        ]
      },
      {
        zip: "33487",
        lat: 26.409854,
        lon: -80.089425,
        bbox: [
          -80.122054,
          26.390888,
          -80.058064,
          26.432139
        ]
      },
      {
        zip: "33496",
        lat: 26.408872,
        lon: -80.161391,
        bbox: [
          -80.203988,
          26.393983,
          -80.110205,
          26.424344
        ]
      }
    ]
  },
  {
    id: "fl-tampa-bay",
    name: "Tampa Bay",
    market: "Tampa / St. Petersburg",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -83.099812,
      27.454903,
      -81.976763,
      28.554684
    ],
    territories: [
      {
        id: "fl-tampa-bay--tampa",
        name: "Tampa",
        zips: [
          "33602",
          "33603",
          "33604",
          "33605",
          "33606",
          "33607",
          "33609",
          "33610",
          "33611",
          "33612",
          "33613",
          "33614",
          "33615",
          "33616",
          "33617",
          "33618",
          "33620",
          "33621",
          "33629",
          "33634",
          "33635",
          "33637",
          "34677"
        ],
        bbox: [
          -82.680156,
          27.783945,
          -82.222285,
          28.200147
        ]
      },
      {
        id: "fl-tampa-bay--brandon",
        name: "Brandon",
        zips: [
          "33510",
          "33511",
          "33527",
          "33578",
          "33584",
          "33594",
          "33596",
          "33619"
        ],
        bbox: [
          -82.36977,
          27.886046,
          -82.23453,
          27.995429
        ]
      },
      {
        id: "fl-tampa-bay--plant-city",
        name: "Plant City",
        zips: [
          "33563",
          "33565",
          "33566",
          "33567",
          "33810",
          "33811",
          "33815"
        ],
        bbox: [
          -82.197604,
          27.945108,
          -82.044986,
          28.102003
        ]
      },
      {
        id: "fl-tampa-bay--st-petersburg",
        name: "St. Petersburg",
        zips: [
          "33701",
          "33702",
          "33703",
          "33704",
          "33705",
          "33706",
          "33707",
          "33708",
          "33709",
          "33710",
          "33711",
          "33712",
          "33713",
          "33714",
          "33715",
          "33716",
          "33782"
        ],
        bbox: [
          -82.788395,
          27.622715,
          -82.544515,
          27.942866
        ]
      },
      {
        id: "fl-tampa-bay--clearwater",
        name: "Clearwater",
        zips: [
          "33755",
          "33759",
          "33761",
          "33763",
          "33765",
          "33767",
          "33786",
          "34695",
          "34698"
        ],
        bbox: [
          -82.858453,
          27.925927,
          -82.666818,
          28.059148
        ]
      },
      {
        id: "fl-tampa-bay--largo",
        name: "Largo",
        zips: [
          "33756",
          "33760",
          "33762",
          "33764",
          "33770",
          "33771",
          "33773",
          "33774",
          "33778",
          "33785"
        ],
        bbox: [
          -82.857701,
          27.869695,
          -82.68103,
          27.948778
        ]
      },
      {
        id: "fl-tampa-bay--port-richey",
        name: "Port Richey",
        zips: [
          "34652",
          "34653",
          "34668"
        ],
        bbox: [
          -82.747718,
          28.260039,
          -82.699863,
          28.291322
        ]
      },
      {
        id: "fl-tampa-bay--zephyrhills",
        name: "Zephyrhills",
        zips: [
          "33525",
          "33540",
          "33541",
          "33542"
        ],
        bbox: [
          -82.235895,
          28.189727,
          -82.137977,
          28.295538
        ]
      },
      {
        id: "fl-tampa-bay--wesley-chapel",
        name: "Wesley Chapel",
        zips: [
          "33543",
          "33544",
          "33545",
          "33559",
          "33592",
          "33647",
          "34639"
        ],
        bbox: [
          -82.416104,
          28.162394,
          -82.233275,
          28.289722
        ]
      }
    ],
    zipPoints: [
      {
        zip: "33510",
        lat: 27.955641,
        lon: -82.299856,
        bbox: [
          -82.328083,
          27.937666,
          -82.261096,
          27.979421
        ]
      },
      {
        zip: "33511",
        lat: 27.909875,
        lon: -82.294029,
        bbox: [
          -82.34798,
          27.857227,
          -82.256797,
          27.95226
        ]
      },
      {
        zip: "33525",
        lat: 28.335032,
        lon: -82.183785,
        bbox: [
          -82.386812,
          28.258928,
          -82.055491,
          28.42013
        ]
      },
      {
        zip: "33527",
        lat: 27.975693,
        lon: -82.213774,
        bbox: [
          -82.265185,
          27.880207,
          -82.170441,
          28.053602
        ]
      },
      {
        zip: "33540",
        lat: 28.2193,
        lon: -82.148669,
        bbox: [
          -82.21217,
          28.148052,
          -82.105285,
          28.293813
        ]
      },
      {
        zip: "33541",
        lat: 28.23022,
        lon: -82.220723,
        bbox: [
          -82.259962,
          28.171424,
          -82.179937,
          28.28879
        ]
      },
      {
        zip: "33542",
        lat: 28.235589,
        lon: -82.177033,
        bbox: [
          -82.213256,
          28.204632,
          -82.14473,
          28.260841
        ]
      },
      {
        zip: "33543",
        lat: 28.202748,
        lon: -82.305045,
        bbox: [
          -82.354189,
          28.171243,
          -82.245884,
          28.245037
        ]
      },
      {
        zip: "33544",
        lat: 28.25133,
        lon: -82.370371,
        bbox: [
          -82.413848,
          28.171044,
          -82.324692,
          28.307464
        ]
      },
      {
        zip: "33545",
        lat: 28.265777,
        lon: -82.288306,
        bbox: [
          -82.354554,
          28.218736,
          -82.244889,
          28.325756
        ]
      },
      {
        zip: "33559",
        lat: 28.157911,
        lon: -82.410061,
        bbox: [
          -82.438775,
          28.079805,
          -82.369857,
          28.229404
        ]
      },
      {
        zip: "33563",
        lat: 28.016976,
        lon: -82.125467,
        bbox: [
          -82.187079,
          27.984043,
          -82.072254,
          28.04769
        ]
      },
      {
        zip: "33565",
        lat: 28.088591,
        lon: -82.15595,
        bbox: [
          -82.249216,
          28.027205,
          -82.055928,
          28.171665
        ]
      },
      {
        zip: "33566",
        lat: 27.992435,
        lon: -82.117218,
        bbox: [
          -82.205639,
          27.95569,
          -82.055511,
          28.037105
        ]
      },
      {
        zip: "33567",
        lat: 27.9216,
        lon: -82.121729,
        bbox: [
          -82.187885,
          27.862657,
          -82.055256,
          27.967382
        ]
      },
      {
        zip: "33578",
        lat: 27.861864,
        lon: -82.348284,
        bbox: [
          -82.405458,
          27.773626,
          -82.300277,
          27.923066
        ]
      },
      {
        zip: "33584",
        lat: 28.006376,
        lon: -82.28955,
        bbox: [
          -82.343875,
          27.959654,
          -82.244341,
          28.042531
        ]
      },
      {
        zip: "33592",
        lat: 28.100812,
        lon: -82.287046,
        bbox: [
          -82.366616,
          28.02525,
          -82.188193,
          28.171735
        ]
      },
      {
        zip: "33594",
        lat: 27.940797,
        lon: -82.24209,
        bbox: [
          -82.269396,
          27.908274,
          -82.219487,
          27.974301
        ]
      },
      {
        zip: "33596",
        lat: 27.887648,
        lon: -82.235865,
        bbox: [
          -82.269304,
          27.857275,
          -82.188926,
          27.918046
        ]
      },
      {
        zip: "33602",
        lat: 27.953668,
        lon: -82.4567,
        bbox: [
          -82.481592,
          27.923604,
          -82.44243,
          27.975119
        ]
      },
      {
        zip: "33603",
        lat: 27.985254,
        lon: -82.464606,
        bbox: [
          -82.486759,
          27.969928,
          -82.442933,
          28.001443
        ]
      },
      {
        zip: "33604",
        lat: 28.016877,
        lon: -82.455207,
        bbox: [
          -82.4863,
          27.996058,
          -82.397601,
          28.033069
        ]
      },
      {
        zip: "33605",
        lat: 27.950866,
        lon: -82.429268,
        bbox: [
          -82.451269,
          27.902406,
          -82.40163,
          27.981193
        ]
      },
      {
        zip: "33606",
        lat: 27.931201,
        lon: -82.464711,
        bbox: [
          -82.485079,
          27.906444,
          -82.443539,
          27.955558
        ]
      },
      {
        zip: "33607",
        lat: 27.966576,
        lon: -82.516078,
        bbox: [
          -82.57569,
          27.948626,
          -82.464181,
          27.996216
        ]
      },
      {
        zip: "33609",
        lat: 27.942895,
        lon: -82.514624,
        bbox: [
          -82.566109,
          27.932988,
          -82.482982,
          27.952835
        ]
      },
      {
        zip: "33610",
        lat: 27.997206,
        lon: -82.380129,
        bbox: [
          -82.443197,
          27.972575,
          -82.31049,
          28.029572
        ]
      },
      {
        zip: "33611",
        lat: 27.890598,
        lon: -82.505749,
        bbox: [
          -82.543721,
          27.864523,
          -82.47757,
          27.908835
        ]
      },
      {
        zip: "33612",
        lat: 28.050688,
        lon: -82.451038,
        bbox: [
          -82.487258,
          28.02532,
          -82.416201,
          28.072082
        ]
      },
      {
        zip: "33613",
        lat: 28.083438,
        lon: -82.448737,
        bbox: [
          -82.486453,
          28.065972,
          -82.377343,
          28.117607
        ]
      },
      {
        zip: "33614",
        lat: 28.006192,
        lon: -82.505972,
        bbox: [
          -82.527625,
          27.966475,
          -82.48416,
          28.037313
        ]
      },
      {
        zip: "33615",
        lat: 28.005008,
        lon: -82.581423,
        bbox: [
          -82.612454,
          27.970766,
          -82.55816,
          28.039976
        ]
      },
      {
        zip: "33616",
        lat: 27.866497,
        lon: -82.529859,
        bbox: [
          -82.555889,
          27.834966,
          -82.506356,
          27.890512
        ]
      },
      {
        zip: "33617",
        lat: 28.038919,
        lon: -82.393285,
        bbox: [
          -82.416343,
          28.003703,
          -82.364031,
          28.069267
        ]
      },
      {
        zip: "33618",
        lat: 28.073189,
        lon: -82.497834,
        bbox: [
          -82.523363,
          28.033069,
          -82.474558,
          28.119213
        ]
      },
      {
        zip: "33619",
        lat: 27.934989,
        lon: -82.378692,
        bbox: [
          -82.436549,
          27.877202,
          -82.32651,
          27.981559
        ]
      },
      {
        zip: "33620",
        lat: 28.061121,
        lon: -82.41183,
        bbox: [
          -82.423,
          28.054394,
          -82.402704,
          28.06863
        ]
      },
      {
        zip: "33621",
        lat: 27.842778,
        lon: -82.500301,
        bbox: [
          -82.538879,
          27.81945,
          -82.467647,
          27.869299
        ]
      },
      {
        zip: "33629",
        lat: 27.921712,
        lon: -82.509877,
        bbox: [
          -82.536177,
          27.906486,
          -82.481717,
          27.935605
        ]
      },
      {
        zip: "33634",
        lat: 28.007737,
        lon: -82.546135,
        bbox: [
          -82.566985,
          27.967348,
          -82.525452,
          28.039299
        ]
      },
      {
        zip: "33635",
        lat: 28.024151,
        lon: -82.618805,
        bbox: [
          -82.648567,
          27.996816,
          -82.574671,
          28.039863
        ]
      },
      {
        zip: "33637",
        lat: 28.047216,
        lon: -82.36115,
        bbox: [
          -82.383773,
          28.012825,
          -82.341242,
          28.087557
        ]
      },
      {
        zip: "33647",
        lat: 28.133976,
        lon: -82.360237,
        bbox: [
          -82.427851,
          28.072917,
          -82.274211,
          28.171451
        ]
      },
      {
        zip: "33701",
        lat: 27.771137,
        lon: -82.632586,
        bbox: [
          -82.646743,
          27.752117,
          -82.607976,
          27.792144
        ]
      },
      {
        zip: "33702",
        lat: 27.846708,
        lon: -82.630701,
        bbox: [
          -82.68043,
          27.821106,
          -82.582447,
          27.879906
        ]
      },
      {
        zip: "33703",
        lat: 27.816344,
        lon: -82.619678,
        bbox: [
          -82.660724,
          27.79724,
          -82.578793,
          27.830503
        ]
      },
      {
        zip: "33704",
        lat: 27.79586,
        lon: -82.629638,
        bbox: [
          -82.659045,
          27.784747,
          -82.597171,
          27.808617
        ]
      },
      {
        zip: "33705",
        lat: 27.734393,
        lon: -82.640715,
        bbox: [
          -82.660065,
          27.696341,
          -82.620428,
          27.785719
        ]
      },
      {
        zip: "33706",
        lat: 27.741502,
        lon: -82.751421,
        bbox: [
          -82.78776,
          27.676562,
          -82.723167,
          27.796038
        ]
      },
      {
        zip: "33707",
        lat: 27.749188,
        lon: -82.722967,
        bbox: [
          -82.757532,
          27.708133,
          -82.696465,
          27.771746
        ]
      },
      {
        zip: "33708",
        lat: 27.81116,
        lon: -82.796791,
        bbox: [
          -82.84208,
          27.779987,
          -82.763737,
          27.836955
        ]
      },
      {
        zip: "33709",
        lat: 27.817169,
        lon: -82.730757,
        bbox: [
          -82.764723,
          27.806199,
          -82.696237,
          27.829054
        ]
      },
      {
        zip: "33710",
        lat: 27.789859,
        lon: -82.730843,
        bbox: [
          -82.771576,
          27.770793,
          -82.698,
          27.808233
        ]
      },
      {
        zip: "33711",
        lat: 27.738784,
        lon: -82.688443,
        bbox: [
          -82.705232,
          27.694419,
          -82.675756,
          27.771003
        ]
      },
      {
        zip: "33712",
        lat: 27.734491,
        lon: -82.665529,
        bbox: [
          -82.679678,
          27.695315,
          -82.646731,
          27.771124
        ]
      },
      {
        zip: "33713",
        lat: 27.788821,
        lon: -82.677574,
        bbox: [
          -82.70002,
          27.770922,
          -82.654815,
          27.808504
        ]
      },
      {
        zip: "33714",
        lat: 27.816974,
        lon: -82.677873,
        bbox: [
          -82.700074,
          27.80641,
          -82.654958,
          27.828424
        ]
      },
      {
        zip: "33715",
        lat: 27.662741,
        lon: -82.721581,
        bbox: [
          -82.747044,
          27.610504,
          -82.679181,
          27.725071
        ]
      },
      {
        zip: "33716",
        lat: 27.877713,
        lon: -82.650623,
        bbox: [
          -82.67995,
          27.849241,
          -82.608826,
          27.911488
        ]
      },
      {
        zip: "33755",
        lat: 27.979715,
        lon: -82.781764,
        bbox: [
          -82.806617,
          27.958814,
          -82.754568,
          27.997507
        ]
      },
      {
        zip: "33756",
        lat: 27.944206,
        lon: -82.792167,
        bbox: [
          -82.828518,
          27.922122,
          -82.761915,
          27.966638
        ]
      },
      {
        zip: "33759",
        lat: 27.975591,
        lon: -82.710945,
        bbox: [
          -82.730027,
          27.937024,
          -82.679019,
          28.012163
        ]
      },
      {
        zip: "33760",
        lat: 27.905379,
        lon: -82.713869,
        bbox: [
          -82.730379,
          27.862555,
          -82.700143,
          27.936744
        ]
      },
      {
        zip: "33761",
        lat: 28.031019,
        lon: -82.725087,
        bbox: [
          -82.746928,
          28.00918,
          -82.704886,
          28.050141
        ]
      },
      {
        zip: "33762",
        lat: 27.898244,
        lon: -82.679698,
        bbox: [
          -82.705061,
          27.864698,
          -82.630913,
          27.933415
        ]
      },
      {
        zip: "33763",
        lat: 28.003028,
        lon: -82.74354,
        bbox: [
          -82.763127,
          27.989876,
          -82.721234,
          28.034101
        ]
      },
      {
        zip: "33764",
        lat: 27.937288,
        lon: -82.740589,
        bbox: [
          -82.762568,
          27.893672,
          -82.709204,
          27.960589
        ]
      },
      {
        zip: "33765",
        lat: 27.974596,
        lon: -82.744212,
        bbox: [
          -82.76327,
          27.955045,
          -82.720406,
          27.993562
        ]
      },
      {
        zip: "33767",
        lat: 27.974102,
        lon: -82.822909,
        bbox: [
          -82.843456,
          27.936372,
          -82.801271,
          28.019024
        ]
      },
      {
        zip: "33770",
        lat: 27.914738,
        lon: -82.803538,
        bbox: [
          -82.836901,
          27.898808,
          -82.770602,
          27.93333
        ]
      },
      {
        zip: "33771",
        lat: 27.905823,
        lon: -82.758267,
        bbox: [
          -82.787799,
          27.886617,
          -82.722371,
          27.930762
        ]
      },
      {
        zip: "33773",
        lat: 27.881538,
        lon: -82.755949,
        bbox: [
          -82.787103,
          27.865226,
          -82.716596,
          27.894644
        ]
      },
      {
        zip: "33774",
        lat: 27.882712,
        lon: -82.827822,
        bbox: [
          -82.849771,
          27.864921,
          -82.806158,
          27.903865
        ]
      },
      {
        zip: "33778",
        lat: 27.882652,
        lon: -82.798406,
        bbox: [
          -82.816115,
          27.86176,
          -82.778329,
          27.902286
        ]
      },
      {
        zip: "33782",
        lat: 27.859666,
        lon: -82.709032,
        bbox: [
          -82.747389,
          27.845624,
          -82.671356,
          27.880351
        ]
      },
      {
        zip: "33785",
        lat: 27.88028,
        lon: -82.846617,
        bbox: [
          -82.85579,
          27.836621,
          -82.833534,
          27.910014
        ]
      },
      {
        zip: "33786",
        lat: 27.923685,
        lon: -82.837355,
        bbox: [
          -82.850119,
          27.909694,
          -82.822297,
          27.936527
        ]
      },
      {
        zip: "33810",
        lat: 28.130279,
        lon: -82.039864,
        bbox: [
          -82.155736,
          28.036919,
          -81.973606,
          28.221758
        ]
      },
      {
        zip: "33811",
        lat: 27.979311,
        lon: -82.018675,
        bbox: [
          -82.055965,
          27.938178,
          -81.970681,
          28.033212
        ]
      },
      {
        zip: "33815",
        lat: 28.040672,
        lon: -81.996347,
        bbox: [
          -82.055949,
          28.025729,
          -81.957168,
          28.05859
        ]
      },
      {
        zip: "34639",
        lat: 28.244527,
        lon: -82.424799,
        bbox: [
          -82.466126,
          28.181653,
          -82.380736,
          28.323829
        ]
      },
      {
        zip: "34652",
        lat: 28.236905,
        lon: -82.739557,
        bbox: [
          -82.772352,
          28.209635,
          -82.714398,
          28.269539
        ]
      },
      {
        zip: "34653",
        lat: 28.242685,
        lon: -82.693079,
        bbox: [
          -82.715715,
          28.206571,
          -82.665865,
          28.28065
        ]
      },
      {
        zip: "34668",
        lat: 28.302031,
        lon: -82.70741,
        bbox: [
          -82.748056,
          28.263239,
          -82.665898,
          28.342663
        ]
      },
      {
        zip: "34677",
        lat: 28.043491,
        lon: -82.672948,
        bbox: [
          -82.711753,
          27.978998,
          -82.648109,
          28.089564
        ]
      },
      {
        zip: "34695",
        lat: 28.004718,
        lon: -82.690322,
        bbox: [
          -82.709196,
          27.977781,
          -82.661692,
          28.048876
        ]
      },
      {
        zip: "34698",
        lat: 28.033968,
        lon: -82.793566,
        bbox: [
          -82.842324,
          27.997252,
          -82.738331,
          28.092743
        ]
      }
    ]
  },
  {
    id: "fl-orlando-central-florida",
    name: "Orlando / Central Florida",
    market: "Orlando",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -82.045341,
      27.511208,
      -80.773695,
      29.407548
    ],
    territories: [
      {
        id: "fl-orlando-central-florida--orlando",
        name: "Orlando",
        zips: [
          "32801",
          "32805",
          "32806",
          "32808",
          "32809",
          "32811",
          "32812",
          "32819",
          "32822",
          "32824",
          "32827",
          "32828",
          "32829",
          "32831",
          "32832",
          "32835",
          "32839"
        ],
        bbox: [
          -81.538209,
          28.326734,
          -81.093478,
          28.63573
        ]
      },
      {
        id: "fl-orlando-central-florida--winter-garden",
        name: "Winter Garden",
        zips: [
          "34761",
          "34786",
          "34787"
        ],
        bbox: [
          -81.665491,
          28.488424,
          -81.549509,
          28.607539
        ]
      },
      {
        id: "fl-orlando-central-florida--winter-park",
        name: "Winter Park",
        zips: [
          "32751",
          "32789",
          "32792",
          "32803",
          "32804",
          "32807",
          "32810",
          "32814"
        ],
        bbox: [
          -81.394002,
          28.562771,
          -81.302576,
          28.637487
        ]
      },
      {
        id: "fl-orlando-central-florida--kissimmee",
        name: "Kissimmee",
        zips: [
          "32837",
          "33848",
          "34741",
          "34743",
          "34744",
          "34746"
        ],
        bbox: [
          -81.49998,
          28.242968,
          -81.291553,
          28.355745
        ]
      },
      {
        id: "fl-orlando-central-florida--st-cloud",
        name: "St. Cloud",
        zips: [
          "34769",
          "34771",
          "34772"
        ],
        bbox: [
          -81.382911,
          28.160212,
          -81.178452,
          28.299551
        ]
      },
      {
        id: "fl-orlando-central-florida--sanford",
        name: "Sanford",
        zips: [
          "32746",
          "32771",
          "32773"
        ],
        bbox: [
          -81.358983,
          28.731738,
          -81.190244,
          28.83647
        ]
      },
      {
        id: "fl-orlando-central-florida--oviedo",
        name: "Oviedo",
        zips: [
          "32708",
          "32732",
          "32765",
          "32766"
        ],
        bbox: [
          -81.250453,
          28.621459,
          -81.12542,
          28.697495
        ]
      },
      {
        id: "fl-orlando-central-florida--clermont",
        name: "Clermont",
        zips: [
          "34711",
          "34714",
          "34715",
          "34736"
        ],
        bbox: [
          -81.800146,
          28.450696,
          -81.646692,
          28.596668
        ]
      }
    ],
    zipPoints: [
      {
        zip: "32708",
        lat: 28.687515,
        lon: -81.270842,
        bbox: [
          -81.326854,
          28.641145,
          -81.211035,
          28.721697
        ]
      },
      {
        zip: "32732",
        lat: 28.74564,
        lon: -81.10561,
        bbox: [
          -81.190354,
          28.65558,
          -81.02751,
          28.828541
        ]
      },
      {
        zip: "32746",
        lat: 28.762959,
        lon: -81.355008,
        bbox: [
          -81.416587,
          28.712957,
          -81.297528,
          28.795673
        ]
      },
      {
        zip: "32751",
        lat: 28.631019,
        lon: -81.364578,
        bbox: [
          -81.410821,
          28.61028,
          -81.315649,
          28.648695
        ]
      },
      {
        zip: "32765",
        lat: 28.667306,
        lon: -81.200321,
        bbox: [
          -81.271892,
          28.611389,
          -81.138189,
          28.743301
        ]
      },
      {
        zip: "32766",
        lat: 28.647603,
        lon: -81.081235,
        bbox: [
          -81.171752,
          28.612225,
          -80.986868,
          28.704577
        ]
      },
      {
        zip: "32771",
        lat: 28.814964,
        lon: -81.317488,
        bbox: [
          -81.419651,
          28.783238,
          -81.179488,
          28.879227
        ]
      },
      {
        zip: "32773",
        lat: 28.752644,
        lon: -81.246581,
        bbox: [
          -81.322307,
          28.71128,
          -81.175255,
          28.786956
        ]
      },
      {
        zip: "32789",
        lat: 28.599784,
        lon: -81.352356,
        bbox: [
          -81.389855,
          28.567966,
          -81.327252,
          28.632342
        ]
      },
      {
        zip: "32792",
        lat: 28.610641,
        lon: -81.29921,
        bbox: [
          -81.330523,
          28.575289,
          -81.266053,
          28.642409
        ]
      },
      {
        zip: "32801",
        lat: 28.54198,
        lon: -81.373424,
        bbox: [
          -81.389117,
          28.529262,
          -81.351832,
          28.559789
        ]
      },
      {
        zip: "32803",
        lat: 28.555903,
        lon: -81.348954,
        bbox: [
          -81.379261,
          28.530592,
          -81.315558,
          28.582337
        ]
      },
      {
        zip: "32804",
        lat: 28.576873,
        lon: -81.39751,
        bbox: [
          -81.42653,
          28.550739,
          -81.371408,
          28.607262
        ]
      },
      {
        zip: "32805",
        lat: 28.52982,
        lon: -81.406087,
        bbox: [
          -81.433835,
          28.502514,
          -81.382417,
          28.552975
        ]
      },
      {
        zip: "32806",
        lat: 28.512253,
        lon: -81.360208,
        bbox: [
          -81.38489,
          28.485944,
          -81.33103,
          28.533577
        ]
      },
      {
        zip: "32807",
        lat: 28.552446,
        lon: -81.301586,
        bbox: [
          -81.333114,
          28.521788,
          -81.271931,
          28.583758
        ]
      },
      {
        zip: "32808",
        lat: 28.579344,
        lon: -81.443405,
        bbox: [
          -81.467941,
          28.547505,
          -81.413869,
          28.612798
        ]
      },
      {
        zip: "32809",
        lat: 28.463023,
        lon: -81.384248,
        bbox: [
          -81.444185,
          28.433452,
          -81.33618,
          28.495184
        ]
      },
      {
        zip: "32810",
        lat: 28.621124,
        lon: -81.428619,
        bbox: [
          -81.480391,
          28.595751,
          -81.386474,
          28.640571
        ]
      },
      {
        zip: "32811",
        lat: 28.516262,
        lon: -81.445159,
        bbox: [
          -81.473212,
          28.478723,
          -81.418648,
          28.548849
        ]
      },
      {
        zip: "32812",
        lat: 28.484845,
        lon: -81.32765,
        bbox: [
          -81.35777,
          28.450498,
          -81.309133,
          28.531941
        ]
      },
      {
        zip: "32814",
        lat: 28.570014,
        lon: -81.326629,
        bbox: [
          -81.339922,
          28.556994,
          -81.31497,
          28.581919
        ]
      },
      {
        zip: "32819",
        lat: 28.455635,
        lon: -81.471987,
        bbox: [
          -81.536388,
          28.410148,
          -81.408773,
          28.493716
        ]
      },
      {
        zip: "32822",
        lat: 28.489926,
        lon: -81.290582,
        bbox: [
          -81.31454,
          28.448615,
          -81.260493,
          28.544579
        ]
      },
      {
        zip: "32824",
        lat: 28.389896,
        lon: -81.344693,
        bbox: [
          -81.408773,
          28.347883,
          -81.269252,
          28.449803
        ]
      },
      {
        zip: "32827",
        lat: 28.414011,
        lon: -81.290285,
        bbox: [
          -81.350651,
          28.348119,
          -81.232159,
          28.451392
        ]
      },
      {
        zip: "32828",
        lat: 28.530501,
        lon: -81.170246,
        bbox: [
          -81.211803,
          28.494722,
          -81.121933,
          28.567406
        ]
      },
      {
        zip: "32829",
        lat: 28.476405,
        lon: -81.22482,
        bbox: [
          -81.27655,
          28.448645,
          -81.160921,
          28.510142
        ]
      },
      {
        zip: "32831",
        lat: 28.474397,
        lon: -81.147335,
        bbox: [
          -81.186132,
          28.451517,
          -81.108195,
          28.499057
        ]
      },
      {
        zip: "32832",
        lat: 28.398438,
        lon: -81.184083,
        bbox: [
          -81.277223,
          28.348044,
          -81.099644,
          28.451844
        ]
      },
      {
        zip: "32835",
        lat: 28.521813,
        lon: -81.484746,
        bbox: [
          -81.511311,
          28.490967,
          -81.457042,
          28.550332
        ]
      },
      {
        zip: "32837",
        lat: 28.380785,
        lon: -81.419957,
        bbox: [
          -81.468782,
          28.347213,
          -81.382969,
          28.433452
        ]
      },
      {
        zip: "32839",
        lat: 28.488358,
        lon: -81.40693,
        bbox: [
          -81.449115,
          28.472067,
          -81.370138,
          28.510066
        ]
      },
      {
        zip: "33848",
        lat: 28.275975,
        lon: -81.50822,
        bbox: [
          -81.538134,
          28.245128,
          -81.475638,
          28.307132
        ]
      },
      {
        zip: "34711",
        lat: 28.527231,
        lon: -81.753495,
        bbox: [
          -81.845243,
          28.459832,
          -81.657281,
          28.595985
        ]
      },
      {
        zip: "34714",
        lat: 28.40404,
        lon: -81.801461,
        bbox: [
          -81.957641,
          28.326917,
          -81.65694,
          28.485909
        ]
      },
      {
        zip: "34715",
        lat: 28.624223,
        lon: -81.730252,
        bbox: [
          -81.820901,
          28.56315,
          -81.656926,
          28.670561
        ]
      },
      {
        zip: "34736",
        lat: 28.578762,
        lon: -81.88843,
        bbox: [
          -81.955965,
          28.432886,
          -81.772518,
          28.755315
        ]
      },
      {
        zip: "34741",
        lat: 28.305443,
        lon: -81.425689,
        bbox: [
          -81.453856,
          28.265731,
          -81.392091,
          28.347977
        ]
      },
      {
        zip: "34743",
        lat: 28.330641,
        lon: -81.354437,
        bbox: [
          -81.382969,
          28.304078,
          -81.319697,
          28.348123
        ]
      },
      {
        zip: "34744",
        lat: 28.295356,
        lon: -81.346813,
        bbox: [
          -81.413549,
          28.227402,
          -81.238224,
          28.348127
        ]
      },
      {
        zip: "34746",
        lat: 28.242256,
        lon: -81.442229,
        bbox: [
          -81.53343,
          28.136537,
          -81.351536,
          28.347905
        ]
      },
      {
        zip: "34761",
        lat: 28.579715,
        lon: -81.533831,
        bbox: [
          -81.574255,
          28.518932,
          -81.496821,
          28.621904
        ]
      },
      {
        zip: "34769",
        lat: 28.243634,
        lon: -81.294138,
        bbox: [
          -81.339469,
          28.223042,
          -81.254118,
          28.267722
        ]
      },
      {
        zip: "34771",
        lat: 28.265706,
        lon: -81.119172,
        bbox: [
          -81.264069,
          28.11425,
          -80.969329,
          28.348584
        ]
      },
      {
        zip: "34772",
        lat: 28.165332,
        lon: -81.272696,
        bbox: [
          -81.398563,
          28.062135,
          -81.163594,
          28.245919
        ]
      },
      {
        zip: "34786",
        lat: 28.481598,
        lon: -81.555009,
        bbox: [
          -81.604902,
          28.429324,
          -81.50639,
          28.531878
        ]
      },
      {
        zip: "34787",
        lat: 28.48304,
        lon: -81.62833,
        bbox: [
          -81.717087,
          28.346889,
          -81.541813,
          28.606835
        ]
      }
    ]
  },
  {
    id: "fl-southwest-and-first-coast",
    name: "Southwest & First Coast",
    market: "Jacksonville / Sarasota / Naples",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -83.156283,
      25.417949,
      -79.790641,
      30.969068
    ],
    territories: [
      {
        id: "fl-southwest-and-first-coast--jacksonville",
        name: "Jacksonville",
        zips: [
          "32003",
          "32009",
          "32011",
          "32034",
          "32063",
          "32065",
          "32068",
          "32073",
          "32081",
          "32082",
          "32097",
          "32202",
          "32203",
          "32204",
          "32205",
          "32206",
          "32207",
          "32208",
          "32209",
          "32210",
          "32211",
          "32212",
          "32214",
          "32216",
          "32217",
          "32218",
          "32219",
          "32220",
          "32221",
          "32222",
          "32223",
          "32224",
          "32225",
          "32226",
          "32227",
          "32228",
          "32233",
          "32234",
          "32244",
          "32246",
          "32250",
          "32254",
          "32256",
          "32257",
          "32258",
          "32259",
          "32266",
          "32277"
        ],
        bbox: [
          -82.108125,
          30.065149,
          -81.258089,
          30.624831
        ]
      },
      {
        id: "fl-southwest-and-first-coast--sarasota",
        name: "Sarasota",
        zips: [
          "34231",
          "34232",
          "34234",
          "34235",
          "34236",
          "34237",
          "34239",
          "34242",
          "34243"
        ],
        bbox: [
          -82.599759,
          27.285416,
          -82.469734,
          27.396875
        ]
      },
      {
        id: "fl-southwest-and-first-coast--bradenton",
        name: "Bradenton",
        zips: [
          "34205",
          "34208",
          "34209",
          "34210",
          "34221",
          "34222"
        ],
        bbox: [
          -82.707598,
          27.449743,
          -82.462388,
          27.52828
        ]
      },
      {
        id: "fl-southwest-and-first-coast--naples",
        name: "Naples",
        zips: [
          "34101",
          "34102",
          "34103",
          "34104",
          "34105",
          "34108",
          "34112",
          "34113"
        ],
        bbox: [
          -81.82466,
          26.068325,
          -81.762365,
          26.221824
        ]
      },
      {
        id: "fl-southwest-and-first-coast--stuart",
        name: "Stuart",
        zips: [
          "34957",
          "34990",
          "34994",
          "34996",
          "34997"
        ],
        bbox: [
          -80.274566,
          27.138406,
          -80.206851,
          27.253372
        ]
      }
    ],
    zipPoints: [
      {
        zip: "32003",
        lat: 30.098128,
        lon: -81.712559,
        bbox: [
          -81.756782,
          30.041363,
          -81.679973,
          30.149687
        ]
      },
      {
        zip: "32009",
        lat: 30.420784,
        lon: -81.972746,
        bbox: [
          -82.050057,
          30.310815,
          -81.843252,
          30.52214
        ]
      },
      {
        zip: "32011",
        lat: 30.569829,
        lon: -81.839776,
        bbox: [
          -81.969702,
          30.44969,
          -81.655915,
          30.684873
        ]
      },
      {
        zip: "32034",
        lat: 30.623392,
        lon: -81.491398,
        bbox: [
          -81.584603,
          30.506896,
          -81.422796,
          30.726309
        ]
      },
      {
        zip: "32063",
        lat: 30.270369,
        lon: -82.119759,
        bbox: [
          -82.211168,
          30.159366,
          -82.049236,
          30.368896
        ]
      },
      {
        zip: "32065",
        lat: 30.156143,
        lon: -81.817619,
        bbox: [
          -81.890725,
          30.112384,
          -81.75324,
          30.18904
        ]
      },
      {
        zip: "32068",
        lat: 30.082179,
        lon: -81.882452,
        bbox: [
          -81.992067,
          29.95932,
          -81.741063,
          30.187539
        ]
      },
      {
        zip: "32073",
        lat: 30.167654,
        lon: -81.740682,
        bbox: [
          -81.809721,
          30.12477,
          -81.679626,
          30.193466
        ]
      },
      {
        zip: "32081",
        lat: 30.121474,
        lon: -81.420903,
        bbox: [
          -81.48105,
          30.047099,
          -81.37866,
          30.252245
        ]
      },
      {
        zip: "32082",
        lat: 30.121985,
        lon: -81.362589,
        bbox: [
          -81.430186,
          29.948158,
          -81.299586,
          30.252941
        ]
      },
      {
        zip: "32097",
        lat: 30.6585,
        lon: -81.644782,
        bbox: [
          -81.8066,
          30.536636,
          -81.513865,
          30.754402
        ]
      },
      {
        zip: "32202",
        lat: 30.325012,
        lon: -81.647902,
        bbox: [
          -81.677499,
          30.314139,
          -81.618368,
          30.341946
        ]
      },
      {
        zip: "32203",
        lat: 30.33702,
        lon: -81.671293,
        bbox: [
          -81.673201,
          30.334699,
          -81.669134,
          30.339443
        ]
      },
      {
        zip: "32204",
        lat: 30.316353,
        lon: -81.680962,
        bbox: [
          -81.698892,
          30.288739,
          -81.664865,
          30.340938
        ]
      },
      {
        zip: "32205",
        lat: 30.30274,
        lon: -81.722575,
        bbox: [
          -81.770694,
          30.278539,
          -81.676617,
          30.321593
        ]
      },
      {
        zip: "32206",
        lat: 30.350694,
        lon: -81.638689,
        bbox: [
          -81.668807,
          30.327226,
          -81.613216,
          30.372596
        ]
      },
      {
        zip: "32207",
        lat: 30.289999,
        lon: -81.640209,
        bbox: [
          -81.684118,
          30.25764,
          -81.599306,
          30.322369
        ]
      },
      {
        zip: "32208",
        lat: 30.393526,
        lon: -81.682506,
        bbox: [
          -81.734162,
          30.364234,
          -81.626417,
          30.421152
        ]
      },
      {
        zip: "32209",
        lat: 30.361431,
        lon: -81.695728,
        bbox: [
          -81.733288,
          30.331014,
          -81.660966,
          30.3935
        ]
      },
      {
        zip: "32210",
        lat: 30.264912,
        lon: -81.747464,
        bbox: [
          -81.84865,
          30.234095,
          -81.653016,
          30.298779
        ]
      },
      {
        zip: "32211",
        lat: 30.332735,
        lon: -81.584262,
        bbox: [
          -81.620727,
          30.31135,
          -81.55213,
          30.352445
        ]
      },
      {
        zip: "32212",
        lat: 30.21917,
        lon: -81.678674,
        bbox: [
          -81.70757,
          30.190495,
          -81.649133,
          30.244732
        ]
      },
      {
        zip: "32214",
        lat: 30.207518,
        lon: -81.683261,
        bbox: [
          -81.686874,
          30.204752,
          -81.680169,
          30.209802
        ]
      },
      {
        zip: "32216",
        lat: 30.278912,
        lon: -81.583055,
        bbox: [
          -81.620394,
          30.243035,
          -81.552534,
          30.316828
        ]
      },
      {
        zip: "32217",
        lat: 30.239401,
        lon: -81.627216,
        bbox: [
          -81.665316,
          30.215819,
          -81.589138,
          30.266518
        ]
      },
      {
        zip: "32218",
        lat: 30.486708,
        lon: -81.669577,
        bbox: [
          -81.765316,
          30.389607,
          -81.578201,
          30.586232
        ]
      },
      {
        zip: "32219",
        lat: 30.418137,
        lon: -81.813698,
        bbox: [
          -81.920175,
          30.338265,
          -81.724219,
          30.518652
        ]
      },
      {
        zip: "32220",
        lat: 30.336948,
        lon: -81.853354,
        bbox: [
          -81.966545,
          30.290062,
          -81.760564,
          30.39047
        ]
      },
      {
        zip: "32221",
        lat: 30.260426,
        lon: -81.867644,
        bbox: [
          -81.930528,
          30.186939,
          -81.767301,
          30.315082
        ]
      },
      {
        zip: "32222",
        lat: 30.216506,
        lon: -81.82931,
        bbox: [
          -81.869483,
          30.188018,
          -81.794996,
          30.247846
        ]
      },
      {
        zip: "32223",
        lat: 30.1549,
        lon: -81.64825,
        bbox: [
          -81.692116,
          30.12124,
          -81.59551,
          30.190838
        ]
      },
      {
        zip: "32224",
        lat: 30.268183,
        lon: -81.464214,
        bbox: [
          -81.531553,
          30.207388,
          -81.421153,
          30.323343
        ]
      },
      {
        zip: "32225",
        lat: 30.35768,
        lon: -81.505904,
        bbox: [
          -81.601224,
          30.31419,
          -81.436965,
          30.412711
        ]
      },
      {
        zip: "32226",
        lat: 30.464621,
        lon: -81.506466,
        bbox: [
          -81.63891,
          30.38094,
          -81.388705,
          30.574892
        ]
      },
      {
        zip: "32227",
        lat: 30.388237,
        lon: -81.403189,
        bbox: [
          -81.427031,
          30.37354,
          -81.388169,
          30.400341
        ]
      },
      {
        zip: "32228",
        lat: 30.39186,
        lon: -81.400074,
        bbox: [
          -81.402746,
          30.387901,
          -81.394387,
          30.395669
        ]
      },
      {
        zip: "32233",
        lat: 30.3595,
        lon: -81.418999,
        bbox: [
          -81.459709,
          30.323343,
          -81.390331,
          30.403001
        ]
      },
      {
        zip: "32234",
        lat: 30.207844,
        lon: -82.010949,
        bbox: [
          -82.155031,
          30.054919,
          -81.879115,
          30.373981
        ]
      },
      {
        zip: "32244",
        lat: 30.217108,
        lon: -81.753822,
        bbox: [
          -81.826144,
          30.188748,
          -81.687482,
          30.248419
        ]
      },
      {
        zip: "32246",
        lat: 30.294211,
        lon: -81.517819,
        bbox: [
          -81.559289,
          30.2501,
          -81.457404,
          30.32465
        ]
      },
      {
        zip: "32250",
        lat: 30.278574,
        lon: -81.408463,
        bbox: [
          -81.455076,
          30.252243,
          -81.376317,
          30.307704
        ]
      },
      {
        zip: "32254",
        lat: 30.341614,
        lon: -81.735452,
        bbox: [
          -81.770615,
          30.315082,
          -81.689315,
          30.375265
        ]
      },
      {
        zip: "32256",
        lat: 30.192904,
        lon: -81.503101,
        bbox: [
          -81.60312,
          30.106596,
          -81.434278,
          30.253766
        ]
      },
      {
        zip: "32257",
        lat: 30.195138,
        lon: -81.612287,
        bbox: [
          -81.679573,
          30.167228,
          -81.555849,
          30.22354
        ]
      },
      {
        zip: "32258",
        lat: 30.138735,
        lon: -81.549404,
        bbox: [
          -81.602389,
          30.104093,
          -81.479174,
          30.184821
        ]
      },
      {
        zip: "32259",
        lat: 30.071083,
        lon: -81.602913,
        bbox: [
          -81.690469,
          29.986295,
          -81.464082,
          30.133641
        ]
      },
      {
        zip: "32266",
        lat: 30.316436,
        lon: -81.410014,
        bbox: [
          -81.43857,
          30.306987,
          -81.387568,
          30.324647
        ]
      },
      {
        zip: "32277",
        lat: 30.372788,
        lon: -81.59464,
        bbox: [
          -81.628717,
          30.34595,
          -81.551965,
          30.402938
        ]
      },
      {
        zip: "34101",
        lat: 26.044402,
        lon: -81.777645,
        bbox: [
          -81.80346,
          25.967741,
          -81.749785,
          26.09997
        ]
      },
      {
        zip: "34102",
        lat: 26.13749,
        lon: -81.797741,
        bbox: [
          -81.816834,
          26.092263,
          -81.780241,
          26.174763
        ]
      },
      {
        zip: "34103",
        lat: 26.192631,
        lon: -81.803781,
        bbox: [
          -81.82165,
          26.171683,
          -81.782756,
          26.219385
        ]
      },
      {
        zip: "34104",
        lat: 26.153205,
        lon: -81.742172,
        bbox: [
          -81.7866,
          26.137467,
          -81.68642,
          26.168486
        ]
      },
      {
        zip: "34105",
        lat: 26.189379,
        lon: -81.76261,
        bbox: [
          -81.792283,
          26.159978,
          -81.729831,
          26.211686
        ]
      },
      {
        zip: "34108",
        lat: 26.245534,
        lon: -81.807894,
        bbox: [
          -81.833855,
          26.210304,
          -81.787278,
          26.289834
        ]
      },
      {
        zip: "34112",
        lat: 26.120519,
        lon: -81.739068,
        bbox: [
          -81.787281,
          26.073525,
          -81.686416,
          26.154845
        ]
      },
      {
        zip: "34113",
        lat: 26.055831,
        lon: -81.735402,
        bbox: [
          -81.785949,
          25.963359,
          -81.687041,
          26.109657
        ]
      },
      {
        zip: "34205",
        lat: 27.484184,
        lon: -82.583511,
        bbox: [
          -82.604142,
          27.462319,
          -82.562856,
          27.508377
        ]
      },
      {
        zip: "34208",
        lat: 27.486937,
        lon: -82.514012,
        bbox: [
          -82.565071,
          27.457026,
          -82.458909,
          27.525899
        ]
      },
      {
        zip: "34209",
        lat: 27.498326,
        lon: -82.648404,
        bbox: [
          -82.698629,
          27.461748,
          -82.598284,
          27.531773
        ]
      },
      {
        zip: "34210",
        lat: 27.438977,
        lon: -82.631192,
        bbox: [
          -82.692419,
          27.38932,
          -82.591538,
          27.480709
        ]
      },
      {
        zip: "34221",
        lat: 27.581348,
        lon: -82.551934,
        bbox: [
          -82.650155,
          27.504317,
          -82.44976,
          27.645928
        ]
      },
      {
        zip: "34222",
        lat: 27.534713,
        lon: -82.507021,
        bbox: [
          -82.552274,
          27.50576,
          -82.47843,
          27.565519
        ]
      },
      {
        zip: "34231",
        lat: 27.266447,
        lon: -82.516238,
        bbox: [
          -82.544925,
          27.214539,
          -82.491476,
          27.298975
        ]
      },
      {
        zip: "34232",
        lat: 27.326043,
        lon: -82.472405,
        bbox: [
          -82.499491,
          27.298747,
          -82.446519,
          27.357159
        ]
      },
      {
        zip: "34234",
        lat: 27.369333,
        lon: -82.557399,
        bbox: [
          -82.617056,
          27.341746,
          -82.503009,
          27.389547
        ]
      },
      {
        zip: "34235",
        lat: 27.366738,
        lon: -82.477269,
        bbox: [
          -82.505687,
          27.350953,
          -82.447386,
          27.384854
        ]
      },
      {
        zip: "34236",
        lat: 27.327576,
        lon: -82.560272,
        bbox: [
          -82.592981,
          27.284707,
          -82.528244,
          27.354948
        ]
      },
      {
        zip: "34237",
        lat: 27.33758,
        lon: -82.514117,
        bbox: [
          -82.530995,
          27.322749,
          -82.497223,
          27.352362
        ]
      },
      {
        zip: "34239",
        lat: 27.310879,
        lon: -82.5218,
        bbox: [
          -82.547219,
          27.296357,
          -82.497434,
          27.326472
        ]
      },
      {
        zip: "34242",
        lat: 27.260255,
        lon: -82.541523,
        bbox: [
          -82.574195,
          27.206724,
          -82.501714,
          27.306324
        ]
      },
      {
        zip: "34243",
        lat: 27.402627,
        lon: -82.528074,
        bbox: [
          -82.59652,
          27.357125,
          -82.446772,
          27.429344
        ]
      },
      {
        zip: "34957",
        lat: 27.286571,
        lon: -80.241307,
        bbox: [
          -80.286609,
          27.208187,
          -80.192255,
          27.381439
        ]
      },
      {
        zip: "34990",
        lat: 27.136191,
        lon: -80.356537,
        bbox: [
          -80.481413,
          27.031005,
          -80.251057,
          27.242012
        ]
      },
      {
        zip: "34994",
        lat: 27.199556,
        lon: -80.255714,
        bbox: [
          -80.292991,
          27.157935,
          -80.22293,
          27.244638
        ]
      },
      {
        zip: "34996",
        lat: 27.201501,
        lon: -80.193888,
        bbox: [
          -80.23668,
          27.164543,
          -80.146362,
          27.263054
        ]
      },
      {
        zip: "34997",
        lat: 27.050705,
        lon: -80.272631,
        bbox: [
          -80.402184,
          26.956627,
          -80.151308,
          27.181329
        ]
      }
    ]
  },
  {
    id: "co-denver-metro",
    name: "Denver Metro",
    market: "Denver",
    status: "Live",
    coverage: "Live coverage",
    refresh: "Daily",
    bbox: [
      -105.534626,
      39.059714,
      -103.570219,
      40.071238
    ],
    territories: [
      {
        id: "co-denver-metro--denver",
        name: "Denver",
        zips: [
          "80010",
          "80011",
          "80012",
          "80014",
          "80022",
          "80202",
          "80203",
          "80205",
          "80206",
          "80207",
          "80209",
          "80211",
          "80216",
          "80218",
          "80220",
          "80222",
          "80224",
          "80230",
          "80231",
          "80237",
          "80238",
          "80239",
          "80246",
          "80247",
          "80264",
          "80266",
          "80290",
          "80293",
          "80294",
          "80603",
          "80642"
        ],
        bbox: [
          -105.150751,
          39.590322,
          -104.558754,
          39.938167
        ]
      },
      {
        id: "co-denver-metro--aurora",
        name: "Aurora",
        zips: [
          "80013",
          "80016",
          "80017",
          "80018",
          "80019",
          "80045",
          "80102",
          "80137",
          "80138",
          "80249"
        ],
        bbox: [
          -104.918416,
          39.528832,
          -104.457271,
          39.848928
        ]
      },
      {
        id: "co-denver-metro--lakewood",
        name: "Lakewood",
        zips: [
          "80033",
          "80204",
          "80214",
          "80215",
          "80226",
          "80227",
          "80228",
          "80232",
          "80235",
          "80401",
          "80465"
        ],
        bbox: [
          -105.211644,
          39.606821,
          -105.041445,
          39.773446
        ]
      },
      {
        id: "co-denver-metro--englewood",
        name: "Englewood",
        zips: [
          "80110",
          "80113",
          "80121",
          "80210",
          "80219",
          "80223",
          "80236"
        ],
        bbox: [
          -105.040997,
          39.611883,
          -104.953384,
          39.683632
        ]
      },
      {
        id: "co-denver-metro--littleton",
        name: "Littleton",
        zips: [
          "80120",
          "80122",
          "80123",
          "80126",
          "80127",
          "80128",
          "80129"
        ],
        bbox: [
          -105.122034,
          39.528715,
          -104.962225,
          39.636852
        ]
      },
      {
        id: "co-denver-metro--centennial",
        name: "Centennial",
        zips: [
          "80015",
          "80111",
          "80112",
          "80124"
        ],
        bbox: [
          -105.009326,
          39.56015,
          -104.705201,
          39.644218
        ]
      },
      {
        id: "co-denver-metro--castle-rock",
        name: "Castle Rock",
        zips: [
          "80104",
          "80108",
          "80109",
          "80116",
          "80134"
        ],
        bbox: [
          -104.933483,
          39.301394,
          -104.748552,
          39.444895
        ]
      },
      {
        id: "co-denver-metro--arvada",
        name: "Arvada",
        zips: [
          "80002",
          "80004",
          "80005",
          "80007",
          "80212",
          "80403"
        ],
        bbox: [
          -105.324969,
          39.775484,
          -105.019427,
          39.899475
        ]
      },
      {
        id: "co-denver-metro--westminster",
        name: "Westminster",
        zips: [
          "80003",
          "80020",
          "80021",
          "80023",
          "80030",
          "80031",
          "80221",
          "80234",
          "80241",
          "80260"
        ],
        bbox: [
          -105.179781,
          39.806107,
          -104.973537,
          39.980559
        ]
      }
    ],
    zipPoints: [
      {
        zip: "80002",
        lat: 39.794068,
        lon: -105.108298,
        bbox: [
          -105.165296,
          39.776254,
          -105.043822,
          39.805415
        ]
      },
      {
        zip: "80003",
        lat: 39.827025,
        lon: -105.064111,
        bbox: [
          -105.084053,
          39.800961,
          -105.034505,
          39.856563
        ]
      },
      {
        zip: "80004",
        lat: 39.814447,
        lon: -105.122924,
        bbox: [
          -105.169406,
          39.801663,
          -105.080518,
          39.827576
        ]
      },
      {
        zip: "80005",
        lat: 39.850513,
        lon: -105.130297,
        bbox: [
          -105.165554,
          39.81995,
          -105.081447,
          39.891408
        ]
      },
      {
        zip: "80007",
        lat: 39.866476,
        lon: -105.198745,
        bbox: [
          -105.24113,
          39.812457,
          -105.147142,
          39.914386
        ]
      },
      {
        zip: "80010",
        lat: 39.739815,
        lon: -104.861887,
        bbox: [
          -104.884659,
          39.710174,
          -104.827927,
          39.769177
        ]
      },
      {
        zip: "80011",
        lat: 39.743926,
        lon: -104.789898,
        bbox: [
          -104.853754,
          39.711271,
          -104.734601,
          39.776483
        ]
      },
      {
        zip: "80012",
        lat: 39.699766,
        lon: -104.837834,
        bbox: [
          -104.869783,
          39.678814,
          -104.809778,
          39.725619
        ]
      },
      {
        zip: "80013",
        lat: 39.66146,
        lon: -104.765766,
        bbox: [
          -104.810235,
          39.638465,
          -104.716148,
          39.682188
        ]
      },
      {
        zip: "80014",
        lat: 39.663552,
        lon: -104.837771,
        bbox: [
          -104.880381,
          39.638491,
          -104.808027,
          39.682125
        ]
      },
      {
        zip: "80015",
        lat: 39.627384,
        lon: -104.794973,
        bbox: [
          -104.877757,
          39.601123,
          -104.716617,
          39.658448
        ]
      },
      {
        zip: "80016",
        lat: 39.593885,
        lon: -104.723147,
        bbox: [
          -104.826874,
          39.551072,
          -104.642013,
          39.638552
        ]
      },
      {
        zip: "80017",
        lat: 39.69911,
        lon: -104.77343,
        bbox: [
          -104.811311,
          39.681918,
          -104.732682,
          39.725626
        ]
      },
      {
        zip: "80018",
        lat: 39.690699,
        lon: -104.680941,
        bbox: [
          -104.753671,
          39.638228,
          -104.603523,
          39.740835
        ]
      },
      {
        zip: "80019",
        lat: 39.786508,
        lon: -104.697203,
        bbox: [
          -104.762841,
          39.739995,
          -104.625022,
          39.823443
        ]
      },
      {
        zip: "80020",
        lat: 39.931247,
        lon: -105.074063,
        bbox: [
          -105.141321,
          39.869038,
          -105.013569,
          39.97526
        ]
      },
      {
        zip: "80021",
        lat: 39.891026,
        lon: -105.114476,
        bbox: [
          -105.166056,
          39.85301,
          -105.059702,
          39.939688
        ]
      },
      {
        zip: "80022",
        lat: 39.864515,
        lon: -104.788766,
        bbox: [
          -104.968863,
          39.783773,
          -104.58332,
          39.952624
        ]
      },
      {
        zip: "80023",
        lat: 39.97405,
        lon: -105.010094,
        bbox: [
          -105.058553,
          39.942943,
          -104.9594,
          40.014932
        ]
      },
      {
        zip: "80030",
        lat: 39.830082,
        lon: -105.03695,
        bbox: [
          -105.053282,
          39.816412,
          -105.015502,
          39.842448
        ]
      },
      {
        zip: "80031",
        lat: 39.875265,
        lon: -105.04042,
        bbox: [
          -105.074117,
          39.841759,
          -105.015338,
          39.914131
        ]
      },
      {
        zip: "80033",
        lat: 39.773157,
        lon: -105.102233,
        bbox: [
          -105.143412,
          39.754715,
          -105.061446,
          39.794658
        ]
      },
      {
        zip: "80045",
        lat: 39.747037,
        lon: -104.838423,
        bbox: [
          -104.847091,
          39.740206,
          -104.828271,
          39.754637
        ]
      },
      {
        zip: "80102",
        lat: 39.732132,
        lon: -104.438721,
        bbox: [
          -104.564629,
          39.469624,
          -104.295919,
          40.000822
        ]
      },
      {
        zip: "80104",
        lat: 39.302112,
        lon: -104.819674,
        bbox: [
          -104.897811,
          39.195838,
          -104.736765,
          39.41328
        ]
      },
      {
        zip: "80108",
        lat: 39.444376,
        lon: -104.853178,
        bbox: [
          -104.927815,
          39.37575,
          -104.762997,
          39.507446
        ]
      },
      {
        zip: "80109",
        lat: 39.364709,
        lon: -104.900578,
        bbox: [
          -104.942394,
          39.296944,
          -104.859801,
          39.427902
        ]
      },
      {
        zip: "80110",
        lat: 39.646161,
        lon: -105.009266,
        bbox: [
          -105.034955,
          39.621068,
          -104.98759,
          39.678684
        ]
      },
      {
        zip: "80111",
        lat: 39.612379,
        lon: -104.880205,
        bbox: [
          -104.926173,
          39.594724,
          -104.823348,
          39.645849
        ]
      },
      {
        zip: "80112",
        lat: 39.572875,
        lon: -104.858528,
        bbox: [
          -104.923045,
          39.536233,
          -104.790123,
          39.598689
        ]
      },
      {
        zip: "80113",
        lat: 39.642204,
        lon: -104.961808,
        bbox: [
          -104.992617,
          39.616831,
          -104.92246,
          39.6677
        ]
      },
      {
        zip: "80116",
        lat: 39.307034,
        lon: -104.719478,
        bbox: [
          -104.805527,
          39.165494,
          -104.662675,
          39.435105
        ]
      },
      {
        zip: "80120",
        lat: 39.592957,
        lon: -105.009476,
        bbox: [
          -105.04085,
          39.564288,
          -104.988019,
          39.629525
        ]
      },
      {
        zip: "80121",
        lat: 39.610419,
        lon: -104.954249,
        bbox: [
          -104.989463,
          39.594547,
          -104.922772,
          39.631462
        ]
      },
      {
        zip: "80122",
        lat: 39.580602,
        lon: -104.955731,
        bbox: [
          -104.991955,
          39.566025,
          -104.920709,
          39.596885
        ]
      },
      {
        zip: "80123",
        lat: 39.615765,
        lon: -105.069193,
        bbox: [
          -105.110167,
          39.5879,
          -105.016324,
          39.645708
        ]
      },
      {
        zip: "80124",
        lat: 39.531972,
        lon: -104.891716,
        bbox: [
          -104.923381,
          39.492703,
          -104.86731,
          39.566035
        ]
      },
      {
        zip: "80126",
        lat: 39.541278,
        lon: -104.962505,
        bbox: [
          -104.999088,
          39.510546,
          -104.904402,
          39.566155
        ]
      },
      {
        zip: "80127",
        lat: 39.522456,
        lon: -105.157756,
        bbox: [
          -105.240563,
          39.427311,
          -105.092839,
          39.639215
        ]
      },
      {
        zip: "80128",
        lat: 39.561491,
        lon: -105.079147,
        bbox: [
          -105.124112,
          39.488054,
          -105.027673,
          39.595257
        ]
      },
      {
        zip: "80129",
        lat: 39.545184,
        lon: -105.012034,
        bbox: [
          -105.036513,
          39.52177,
          -104.985128,
          39.568535
        ]
      },
      {
        zip: "80134",
        lat: 39.482832,
        lon: -104.779527,
        bbox: [
          -104.875023,
          39.412831,
          -104.66267,
          39.566091
        ]
      },
      {
        zip: "80137",
        lat: 39.708933,
        lon: -104.592394,
        bbox: [
          -104.679946,
          39.564797,
          -104.508155,
          39.884467
        ]
      },
      {
        zip: "80138",
        lat: 39.516444,
        lon: -104.671087,
        bbox: [
          -104.785308,
          39.434398,
          -104.58766,
          39.566088
        ]
      },
      {
        zip: "80202",
        lat: 39.751526,
        lon: -104.997673,
        bbox: [
          -105.012494,
          39.737782,
          -104.986105,
          39.766668
        ]
      },
      {
        zip: "80203",
        lat: 39.731419,
        lon: -104.982764,
        bbox: [
          -104.989996,
          39.716515,
          -104.97753,
          39.747596
        ]
      },
      {
        zip: "80204",
        lat: 39.734757,
        lon: -105.020678,
        bbox: [
          -105.053259,
          39.720925,
          -104.987393,
          39.753926
        ]
      },
      {
        zip: "80205",
        lat: 39.758864,
        lon: -104.963477,
        bbox: [
          -104.99723,
          39.743752,
          -104.940469,
          39.778844
        ]
      },
      {
        zip: "80206",
        lat: 39.730369,
        lon: -104.952511,
        bbox: [
          -104.965881,
          39.714661,
          -104.939457,
          39.746943
        ]
      },
      {
        zip: "80207",
        lat: 39.761385,
        lon: -104.916696,
        bbox: [
          -104.941203,
          39.7467,
          -104.882816,
          39.778302
        ]
      },
      {
        zip: "80209",
        lat: 39.706068,
        lon: -104.965604,
        bbox: [
          -104.992414,
          39.692952,
          -104.940612,
          39.718401
        ]
      },
      {
        zip: "80210",
        lat: 39.678048,
        lon: -104.962727,
        bbox: [
          -104.99046,
          39.652968,
          -104.940414,
          39.697488
        ]
      },
      {
        zip: "80211",
        lat: 39.767204,
        lon: -105.020072,
        bbox: [
          -105.043944,
          39.743389,
          -104.998115,
          39.784387
        ]
      },
      {
        zip: "80212",
        lat: 39.771687,
        lon: -105.04821,
        bbox: [
          -105.065008,
          39.74395,
          -105.03458,
          39.799284
        ]
      },
      {
        zip: "80214",
        lat: 39.74204,
        lon: -105.071222,
        bbox: [
          -105.092577,
          39.724479,
          -105.052186,
          39.762099
        ]
      },
      {
        zip: "80215",
        lat: 39.744124,
        lon: -105.115842,
        bbox: [
          -105.147096,
          39.72403,
          -105.090758,
          39.762029
        ]
      },
      {
        zip: "80216",
        lat: 39.78656,
        lon: -104.961957,
        bbox: [
          -105.006465,
          39.75933,
          -104.889376,
          39.81483
        ]
      },
      {
        zip: "80218",
        lat: 39.731168,
        lon: -104.970715,
        bbox: [
          -104.978527,
          39.71413,
          -104.959307,
          39.74821
        ]
      },
      {
        zip: "80219",
        lat: 39.694942,
        lon: -105.034278,
        bbox: [
          -105.053278,
          39.666139,
          -105.013328,
          39.725427
        ]
      },
      {
        zip: "80220",
        lat: 39.733782,
        lon: -104.916465,
        bbox: [
          -104.94189,
          39.715874,
          -104.883993,
          39.747953
        ]
      },
      {
        zip: "80221",
        lat: 39.81562,
        lon: -105.010335,
        bbox: [
          -105.044018,
          39.783135,
          -104.983134,
          39.849077
        ]
      },
      {
        zip: "80222",
        lat: 39.671314,
        lon: -104.92823,
        bbox: [
          -104.943026,
          39.650938,
          -104.911152,
          39.69299
        ]
      },
      {
        zip: "80223",
        lat: 39.696452,
        lon: -105.00213,
        bbox: [
          -105.018673,
          39.660455,
          -104.987488,
          39.725784
        ]
      },
      {
        zip: "80224",
        lat: 39.688065,
        lon: -104.911575,
        bbox: [
          -104.92234,
          39.649712,
          -104.900801,
          39.717512
        ]
      },
      {
        zip: "80226",
        lat: 39.710817,
        lon: -105.091555,
        bbox: [
          -105.131152,
          39.690319,
          -105.052068,
          39.7258
        ]
      },
      {
        zip: "80227",
        lat: 39.663331,
        lon: -105.105334,
        bbox: [
          -105.179708,
          39.637422,
          -105.046892,
          39.682291
        ]
      },
      {
        zip: "80228",
        lat: 39.691878,
        lon: -105.157264,
        bbox: [
          -105.193665,
          39.65681,
          -105.124301,
          39.725286
        ]
      },
      {
        zip: "80230",
        lat: 39.720338,
        lon: -104.889308,
        bbox: [
          -104.912781,
          39.707027,
          -104.870596,
          39.733017
        ]
      },
      {
        zip: "80231",
        lat: 39.671225,
        lon: -104.887861,
        bbox: [
          -104.907315,
          39.650665,
          -104.866051,
          39.704781
        ]
      },
      {
        zip: "80232",
        lat: 39.688915,
        lon: -105.089781,
        bbox: [
          -105.129361,
          39.676876,
          -105.052231,
          39.696789
        ]
      },
      {
        zip: "80234",
        lat: 39.912067,
        lon: -105.00526,
        bbox: [
          -105.025065,
          39.882868,
          -104.987422,
          39.943117
        ]
      },
      {
        zip: "80235",
        lat: 39.646163,
        lon: -105.089036,
        bbox: [
          -105.131719,
          39.638243,
          -105.053074,
          39.653912
        ]
      },
      {
        zip: "80236",
        lat: 39.651633,
        lon: -105.039699,
        bbox: [
          -105.053421,
          39.631386,
          -105.015733,
          39.667782
        ]
      },
      {
        zip: "80237",
        lat: 39.639949,
        lon: -104.901772,
        bbox: [
          -104.931873,
          39.624071,
          -104.880086,
          39.653114
        ]
      },
      {
        zip: "80238",
        lat: 39.777268,
        lon: -104.880816,
        bbox: [
          -104.903569,
          39.747426,
          -104.846916,
          39.812847
        ]
      },
      {
        zip: "80239",
        lat: 39.788013,
        lon: -104.833292,
        bbox: [
          -104.88606,
          39.763469,
          -104.783909,
          39.812986
        ]
      },
      {
        zip: "80241",
        lat: 39.928773,
        lon: -104.954898,
        bbox: [
          -104.98987,
          39.913818,
          -104.921847,
          39.943075
        ]
      },
      {
        zip: "80246",
        lat: 39.704618,
        lon: -104.931377,
        bbox: [
          -104.942725,
          39.692404,
          -104.920628,
          39.716255
        ]
      },
      {
        zip: "80247",
        lat: 39.696849,
        lon: -104.881294,
        bbox: [
          -104.904505,
          39.674765,
          -104.865942,
          39.711281
        ]
      },
      {
        zip: "80249",
        lat: 39.849632,
        lon: -104.694989,
        bbox: [
          -104.791054,
          39.769181,
          -104.599581,
          39.914178
        ]
      },
      {
        zip: "80260",
        lat: 39.867047,
        lon: -105.005688,
        bbox: [
          -105.026954,
          39.846757,
          -104.98571,
          39.885362
        ]
      },
      {
        zip: "80264",
        lat: 39.742477,
        lon: -104.985482,
        bbox: [
          -104.986116,
          39.741675,
          -104.984846,
          39.743279
        ]
      },
      {
        zip: "80266",
        lat: 39.790007,
        lon: -104.900321,
        bbox: [
          -104.903338,
          39.785571,
          -104.897354,
          39.793535
        ]
      },
      {
        zip: "80290",
        lat: 39.744092,
        lon: -104.986754,
        bbox: [
          -104.987419,
          39.743279,
          -104.986115,
          39.744889
        ]
      },
      {
        zip: "80293",
        lat: 39.746079,
        lon: -104.98972,
        bbox: [
          -104.990541,
          39.745446,
          -104.988902,
          39.746715
        ]
      },
      {
        zip: "80294",
        lat: 39.749794,
        lon: -104.989712,
        bbox: [
          -104.991196,
          39.74865,
          -104.988227,
          39.750941
        ]
      },
      {
        zip: "80401",
        lat: 39.716726,
        lon: -105.232887,
        bbox: [
          -105.334456,
          39.652408,
          -105.123617,
          39.77353
        ]
      },
      {
        zip: "80403",
        lat: 39.832275,
        lon: -105.320098,
        bbox: [
          -105.448767,
          39.733671,
          -105.141441,
          39.94799
        ]
      },
      {
        zip: "80465",
        lat: 39.604346,
        lon: -105.215226,
        bbox: [
          -105.290829,
          39.513255,
          -105.128565,
          39.711905
        ]
      },
      {
        zip: "80603",
        lat: 39.984564,
        lon: -104.745397,
        bbox: [
          -104.961427,
          39.885209,
          -104.583437,
          40.066011
        ]
      },
      {
        zip: "80642",
        lat: 40.05339,
        lon: -104.615571,
        bbox: [
          -104.704305,
          39.884048,
          -104.489312,
          40.21814
        ]
      }
    ]
  },
  {
    id: "co-colorado-springs",
    name: "Colorado Springs",
    market: "Colorado Springs",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -105.154206,
      38.470592,
      -103.969891,
      39.178888
    ],
    territories: [
      {
        id: "co-colorado-springs--colorado-springs",
        name: "Colorado Springs",
        zips: [
          "80809",
          "80829",
          "80831",
          "80840",
          "80903",
          "80904",
          "80905",
          "80906",
          "80907",
          "80908",
          "80909",
          "80910",
          "80914",
          "80915",
          "80916",
          "80917",
          "80918",
          "80919",
          "80920",
          "80921",
          "80922",
          "80923",
          "80924",
          "80926",
          "80927",
          "80929",
          "80938",
          "80939",
          "80951"
        ],
        bbox: [
          -104.950507,
          38.690094,
          -104.553671,
          39.061484
        ]
      },
      {
        id: "co-colorado-springs--fountain",
        name: "Fountain",
        zips: [
          "80817",
          "80911",
          "80913",
          "80925",
          "80928",
          "81008"
        ],
        bbox: [
          -104.801865,
          38.546363,
          -104.584135,
          38.793374
        ]
      }
    ],
    zipPoints: [
      {
        zip: "80809",
        lat: 38.865027,
        lon: -104.997359,
        bbox: [
          -105.072529,
          38.797821,
          -104.907613,
          38.949424
        ]
      },
      {
        zip: "80817",
        lat: 38.583374,
        lon: -104.67411,
        bbox: [
          -104.766742,
          38.407148,
          -104.567087,
          38.767961
        ]
      },
      {
        zip: "80829",
        lat: 38.829173,
        lon: -104.932922,
        bbox: [
          -104.988674,
          38.791561,
          -104.886178,
          38.867862
        ]
      },
      {
        zip: "80831",
        lat: 38.988657,
        lon: -104.511738,
        bbox: [
          -104.66903,
          38.852512,
          -104.385745,
          39.158179
        ]
      },
      {
        zip: "80840",
        lat: 39.000397,
        lon: -104.854431,
        bbox: [
          -104.910764,
          38.941169,
          -104.801274,
          39.042362
        ]
      },
      {
        zip: "80903",
        lat: 38.832473,
        lon: -104.813419,
        bbox: [
          -104.836153,
          38.803377,
          -104.789168,
          38.862455
        ]
      },
      {
        zip: "80904",
        lat: 38.863248,
        lon: -104.871987,
        bbox: [
          -104.917077,
          38.824618,
          -104.835573,
          38.896768
        ]
      },
      {
        zip: "80905",
        lat: 38.818638,
        lon: -104.836432,
        bbox: [
          -104.859666,
          38.795703,
          -104.797502,
          38.856689
        ]
      },
      {
        zip: "80906",
        lat: 38.767417,
        lon: -104.870217,
        bbox: [
          -104.939754,
          38.696136,
          -104.758425,
          38.831977
        ]
      },
      {
        zip: "80907",
        lat: 38.879109,
        lon: -104.821344,
        bbox: [
          -104.873581,
          38.851706,
          -104.767864,
          38.903811
        ]
      },
      {
        zip: "80908",
        lat: 39.046269,
        lon: -104.690951,
        bbox: [
          -104.798133,
          38.936529,
          -104.598259,
          39.129681
        ]
      },
      {
        zip: "80909",
        lat: 38.852566,
        lon: -104.774326,
        bbox: [
          -104.803595,
          38.828987,
          -104.745801,
          38.879212
        ]
      },
      {
        zip: "80910",
        lat: 38.811764,
        lon: -104.774261,
        bbox: [
          -104.803686,
          38.777343,
          -104.747093,
          38.833805
        ]
      },
      {
        zip: "80911",
        lat: 38.753231,
        lon: -104.719528,
        bbox: [
          -104.771158,
          38.715483,
          -104.681831,
          38.781741
        ]
      },
      {
        zip: "80913",
        lat: 38.700054,
        lon: -104.762677,
        bbox: [
          -104.830485,
          38.634049,
          -104.718862,
          38.765709
        ]
      },
      {
        zip: "80914",
        lat: 38.823694,
        lon: -104.705375,
        bbox: [
          -104.720271,
          38.80614,
          -104.692071,
          38.832949
        ]
      },
      {
        zip: "80915",
        lat: 38.852731,
        lon: -104.716538,
        bbox: [
          -104.750419,
          38.827454,
          -104.680616,
          38.877383
        ]
      },
      {
        zip: "80916",
        lat: 38.803239,
        lon: -104.712121,
        bbox: [
          -104.76336,
          38.766133,
          -104.653412,
          38.840124
        ]
      },
      {
        zip: "80917",
        lat: 38.886841,
        lon: -104.740471,
        bbox: [
          -104.77409,
          38.867782,
          -104.719493,
          38.913271
        ]
      },
      {
        zip: "80918",
        lat: 38.911552,
        lon: -104.780293,
        bbox: [
          -104.830019,
          38.887721,
          -104.73364,
          38.938039
        ]
      },
      {
        zip: "80919",
        lat: 38.927948,
        lon: -104.880258,
        bbox: [
          -104.936459,
          38.863682,
          -104.812713,
          38.97254
        ]
      },
      {
        zip: "80920",
        lat: 38.955789,
        lon: -104.771877,
        bbox: [
          -104.814061,
          38.930173,
          -104.719819,
          38.984257
        ]
      },
      {
        zip: "80921",
        lat: 39.026507,
        lon: -104.881575,
        bbox: [
          -105.016185,
          38.954412,
          -104.757219,
          39.100048
        ]
      },
      {
        zip: "80922",
        lat: 38.88995,
        lon: -104.700832,
        bbox: [
          -104.719888,
          38.867983,
          -104.682712,
          38.912343
        ]
      },
      {
        zip: "80923",
        lat: 38.926735,
        lon: -104.714341,
        bbox: [
          -104.756821,
          38.904302,
          -104.678168,
          38.941367
        ]
      },
      {
        zip: "80924",
        lat: 38.967295,
        lon: -104.721983,
        bbox: [
          -104.765774,
          38.940307,
          -104.700382,
          38.98533
        ]
      },
      {
        zip: "80925",
        lat: 38.761529,
        lon: -104.644406,
        bbox: [
          -104.703518,
          38.693955,
          -104.608266,
          38.824493
        ]
      },
      {
        zip: "80926",
        lat: 38.643138,
        lon: -104.92443,
        bbox: [
          -105.055006,
          38.54917,
          -104.807618,
          38.74751
        ]
      },
      {
        zip: "80927",
        lat: 38.9283,
        lon: -104.658772,
        bbox: [
          -104.682942,
          38.911793,
          -104.62753,
          38.940643
        ]
      },
      {
        zip: "80928",
        lat: 38.645123,
        lon: -104.442676,
        bbox: [
          -104.628857,
          38.519843,
          -104.275073,
          38.797963
        ]
      },
      {
        zip: "80929",
        lat: 38.824594,
        lon: -104.608368,
        bbox: [
          -104.701522,
          38.766362,
          -104.551813,
          38.860415
        ]
      },
      {
        zip: "80938",
        lat: 38.901589,
        lon: -104.659223,
        bbox: [
          -104.682869,
          38.868878,
          -104.628686,
          38.926485
        ]
      },
      {
        zip: "80939",
        lat: 38.877883,
        lon: -104.677475,
        bbox: [
          -104.682808,
          38.868112,
          -104.673403,
          38.886805
        ]
      },
      {
        zip: "80951",
        lat: 38.884046,
        lon: -104.655598,
        bbox: [
          -104.682776,
          38.853189,
          -104.613762,
          38.929902
        ]
      },
      {
        zip: "81008",
        lat: 38.407645,
        lon: -104.593538,
        bbox: [
          -104.690866,
          38.280383,
          -104.471333,
          38.582292
        ]
      }
    ]
  },
  {
    id: "co-front-range-north",
    name: "Front Range North",
    market: "Boulder / Fort Collins",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -106.405216,
      39.825764,
      -103.363438,
      41.089027
    ],
    territories: [
      {
        id: "co-front-range-north--boulder",
        name: "Boulder",
        zips: [
          "80301",
          "80302",
          "80303",
          "80304",
          "80305",
          "80310"
        ],
        bbox: [
          -105.311298,
          39.945915,
          -105.168507,
          40.105412
        ]
      },
      {
        id: "co-front-range-north--longmont",
        name: "Longmont",
        zips: [
          "80501",
          "80503",
          "80504"
        ],
        bbox: [
          -105.192763,
          40.120403,
          -104.984314,
          40.217087
        ]
      },
      {
        id: "co-front-range-north--fort-collins",
        name: "Fort Collins",
        zips: [
          "80512",
          "80521",
          "80524",
          "80525",
          "80526",
          "80528",
          "80538",
          "80547"
        ],
        bbox: [
          -105.171302,
          40.458758,
          -104.973116,
          40.652729
        ]
      },
      {
        id: "co-front-range-north--loveland",
        name: "Loveland",
        zips: [
          "80534",
          "80537"
        ],
        bbox: [
          -105.175403,
          40.339634,
          -104.946546,
          40.475
        ]
      },
      {
        id: "co-front-range-north--greeley",
        name: "Greeley",
        zips: [
          "80543",
          "80550",
          "80620",
          "80631",
          "80634"
        ],
        bbox: [
          -104.930548,
          40.369373,
          -104.596364,
          40.489272
        ]
      }
    ],
    zipPoints: [
      {
        zip: "80301",
        lat: 40.047934,
        lon: -105.198734,
        bbox: [
          -105.282585,
          40.014549,
          -105.108385,
          40.088873
        ]
      },
      {
        zip: "80302",
        lat: 40.0306,
        lon: -105.355378,
        bbox: [
          -105.520605,
          39.930357,
          -105.23575,
          40.160886
        ]
      },
      {
        zip: "80303",
        lat: 39.974221,
        lon: -105.212034,
        bbox: [
          -105.272732,
          39.913986,
          -105.131207,
          40.01946
        ]
      },
      {
        zip: "80304",
        lat: 40.045531,
        lon: -105.290018,
        bbox: [
          -105.323767,
          40.019771,
          -105.258383,
          40.080015
        ]
      },
      {
        zip: "80305",
        lat: 39.977322,
        lon: -105.248811,
        bbox: [
          -105.286238,
          39.95102,
          -105.212823,
          40.000332
        ]
      },
      {
        zip: "80310",
        lat: 40.004467,
        lon: -105.262278,
        bbox: [
          -105.2768,
          39.993326,
          -105.245843,
          40.01175
        ]
      },
      {
        zip: "80501",
        lat: 40.164783,
        lon: -105.102065,
        bbox: [
          -105.14026,
          40.134133,
          -105.055274,
          40.203293
        ]
      },
      {
        zip: "80503",
        lat: 40.169214,
        lon: -105.207238,
        bbox: [
          -105.320747,
          40.072669,
          -105.128573,
          40.28685
        ]
      },
      {
        zip: "80504",
        lat: 40.165221,
        lon: -105.030286,
        bbox: [
          -105.157988,
          40.059126,
          -104.88571,
          40.272423
        ]
      },
      {
        zip: "80512",
        lat: 40.630016,
        lon: -105.568239,
        bbox: [
          -105.892203,
          40.476829,
          -105.143433,
          40.801056
        ]
      },
      {
        zip: "80521",
        lat: 40.593706,
        lon: -105.126777,
        bbox: [
          -105.173954,
          40.562735,
          -105.076331,
          40.629737
        ]
      },
      {
        zip: "80524",
        lat: 40.648087,
        lon: -105.021441,
        bbox: [
          -105.171851,
          40.530325,
          -104.850958,
          40.841545
        ]
      },
      {
        zip: "80525",
        lat: 40.527953,
        lon: -105.042501,
        bbox: [
          -105.096443,
          40.460902,
          -104.962854,
          40.578134
        ]
      },
      {
        zip: "80526",
        lat: 40.517376,
        lon: -105.132616,
        bbox: [
          -105.200165,
          40.451004,
          -105.078933,
          40.584517
        ]
      },
      {
        zip: "80528",
        lat: 40.493413,
        lon: -105.000762,
        bbox: [
          -105.048985,
          40.457506,
          -104.944032,
          40.537642
        ]
      },
      {
        zip: "80534",
        lat: 40.331903,
        lon: -104.935192,
        bbox: [
          -104.993578,
          40.261999,
          -104.856144,
          40.407372
        ]
      },
      {
        zip: "80537",
        lat: 40.383053,
        lon: -105.202756,
        bbox: [
          -105.403557,
          40.265266,
          -104.980417,
          40.482382
        ]
      },
      {
        zip: "80538",
        lat: 40.48175,
        lon: -105.168186,
        bbox: [
          -105.355525,
          40.401435,
          -104.944222,
          40.595341
        ]
      },
      {
        zip: "80543",
        lat: 40.346447,
        lon: -104.853176,
        bbox: [
          -104.907616,
          40.284334,
          -104.759623,
          40.406815
        ]
      },
      {
        zip: "80547",
        lat: 40.529274,
        lon: -104.96345,
        bbox: [
          -104.995905,
          40.491703,
          -104.944099,
          40.57745
        ]
      },
      {
        zip: "80550",
        lat: 40.482115,
        lon: -104.902248,
        bbox: [
          -104.992227,
          40.40679,
          -104.832157,
          40.567106
        ]
      },
      {
        zip: "80620",
        lat: 40.374229,
        lon: -104.713353,
        bbox: [
          -104.756198,
          40.354525,
          -104.674202,
          40.391989
        ]
      },
      {
        zip: "80631",
        lat: 40.442169,
        lon: -104.678032,
        bbox: [
          -104.874304,
          40.3484,
          -104.50788,
          40.523825
        ]
      },
      {
        zip: "80634",
        lat: 40.400768,
        lon: -104.792188,
        bbox: [
          -104.879883,
          40.346817,
          -104.713118,
          40.447716
        ]
      }
    ]
  },
  {
    id: "in-indianapolis-metro",
    name: "Indianapolis Metro",
    market: "Indianapolis",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -86.762012,
      39.551295,
      -85.795178,
      40.268392
    ],
    territories: [
      {
        id: "in-indianapolis-metro--indianapolis",
        name: "Indianapolis",
        zips: [
          "46107",
          "46113",
          "46126",
          "46140",
          "46142",
          "46143",
          "46158",
          "46163",
          "46183",
          "46201",
          "46202",
          "46203",
          "46204",
          "46205",
          "46206",
          "46208",
          "46214",
          "46216",
          "46217",
          "46218",
          "46219",
          "46220",
          "46221",
          "46222",
          "46224",
          "46225",
          "46226",
          "46227",
          "46228",
          "46229",
          "46235",
          "46237",
          "46239",
          "46241",
          "46254",
          "46259",
          "46278"
        ],
        bbox: [
          -86.35938,
          39.60856,
          -85.90612,
          39.951009
        ]
      },
      {
        id: "in-indianapolis-metro--fishers",
        name: "Fishers",
        zips: [
          "46037",
          "46038",
          "46040",
          "46055",
          "46064",
          "46236",
          "46256"
        ],
        bbox: [
          -86.093417,
          39.9209,
          -85.844939,
          40.006966
        ]
      },
      {
        id: "in-indianapolis-metro--carmel",
        name: "Carmel",
        zips: [
          "46032",
          "46033",
          "46240",
          "46250",
          "46260",
          "46268",
          "46280",
          "46290"
        ],
        bbox: [
          -86.258667,
          39.919878,
          -86.006101,
          40.009318
        ]
      },
      {
        id: "in-indianapolis-metro--noblesville",
        name: "Noblesville",
        zips: [
          "46034",
          "46060",
          "46062"
        ],
        bbox: [
          -86.108597,
          39.977538,
          -85.843976,
          40.110924
        ]
      },
      {
        id: "in-indianapolis-metro--westfield",
        name: "Westfield",
        zips: [
          "46069",
          "46074",
          "46077"
        ],
        bbox: [
          -86.253514,
          39.990646,
          -86.07737,
          40.10969
        ]
      },
      {
        id: "in-indianapolis-metro--avon",
        name: "Avon",
        zips: [
          "46122",
          "46123",
          "46168",
          "46231"
        ],
        bbox: [
          -86.467687,
          39.710886,
          -86.316189,
          39.813215
        ]
      },
      {
        id: "in-indianapolis-metro--brownsburg",
        name: "Brownsburg",
        zips: [
          "46112",
          "46167",
          "46234"
        ],
        bbox: [
          -86.448623,
          39.788399,
          -86.317781,
          39.884938
        ]
      }
    ],
    zipPoints: [
      {
        zip: "46032",
        lat: 39.965376,
        lon: -86.171045,
        bbox: [
          -86.240828,
          39.926088,
          -86.112427,
          40.014704
        ]
      },
      {
        zip: "46033",
        lat: 39.979732,
        lon: -86.085957,
        bbox: [
          -86.131579,
          39.930478,
          -86.023212,
          40.022163
        ]
      },
      {
        zip: "46034",
        lat: 40.132904,
        lon: -86.041288,
        bbox: [
          -86.137373,
          40.091903,
          -85.939452,
          40.176366
        ]
      },
      {
        zip: "46037",
        lat: 39.960778,
        lon: -85.944472,
        bbox: [
          -86.029468,
          39.927,
          -85.862075,
          39.99214
        ]
      },
      {
        zip: "46038",
        lat: 39.967219,
        lon: -86.017156,
        bbox: [
          -86.076281,
          39.92695,
          -85.942453,
          40.001032
        ]
      },
      {
        zip: "46040",
        lat: 39.927756,
        lon: -85.834168,
        bbox: [
          -85.918941,
          39.871358,
          -85.769861,
          39.97644
        ]
      },
      {
        zip: "46055",
        lat: 39.886245,
        lon: -85.904041,
        bbox: [
          -85.954013,
          39.837137,
          -85.833611,
          39.953486
        ]
      },
      {
        zip: "46060",
        lat: 40.066138,
        lon: -85.931371,
        bbox: [
          -86.033721,
          39.983842,
          -85.843749,
          40.177917
        ]
      },
      {
        zip: "46062",
        lat: 40.061432,
        lon: -86.055226,
        bbox: [
          -86.119462,
          40.000049,
          -85.964367,
          40.116701
        ]
      },
      {
        zip: "46064",
        lat: 39.984723,
        lon: -85.747017,
        bbox: [
          -85.86238,
          39.915489,
          -85.633729,
          40.053575
        ]
      },
      {
        zip: "46069",
        lat: 40.138276,
        lon: -86.231458,
        bbox: [
          -86.356419,
          40.038661,
          -86.128083,
          40.223018
        ]
      },
      {
        zip: "46074",
        lat: 40.036496,
        lon: -86.172915,
        bbox: [
          -86.241227,
          39.973518,
          -86.099323,
          40.095836
        ]
      },
      {
        zip: "46077",
        lat: 39.982792,
        lon: -86.283472,
        bbox: [
          -86.35539,
          39.914401,
          -86.221453,
          40.056092
        ]
      },
      {
        zip: "46107",
        lat: 39.716623,
        lon: -86.091616,
        bbox: [
          -86.115558,
          39.694306,
          -86.063593,
          39.734507
        ]
      },
      {
        zip: "46112",
        lat: 39.865598,
        lon: -86.382135,
        bbox: [
          -86.439729,
          39.799053,
          -86.325889,
          39.938693
        ]
      },
      {
        zip: "46113",
        lat: 39.634982,
        lon: -86.305523,
        bbox: [
          -86.35552,
          39.595925,
          -86.252024,
          39.672396
        ]
      },
      {
        zip: "46122",
        lat: 39.768215,
        lon: -86.547494,
        bbox: [
          -86.675038,
          39.687599,
          -86.417725,
          39.841722
        ]
      },
      {
        zip: "46123",
        lat: 39.765002,
        lon: -86.400114,
        bbox: [
          -86.462014,
          39.718499,
          -86.326703,
          39.800416
        ]
      },
      {
        zip: "46126",
        lat: 39.620534,
        lon: -85.88694,
        bbox: [
          -85.952187,
          39.568879,
          -85.809859,
          39.697828
        ]
      },
      {
        zip: "46140",
        lat: 39.803584,
        lon: -85.770488,
        bbox: [
          -85.953478,
          39.687349,
          -85.613578,
          39.937687
        ]
      },
      {
        zip: "46142",
        lat: 39.620297,
        lon: -86.176365,
        bbox: [
          -86.250133,
          39.600801,
          -86.10627,
          39.635785
        ]
      },
      {
        zip: "46143",
        lat: 39.594865,
        lon: -86.113218,
        bbox: [
          -86.250821,
          39.5476,
          -85.971401,
          39.637444
        ]
      },
      {
        zip: "46158",
        lat: 39.582771,
        lon: -86.373997,
        bbox: [
          -86.480405,
          39.490432,
          -86.249746,
          39.664045
        ]
      },
      {
        zip: "46163",
        lat: 39.728692,
        lon: -85.904346,
        bbox: [
          -85.961165,
          39.682475,
          -85.838234,
          39.777867
        ]
      },
      {
        zip: "46167",
        lat: 39.876722,
        lon: -86.469797,
        bbox: [
          -86.533815,
          39.824119,
          -86.406871,
          39.923658
        ]
      },
      {
        zip: "46168",
        lat: 39.689808,
        lon: -86.392548,
        bbox: [
          -86.473086,
          39.63074,
          -86.3265,
          39.734384
        ]
      },
      {
        zip: "46183",
        lat: 39.653964,
        lon: -86.28129,
        bbox: [
          -86.283993,
          39.65092,
          -86.278737,
          39.656305
        ]
      },
      {
        zip: "46201",
        lat: 39.773669,
        lon: -86.10956,
        bbox: [
          -86.139844,
          39.755086,
          -86.082966,
          39.791211
        ]
      },
      {
        zip: "46202",
        lat: 39.78368,
        lon: -86.161913,
        bbox: [
          -86.196888,
          39.760406,
          -86.130611,
          39.80027
        ]
      },
      {
        zip: "46203",
        lat: 39.736808,
        lon: -86.095848,
        bbox: [
          -86.151173,
          39.694587,
          -86.044655,
          39.763024
        ]
      },
      {
        zip: "46204",
        lat: 39.771287,
        lon: -86.157042,
        bbox: [
          -86.175804,
          39.761219,
          -86.141726,
          39.784309
        ]
      },
      {
        zip: "46205",
        lat: 39.828089,
        lon: -86.134989,
        bbox: [
          -86.157192,
          39.797326,
          -86.102712,
          39.849861
        ]
      },
      {
        zip: "46206",
        lat: 39.760267,
        lon: -86.161071,
        bbox: [
          -86.16202,
          39.75901,
          -86.160117,
          39.761523
        ]
      },
      {
        zip: "46208",
        lat: 39.823102,
        lon: -86.173021,
        bbox: [
          -86.19715,
          39.791089,
          -86.154373,
          39.868581
        ]
      },
      {
        zip: "46214",
        lat: 39.79171,
        lon: -86.290065,
        bbox: [
          -86.312123,
          39.760383,
          -86.266664,
          39.823561
        ]
      },
      {
        zip: "46216",
        lat: 39.865958,
        lon: -86.009333,
        bbox: [
          -86.027232,
          39.84785,
          -85.989817,
          39.891035
        ]
      },
      {
        zip: "46217",
        lat: 39.672557,
        lon: -86.193377,
        bbox: [
          -86.246391,
          39.633734,
          -86.156214,
          39.722464
        ]
      },
      {
        zip: "46218",
        lat: 39.80713,
        lon: -86.099554,
        bbox: [
          -86.13803,
          39.785598,
          -86.060658,
          39.827562
        ]
      },
      {
        zip: "46219",
        lat: 39.783128,
        lon: -86.044464,
        bbox: [
          -86.087555,
          39.75428,
          -86.00817,
          39.815072
        ]
      },
      {
        zip: "46220",
        lat: 39.867612,
        lon: -86.108158,
        bbox: [
          -86.157853,
          39.846808,
          -86.045508,
          39.890569
        ]
      },
      {
        zip: "46221",
        lat: 39.692845,
        lon: -86.236706,
        bbox: [
          -86.311269,
          39.633055,
          -86.169163,
          39.764436
        ]
      },
      {
        zip: "46222",
        lat: 39.790872,
        lon: -86.214721,
        bbox: [
          -86.244654,
          39.756239,
          -86.173197,
          39.824605
        ]
      },
      {
        zip: "46224",
        lat: 39.795457,
        lon: -86.25621,
        bbox: [
          -86.275825,
          39.761911,
          -86.234228,
          39.823854
        ]
      },
      {
        zip: "46225",
        lat: 39.74058,
        lon: -86.162918,
        bbox: [
          -86.18972,
          39.71494,
          -86.146119,
          39.765883
        ]
      },
      {
        zip: "46226",
        lat: 39.839665,
        lon: -86.051171,
        bbox: [
          -86.109384,
          39.810975,
          -86.005521,
          39.876274
        ]
      },
      {
        zip: "46227",
        lat: 39.676083,
        lon: -86.131447,
        bbox: [
          -86.158589,
          39.6351,
          -86.098767,
          39.72299
        ]
      },
      {
        zip: "46228",
        lat: 39.848733,
        lon: -86.200392,
        bbox: [
          -86.229612,
          39.823756,
          -86.159827,
          39.868406
        ]
      },
      {
        zip: "46229",
        lat: 39.788509,
        lon: -85.97801,
        bbox: [
          -86.00982,
          39.762147,
          -85.933333,
          39.816923
        ]
      },
      {
        zip: "46231",
        lat: 39.721027,
        lon: -86.327052,
        bbox: [
          -86.370663,
          39.658144,
          -86.288249,
          39.764079
        ]
      },
      {
        zip: "46234",
        lat: 39.810749,
        lon: -86.326621,
        bbox: [
          -86.362754,
          39.761558,
          -86.298355,
          39.859269
        ]
      },
      {
        zip: "46235",
        lat: 39.837808,
        lon: -85.976536,
        bbox: [
          -86.010241,
          39.811586,
          -85.938067,
          39.877017
        ]
      },
      {
        zip: "46236",
        lat: 39.891333,
        lon: -85.967646,
        bbox: [
          -86.010281,
          39.844463,
          -85.936134,
          39.93107
        ]
      },
      {
        zip: "46237",
        lat: 39.672459,
        lon: -86.07587,
        bbox: [
          -86.132886,
          39.63585,
          -86.044468,
          39.723234
        ]
      },
      {
        zip: "46239",
        lat: 39.723101,
        lon: -86.00038,
        bbox: [
          -86.053032,
          39.675566,
          -85.942144,
          39.76993
        ]
      },
      {
        zip: "46240",
        lat: 39.906962,
        lon: -86.123745,
        bbox: [
          -86.157867,
          39.882586,
          -86.073648,
          39.930295
        ]
      },
      {
        zip: "46241",
        lat: 39.7239,
        lon: -86.268428,
        bbox: [
          -86.326616,
          39.663274,
          -86.196589,
          39.765176
        ]
      },
      {
        zip: "46250",
        lat: 39.904038,
        lon: -86.068604,
        bbox: [
          -86.104239,
          39.883171,
          -86.036593,
          39.930665
        ]
      },
      {
        zip: "46254",
        lat: 39.84799,
        lon: -86.269368,
        bbox: [
          -86.31258,
          39.820084,
          -86.226004,
          39.886512
        ]
      },
      {
        zip: "46256",
        lat: 39.906835,
        lon: -86.011502,
        bbox: [
          -86.046133,
          39.86507,
          -85.936769,
          39.941865
        ]
      },
      {
        zip: "46259",
        lat: 39.650762,
        lon: -85.986925,
        bbox: [
          -86.045121,
          39.60068,
          -85.930453,
          39.697049
        ]
      },
      {
        zip: "46260",
        lat: 39.897511,
        lon: -86.179352,
        bbox: [
          -86.207789,
          39.862107,
          -86.153064,
          39.930186
        ]
      },
      {
        zip: "46268",
        lat: 39.897697,
        lon: -86.232563,
        bbox: [
          -86.266951,
          39.867159,
          -86.201749,
          39.934161
        ]
      },
      {
        zip: "46278",
        lat: 39.893899,
        lon: -86.296082,
        bbox: [
          -86.334089,
          39.851956,
          -86.259808,
          39.925073
        ]
      },
      {
        zip: "46280",
        lat: 39.937157,
        lon: -86.117959,
        bbox: [
          -86.157868,
          39.926871,
          -86.06492,
          39.956201
        ]
      },
      {
        zip: "46290",
        lat: 39.933839,
        lon: -86.16267,
        bbox: [
          -86.178763,
          39.92684,
          -86.145887,
          39.941657
        ]
      }
    ]
  },
  {
    id: "in-fort-wayne",
    name: "Fort Wayne",
    market: "Fort Wayne",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -85.381104,
      40.888071,
      -84.760094,
      41.299293
    ],
    territories: [
      {
        id: "in-fort-wayne--fort-wayne",
        name: "Fort Wayne",
        zips: [
          "46774",
          "46802",
          "46803",
          "46804",
          "46805",
          "46806",
          "46807",
          "46808",
          "46809",
          "46814",
          "46815",
          "46816",
          "46818",
          "46819",
          "46825",
          "46835",
          "46845"
        ],
        bbox: [
          -85.32753,
          40.946269,
          -84.976599,
          41.219318
        ]
      }
    ],
    zipPoints: [
      {
        zip: "46774",
        lat: 41.09101,
        lon: -84.969551,
        bbox: [
          -85.058783,
          41.019943,
          -84.894568,
          41.18423
        ]
      },
      {
        zip: "46802",
        lat: 41.067837,
        lon: -85.163135,
        bbox: [
          -85.199774,
          41.043793,
          -85.126217,
          41.087158
        ]
      },
      {
        zip: "46803",
        lat: 41.069729,
        lon: -85.08536,
        bbox: [
          -85.138154,
          41.053382,
          -85.030202,
          41.086974
        ]
      },
      {
        zip: "46804",
        lat: 41.054212,
        lon: -85.239134,
        bbox: [
          -85.284401,
          41.01607,
          -85.179811,
          41.088655
        ]
      },
      {
        zip: "46805",
        lat: 41.099164,
        lon: -85.117618,
        bbox: [
          -85.149288,
          41.078733,
          -85.086827,
          41.122672
        ]
      },
      {
        zip: "46806",
        lat: 41.046474,
        lon: -85.092175,
        bbox: [
          -85.137714,
          41.031591,
          -85.025133,
          41.062926
        ]
      },
      {
        zip: "46807",
        lat: 41.044892,
        lon: -85.147574,
        bbox: [
          -85.166748,
          41.016325,
          -85.134642,
          41.064789
        ]
      },
      {
        zip: "46808",
        lat: 41.098854,
        lon: -85.1762,
        bbox: [
          -85.226748,
          41.071757,
          -85.140064,
          41.129
        ]
      },
      {
        zip: "46809",
        lat: 41.000897,
        lon: -85.210141,
        bbox: [
          -85.291495,
          40.960023,
          -85.157299,
          41.060869
        ]
      },
      {
        zip: "46814",
        lat: 41.046183,
        lon: -85.308095,
        bbox: [
          -85.35553,
          41.00138,
          -85.254522,
          41.084727
        ]
      },
      {
        zip: "46815",
        lat: 41.103412,
        lon: -85.059098,
        bbox: [
          -85.108014,
          41.075243,
          -85.003781,
          41.123218
        ]
      },
      {
        zip: "46816",
        lat: 41.00396,
        lon: -85.041687,
        bbox: [
          -85.136554,
          40.933431,
          -84.930619,
          41.047277
        ]
      },
      {
        zip: "46818",
        lat: 41.146968,
        lon: -85.251082,
        bbox: [
          -85.356934,
          41.077815,
          -85.15803,
          41.23481
        ]
      },
      {
        zip: "46819",
        lat: 40.964117,
        lon: -85.132523,
        bbox: [
          -85.177189,
          40.916585,
          -85.069809,
          41.042204
        ]
      },
      {
        zip: "46825",
        lat: 41.153975,
        lon: -85.12426,
        bbox: [
          -85.16612,
          41.114667,
          -85.055632,
          41.184845
        ]
      },
      {
        zip: "46835",
        lat: 41.150849,
        lon: -85.045376,
        bbox: [
          -85.116209,
          41.112181,
          -84.986615,
          41.195334
        ]
      },
      {
        zip: "46845",
        lat: 41.205089,
        lon: -85.107861,
        bbox: [
          -85.171462,
          41.177684,
          -85.027524,
          41.247349
        ]
      }
    ]
  },
  {
    id: "in-other-indiana-cities",
    name: "Other Indiana Cities",
    market: "Lafayette / Evansville / South Bend",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -87.832094,
      37.511265,
      -85.928132,
      42.07547
    ],
    territories: [
      {
        id: "in-other-indiana-cities--lafayette",
        name: "Lafayette",
        zips: [
          "47901",
          "47904",
          "47905",
          "47909",
          "47941"
        ],
        bbox: [
          -86.93751,
          40.347786,
          -86.768546,
          40.463365
        ]
      },
      {
        id: "in-other-indiana-cities--west-lafayette",
        name: "West Lafayette",
        zips: [
          "47906",
          "47907"
        ],
        bbox: [
          -86.968403,
          40.392851,
          -86.881188,
          40.496802
        ]
      },
      {
        id: "in-other-indiana-cities--evansville",
        name: "Evansville",
        zips: [
          "47610",
          "47630",
          "47708",
          "47710",
          "47711",
          "47712",
          "47713",
          "47714",
          "47715",
          "47720",
          "47725"
        ],
        bbox: [
          -87.65259,
          37.926108,
          -87.434361,
          38.066797
        ]
      },
      {
        id: "in-other-indiana-cities--south-bend",
        name: "South Bend",
        zips: [
          "46544",
          "46545",
          "46556",
          "46601",
          "46613",
          "46614",
          "46615",
          "46616",
          "46617",
          "46619",
          "46628",
          "46635",
          "46637"
        ],
        bbox: [
          -86.374413,
          41.583926,
          -86.177721,
          41.773315
        ]
      }
    ],
    zipPoints: [
      {
        zip: "46544",
        lat: 41.617776,
        lon: -86.137171,
        bbox: [
          -86.215806,
          41.564461,
          -86.060516,
          41.675203
        ]
      },
      {
        zip: "46545",
        lat: 41.69376,
        lon: -86.146024,
        bbox: [
          -86.198567,
          41.660526,
          -86.089614,
          41.724546
        ]
      },
      {
        zip: "46556",
        lat: 41.701994,
        lon: -86.245103,
        bbox: [
          -86.268087,
          41.692791,
          -86.225375,
          41.711013
        ]
      },
      {
        zip: "46601",
        lat: 41.670637,
        lon: -86.252017,
        bbox: [
          -86.272633,
          41.659091,
          -86.229831,
          41.687893
        ]
      },
      {
        zip: "46613",
        lat: 41.653898,
        lon: -86.263904,
        bbox: [
          -86.312183,
          41.642894,
          -86.215757,
          41.661359
        ]
      },
      {
        zip: "46614",
        lat: 41.603586,
        lon: -86.280608,
        bbox: [
          -86.414085,
          41.549439,
          -86.160707,
          41.651195
        ]
      },
      {
        zip: "46615",
        lat: 41.674936,
        lon: -86.211487,
        bbox: [
          -86.236911,
          41.65876,
          -86.19645,
          41.696338
        ]
      },
      {
        zip: "46616",
        lat: 41.696889,
        lon: -86.266653,
        bbox: [
          -86.281691,
          41.676593,
          -86.250573,
          41.716401
        ]
      },
      {
        zip: "46617",
        lat: 41.684369,
        lon: -86.23518,
        bbox: [
          -86.263073,
          41.667336,
          -86.215282,
          41.699178
        ]
      },
      {
        zip: "46619",
        lat: 41.659983,
        lon: -86.353211,
        bbox: [
          -86.433538,
          41.620934,
          -86.261222,
          41.692264
        ]
      },
      {
        zip: "46628",
        lat: 41.721101,
        lon: -86.334574,
        bbox: [
          -86.409585,
          41.672854,
          -86.267208,
          41.76052
        ]
      },
      {
        zip: "46635",
        lat: 41.715167,
        lon: -86.20831,
        bbox: [
          -86.235783,
          41.694489,
          -86.191073,
          41.743449
        ]
      },
      {
        zip: "46637",
        lat: 41.733739,
        lon: -86.242986,
        bbox: [
          -86.273638,
          41.694265,
          -86.21644,
          41.760551
        ]
      },
      {
        zip: "47610",
        lat: 38.06043,
        lon: -87.399888,
        bbox: [
          -87.473217,
          37.991204,
          -87.335135,
          38.14287
        ]
      },
      {
        zip: "47630",
        lat: 37.956188,
        lon: -87.355753,
        bbox: [
          -87.451219,
          37.878026,
          -87.251871,
          38.019865
        ]
      },
      {
        zip: "47708",
        lat: 37.97388,
        lon: -87.573681,
        bbox: [
          -87.588129,
          37.966414,
          -87.561262,
          37.977989
        ]
      },
      {
        zip: "47710",
        lat: 38.025133,
        lon: -87.57621,
        bbox: [
          -87.592631,
          37.977413,
          -87.560436,
          38.083576
        ]
      },
      {
        zip: "47711",
        lat: 38.015685,
        lon: -87.536104,
        bbox: [
          -87.577709,
          37.97675,
          -87.491788,
          38.079606
        ]
      },
      {
        zip: "47712",
        lat: 37.928668,
        lon: -87.659483,
        bbox: [
          -87.735387,
          37.826038,
          -87.583737,
          38.051857
        ]
      },
      {
        zip: "47713",
        lat: 37.94741,
        lon: -87.554342,
        bbox: [
          -87.577511,
          37.915107,
          -87.527867,
          37.977443
        ]
      },
      {
        zip: "47714",
        lat: 37.957673,
        lon: -87.521032,
        bbox: [
          -87.551576,
          37.935658,
          -87.492594,
          37.977217
        ]
      },
      {
        zip: "47715",
        lat: 37.972185,
        lon: -87.48098,
        bbox: [
          -87.530034,
          37.906028,
          -87.449411,
          38.03517
        ]
      },
      {
        zip: "47720",
        lat: 38.060623,
        lon: -87.642478,
        bbox: [
          -87.698445,
          37.98259,
          -87.5784,
          38.146859
        ]
      },
      {
        zip: "47725",
        lat: 38.107174,
        lon: -87.528546,
        bbox: [
          -87.615765,
          38.025846,
          -87.458333,
          38.169568
        ]
      },
      {
        zip: "47901",
        lat: 40.417795,
        lon: -86.889891,
        bbox: [
          -86.898605,
          40.40993,
          -86.877202,
          40.425272
        ]
      },
      {
        zip: "47904",
        lat: 40.438347,
        lon: -86.876065,
        bbox: [
          -86.896598,
          40.404391,
          -86.853664,
          40.476171
        ]
      },
      {
        zip: "47905",
        lat: 40.421767,
        lon: -86.764187,
        bbox: [
          -86.909912,
          40.272687,
          -86.675285,
          40.561883
        ]
      },
      {
        zip: "47906",
        lat: 40.485363,
        lon: -86.98591,
        bbox: [
          -87.131172,
          40.367207,
          -86.801967,
          40.57759
        ]
      },
      {
        zip: "47907",
        lat: 40.424688,
        lon: -86.916718,
        bbox: [
          -86.924467,
          40.41659,
          -86.910246,
          40.438861
        ]
      },
      {
        zip: "47909",
        lat: 40.323572,
        lon: -86.899291,
        bbox: [
          -87.059903,
          40.214856,
          -86.736217,
          40.41809
        ]
      },
      {
        zip: "47941",
        lat: 40.375342,
        lon: -86.771242,
        bbox: [
          -86.785799,
          40.36372,
          -86.759728,
          40.381512
        ]
      }
    ]
  },
  {
    id: "ny-long-island-and-hudson-valley",
    name: "Long Island & Hudson Valley",
    market: "Nassau / Suffolk / Westchester / Rockland",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -74.430971,
      40.452822,
      -71.580937,
      41.434223
    ],
    territories: [
      {
        id: "ny-long-island-and-hudson-valley--nassau-county",
        name: "Nassau County",
        zips: [
          "11001",
          "11003",
          "11010",
          "11020",
          "11021",
          "11023",
          "11024",
          "11030",
          "11040",
          "11042",
          "11050",
          "11096",
          "11501",
          "11507",
          "11509",
          "11510",
          "11514",
          "11516",
          "11518",
          "11520",
          "11530",
          "11542",
          "11545",
          "11547",
          "11548",
          "11549",
          "11550",
          "11552",
          "11553",
          "11554",
          "11556",
          "11557",
          "11558",
          "11559",
          "11560",
          "11561",
          "11563",
          "11565",
          "11566",
          "11568",
          "11569",
          "11570",
          "11572",
          "11575",
          "11576",
          "11577",
          "11579",
          "11580",
          "11581",
          "11590",
          "11596",
          "11598",
          "11709",
          "11710",
          "11714",
          "11732",
          "11753",
          "11756",
          "11758",
          "11762",
          "11765",
          "11771",
          "11783",
          "11791",
          "11793",
          "11797",
          "11801",
          "11803",
          "11804"
        ],
        bbox: [
          -73.808746,
          40.483025,
          -73.394722,
          41.026489
        ]
      },
      {
        id: "ny-long-island-and-hudson-valley--suffolk-county",
        name: "Suffolk County",
        zips: [
          "06390",
          "11701",
          "11702",
          "11703",
          "11704",
          "11705",
          "11706",
          "11713",
          "11715",
          "11716",
          "11717",
          "11718",
          "11719",
          "11720",
          "11721",
          "11722",
          "11724",
          "11725",
          "11726",
          "11727",
          "11729",
          "11730",
          "11731",
          "11733",
          "11735",
          "11738",
          "11739",
          "11740",
          "11741",
          "11742",
          "11743",
          "11746",
          "11747",
          "11749",
          "11751",
          "11752",
          "11754",
          "11755",
          "11757",
          "11763",
          "11764",
          "11766",
          "11767",
          "11768",
          "11769",
          "11770",
          "11772",
          "11776",
          "11777",
          "11778",
          "11779",
          "11780",
          "11782",
          "11784",
          "11786",
          "11787",
          "11788",
          "11789",
          "11790",
          "11792",
          "11794",
          "11795",
          "11796",
          "11798",
          "11901",
          "11930",
          "11931",
          "11932",
          "11933",
          "11934",
          "11935",
          "11937",
          "11939",
          "11940",
          "11941",
          "11942",
          "11944",
          "11946",
          "11947",
          "11948",
          "11949",
          "11950",
          "11951",
          "11952",
          "11953",
          "11954",
          "11955",
          "11956",
          "11957",
          "11958",
          "11959",
          "11960",
          "11961",
          "11962",
          "11963",
          "11964",
          "11965",
          "11967",
          "11968",
          "11970",
          "11971",
          "11972",
          "11973",
          "11975",
          "11976",
          "11977",
          "11978",
          "11980"
        ],
        bbox: [
          -73.634998,
          40.472175,
          -71.639898,
          41.372477
        ]
      },
      {
        id: "ny-long-island-and-hudson-valley--westchester-county",
        name: "Westchester County",
        zips: [
          "10501",
          "10502",
          "10503",
          "10504",
          "10505",
          "10506",
          "10507",
          "10510",
          "10511",
          "10514",
          "10517",
          "10518",
          "10519",
          "10520",
          "10522",
          "10523",
          "10526",
          "10527",
          "10528",
          "10530",
          "10532",
          "10533",
          "10535",
          "10536",
          "10538",
          "10540",
          "10543",
          "10545",
          "10546",
          "10547",
          "10548",
          "10549",
          "10550",
          "10552",
          "10553",
          "10560",
          "10562",
          "10566",
          "10567",
          "10570",
          "10573",
          "10576",
          "10577",
          "10578",
          "10580",
          "10583",
          "10588",
          "10589",
          "10590",
          "10591",
          "10594",
          "10595",
          "10596",
          "10597",
          "10598",
          "10601",
          "10603",
          "10604",
          "10605",
          "10606",
          "10607",
          "10701",
          "10703",
          "10704",
          "10705",
          "10706",
          "10707",
          "10708",
          "10709",
          "10710",
          "10801",
          "10803",
          "10804",
          "10805"
        ],
        bbox: [
          -74.023331,
          40.832135,
          -73.442648,
          41.406126
        ]
      },
      {
        id: "ny-long-island-and-hudson-valley--rockland-county",
        name: "Rockland County",
        zips: [
          "10901",
          "10911",
          "10913",
          "10920",
          "10923",
          "10927",
          "10931",
          "10952",
          "10954",
          "10956",
          "10960",
          "10962",
          "10964",
          "10965",
          "10968",
          "10970",
          "10974",
          "10976",
          "10977",
          "10980",
          "10983",
          "10984",
          "10986",
          "10989",
          "10993",
          "10994"
        ],
        bbox: [
          -74.262196,
          40.970912,
          -73.859401,
          41.35168
        ]
      }
    ],
    zipPoints: [
      {
        zip: "06390",
        lat: 41.28072,
        lon: -71.989097,
        bbox: [
          -72.067079,
          41.248837,
          -71.907258,
          41.310387
        ]
      },
      {
        zip: "10501",
        lat: 41.295292,
        lon: -73.760062,
        bbox: [
          -73.770437,
          41.275062,
          -73.74441,
          41.313477
        ]
      },
      {
        zip: "10502",
        lat: 41.011282,
        lon: -73.840846,
        bbox: [
          -73.858307,
          40.988331,
          -73.823275,
          41.03038
        ]
      },
      {
        zip: "10503",
        lat: 41.026556,
        lon: -73.87531,
        bbox: [
          -73.876443,
          41.025566,
          -73.873834,
          41.027762
        ]
      },
      {
        zip: "10504",
        lat: 41.130604,
        lon: -73.706396,
        bbox: [
          -73.753815,
          41.072045,
          -73.644074,
          41.176805
        ]
      },
      {
        zip: "10505",
        lat: 41.342072,
        lon: -73.747803,
        bbox: [
          -73.766975,
          41.337291,
          -73.733892,
          41.347194
        ]
      },
      {
        zip: "10506",
        lat: 41.18884,
        lon: -73.634172,
        bbox: [
          -73.682945,
          41.139501,
          -73.591631,
          41.232444
        ]
      },
      {
        zip: "10507",
        lat: 41.228802,
        lon: -73.687805,
        bbox: [
          -73.730009,
          41.204212,
          -73.653943,
          41.25041
        ]
      },
      {
        zip: "10510",
        lat: 41.141504,
        lon: -73.834113,
        bbox: [
          -73.869289,
          41.107899,
          -73.792411,
          41.185163
        ]
      },
      {
        zip: "10511",
        lat: 41.263026,
        lon: -73.94388,
        bbox: [
          -73.962629,
          41.249891,
          -73.925891,
          41.274871
        ]
      },
      {
        zip: "10514",
        lat: 41.173325,
        lon: -73.770727,
        bbox: [
          -73.812714,
          41.129625,
          -73.729192,
          41.218388
        ]
      },
      {
        zip: "10517",
        lat: 41.298466,
        lon: -73.86014,
        bbox: [
          -73.865577,
          41.292391,
          -73.854609,
          41.304806
        ]
      },
      {
        zip: "10518",
        lat: 41.267856,
        lon: -73.600725,
        bbox: [
          -73.627982,
          41.255019,
          -73.56509,
          41.303118
        ]
      },
      {
        zip: "10519",
        lat: 41.346994,
        lon: -73.661858,
        bbox: [
          -73.670005,
          41.33687,
          -73.656014,
          41.355183
        ]
      },
      {
        zip: "10520",
        lat: 41.22181,
        lon: -73.873413,
        bbox: [
          -73.940359,
          41.168333,
          -73.812597,
          41.261616
        ]
      },
      {
        zip: "10522",
        lat: 41.012226,
        lon: -73.864645,
        bbox: [
          -73.883519,
          40.997735,
          -73.845258,
          41.02449
        ]
      },
      {
        zip: "10523",
        lat: 41.06004,
        lon: -73.818623,
        bbox: [
          -73.842692,
          41.035899,
          -73.786263,
          41.081785
        ]
      },
      {
        zip: "10526",
        lat: 41.293872,
        lon: -73.66181,
        bbox: [
          -73.699836,
          41.268111,
          -73.614036,
          41.307929
        ]
      },
      {
        zip: "10527",
        lat: 41.31945,
        lon: -73.76498,
        bbox: [
          -73.778915,
          41.304519,
          -73.74641,
          41.338164
        ]
      },
      {
        zip: "10528",
        lat: 40.978221,
        lon: -73.723025,
        bbox: [
          -73.74519,
          40.959173,
          -73.701818,
          40.999613
        ]
      },
      {
        zip: "10530",
        lat: 41.023058,
        lon: -73.807606,
        bbox: [
          -73.842168,
          40.996803,
          -73.784657,
          41.039679
        ]
      },
      {
        zip: "10532",
        lat: 41.098718,
        lon: -73.800713,
        bbox: [
          -73.828813,
          41.076298,
          -73.775576,
          41.114044
        ]
      },
      {
        zip: "10533",
        lat: 41.038285,
        lon: -73.855601,
        bbox: [
          -73.877401,
          41.02223,
          -73.833683,
          41.060601
        ]
      },
      {
        zip: "10535",
        lat: 41.335312,
        lon: -73.799683,
        bbox: [
          -73.813059,
          41.327056,
          -73.788183,
          41.341852
        ]
      },
      {
        zip: "10536",
        lat: 41.269705,
        lon: -73.689397,
        bbox: [
          -73.767421,
          41.222397,
          -73.611509,
          41.321764
        ]
      },
      {
        zip: "10538",
        lat: 40.937514,
        lon: -73.756972,
        bbox: [
          -73.773618,
          40.907086,
          -73.73657,
          40.961611
        ]
      },
      {
        zip: "10540",
        lat: 41.325731,
        lon: -73.727439,
        bbox: [
          -73.736283,
          41.318273,
          -73.718845,
          41.337191
        ]
      },
      {
        zip: "10543",
        lat: 40.952946,
        lon: -73.736571,
        bbox: [
          -73.758826,
          40.921536,
          -73.714199,
          40.982891
        ]
      },
      {
        zip: "10545",
        lat: 41.178573,
        lon: -73.835465,
        bbox: [
          -73.839678,
          41.17521,
          -73.831523,
          41.182405
        ]
      },
      {
        zip: "10546",
        lat: 41.194705,
        lon: -73.800164,
        bbox: [
          -73.816376,
          41.180124,
          -73.78525,
          41.208525
        ]
      },
      {
        zip: "10547",
        lat: 41.311792,
        lon: -73.84634,
        bbox: [
          -73.870266,
          41.28929,
          -73.823738,
          41.336085
        ]
      },
      {
        zip: "10548",
        lat: 41.245923,
        lon: -73.936401,
        bbox: [
          -73.953845,
          41.233026,
          -73.919923,
          41.268293
        ]
      },
      {
        zip: "10549",
        lat: 41.199784,
        lon: -73.720237,
        bbox: [
          -73.772774,
          41.149683,
          -73.662689,
          41.254648
        ]
      },
      {
        zip: "10550",
        lat: 40.906319,
        lon: -73.83515,
        bbox: [
          -73.853528,
          40.889477,
          -73.815361,
          40.927429
        ]
      },
      {
        zip: "10552",
        lat: 40.923806,
        lon: -73.82497,
        bbox: [
          -73.84414,
          40.911139,
          -73.8054,
          40.933951
        ]
      },
      {
        zip: "10553",
        lat: 40.908607,
        lon: -73.821566,
        bbox: [
          -73.829951,
          40.900514,
          -73.813377,
          40.918459
        ]
      },
      {
        zip: "10560",
        lat: 41.333038,
        lon: -73.602679,
        bbox: [
          -73.674696,
          41.301767,
          -73.544707,
          41.36654
        ]
      },
      {
        zip: "10562",
        lat: 41.192981,
        lon: -73.830435,
        bbox: [
          -73.876223,
          41.138913,
          -73.765844,
          41.237605
        ]
      },
      {
        zip: "10566",
        lat: 41.289266,
        lon: -73.918318,
        bbox: [
          -73.946524,
          41.267407,
          -73.889325,
          41.307925
        ]
      },
      {
        zip: "10567",
        lat: 41.289221,
        lon: -73.896358,
        bbox: [
          -73.980533,
          41.235384,
          -73.835528,
          41.334382
        ]
      },
      {
        zip: "10570",
        lat: 41.128539,
        lon: -73.789174,
        bbox: [
          -73.844926,
          41.096554,
          -73.740892,
          41.155064
        ]
      },
      {
        zip: "10573",
        lat: 41.016806,
        lon: -73.677333,
        bbox: [
          -73.70107,
          40.985499,
          -73.655241,
          41.05979
        ]
      },
      {
        zip: "10576",
        lat: 41.213218,
        lon: -73.572908,
        bbox: [
          -73.621676,
          41.152752,
          -73.512627,
          41.260129
        ]
      },
      {
        zip: "10577",
        lat: 41.037595,
        lon: -73.713505,
        bbox: [
          -73.745185,
          41.004568,
          -73.688888,
          41.066636
        ]
      },
      {
        zip: "10578",
        lat: 41.31813,
        lon: -73.673022,
        bbox: [
          -73.688604,
          41.297774,
          -73.650444,
          41.347166
        ]
      },
      {
        zip: "10580",
        lat: 40.978669,
        lon: -73.693402,
        bbox: [
          -73.725893,
          40.939245,
          -73.65621,
          41.014022
        ]
      },
      {
        zip: "10583",
        lat: 40.989193,
        lon: -73.794396,
        bbox: [
          -73.854394,
          40.954881,
          -73.744595,
          41.021589
        ]
      },
      {
        zip: "10588",
        lat: 41.332232,
        lon: -73.826201,
        bbox: [
          -73.846142,
          41.31916,
          -73.799689,
          41.342887
        ]
      },
      {
        zip: "10589",
        lat: 41.331831,
        lon: -73.693291,
        bbox: [
          -73.72233,
          41.29422,
          -73.658849,
          41.354053
        ]
      },
      {
        zip: "10590",
        lat: 41.254189,
        lon: -73.537153,
        bbox: [
          -73.592126,
          41.199446,
          -73.482695,
          41.304881
        ]
      },
      {
        zip: "10591",
        lat: 41.084356,
        lon: -73.846538,
        bbox: [
          -73.87392,
          41.046445,
          -73.811814,
          41.118142
        ]
      },
      {
        zip: "10594",
        lat: 41.115794,
        lon: -73.770977,
        bbox: [
          -73.793219,
          41.097446,
          -73.748415,
          41.132955
        ]
      },
      {
        zip: "10595",
        lat: 41.086286,
        lon: -73.780979,
        bbox: [
          -73.819105,
          41.057652,
          -73.739552,
          41.124402
        ]
      },
      {
        zip: "10596",
        lat: 41.255492,
        lon: -73.958582,
        bbox: [
          -73.96647,
          41.247783,
          -73.949243,
          41.26377
        ]
      },
      {
        zip: "10597",
        lat: 41.294248,
        lon: -73.597009,
        bbox: [
          -73.615583,
          41.274625,
          -73.5727,
          41.311029
        ]
      },
      {
        zip: "10598",
        lat: 41.283081,
        lon: -73.795124,
        bbox: [
          -73.847942,
          41.226491,
          -73.728031,
          41.343998
        ]
      },
      {
        zip: "10601",
        lat: 41.03289,
        lon: -73.764783,
        bbox: [
          -73.775152,
          41.024367,
          -73.752795,
          41.038852
        ]
      },
      {
        zip: "10603",
        lat: 41.05363,
        lon: -73.780146,
        bbox: [
          -73.803907,
          41.032504,
          -73.758051,
          41.07383
        ]
      },
      {
        zip: "10604",
        lat: 41.060088,
        lon: -73.73959,
        bbox: [
          -73.766527,
          41.014025,
          -73.694681,
          41.094859
        ]
      },
      {
        zip: "10605",
        lat: 41.009532,
        lon: -73.745175,
        bbox: [
          -73.770525,
          40.982624,
          -73.716991,
          41.032651
        ]
      },
      {
        zip: "10606",
        lat: 41.020695,
        lon: -73.775877,
        bbox: [
          -73.789946,
          40.99862,
          -73.761968,
          41.038088
        ]
      },
      {
        zip: "10607",
        lat: 41.039475,
        lon: -73.812338,
        bbox: [
          -73.843608,
          41.02557,
          -73.775749,
          41.051619
        ]
      },
      {
        zip: "10701",
        lat: 40.946966,
        lon: -73.88042,
        bbox: [
          -73.907096,
          40.924225,
          -73.849699,
          40.981216
        ]
      },
      {
        zip: "10703",
        lat: 40.957648,
        lon: -73.881135,
        bbox: [
          -73.894422,
          40.939361,
          -73.867756,
          40.980051
        ]
      },
      {
        zip: "10704",
        lat: 40.919135,
        lon: -73.86195,
        bbox: [
          -73.878683,
          40.900787,
          -73.844733,
          40.944977
        ]
      },
      {
        zip: "10705",
        lat: 40.919262,
        lon: -73.88935,
        bbox: [
          -73.911271,
          40.905983,
          -73.870566,
          40.932611
        ]
      },
      {
        zip: "10706",
        lat: 40.990503,
        lon: -73.869502,
        bbox: [
          -73.888824,
          40.976542,
          -73.847003,
          41.004035
        ]
      },
      {
        zip: "10707",
        lat: 40.959633,
        lon: -73.82294,
        bbox: [
          -73.834068,
          40.944078,
          -73.813511,
          40.97916
        ]
      },
      {
        zip: "10708",
        lat: 40.937919,
        lon: -73.831762,
        bbox: [
          -73.856453,
          40.923487,
          -73.800662,
          40.953161
        ]
      },
      {
        zip: "10709",
        lat: 40.953423,
        lon: -73.808849,
        bbox: [
          -73.821221,
          40.935545,
          -73.79646,
          40.970834
        ]
      },
      {
        zip: "10710",
        lat: 40.967352,
        lon: -73.847413,
        bbox: [
          -73.872003,
          40.946316,
          -73.82197,
          40.985849
        ]
      },
      {
        zip: "10801",
        lat: 40.917476,
        lon: -73.784087,
        bbox: [
          -73.8054,
          40.89547,
          -73.754799,
          40.935393
        ]
      },
      {
        zip: "10803",
        lat: 40.899786,
        lon: -73.806189,
        bbox: [
          -73.823319,
          40.881078,
          -73.783702,
          40.926836
        ]
      },
      {
        zip: "10804",
        lat: 40.949161,
        lon: -73.786284,
        bbox: [
          -73.807003,
          40.926321,
          -73.768192,
          40.976376
        ]
      },
      {
        zip: "10805",
        lat: 40.890315,
        lon: -73.77018,
        bbox: [
          -73.798239,
          40.871721,
          -73.740597,
          40.911987
        ]
      },
      {
        zip: "10901",
        lat: 41.14552,
        lon: -74.125022,
        bbox: [
          -74.188575,
          41.090734,
          -74.050735,
          41.193769
        ]
      },
      {
        zip: "10911",
        lat: 41.307963,
        lon: -73.992376,
        bbox: [
          -74.009713,
          41.295371,
          -73.982007,
          41.32104
        ]
      },
      {
        zip: "10913",
        lat: 41.068458,
        lon: -73.955763,
        bbox: [
          -73.986472,
          41.050916,
          -73.927304,
          41.086852
        ]
      },
      {
        zip: "10920",
        lat: 41.15478,
        lon: -73.939294,
        bbox: [
          -73.962068,
          41.129763,
          -73.907089,
          41.179556
        ]
      },
      {
        zip: "10923",
        lat: 41.202689,
        lon: -74.000358,
        bbox: [
          -74.022641,
          41.190544,
          -73.984786,
          41.218174
        ]
      },
      {
        zip: "10927",
        lat: 41.1926,
        lon: -73.967259,
        bbox: [
          -73.990127,
          41.175397,
          -73.939727,
          41.20499
        ]
      },
      {
        zip: "10931",
        lat: 41.127719,
        lon: -74.170075,
        bbox: [
          -74.195264,
          41.110985,
          -74.145814,
          41.144529
        ]
      },
      {
        zip: "10952",
        lat: 41.11379,
        lon: -74.079746,
        bbox: [
          -74.112378,
          41.073564,
          -74.056431,
          41.162569
        ]
      },
      {
        zip: "10954",
        lat: 41.099667,
        lon: -74.012682,
        bbox: [
          -74.040377,
          41.073511,
          -73.982379,
          41.122745
        ]
      },
      {
        zip: "10956",
        lat: 41.155654,
        lon: -73.993134,
        bbox: [
          -74.034113,
          41.118448,
          -73.953138,
          41.19251
        ]
      },
      {
        zip: "10960",
        lat: 41.088844,
        lon: -73.926472,
        bbox: [
          -73.950468,
          41.039672,
          -73.905986,
          41.135557
        ]
      },
      {
        zip: "10962",
        lat: 41.048527,
        lon: -73.960555,
        bbox: [
          -73.999819,
          41.026232,
          -73.923571,
          41.078541
        ]
      },
      {
        zip: "10964",
        lat: 41.016357,
        lon: -73.914268,
        bbox: [
          -73.939049,
          40.997326,
          -73.90204,
          41.038589
        ]
      },
      {
        zip: "10965",
        lat: 41.061721,
        lon: -74.012841,
        bbox: [
          -74.050852,
          41.040819,
          -73.979907,
          41.080395
        ]
      },
      {
        zip: "10968",
        lat: 41.039776,
        lon: -73.917997,
        bbox: [
          -73.928488,
          41.028992,
          -73.895935,
          41.051955
        ]
      },
      {
        zip: "10970",
        lat: 41.185247,
        lon: -74.065713,
        bbox: [
          -74.131753,
          41.15402,
          -74.00454,
          41.212947
        ]
      },
      {
        zip: "10974",
        lat: 41.158434,
        lon: -74.189916,
        bbox: [
          -74.234417,
          41.126904,
          -74.136036,
          41.195905
        ]
      },
      {
        zip: "10976",
        lat: 41.028685,
        lon: -73.925867,
        bbox: [
          -73.940335,
          41.016232,
          -73.913185,
          41.044365
        ]
      },
      {
        zip: "10977",
        lat: 41.117567,
        lon: -74.048218,
        bbox: [
          -74.073609,
          41.063458,
          -74.018789,
          41.169173
        ]
      },
      {
        zip: "10980",
        lat: 41.231582,
        lon: -74.057465,
        bbox: [
          -74.162255,
          41.191907,
          -73.963123,
          41.292769
        ]
      },
      {
        zip: "10983",
        lat: 41.02747,
        lon: -73.948175,
        bbox: [
          -73.967087,
          41.0137,
          -73.929522,
          41.038377
        ]
      },
      {
        zip: "10984",
        lat: 41.209271,
        lon: -74.020151,
        bbox: [
          -74.035054,
          41.196333,
          -74.000332,
          41.220428
        ]
      },
      {
        zip: "10986",
        lat: 41.279151,
        lon: -73.994423,
        bbox: [
          -74.030865,
          41.240231,
          -73.95468,
          41.310191
        ]
      },
      {
        zip: "10989",
        lat: 41.124798,
        lon: -73.936273,
        bbox: [
          -73.96525,
          41.09851,
          -73.906256,
          41.149503
        ]
      },
      {
        zip: "10993",
        lat: 41.210039,
        lon: -73.975747,
        bbox: [
          -73.991901,
          41.199728,
          -73.962003,
          41.220899
        ]
      },
      {
        zip: "10994",
        lat: 41.097081,
        lon: -73.973243,
        bbox: [
          -73.998345,
          41.064928,
          -73.941437,
          41.130278
        ]
      },
      {
        zip: "11001",
        lat: 40.72356,
        lon: -73.704552,
        bbox: [
          -73.730326,
          40.710926,
          -73.684753,
          40.739061
        ]
      },
      {
        zip: "11003",
        lat: 40.70141,
        lon: -73.707795,
        bbox: [
          -73.729176,
          40.683659,
          -73.684211,
          40.72087
        ]
      },
      {
        zip: "11010",
        lat: 40.700653,
        lon: -73.675133,
        bbox: [
          -73.687228,
          40.682982,
          -73.661028,
          40.717647
        ]
      },
      {
        zip: "11020",
        lat: 40.770958,
        lon: -73.71294,
        bbox: [
          -73.733962,
          40.759447,
          -73.692377,
          40.785312
        ]
      },
      {
        zip: "11021",
        lat: 40.786447,
        lon: -73.728898,
        bbox: [
          -73.749664,
          40.772449,
          -73.703331,
          40.799313
        ]
      },
      {
        zip: "11023",
        lat: 40.7992,
        lon: -73.733387,
        bbox: [
          -73.754042,
          40.784666,
          -73.709408,
          40.808789
        ]
      },
      {
        zip: "11024",
        lat: 40.816986,
        lon: -73.742941,
        bbox: [
          -73.7653,
          40.797565,
          -73.715268,
          40.840425
        ]
      },
      {
        zip: "11030",
        lat: 40.792914,
        lon: -73.68871,
        bbox: [
          -73.712575,
          40.766831,
          -73.657305,
          40.820835
        ]
      },
      {
        zip: "11040",
        lat: 40.7457,
        lon: -73.679778,
        bbox: [
          -73.710098,
          40.723318,
          -73.651299,
          40.771255
        ]
      },
      {
        zip: "11042",
        lat: 40.758542,
        lon: -73.697451,
        bbox: [
          -73.713656,
          40.752493,
          -73.687776,
          40.768568
        ]
      },
      {
        zip: "11050",
        lat: 40.840446,
        lon: -73.69262,
        bbox: [
          -73.740688,
          40.803452,
          -73.649673,
          40.873273
        ]
      },
      {
        zip: "11096",
        lat: 40.621417,
        lon: -73.752891,
        bbox: [
          -73.768838,
          40.610405,
          -73.737282,
          40.637541
        ]
      },
      {
        zip: "11501",
        lat: 40.74633,
        lon: -73.639178,
        bbox: [
          -73.657912,
          40.731602,
          -73.62127,
          40.759992
        ]
      },
      {
        zip: "11507",
        lat: 40.770829,
        lon: -73.652103,
        bbox: [
          -73.665852,
          40.760861,
          -73.63655,
          40.779655
        ]
      },
      {
        zip: "11509",
        lat: 40.588713,
        lon: -73.728609,
        bbox: [
          -73.755325,
          40.582094,
          -73.706109,
          40.593458
        ]
      },
      {
        zip: "11510",
        lat: 40.650243,
        lon: -73.608072,
        bbox: [
          -73.62362,
          40.619403,
          -73.585672,
          40.687451
        ]
      },
      {
        zip: "11514",
        lat: 40.749778,
        lon: -73.61291,
        bbox: [
          -73.62438,
          40.742078,
          -73.599151,
          40.758266
        ]
      },
      {
        zip: "11516",
        lat: 40.625822,
        lon: -73.726335,
        bbox: [
          -73.737881,
          40.617166,
          -73.711338,
          40.639535
        ]
      },
      {
        zip: "11518",
        lat: 40.63769,
        lon: -73.666854,
        bbox: [
          -73.678497,
          40.622164,
          -73.656132,
          40.65202
        ]
      },
      {
        zip: "11520",
        lat: 40.65005,
        lon: -73.583033,
        bbox: [
          -73.6038,
          40.623373,
          -73.561722,
          40.673548
        ]
      },
      {
        zip: "11530",
        lat: 40.727166,
        lon: -73.636529,
        bbox: [
          -73.689129,
          40.707317,
          -73.580239,
          40.745269
        ]
      },
      {
        zip: "11542",
        lat: 40.870778,
        lon: -73.628635,
        bbox: [
          -73.656155,
          40.846082,
          -73.5924,
          40.90269
        ]
      },
      {
        zip: "11545",
        lat: 40.826849,
        lon: -73.588553,
        bbox: [
          -73.640642,
          40.79614,
          -73.535765,
          40.856978
        ]
      },
      {
        zip: "11547",
        lat: 40.828792,
        lon: -73.644973,
        bbox: [
          -73.652205,
          40.815823,
          -73.631653,
          40.837168
        ]
      },
      {
        zip: "11548",
        lat: 40.814222,
        lon: -73.609653,
        bbox: [
          -73.633741,
          40.805916,
          -73.58448,
          40.823832
        ]
      },
      {
        zip: "11549",
        lat: 40.719009,
        lon: -73.599677,
        bbox: [
          -73.606051,
          40.714372,
          -73.593682,
          40.722878
        ]
      },
      {
        zip: "11550",
        lat: 40.70156,
        lon: -73.620391,
        bbox: [
          -73.643203,
          40.671332,
          -73.59849,
          40.72151
        ]
      },
      {
        zip: "11552",
        lat: 40.691615,
        lon: -73.650736,
        bbox: [
          -73.668158,
          40.671096,
          -73.6318,
          40.712777
        ]
      },
      {
        zip: "11553",
        lat: 40.705272,
        lon: -73.592328,
        bbox: [
          -73.609289,
          40.684017,
          -73.57487,
          40.729519
        ]
      },
      {
        zip: "11554",
        lat: 40.719716,
        lon: -73.560413,
        bbox: [
          -73.588906,
          40.694497,
          -73.52627,
          40.749524
        ]
      },
      {
        zip: "11556",
        lat: 40.719938,
        lon: -73.583402,
        bbox: [
          -73.587728,
          40.7183,
          -73.580345,
          40.722242
        ]
      },
      {
        zip: "11557",
        lat: 40.637158,
        lon: -73.692004,
        bbox: [
          -73.714626,
          40.622507,
          -73.673331,
          40.650257
        ]
      },
      {
        zip: "11558",
        lat: 40.605395,
        lon: -73.649554,
        bbox: [
          -73.669409,
          40.595773,
          -73.631873,
          40.617716
        ]
      },
      {
        zip: "11559",
        lat: 40.606122,
        lon: -73.716821,
        bbox: [
          -73.746616,
          40.590704,
          -73.684642,
          40.638093
        ]
      },
      {
        zip: "11560",
        lat: 40.880627,
        lon: -73.590457,
        bbox: [
          -73.621023,
          40.844793,
          -73.564487,
          40.909523
        ]
      },
      {
        zip: "11561",
        lat: 40.589631,
        lon: -73.644745,
        bbox: [
          -73.707045,
          40.582433,
          -73.584365,
          40.597351
        ]
      },
      {
        zip: "11563",
        lat: 40.657434,
        lon: -73.674104,
        bbox: [
          -73.691142,
          40.643157,
          -73.655631,
          40.672334
        ]
      },
      {
        zip: "11565",
        lat: 40.67502,
        lon: -73.671722,
        bbox: [
          -73.686008,
          40.665783,
          -73.658188,
          40.683636
        ]
      },
      {
        zip: "11566",
        lat: 40.66305,
        lon: -73.554084,
        bbox: [
          -73.575946,
          40.628698,
          -73.527276,
          40.699066
        ]
      },
      {
        zip: "11568",
        lat: 40.786614,
        lon: -73.597169,
        bbox: [
          -73.625781,
          40.756605,
          -73.563001,
          40.8173
        ]
      },
      {
        zip: "11569",
        lat: 40.590374,
        lon: -73.580415,
        bbox: [
          -73.587195,
          40.585537,
          -73.574906,
          40.594777
        ]
      },
      {
        zip: "11570",
        lat: 40.66502,
        lon: -73.638832,
        bbox: [
          -73.66014,
          40.647223,
          -73.617594,
          40.690029
        ]
      },
      {
        zip: "11572",
        lat: 40.632323,
        lon: -73.636835,
        bbox: [
          -73.661943,
          40.609503,
          -73.613673,
          40.657434
        ]
      },
      {
        zip: "11575",
        lat: 40.680448,
        lon: -73.58524,
        bbox: [
          -73.602752,
          40.668803,
          -73.569148,
          40.691261
        ]
      },
      {
        zip: "11576",
        lat: 40.797856,
        lon: -73.647156,
        bbox: [
          -73.686725,
          40.759876,
          -73.607921,
          40.828406
        ]
      },
      {
        zip: "11577",
        lat: 40.782867,
        lon: -73.639109,
        bbox: [
          -73.666362,
          40.759635,
          -73.617523,
          40.795495
        ]
      },
      {
        zip: "11579",
        lat: 40.844018,
        lon: -73.64409,
        bbox: [
          -73.654038,
          40.834987,
          -73.632503,
          40.853566
        ]
      },
      {
        zip: "11580",
        lat: 40.674926,
        lon: -73.703692,
        bbox: [
          -73.728272,
          40.657963,
          -73.67979,
          40.695124
        ]
      },
      {
        zip: "11581",
        lat: 40.651565,
        lon: -73.716549,
        bbox: [
          -73.742283,
          40.632362,
          -73.687597,
          40.666087
        ]
      },
      {
        zip: "11590",
        lat: 40.755408,
        lon: -73.574618,
        bbox: [
          -73.62127,
          40.733793,
          -73.542955,
          40.78064
        ]
      },
      {
        zip: "11596",
        lat: 40.759718,
        lon: -73.64222,
        bbox: [
          -73.660393,
          40.752403,
          -73.625338,
          40.767411
        ]
      },
      {
        zip: "11598",
        lat: 40.631147,
        lon: -73.711902,
        bbox: [
          -73.732105,
          40.614642,
          -73.691642,
          40.647608
        ]
      },
      {
        zip: "11701",
        lat: 40.681669,
        lon: -73.41288,
        bbox: [
          -73.430244,
          40.6516,
          -73.391662,
          40.717272
        ]
      },
      {
        zip: "11702",
        lat: 40.651392,
        lon: -73.338319,
        bbox: [
          -73.425346,
          40.609471,
          -73.242574,
          40.717653
        ]
      },
      {
        zip: "11703",
        lat: 40.73327,
        lon: -73.325379,
        bbox: [
          -73.345006,
          40.715106,
          -73.306479,
          40.750509
        ]
      },
      {
        zip: "11704",
        lat: 40.716207,
        lon: -73.359081,
        bbox: [
          -73.398653,
          40.668,
          -73.314345,
          40.743065
        ]
      },
      {
        zip: "11705",
        lat: 40.74512,
        lon: -73.05461,
        bbox: [
          -73.073874,
          40.722516,
          -73.037876,
          40.77215
        ]
      },
      {
        zip: "11706",
        lat: 40.706067,
        lon: -73.242353,
        bbox: [
          -73.306479,
          40.621473,
          -73.10279,
          40.777152
        ]
      },
      {
        zip: "11709",
        lat: 40.906641,
        lon: -73.558952,
        bbox: [
          -73.583234,
          40.895195,
          -73.528035,
          40.915782
        ]
      },
      {
        zip: "11710",
        lat: 40.672155,
        lon: -73.532943,
        bbox: [
          -73.560088,
          40.628482,
          -73.51337,
          40.706379
        ]
      },
      {
        zip: "11713",
        lat: 40.777766,
        lon: -72.942499,
        bbox: [
          -72.964084,
          40.740417,
          -72.913677,
          40.811837
        ]
      },
      {
        zip: "11714",
        lat: 40.742649,
        lon: -73.486164,
        bbox: [
          -73.503875,
          40.713019,
          -73.468592,
          40.767998
        ]
      },
      {
        zip: "11715",
        lat: 40.74997,
        lon: -73.035234,
        bbox: [
          -73.045439,
          40.729412,
          -73.021694,
          40.768546
        ]
      },
      {
        zip: "11716",
        lat: 40.771322,
        lon: -73.127295,
        bbox: [
          -73.169686,
          40.747902,
          -73.082741,
          40.792557
        ]
      },
      {
        zip: "11717",
        lat: 40.784072,
        lon: -73.252235,
        bbox: [
          -73.295098,
          40.754762,
          -73.209234,
          40.807979
        ]
      },
      {
        zip: "11718",
        lat: 40.718856,
        lon: -73.263865,
        bbox: [
          -73.274908,
          40.702323,
          -73.248764,
          40.731477
        ]
      },
      {
        zip: "11719",
        lat: 40.779323,
        lon: -72.911789,
        bbox: [
          -72.938078,
          40.757572,
          -72.8823,
          40.804734
        ]
      },
      {
        zip: "11720",
        lat: 40.87024,
        lon: -73.082046,
        bbox: [
          -73.109474,
          40.839269,
          -73.057894,
          40.906212
        ]
      },
      {
        zip: "11721",
        lat: 40.897288,
        lon: -73.371711,
        bbox: [
          -73.392264,
          40.873826,
          -73.349745,
          40.920697
        ]
      },
      {
        zip: "11722",
        lat: 40.78358,
        lon: -73.196618,
        bbox: [
          -73.231402,
          40.755302,
          -73.165062,
          40.805761
        ]
      },
      {
        zip: "11724",
        lat: 40.866745,
        lon: -73.454705,
        bbox: [
          -73.477307,
          40.835835,
          -73.43211,
          40.899469
        ]
      },
      {
        zip: "11725",
        lat: 40.840584,
        lon: -73.280817,
        bbox: [
          -73.316045,
          40.804759,
          -73.24327,
          40.874144
        ]
      },
      {
        zip: "11726",
        lat: 40.678883,
        lon: -73.395623,
        bbox: [
          -73.409242,
          40.654161,
          -73.376166,
          40.704023
        ]
      },
      {
        zip: "11727",
        lat: 40.880174,
        lon: -73.003691,
        bbox: [
          -73.036065,
          40.841575,
          -72.97444,
          40.914103
        ]
      },
      {
        zip: "11729",
        lat: 40.762482,
        lon: -73.321651,
        bbox: [
          -73.354342,
          40.741467,
          -73.290969,
          40.784297
        ]
      },
      {
        zip: "11730",
        lat: 40.726983,
        lon: -73.184482,
        bbox: [
          -73.204789,
          40.698403,
          -73.152575,
          40.748811
        ]
      },
      {
        zip: "11731",
        lat: 40.862614,
        lon: -73.31704,
        bbox: [
          -73.344532,
          40.818477,
          -73.28644,
          40.894545
        ]
      },
      {
        zip: "11732",
        lat: 40.842406,
        lon: -73.539303,
        bbox: [
          -73.570291,
          40.829157,
          -73.517396,
          40.857596
        ]
      },
      {
        zip: "11733",
        lat: 40.94262,
        lon: -73.110613,
        bbox: [
          -73.162945,
          40.883193,
          -73.069224,
          40.980434
        ]
      },
      {
        zip: "11735",
        lat: 40.731757,
        lon: -73.432839,
        bbox: [
          -73.475324,
          40.70452,
          -73.394439,
          40.760415
        ]
      },
      {
        zip: "11738",
        lat: 40.837767,
        lon: -73.037682,
        bbox: [
          -73.076171,
          40.821156,
          -73.005949,
          40.856112
        ]
      },
      {
        zip: "11739",
        lat: 40.710502,
        lon: -73.1628,
        bbox: [
          -73.191975,
          40.690995,
          -73.127237,
          40.744555
        ]
      },
      {
        zip: "11740",
        lat: 40.865347,
        lon: -73.361205,
        bbox: [
          -73.390593,
          40.850405,
          -73.336118,
          40.884081
        ]
      },
      {
        zip: "11741",
        lat: 40.794727,
        lon: -73.070427,
        bbox: [
          -73.093435,
          40.764568,
          -73.042388,
          40.831759
        ]
      },
      {
        zip: "11742",
        lat: 40.810354,
        lon: -73.041875,
        bbox: [
          -73.074391,
          40.784921,
          -73.017328,
          40.8364
        ]
      },
      {
        zip: "11743",
        lat: 40.881738,
        lon: -73.42636,
        bbox: [
          -73.497405,
          40.797838,
          -73.332578,
          40.946929
        ]
      },
      {
        zip: "11746",
        lat: 40.814214,
        lon: -73.360776,
        bbox: [
          -73.441512,
          40.766845,
          -73.293636,
          40.866645
        ]
      },
      {
        zip: "11747",
        lat: 40.783762,
        lon: -73.409295,
        bbox: [
          -73.448763,
          40.751287,
          -73.36019,
          40.81758
        ]
      },
      {
        zip: "11749",
        lat: 40.806766,
        lon: -73.170802,
        bbox: [
          -73.197293,
          40.795478,
          -73.150636,
          40.817383
        ]
      },
      {
        zip: "11751",
        lat: 40.729975,
        lon: -73.214246,
        bbox: [
          -73.229243,
          40.700002,
          -73.199345,
          40.755994
        ]
      },
      {
        zip: "11752",
        lat: 40.757914,
        lon: -73.173539,
        bbox: [
          -73.20143,
          40.742723,
          -73.146995,
          40.775779
        ]
      },
      {
        zip: "11753",
        lat: 40.789721,
        lon: -73.541036,
        bbox: [
          -73.569027,
          40.77361,
          -73.515032,
          40.812088
        ]
      },
      {
        zip: "11754",
        lat: 40.889476,
        lon: -73.247243,
        bbox: [
          -73.288521,
          40.865218,
          -73.208725,
          40.92115
        ]
      },
      {
        zip: "11755",
        lat: 40.858287,
        lon: -73.1175,
        bbox: [
          -73.138787,
          40.834903,
          -73.101482,
          40.883193
        ]
      },
      {
        zip: "11756",
        lat: 40.725464,
        lon: -73.516565,
        bbox: [
          -73.54569,
          40.702175,
          -73.488728,
          40.743601
        ]
      },
      {
        zip: "11757",
        lat: 40.688899,
        lon: -73.373586,
        bbox: [
          -73.40655,
          40.6569,
          -73.343685,
          40.721234
        ]
      },
      {
        zip: "11758",
        lat: 40.653662,
        lon: -73.456304,
        bbox: [
          -73.487036,
          40.598442,
          -73.423275,
          40.718276
        ]
      },
      {
        zip: "11762",
        lat: 40.682802,
        lon: -73.447042,
        bbox: [
          -73.464437,
          40.650822,
          -73.431724,
          40.706064
        ]
      },
      {
        zip: "11763",
        lat: 40.825275,
        lon: -72.982436,
        bbox: [
          -73.021582,
          40.793525,
          -72.937857,
          40.869558
        ]
      },
      {
        zip: "11764",
        lat: 40.939736,
        lon: -72.978471,
        bbox: [
          -73.021567,
          40.904895,
          -72.939442,
          40.974946
        ]
      },
      {
        zip: "11765",
        lat: 40.882439,
        lon: -73.558478,
        bbox: [
          -73.575204,
          40.867187,
          -73.541245,
          40.900471
        ]
      },
      {
        zip: "11766",
        lat: 40.940669,
        lon: -73.019091,
        bbox: [
          -73.054717,
          40.899949,
          -72.978866,
          40.974603
        ]
      },
      {
        zip: "11767",
        lat: 40.844452,
        lon: -73.145384,
        bbox: [
          -73.168118,
          40.825314,
          -73.122408,
          40.862137
        ]
      },
      {
        zip: "11768",
        lat: 40.9196,
        lon: -73.342134,
        bbox: [
          -73.428463,
          40.874079,
          -73.253102,
          40.964397
        ]
      },
      {
        zip: "11769",
        lat: 40.737023,
        lon: -73.129301,
        bbox: [
          -73.158881,
          40.717186,
          -73.095518,
          40.755095
        ]
      },
      {
        zip: "11770",
        lat: 40.649645,
        lon: -73.140324,
        bbox: [
          -73.166004,
          40.642664,
          -73.103217,
          40.657401
        ]
      },
      {
        zip: "11771",
        lat: 40.872731,
        lon: -73.526732,
        bbox: [
          -73.577839,
          40.83379,
          -73.482381,
          40.918312
        ]
      },
      {
        zip: "11772",
        lat: 40.761291,
        lon: -72.987664,
        bbox: [
          -73.058273,
          40.670883,
          -72.872892,
          40.797301
        ]
      },
      {
        zip: "11776",
        lat: 40.913456,
        lon: -73.045674,
        bbox: [
          -73.076365,
          40.888503,
          -73.008759,
          40.936139
        ]
      },
      {
        zip: "11777",
        lat: 40.955326,
        lon: -73.065564,
        bbox: [
          -73.100159,
          40.930298,
          -73.037359,
          40.97885
        ]
      },
      {
        zip: "11778",
        lat: 40.947235,
        lon: -72.931295,
        bbox: [
          -72.964845,
          40.913915,
          -72.904516,
          40.974805
        ]
      },
      {
        zip: "11779",
        lat: 40.812727,
        lon: -73.115667,
        bbox: [
          -73.171415,
          40.782395,
          -73.06528,
          40.84893
        ]
      },
      {
        zip: "11780",
        lat: 40.897914,
        lon: -73.17344,
        bbox: [
          -73.232677,
          40.857004,
          -73.131232,
          40.938242
        ]
      },
      {
        zip: "11782",
        lat: 40.737462,
        lon: -73.080195,
        bbox: [
          -73.107096,
          40.654946,
          -73.040035,
          40.769309
        ]
      },
      {
        zip: "11783",
        lat: 40.677679,
        lon: -73.490662,
        bbox: [
          -73.50681,
          40.645695,
          -73.478004,
          40.72293
        ]
      },
      {
        zip: "11784",
        lat: 40.868615,
        lon: -73.042202,
        bbox: [
          -73.061804,
          40.840011,
          -73.012988,
          40.896488
        ]
      },
      {
        zip: "11786",
        lat: 40.952361,
        lon: -72.889271,
        bbox: [
          -72.913917,
          40.922574,
          -72.86227,
          40.973824
        ]
      },
      {
        zip: "11787",
        lat: 40.853336,
        lon: -73.210849,
        bbox: [
          -73.260175,
          40.824293,
          -73.158858,
          40.898738
        ]
      },
      {
        zip: "11788",
        lat: 40.818085,
        lon: -73.213189,
        bbox: [
          -73.274219,
          40.801677,
          -73.147782,
          40.837105
        ]
      },
      {
        zip: "11789",
        lat: 40.962333,
        lon: -72.971143,
        bbox: [
          -72.987006,
          40.945234,
          -72.954587,
          40.975621
        ]
      },
      {
        zip: "11790",
        lat: 40.908151,
        lon: -73.128427,
        bbox: [
          -73.153698,
          40.869235,
          -73.096642,
          40.947723
        ]
      },
      {
        zip: "11791",
        lat: 40.828478,
        lon: -73.502625,
        bbox: [
          -73.555329,
          40.784554,
          -73.455261,
          40.876613
        ]
      },
      {
        zip: "11792",
        lat: 40.953422,
        lon: -72.827904,
        bbox: [
          -72.869718,
          40.910914,
          -72.77524,
          40.978684
        ]
      },
      {
        zip: "11793",
        lat: 40.646197,
        lon: -73.51026,
        bbox: [
          -73.573507,
          40.578006,
          -73.484375,
          40.715219
        ]
      },
      {
        zip: "11794",
        lat: 40.91919,
        lon: -73.125015,
        bbox: [
          -73.132304,
          40.912676,
          -73.117625,
          40.924297
        ]
      },
      {
        zip: "11795",
        lat: 40.707976,
        lon: -73.298269,
        bbox: [
          -73.318399,
          40.683166,
          -73.273306,
          40.741467
        ]
      },
      {
        zip: "11796",
        lat: 40.729527,
        lon: -73.09979,
        bbox: [
          -73.110513,
          40.716499,
          -73.089667,
          40.745563
        ]
      },
      {
        zip: "11797",
        lat: 40.817388,
        lon: -73.470041,
        bbox: [
          -73.491709,
          40.794902,
          -73.448747,
          40.84129
        ]
      },
      {
        zip: "11798",
        lat: 40.751992,
        lon: -73.37505,
        bbox: [
          -73.402883,
          40.733923,
          -73.345592,
          40.770704
        ]
      },
      {
        zip: "11801",
        lat: 40.762554,
        lon: -73.523833,
        bbox: [
          -73.55346,
          40.742868,
          -73.496769,
          40.791406
        ]
      },
      {
        zip: "11803",
        lat: 40.781815,
        lon: -73.473239,
        bbox: [
          -73.503614,
          40.759512,
          -73.444096,
          40.805147
        ]
      },
      {
        zip: "11804",
        lat: 40.758287,
        lon: -73.457076,
        bbox: [
          -73.473981,
          40.738044,
          -73.440222,
          40.781606
        ]
      },
      {
        zip: "11901",
        lat: 40.927994,
        lon: -72.647229,
        bbox: [
          -72.733881,
          40.844353,
          -72.556155,
          41.002946
        ]
      },
      {
        zip: "11930",
        lat: 40.991871,
        lon: -72.094349,
        bbox: [
          -72.162746,
          40.966949,
          -72.020157,
          41.025691
        ]
      },
      {
        zip: "11931",
        lat: 40.933432,
        lon: -72.621978,
        bbox: [
          -72.631813,
          40.928819,
          -72.614963,
          40.939143
        ]
      },
      {
        zip: "11932",
        lat: 40.928003,
        lon: -72.306105,
        bbox: [
          -72.335033,
          40.88452,
          -72.281882,
          40.969472
        ]
      },
      {
        zip: "11933",
        lat: 40.928537,
        lon: -72.753634,
        bbox: [
          -72.829829,
          40.864879,
          -72.696677,
          40.98578
        ]
      },
      {
        zip: "11934",
        lat: 40.801981,
        lon: -72.794274,
        bbox: [
          -72.818963,
          40.776706,
          -72.764018,
          40.824903
        ]
      },
      {
        zip: "11935",
        lat: 41.019775,
        lon: -72.490849,
        bbox: [
          -72.536131,
          40.985253,
          -72.433688,
          41.051933
        ]
      },
      {
        zip: "11937",
        lat: 40.995689,
        lon: -72.196368,
        bbox: [
          -72.287606,
          40.920795,
          -72.099057,
          41.062563
        ]
      },
      {
        zip: "11939",
        lat: 41.127344,
        lon: -72.327613,
        bbox: [
          -72.363009,
          41.101194,
          -72.283263,
          41.148674
        ]
      },
      {
        zip: "11940",
        lat: 40.808198,
        lon: -72.756633,
        bbox: [
          -72.782489,
          40.782036,
          -72.728615,
          40.834372
        ]
      },
      {
        zip: "11941",
        lat: 40.833103,
        lon: -72.723124,
        bbox: [
          -72.750177,
          40.813877,
          -72.696676,
          40.852944
        ]
      },
      {
        zip: "11942",
        lat: 40.847035,
        lon: -72.576104,
        bbox: [
          -72.618869,
          40.808195,
          -72.539103,
          40.875901
        ]
      },
      {
        zip: "11944",
        lat: 41.102635,
        lon: -72.373545,
        bbox: [
          -72.403296,
          41.071475,
          -72.344961,
          41.140082
        ]
      },
      {
        zip: "11946",
        lat: 40.866163,
        lon: -72.521485,
        bbox: [
          -72.571672,
          40.813709,
          -72.46849,
          40.917844
        ]
      },
      {
        zip: "11947",
        lat: 40.94301,
        lon: -72.581883,
        bbox: [
          -72.584819,
          40.941245,
          -72.579284,
          40.944468
        ]
      },
      {
        zip: "11948",
        lat: 40.966331,
        lon: -72.558046,
        bbox: [
          -72.582422,
          40.945805,
          -72.535803,
          40.986379
        ]
      },
      {
        zip: "11949",
        lat: 40.864949,
        lon: -72.800936,
        bbox: [
          -72.868615,
          40.819873,
          -72.71395,
          40.926048
        ]
      },
      {
        zip: "11950",
        lat: 40.806298,
        lon: -72.847341,
        bbox: [
          -72.865056,
          40.785436,
          -72.823628,
          40.83408
        ]
      },
      {
        zip: "11951",
        lat: 40.766264,
        lon: -72.836523,
        bbox: [
          -72.865038,
          40.740694,
          -72.807162,
          40.78856
        ]
      },
      {
        zip: "11952",
        lat: 41.002051,
        lon: -72.546978,
        bbox: [
          -72.598112,
          40.973239,
          -72.49953,
          41.0457
        ]
      },
      {
        zip: "11953",
        lat: 40.885878,
        lon: -72.950562,
        bbox: [
          -72.988205,
          40.851002,
          -72.914992,
          40.91374
        ]
      },
      {
        zip: "11954",
        lat: 41.046188,
        lon: -71.949395,
        bbox: [
          -72.06269,
          40.994054,
          -71.847707,
          41.095221
        ]
      },
      {
        zip: "11955",
        lat: 40.80781,
        lon: -72.822892,
        bbox: [
          -72.839904,
          40.783767,
          -72.808322,
          40.823626
        ]
      },
      {
        zip: "11956",
        lat: 40.980668,
        lon: -72.468667,
        bbox: [
          -72.484112,
          40.956003,
          -72.451513,
          41.004109
        ]
      },
      {
        zip: "11957",
        lat: 41.162858,
        lon: -72.227504,
        bbox: [
          -72.324742,
          41.103086,
          -72.093679,
          41.21581
        ]
      },
      {
        zip: "11958",
        lat: 41.039771,
        lon: -72.466352,
        bbox: [
          -72.506525,
          41.017827,
          -72.435577,
          41.06026
        ]
      },
      {
        zip: "11959",
        lat: 40.829046,
        lon: -72.609669,
        bbox: [
          -72.646611,
          40.803209,
          -72.567605,
          40.858385
        ]
      },
      {
        zip: "11960",
        lat: 40.808951,
        lon: -72.706165,
        bbox: [
          -72.72487,
          40.796707,
          -72.69007,
          40.821094
        ]
      },
      {
        zip: "11961",
        lat: 40.904583,
        lon: -72.884846,
        bbox: [
          -72.941954,
          40.86544,
          -72.839642,
          40.944226
        ]
      },
      {
        zip: "11962",
        lat: 40.932083,
        lon: -72.271707,
        bbox: [
          -72.295314,
          40.899119,
          -72.236773,
          40.969412
        ]
      },
      {
        zip: "11963",
        lat: 40.999243,
        lon: -72.322713,
        bbox: [
          -72.383227,
          40.961085,
          -72.265235,
          41.060889
        ]
      },
      {
        zip: "11964",
        lat: 41.057574,
        lon: -72.312355,
        bbox: [
          -72.374794,
          41.014677,
          -72.264415,
          41.10717
        ]
      },
      {
        zip: "11965",
        lat: 41.083518,
        lon: -72.32144,
        bbox: [
          -72.391416,
          41.048412,
          -72.264069,
          41.115323
        ]
      },
      {
        zip: "11967",
        lat: 40.800914,
        lon: -72.876107,
        bbox: [
          -72.911528,
          40.737507,
          -72.848248,
          40.867202
        ]
      },
      {
        zip: "11968",
        lat: 40.896071,
        lon: -72.419934,
        bbox: [
          -72.490124,
          40.833188,
          -72.338818,
          40.976887
        ]
      },
      {
        zip: "11970",
        lat: 40.940216,
        lon: -72.574182,
        bbox: [
          -72.583956,
          40.933526,
          -72.563324,
          40.947689
        ]
      },
      {
        zip: "11971",
        lat: 41.064677,
        lon: -72.429813,
        bbox: [
          -72.483338,
          41.029382,
          -72.38337,
          41.105508
        ]
      },
      {
        zip: "11972",
        lat: 40.823582,
        lon: -72.700452,
        bbox: [
          -72.713164,
          40.812425,
          -72.690947,
          40.838787
        ]
      },
      {
        zip: "11973",
        lat: 40.865846,
        lon: -72.887206,
        bbox: [
          -72.901403,
          40.844157,
          -72.867279,
          40.88899
        ]
      },
      {
        zip: "11975",
        lat: 40.947448,
        lon: -72.248522,
        bbox: [
          -72.275543,
          40.914746,
          -72.221709,
          40.986983
        ]
      },
      {
        zip: "11976",
        lat: 40.927593,
        lon: -72.346731,
        bbox: [
          -72.380935,
          40.8751,
          -72.311327,
          40.974834
        ]
      },
      {
        zip: "11977",
        lat: 40.827675,
        lon: -72.679431,
        bbox: [
          -72.708103,
          40.800754,
          -72.650983,
          40.859399
        ]
      },
      {
        zip: "11978",
        lat: 40.825637,
        lon: -72.638958,
        bbox: [
          -72.728178,
          40.771749,
          -72.559232,
          40.870185
        ]
      },
      {
        zip: "11980",
        lat: 40.832093,
        lon: -72.921973,
        bbox: [
          -72.957252,
          40.798235,
          -72.88545,
          40.867061
        ]
      }
    ]
  },
  {
    id: "ny-upstate-new-york",
    name: "Upstate New York",
    market: "Buffalo / Rochester / Albany / Syracuse",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -79.762966,
      42.30913,
      -73.225932,
      43.730081
    ],
    territories: [
      {
        id: "ny-upstate-new-york--buffalo",
        name: "Buffalo",
        zips: [
          "14150",
          "14201",
          "14202",
          "14203",
          "14204",
          "14206",
          "14207",
          "14208",
          "14209",
          "14210",
          "14211",
          "14212",
          "14213",
          "14214",
          "14215",
          "14216",
          "14217",
          "14218",
          "14220",
          "14222",
          "14223",
          "14224",
          "14225",
          "14226"
        ],
        bbox: [
          -78.969815,
          42.814788,
          -78.782219,
          42.97769
        ]
      },
      {
        id: "ny-upstate-new-york--rochester",
        name: "Rochester",
        zips: [
          "14604",
          "14605",
          "14606",
          "14607",
          "14608",
          "14609",
          "14610",
          "14611",
          "14612",
          "14613",
          "14614",
          "14615",
          "14616",
          "14617",
          "14618",
          "14619",
          "14620",
          "14621",
          "14622",
          "14623",
          "14624",
          "14626",
          "14627",
          "14642"
        ],
        bbox: [
          -77.715269,
          43.090048,
          -77.517529,
          43.282304
        ]
      },
      {
        id: "ny-upstate-new-york--albany",
        name: "Albany",
        zips: [
          "12054",
          "12077",
          "12084",
          "12144",
          "12159",
          "12180",
          "12202",
          "12203",
          "12204",
          "12205",
          "12206",
          "12207",
          "12208",
          "12209",
          "12210",
          "12211",
          "12222",
          "12226",
          "12303"
        ],
        bbox: [
          -73.912086,
          42.605103,
          -73.709276,
          42.731066
        ]
      },
      {
        id: "ny-upstate-new-york--syracuse",
        name: "Syracuse",
        zips: [
          "13057",
          "13078",
          "13088",
          "13120",
          "13202",
          "13203",
          "13204",
          "13205",
          "13206",
          "13207",
          "13208",
          "13209",
          "13210",
          "13214",
          "13215",
          "13219",
          "13224",
          "13244",
          "13290"
        ],
        bbox: [
          -76.214894,
          42.976011,
          -76.063838,
          43.094257
        ]
      }
    ],
    zipPoints: [
      {
        zip: "12054",
        lat: 42.607626,
        lon: -73.868738,
        bbox: [
          -73.956963,
          42.572993,
          -73.783968,
          42.644693
        ]
      },
      {
        zip: "12077",
        lat: 42.594272,
        lon: -73.784119,
        bbox: [
          -73.820423,
          42.556073,
          -73.752168,
          42.626235
        ]
      },
      {
        zip: "12084",
        lat: 42.704058,
        lon: -73.901866,
        bbox: [
          -73.923699,
          42.682462,
          -73.877814,
          42.731676
        ]
      },
      {
        zip: "12144",
        lat: 42.631088,
        lon: -73.718004,
        bbox: [
          -73.761565,
          42.57668,
          -73.652687,
          42.676345
        ]
      },
      {
        zip: "12159",
        lat: 42.643304,
        lon: -73.885,
        bbox: [
          -73.932587,
          42.599601,
          -73.823598,
          42.686727
        ]
      },
      {
        zip: "12180",
        lat: 42.751623,
        lon: -73.599982,
        bbox: [
          -73.724964,
          42.66645,
          -73.461596,
          42.826401
        ]
      },
      {
        zip: "12202",
        lat: 42.63363,
        lon: -73.762999,
        bbox: [
          -73.777036,
          42.61379,
          -73.747644,
          42.651461
        ]
      },
      {
        zip: "12203",
        lat: 42.68141,
        lon: -73.851048,
        bbox: [
          -73.898099,
          42.648224,
          -73.765377,
          42.719396
        ]
      },
      {
        zip: "12204",
        lat: 42.687278,
        lon: -73.728704,
        bbox: [
          -73.753959,
          42.656803,
          -73.702363,
          42.708898
        ]
      },
      {
        zip: "12205",
        lat: 42.717215,
        lon: -73.830092,
        bbox: [
          -73.885485,
          42.678954,
          -73.768704,
          42.761967
        ]
      },
      {
        zip: "12206",
        lat: 42.67419,
        lon: -73.782047,
        bbox: [
          -73.830644,
          42.657951,
          -73.757072,
          42.693992
        ]
      },
      {
        zip: "12207",
        lat: 42.656564,
        lon: -73.747455,
        bbox: [
          -73.763362,
          42.643233,
          -73.733107,
          42.670015
        ]
      },
      {
        zip: "12208",
        lat: 42.652929,
        lon: -73.808358,
        bbox: [
          -73.847189,
          42.639149,
          -73.767713,
          42.667641
        ]
      },
      {
        zip: "12209",
        lat: 42.638221,
        lon: -73.789858,
        bbox: [
          -73.810048,
          42.624884,
          -73.767948,
          42.651967
        ]
      },
      {
        zip: "12210",
        lat: 42.664001,
        lon: -73.75979,
        bbox: [
          -73.78028,
          42.647597,
          -73.74646,
          42.681758
        ]
      },
      {
        zip: "12211",
        lat: 42.70829,
        lon: -73.764007,
        bbox: [
          -73.820124,
          42.670737,
          -73.721426,
          42.754126
        ]
      },
      {
        zip: "12222",
        lat: 42.686322,
        lon: -73.826594,
        bbox: [
          -73.839071,
          42.677838,
          -73.815216,
          42.693752
        ]
      },
      {
        zip: "12226",
        lat: 42.679296,
        lon: -73.80987,
        bbox: [
          -73.817706,
          42.67377,
          -73.802083,
          42.685109
        ]
      },
      {
        zip: "12303",
        lat: 42.749356,
        lon: -73.925636,
        bbox: [
          -73.967852,
          42.705261,
          -73.870333,
          42.805122
        ]
      },
      {
        zip: "13057",
        lat: 43.095434,
        lon: -76.040074,
        bbox: [
          -76.09717,
          43.041663,
          -75.952599,
          43.141061
        ]
      },
      {
        zip: "13078",
        lat: 42.962028,
        lon: -76.061705,
        bbox: [
          -76.134941,
          42.899357,
          -75.98186,
          43.031543
        ]
      },
      {
        zip: "13088",
        lat: 43.107917,
        lon: -76.19097,
        bbox: [
          -76.243026,
          43.071867,
          -76.155836,
          43.150768
        ]
      },
      {
        zip: "13120",
        lat: 42.942341,
        lon: -76.169501,
        bbox: [
          -76.233406,
          42.909515,
          -76.125569,
          42.984707
        ]
      },
      {
        zip: "13202",
        lat: 43.043513,
        lon: -76.150663,
        bbox: [
          -76.159088,
          43.031416,
          -76.142162,
          43.056533
        ]
      },
      {
        zip: "13203",
        lat: 43.060978,
        lon: -76.134867,
        bbox: [
          -76.153465,
          43.051147,
          -76.121868,
          43.072959
        ]
      },
      {
        zip: "13204",
        lat: 43.052038,
        lon: -76.176719,
        bbox: [
          -76.200378,
          43.031651,
          -76.153576,
          43.077477
        ]
      },
      {
        zip: "13205",
        lat: 43.004691,
        lon: -76.141596,
        bbox: [
          -76.158718,
          42.978277,
          -76.123985,
          43.036384
        ]
      },
      {
        zip: "13206",
        lat: 43.073525,
        lon: -76.105813,
        bbox: [
          -76.126292,
          43.053298,
          -76.083748,
          43.092693
        ]
      },
      {
        zip: "13207",
        lat: 43.012219,
        lon: -76.163511,
        bbox: [
          -76.192062,
          42.984166,
          -76.14751,
          43.033623
        ]
      },
      {
        zip: "13208",
        lat: 43.078747,
        lon: -76.145223,
        bbox: [
          -76.177249,
          43.056361,
          -76.116029,
          43.093474
        ]
      },
      {
        zip: "13209",
        lat: 43.085805,
        lon: -76.243529,
        bbox: [
          -76.312753,
          43.046826,
          -76.185999,
          43.129953
        ]
      },
      {
        zip: "13210",
        lat: 43.031858,
        lon: -76.126504,
        bbox: [
          -76.145607,
          43.005509,
          -76.109484,
          43.054776
        ]
      },
      {
        zip: "13214",
        lat: 43.038596,
        lon: -76.074085,
        bbox: [
          -76.095978,
          43.012403,
          -76.05169,
          43.05573
        ]
      },
      {
        zip: "13215",
        lat: 42.978517,
        lon: -76.229792,
        bbox: [
          -76.289097,
          42.919513,
          -76.1597,
          43.029153
        ]
      },
      {
        zip: "13219",
        lat: 43.039685,
        lon: -76.222833,
        bbox: [
          -76.258122,
          43.021665,
          -76.186652,
          43.067771
        ]
      },
      {
        zip: "13224",
        lat: 43.038917,
        lon: -76.102603,
        bbox: [
          -76.115595,
          43.01106,
          -76.082488,
          43.059481
        ]
      },
      {
        zip: "13244",
        lat: 43.02304,
        lon: -76.123331,
        bbox: [
          -76.139495,
          43.00712,
          -76.111439,
          43.042617
        ]
      },
      {
        zip: "13290",
        lat: 43.071289,
        lon: -76.173542,
        bbox: [
          -76.178505,
          43.065071,
          -76.168089,
          43.078347
        ]
      },
      {
        zip: "14150",
        lat: 42.997967,
        lon: -78.878156,
        bbox: [
          -78.941464,
          42.956248,
          -78.822177,
          43.031078
        ]
      },
      {
        zip: "14201",
        lat: 42.897045,
        lon: -78.887757,
        bbox: [
          -78.905378,
          42.884123,
          -78.87302,
          42.906542
        ]
      },
      {
        zip: "14202",
        lat: 42.887692,
        lon: -78.885676,
        bbox: [
          -78.90534,
          42.874406,
          -78.868971,
          42.902227
        ]
      },
      {
        zip: "14203",
        lat: 42.861026,
        lon: -78.866979,
        bbox: [
          -78.894657,
          42.832237,
          -78.843904,
          42.902243
        ]
      },
      {
        zip: "14204",
        lat: 42.882023,
        lon: -78.861377,
        bbox: [
          -78.872812,
          42.855817,
          -78.851641,
          42.903933
        ]
      },
      {
        zip: "14206",
        lat: 42.88081,
        lon: -78.810156,
        bbox: [
          -78.853951,
          42.86372,
          -78.774161,
          42.897788
        ]
      },
      {
        zip: "14207",
        lat: 42.951994,
        lon: -78.898287,
        bbox: [
          -78.921359,
          42.927969,
          -78.872846,
          42.97486
        ]
      },
      {
        zip: "14208",
        lat: 42.914615,
        lon: -78.851459,
        bbox: [
          -78.859741,
          42.903735,
          -78.843467,
          42.928554
        ]
      },
      {
        zip: "14209",
        lat: 42.91367,
        lon: -78.866208,
        bbox: [
          -78.874914,
          42.902157,
          -78.858015,
          42.930023
        ]
      },
      {
        zip: "14210",
        lat: 42.86407,
        lon: -78.828107,
        bbox: [
          -78.859589,
          42.843305,
          -78.792853,
          42.881845
        ]
      },
      {
        zip: "14211",
        lat: 42.908131,
        lon: -78.818832,
        bbox: [
          -78.853977,
          42.893154,
          -78.784075,
          42.922401
        ]
      },
      {
        zip: "14212",
        lat: 42.894404,
        lon: -78.819713,
        bbox: [
          -78.85397,
          42.884961,
          -78.784198,
          42.903535
        ]
      },
      {
        zip: "14213",
        lat: 42.917654,
        lon: -78.890983,
        bbox: [
          -78.90283,
          42.900166,
          -78.876984,
          42.936574
        ]
      },
      {
        zip: "14214",
        lat: 42.939369,
        lon: -78.840943,
        bbox: [
          -78.867776,
          42.921088,
          -78.813759,
          42.959457
        ]
      },
      {
        zip: "14215",
        lat: 42.934545,
        lon: -78.810223,
        bbox: [
          -78.839356,
          42.914463,
          -78.783248,
          42.961416
        ]
      },
      {
        zip: "14216",
        lat: 42.948536,
        lon: -78.861976,
        bbox: [
          -78.889654,
          42.929571,
          -78.83479,
          42.958718
        ]
      },
      {
        zip: "14217",
        lat: 42.971927,
        lon: -78.876759,
        bbox: [
          -78.909873,
          42.958567,
          -78.853032,
          42.994144
        ]
      },
      {
        zip: "14218",
        lat: 42.819293,
        lon: -78.829051,
        bbox: [
          -78.874563,
          42.796799,
          -78.76218,
          42.845186
        ]
      },
      {
        zip: "14220",
        lat: 42.845723,
        lon: -78.822651,
        bbox: [
          -78.850651,
          42.828565,
          -78.792991,
          42.863333
        ]
      },
      {
        zip: "14222",
        lat: 42.920027,
        lon: -78.877108,
        bbox: [
          -78.888821,
          42.902259,
          -78.865877,
          42.93732
        ]
      },
      {
        zip: "14223",
        lat: 42.973459,
        lon: -78.846106,
        bbox: [
          -78.873294,
          42.957313,
          -78.822967,
          42.991142
        ]
      },
      {
        zip: "14224",
        lat: 42.837673,
        lon: -78.747712,
        bbox: [
          -78.800245,
          42.799684,
          -78.69683,
          42.874774
        ]
      },
      {
        zip: "14225",
        lat: 42.92877,
        lon: -78.752004,
        bbox: [
          -78.79963,
          42.90054,
          -78.696923,
          42.951381
        ]
      },
      {
        zip: "14226",
        lat: 42.970778,
        lon: -78.798407,
        bbox: [
          -78.82384,
          42.948353,
          -78.766175,
          43.003643
        ]
      },
      {
        zip: "14604",
        lat: 43.156963,
        lon: -77.60513,
        bbox: [
          -77.613083,
          43.151084,
          -77.594114,
          43.162089
        ]
      },
      {
        zip: "14605",
        lat: 43.168371,
        lon: -77.601785,
        bbox: [
          -77.623999,
          43.158296,
          -77.581442,
          43.175657
        ]
      },
      {
        zip: "14606",
        lat: 43.170705,
        lon: -77.699348,
        bbox: [
          -77.753829,
          43.15159,
          -77.630769,
          43.192173
        ]
      },
      {
        zip: "14607",
        lat: 43.150932,
        lon: -77.586809,
        bbox: [
          -77.607587,
          43.141773,
          -77.561945,
          43.161835
        ]
      },
      {
        zip: "14608",
        lat: 43.153348,
        lon: -77.623613,
        bbox: [
          -77.637353,
          43.132956,
          -77.60933,
          43.174157
        ]
      },
      {
        zip: "14609",
        lat: 43.177284,
        lon: -77.552356,
        bbox: [
          -77.591317,
          43.153357,
          -77.518598,
          43.203563
        ]
      },
      {
        zip: "14610",
        lat: 43.141963,
        lon: -77.546254,
        bbox: [
          -77.57832,
          43.119288,
          -77.514163,
          43.162599
        ]
      },
      {
        zip: "14611",
        lat: 43.147601,
        lon: -77.647356,
        bbox: [
          -77.673939,
          43.121661,
          -77.626025,
          43.160225
        ]
      },
      {
        zip: "14612",
        lat: 43.266175,
        lon: -77.675572,
        bbox: [
          -77.751291,
          43.205682,
          -77.601951,
          43.315069
        ]
      },
      {
        zip: "14613",
        lat: 43.18222,
        lon: -77.640755,
        bbox: [
          -77.659209,
          43.169527,
          -77.620488,
          43.193135
        ]
      },
      {
        zip: "14614",
        lat: 43.157284,
        lon: -77.614618,
        bbox: [
          -77.621379,
          43.151205,
          -77.609155,
          43.165805
        ]
      },
      {
        zip: "14615",
        lat: 43.203363,
        lon: -77.656346,
        bbox: [
          -77.680533,
          43.1792,
          -77.619678,
          43.238365
        ]
      },
      {
        zip: "14616",
        lat: 43.234333,
        lon: -77.658213,
        bbox: [
          -77.733352,
          43.202877,
          -77.628641,
          43.252962
        ]
      },
      {
        zip: "14617",
        lat: 43.226094,
        lon: -77.592471,
        bbox: [
          -77.623425,
          43.196138,
          -77.549804,
          43.25952
        ]
      },
      {
        zip: "14618",
        lat: 43.113034,
        lon: -77.555478,
        bbox: [
          -77.606483,
          43.087265,
          -77.504842,
          43.139277
        ]
      },
      {
        zip: "14619",
        lat: 43.136074,
        lon: -77.64897,
        bbox: [
          -77.665944,
          43.123242,
          -77.632493,
          43.147905
        ]
      },
      {
        zip: "14620",
        lat: 43.128767,
        lon: -77.604613,
        bbox: [
          -77.634601,
          43.106047,
          -77.575187,
          43.151223
        ]
      },
      {
        zip: "14621",
        lat: 43.189085,
        lon: -77.604141,
        bbox: [
          -77.628201,
          43.170042,
          -77.576652,
          43.248378
        ]
      },
      {
        zip: "14622",
        lat: 43.21415,
        lon: -77.553505,
        bbox: [
          -77.580303,
          43.19182,
          -77.525221,
          43.240549
        ]
      },
      {
        zip: "14623",
        lat: 43.087996,
        lon: -77.643154,
        bbox: [
          -77.730444,
          43.058541,
          -77.568251,
          43.12427
        ]
      },
      {
        zip: "14624",
        lat: 43.127657,
        lon: -77.731785,
        bbox: [
          -77.819884,
          43.086306,
          -77.642539,
          43.16572
        ]
      },
      {
        zip: "14626",
        lat: 43.213501,
        lon: -77.712717,
        bbox: [
          -77.759955,
          43.173908,
          -77.671293,
          43.25294
        ]
      },
      {
        zip: "14627",
        lat: 43.129358,
        lon: -77.629071,
        bbox: [
          -77.635224,
          43.123226,
          -77.619768,
          43.133648
        ]
      },
      {
        zip: "14642",
        lat: 43.122834,
        lon: -77.625114,
        bbox: [
          -77.629484,
          43.121332,
          -77.621401,
          43.124542
        ]
      }
    ]
  },
  {
    id: "la-new-orleans",
    name: "New Orleans",
    market: "New Orleans",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -92.497445,
      28.991695,
      -89.412283,
      30.484512
    ],
    territories: [
      {
        id: "la-new-orleans--new-orleans",
        name: "New Orleans",
        zips: [
          "70032",
          "70037",
          "70040",
          "70043",
          "70053",
          "70056",
          "70058",
          "70072",
          "70075",
          "70092",
          "70094",
          "70112",
          "70113",
          "70114",
          "70115",
          "70116",
          "70117",
          "70119",
          "70122",
          "70125",
          "70126",
          "70127",
          "70128",
          "70129",
          "70130",
          "70131",
          "70139",
          "70148",
          "70163",
          "70461"
        ],
        bbox: [
          -90.181276,
          29.840101,
          -89.583851,
          30.22522
        ]
      },
      {
        id: "la-new-orleans--metairie",
        name: "Metairie",
        zips: [
          "70001",
          "70002",
          "70003",
          "70005",
          "70006",
          "70118",
          "70121",
          "70123",
          "70124"
        ],
        bbox: [
          -90.246962,
          29.963061,
          -90.111577,
          30.039648
        ]
      },
      {
        id: "la-new-orleans--kenner",
        name: "Kenner",
        zips: [
          "70062",
          "70065",
          "70087"
        ],
        bbox: [
          -90.285014,
          29.96267,
          -90.216603,
          30.056446
        ]
      },
      {
        id: "la-new-orleans--lafayette",
        name: "Lafayette",
        zips: [
          "70501",
          "70503",
          "70506",
          "70507",
          "70508",
          "70517",
          "70518",
          "70520",
          "70529",
          "70583",
          "70592"
        ],
        bbox: [
          -92.118707,
          30.107833,
          -91.96041,
          30.310442
        ]
      }
    ],
    zipPoints: [
      {
        zip: "70001",
        lat: 29.982716,
        lon: -90.168829,
        bbox: [
          -90.210868,
          29.968061,
          -90.124832,
          30.000186
        ]
      },
      {
        zip: "70002",
        lat: 30.010229,
        lon: -90.16243,
        bbox: [
          -90.180633,
          29.996948,
          -90.144927,
          30.024282
        ]
      },
      {
        zip: "70003",
        lat: 29.998738,
        lon: -90.214198,
        bbox: [
          -90.238069,
          29.973478,
          -90.189208,
          30.035863
        ]
      },
      {
        zip: "70005",
        lat: 30.000273,
        lon: -90.134217,
        bbox: [
          -90.153867,
          29.972425,
          -90.120691,
          30.025238
        ]
      },
      {
        zip: "70006",
        lat: 30.013916,
        lon: -90.191746,
        bbox: [
          -90.209268,
          29.998455,
          -90.177032,
          30.029893
        ]
      },
      {
        zip: "70032",
        lat: 29.951285,
        lon: -89.995818,
        bbox: [
          -90.012102,
          29.925456,
          -89.970676,
          29.97383
        ]
      },
      {
        zip: "70037",
        lat: 29.786664,
        lon: -90.015239,
        bbox: [
          -90.075683,
          29.660117,
          -89.917587,
          29.905004
        ]
      },
      {
        zip: "70040",
        lat: 29.758039,
        lon: -89.923248,
        bbox: [
          -90.023742,
          29.579859,
          -89.796172,
          29.880981
        ]
      },
      {
        zip: "70043",
        lat: 29.957097,
        lon: -89.96481,
        bbox: [
          -89.996539,
          29.923801,
          -89.93032,
          29.994798
        ]
      },
      {
        zip: "70053",
        lat: 29.914537,
        lon: -90.0532,
        bbox: [
          -90.071672,
          29.883012,
          -90.039672,
          29.945334
        ]
      },
      {
        zip: "70056",
        lat: 29.888504,
        lon: -90.030304,
        bbox: [
          -90.0447,
          29.847849,
          -90.007952,
          29.927004
        ]
      },
      {
        zip: "70058",
        lat: 29.870117,
        lon: -90.06709,
        bbox: [
          -90.091477,
          29.826766,
          -90.034127,
          29.919304
        ]
      },
      {
        zip: "70062",
        lat: 29.989255,
        lon: -90.255778,
        bbox: [
          -90.280296,
          29.965255,
          -90.224784,
          30.009567
        ]
      },
      {
        zip: "70065",
        lat: 30.027682,
        lon: -90.254051,
        bbox: [
          -90.279739,
          30.006797,
          -90.220715,
          30.051294
        ]
      },
      {
        zip: "70072",
        lat: 29.830101,
        lon: -90.127243,
        bbox: [
          -90.211387,
          29.74031,
          -90.060043,
          29.914405
        ]
      },
      {
        zip: "70075",
        lat: 29.931604,
        lon: -89.9208,
        bbox: [
          -89.944395,
          29.910391,
          -89.896689,
          29.950479
        ]
      },
      {
        zip: "70087",
        lat: 29.980932,
        lon: -90.312686,
        bbox: [
          -90.341789,
          29.936689,
          -90.279533,
          30.026096
        ]
      },
      {
        zip: "70092",
        lat: 29.900235,
        lon: -89.895965,
        bbox: [
          -89.91681,
          29.871522,
          -89.87471,
          29.930744
        ]
      },
      {
        zip: "70094",
        lat: 29.911616,
        lon: -90.208759,
        bbox: [
          -90.279533,
          29.844999,
          -90.127428,
          29.969842
        ]
      },
      {
        zip: "70112",
        lat: 29.95609,
        lon: -90.07735,
        bbox: [
          -90.088311,
          29.944776,
          -90.065658,
          29.966279
        ]
      },
      {
        zip: "70113",
        lat: 29.942291,
        lon: -90.083732,
        bbox: [
          -90.094459,
          29.931605,
          -90.071864,
          29.955384
        ]
      },
      {
        zip: "70114",
        lat: 29.93704,
        lon: -90.032092,
        bbox: [
          -90.058672,
          29.902957,
          -90.010321,
          29.958381
        ]
      },
      {
        zip: "70115",
        lat: 29.92371,
        lon: -90.102146,
        bbox: [
          -90.124802,
          29.908484,
          -90.072572,
          29.942237
        ]
      },
      {
        zip: "70116",
        lat: 29.966934,
        lon: -90.064492,
        bbox: [
          -90.077545,
          29.953149,
          -90.052331,
          29.978672
        ]
      },
      {
        zip: "70117",
        lat: 29.968507,
        lon: -90.030069,
        bbox: [
          -90.059957,
          29.94598,
          -89.99662,
          29.986177
        ]
      },
      {
        zip: "70118",
        lat: 29.94509,
        lon: -90.125688,
        bbox: [
          -90.140074,
          29.909635,
          -90.108955,
          29.981043
        ]
      },
      {
        zip: "70119",
        lat: 29.975662,
        lon: -90.087294,
        bbox: [
          -90.114079,
          29.953115,
          -90.058107,
          29.992842
        ]
      },
      {
        zip: "70121",
        lat: 29.960783,
        lon: -90.158834,
        bbox: [
          -90.185417,
          29.944435,
          -90.127662,
          29.971405
        ]
      },
      {
        zip: "70122",
        lat: 30.008348,
        lon: -90.06468,
        bbox: [
          -90.086291,
          29.984814,
          -90.044397,
          30.035428
        ]
      },
      {
        zip: "70123",
        lat: 29.951002,
        lon: -90.205039,
        bbox: [
          -90.240501,
          29.92312,
          -90.169058,
          29.975555
        ]
      },
      {
        zip: "70124",
        lat: 30.007451,
        lon: -90.103808,
        bbox: [
          -90.124874,
          29.976058,
          -90.08247,
          30.034041
        ]
      },
      {
        zip: "70125",
        lat: 29.951928,
        lon: -90.10335,
        bbox: [
          -90.120297,
          29.938903,
          -90.083643,
          29.9679
        ]
      },
      {
        zip: "70126",
        lat: 30.019483,
        lon: -90.017406,
        bbox: [
          -90.075896,
          29.980721,
          -89.938945,
          30.05649
        ]
      },
      {
        zip: "70127",
        lat: 30.029627,
        lon: -89.97609,
        bbox: [
          -90.000221,
          30.008929,
          -89.939617,
          30.058954
        ]
      },
      {
        zip: "70128",
        lat: 30.04894,
        lon: -89.953986,
        bbox: [
          -89.977173,
          30.021649,
          -89.938725,
          30.075073
        ]
      },
      {
        zip: "70129",
        lat: 30.082167,
        lon: -89.815598,
        bbox: [
          -90.022146,
          29.97265,
          -89.625053,
          30.177499
        ]
      },
      {
        zip: "70130",
        lat: 29.9367,
        lon: -90.069502,
        bbox: [
          -90.087061,
          29.919004,
          -90.057982,
          29.95842
        ]
      },
      {
        zip: "70131",
        lat: 29.9081,
        lon: -89.960412,
        bbox: [
          -90.014949,
          29.866661,
          -89.902363,
          29.947003
        ]
      },
      {
        zip: "70139",
        lat: 29.95023,
        lon: -90.070995,
        bbox: [
          -90.071815,
          29.949666,
          -90.070172,
          29.950723
        ]
      },
      {
        zip: "70148",
        lat: 30.028677,
        lon: -90.067608,
        bbox: [
          -90.07442,
          30.023359,
          -90.061516,
          30.034259
        ]
      },
      {
        zip: "70163",
        lat: 29.949981,
        lon: -90.075462,
        bbox: [
          -90.07598,
          29.949327,
          -90.074931,
          29.950644
        ]
      },
      {
        zip: "70461",
        lat: 30.232578,
        lon: -89.709361,
        bbox: [
          -89.796377,
          30.156092,
          -89.609062,
          30.329712
        ]
      },
      {
        zip: "70501",
        lat: 30.239123,
        lon: -91.991219,
        bbox: [
          -92.035349,
          30.207599,
          -91.942818,
          30.277917
        ]
      },
      {
        zip: "70503",
        lat: 30.173529,
        lon: -92.059023,
        bbox: [
          -92.110546,
          30.126102,
          -92.004788,
          30.217815
        ]
      },
      {
        zip: "70506",
        lat: 30.195834,
        lon: -92.080781,
        bbox: [
          -92.132917,
          30.127657,
          -92.019684,
          30.25442
        ]
      },
      {
        zip: "70507",
        lat: 30.282915,
        lon: -92.028237,
        bbox: [
          -92.101837,
          30.246765,
          -91.949944,
          30.317522
        ]
      },
      {
        zip: "70508",
        lat: 30.156268,
        lon: -92.029174,
        bbox: [
          -92.090857,
          30.099779,
          -91.976372,
          30.217131
        ]
      },
      {
        zip: "70517",
        lat: 30.284185,
        lon: -91.796111,
        bbox: [
          -91.980817,
          30.175649,
          -91.587443,
          30.394716
        ]
      },
      {
        zip: "70518",
        lat: 30.135024,
        lon: -91.929237,
        bbox: [
          -91.992104,
          30.050797,
          -91.854966,
          30.18968
        ]
      },
      {
        zip: "70520",
        lat: 30.332655,
        lon: -92.036191,
        bbox: [
          -92.12666,
          30.286923,
          -91.95072,
          30.392474
        ]
      },
      {
        zip: "70529",
        lat: 30.195948,
        lon: -92.163241,
        bbox: [
          -92.231165,
          30.117476,
          -92.104444,
          30.254186
        ]
      },
      {
        zip: "70583",
        lat: 30.258442,
        lon: -92.122001,
        bbox: [
          -92.193275,
          30.203267,
          -92.038818,
          30.299284
        ]
      },
      {
        zip: "70592",
        lat: 30.080254,
        lon: -92.013384,
        bbox: [
          -92.080383,
          30.014075,
          -91.939751,
          30.157559
        ]
      }
    ]
  },
  {
    id: "ca-antelope-valley",
    name: "Antelope Valley",
    market: "Lancaster / Palmdale",
    status: "Early",
    coverage: "Early coverage",
    refresh: "Rolling verification",
    bbox: [
      -118.357897,
      34.489316,
      -117.883444,
      34.789875
    ],
    territories: [
      {
        id: "ca-antelope-valley--lancaster",
        name: "Lancaster",
        zips: [
          "93534",
          "93536"
        ],
        bbox: [
          -118.356097,
          34.619888,
          -117.907748,
          34.780203
        ]
      },
      {
        id: "ca-antelope-valley--palmdale",
        name: "Palmdale",
        zips: [
          "91390",
          "93510",
          "93535",
          "93543",
          "93550",
          "93551",
          "93552",
          "93591"
        ],
        bbox: [
          -118.317472,
          34.497984,
          -117.886439,
          34.67285
        ]
      }
    ],
    zipPoints: [
      {
        zip: "91390",
        lat: 34.53156,
        lon: -118.406631,
        bbox: [
          -118.563366,
          34.38415,
          -118.2308,
          34.662865
        ]
      },
      {
        zip: "93510",
        lat: 34.456249,
        lon: -118.210891,
        bbox: [
          -118.292136,
          34.373542,
          -118.117769,
          34.542752
        ]
      },
      {
        zip: "93534",
        lat: 34.717593,
        lon: -118.150807,
        bbox: [
          -118.170998,
          34.645716,
          -118.113137,
          34.791794
        ]
      },
      {
        zip: "93535",
        lat: 34.699134,
        lon: -117.896074,
        bbox: [
          -118.141782,
          34.594408,
          -117.666942,
          34.793049
        ]
      },
      {
        zip: "93536",
        lat: 34.75266,
        lon: -118.388751,
        bbox: [
          -118.714257,
          34.630861,
          -118.16555,
          34.861789
        ]
      },
      {
        zip: "93543",
        lat: 34.479111,
        lon: -117.973602,
        bbox: [
          -118.047446,
          34.364022,
          -117.887792,
          34.58001
        ]
      },
      {
        zip: "93550",
        lat: 34.382954,
        lon: -118.049164,
        bbox: [
          -118.27115,
          34.229192,
          -117.838234,
          34.660657
        ]
      },
      {
        zip: "93551",
        lat: 34.594032,
        lon: -118.226297,
        bbox: [
          -118.386283,
          34.502186,
          -118.110313,
          34.662693
        ]
      },
      {
        zip: "93552",
        lat: 34.584101,
        lon: -118.023847,
        bbox: [
          -118.062806,
          34.499158,
          -117.969133,
          34.660768
        ]
      },
      {
        zip: "93591",
        lat: 34.596593,
        lon: -117.809549,
        bbox: [
          -117.970478,
          34.551569,
          -117.666923,
          34.66076
        ]
      }
    ]
  },
  {
    id: "ma-boston",
    name: "Boston",
    market: "Boston / Cambridge",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -71.226643,
      42.213803,
      -70.713406,
      42.418367
    ],
    territories: [
      {
        id: "ma-boston--boston",
        name: "Boston",
        zips: [
          "02108",
          "02109",
          "02110",
          "02111",
          "02113",
          "02115",
          "02118",
          "02119",
          "02120",
          "02121",
          "02122",
          "02124",
          "02125",
          "02126",
          "02127",
          "02128",
          "02130",
          "02131",
          "02132",
          "02136",
          "02163",
          "02199",
          "02203",
          "02205",
          "02210",
          "02467"
        ],
        bbox: [
          -71.226643,
          42.214078,
          -70.713406,
          42.414653
        ]
      },
      {
        id: "ma-boston--cambridge",
        name: "Cambridge",
        zips: [
          "02114",
          "02116",
          "02129",
          "02134",
          "02135",
          "02138",
          "02139",
          "02140",
          "02141",
          "02142",
          "02215"
        ],
        bbox: [
          -71.168111,
          42.348255,
          -71.056271,
          42.408407
        ]
      }
    ],
    zipPoints: [
      {
        zip: "02108",
        lat: 42.356606,
        lon: -71.065368,
        bbox: [
          -71.073464,
          42.351854,
          -71.055852,
          42.362485
        ]
      },
      {
        zip: "02109",
        lat: 42.364891,
        lon: -71.052776,
        bbox: [
          -71.059795,
          42.356282,
          -71.046389,
          42.371197
        ]
      },
      {
        zip: "02110",
        lat: 42.358058,
        lon: -71.051781,
        bbox: [
          -71.061212,
          42.35235,
          -71.0455,
          42.364175
        ]
      },
      {
        zip: "02111",
        lat: 42.35068,
        lon: -71.060527,
        bbox: [
          -71.064562,
          42.346151,
          -71.055324,
          42.356268
        ]
      },
      {
        zip: "02113",
        lat: 42.365264,
        lon: -71.055222,
        bbox: [
          -71.058525,
          42.362046,
          -71.051069,
          42.368292
        ]
      },
      {
        zip: "02114",
        lat: 42.363441,
        lon: -71.066823,
        bbox: [
          -71.076403,
          42.356121,
          -71.054882,
          42.369046
        ]
      },
      {
        zip: "02115",
        lat: 42.340464,
        lon: -71.094789,
        bbox: [
          -71.113325,
          42.331479,
          -71.080365,
          42.352526
        ]
      },
      {
        zip: "02116",
        lat: 42.351044,
        lon: -71.076393,
        bbox: [
          -71.091235,
          42.342809,
          -71.062575,
          42.359956
        ]
      },
      {
        zip: "02118",
        lat: 42.338102,
        lon: -71.070628,
        bbox: [
          -71.088245,
          42.326322,
          -71.059487,
          42.347273
        ]
      },
      {
        zip: "02119",
        lat: 42.324066,
        lon: -71.085188,
        bbox: [
          -71.102944,
          42.311685,
          -71.066388,
          42.335934
        ]
      },
      {
        zip: "02120",
        lat: 42.332134,
        lon: -71.096606,
        bbox: [
          -71.111019,
          42.326138,
          -71.081457,
          42.33865
        ]
      },
      {
        zip: "02121",
        lat: 42.305743,
        lon: -71.086955,
        bbox: [
          -71.10485,
          42.291973,
          -71.068344,
          42.318573
        ]
      },
      {
        zip: "02122",
        lat: 42.294331,
        lon: -71.051742,
        bbox: [
          -71.071859,
          42.276266,
          -71.035294,
          42.311104
        ]
      },
      {
        zip: "02124",
        lat: 42.285824,
        lon: -71.071168,
        bbox: [
          -71.097403,
          42.267159,
          -71.04654,
          42.303407
        ]
      },
      {
        zip: "02125",
        lat: 42.31554,
        lon: -71.055361,
        bbox: [
          -71.078483,
          42.301197,
          -71.031367,
          42.330791
        ]
      },
      {
        zip: "02126",
        lat: 42.275907,
        lon: -71.091856,
        bbox: [
          -71.109191,
          42.262882,
          -71.06814,
          42.291147
        ]
      },
      {
        zip: "02127",
        lat: 42.334982,
        lon: -71.037469,
        bbox: [
          -71.063553,
          42.320758,
          -71.006968,
          42.346592
        ]
      },
      {
        zip: "02128",
        lat: 42.37339,
        lon: -71.016222,
        bbox: [
          -71.047381,
          42.346799,
          -70.986053,
          42.397398
        ]
      },
      {
        zip: "02129",
        lat: 42.379758,
        lon: -71.061661,
        bbox: [
          -71.080971,
          42.368391,
          -71.044298,
          42.395296
        ]
      },
      {
        zip: "02130",
        lat: 42.30822,
        lon: -71.115153,
        bbox: [
          -71.140135,
          42.28695,
          -71.096181,
          42.332003
        ]
      },
      {
        zip: "02131",
        lat: 42.28395,
        lon: -71.124635,
        bbox: [
          -71.147775,
          42.268636,
          -71.095759,
          42.298903
        ]
      },
      {
        zip: "02132",
        lat: 42.279299,
        lon: -71.160735,
        bbox: [
          -71.191247,
          42.255155,
          -71.128948,
          42.300257
        ]
      },
      {
        zip: "02134",
        lat: 42.358471,
        lon: -71.129345,
        bbox: [
          -71.144155,
          42.345795,
          -71.110589,
          42.373961
        ]
      },
      {
        zip: "02135",
        lat: 42.34989,
        lon: -71.154251,
        bbox: [
          -71.17485,
          42.330847,
          -71.135309,
          42.36696
        ]
      },
      {
        zip: "02136",
        lat: 42.255054,
        lon: -71.126598,
        bbox: [
          -71.151329,
          42.227911,
          -71.097669,
          42.279001
        ]
      },
      {
        zip: "02138",
        lat: 42.379963,
        lon: -71.13445,
        bbox: [
          -71.160332,
          42.364246,
          -71.105427,
          42.395853
        ]
      },
      {
        zip: "02139",
        lat: 42.362269,
        lon: -71.102552,
        bbox: [
          -71.117165,
          42.352403,
          -71.085175,
          42.376332
        ]
      },
      {
        zip: "02140",
        lat: 42.393345,
        lon: -71.133493,
        bbox: [
          -71.156362,
          42.383156,
          -71.11357,
          42.404167
        ]
      },
      {
        zip: "02141",
        lat: 42.370331,
        lon: -71.082075,
        bbox: [
          -71.096369,
          42.365722,
          -71.063984,
          42.374292
        ]
      },
      {
        zip: "02142",
        lat: 42.362892,
        lon: -71.081884,
        bbox: [
          -71.090021,
          42.356333,
          -71.071537,
          42.368495
        ]
      },
      {
        zip: "02163",
        lat: 42.367226,
        lon: -71.125092,
        bbox: [
          -71.131073,
          42.363743,
          -71.118048,
          42.372488
        ]
      },
      {
        zip: "02199",
        lat: 42.347476,
        lon: -71.082033,
        bbox: [
          -71.085602,
          42.345413,
          -71.078718,
          42.349508
        ]
      },
      {
        zip: "02203",
        lat: 42.361445,
        lon: -71.059453,
        bbox: [
          -71.0611,
          42.360556,
          -71.057698,
          42.36242
        ]
      },
      {
        zip: "02205",
        lat: 42.349404,
        lon: -71.055621,
        bbox: [
          -71.058789,
          42.346157,
          -71.052723,
          42.352595
        ]
      },
      {
        zip: "02210",
        lat: 42.347995,
        lon: -71.039285,
        bbox: [
          -71.057255,
          42.339527,
          -71.012357,
          42.359733
        ]
      },
      {
        zip: "02215",
        lat: 42.347365,
        lon: -71.102683,
        bbox: [
          -71.125201,
          42.335586,
          -71.087588,
          42.355096
        ]
      },
      {
        zip: "02467",
        lat: 42.317231,
        lon: -71.160932,
        bbox: [
          -71.183268,
          42.293963,
          -71.135261,
          42.344252
        ]
      }
    ]
  },
  {
    id: "dc-washington-dc",
    name: "Washington, DC",
    market: "District of Columbia",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -77.136588,
      38.775309,
      -76.892564,
      39.012181
    ],
    territories: [
      {
        id: "dc-washington-dc--washington",
        name: "Washington",
        zips: [
          "20001",
          "20002",
          "20003",
          "20004",
          "20005",
          "20006",
          "20007",
          "20008",
          "20009",
          "20010",
          "20011",
          "20012",
          "20015",
          "20016",
          "20017",
          "20018",
          "20019",
          "20020",
          "20024",
          "20032",
          "20036",
          "20037",
          "20045",
          "20052",
          "20057",
          "20059",
          "20064"
        ],
        bbox: [
          -77.136588,
          38.775309,
          -76.892564,
          39.012181
        ]
      }
    ],
    zipPoints: [
      {
        zip: "20001",
        lat: 38.910018,
        lon: -77.018013,
        bbox: [
          -77.028087,
          38.891783,
          -77.007177,
          38.92961
        ]
      },
      {
        zip: "20002",
        lat: 38.905093,
        lon: -76.98429,
        bbox: [
          -77.012513,
          38.887564,
          -76.943623,
          38.92701
        ]
      },
      {
        zip: "20003",
        lat: 38.881881,
        lon: -76.990373,
        bbox: [
          -77.014023,
          38.868707,
          -76.963367,
          38.893361
        ]
      },
      {
        zip: "20004",
        lat: 38.895093,
        lon: -77.026584,
        bbox: [
          -77.033649,
          38.892082,
          -77.019899,
          38.898319
        ]
      },
      {
        zip: "20005",
        lat: 38.904438,
        lon: -77.031597,
        bbox: [
          -77.036546,
          38.897337,
          -77.027029,
          38.911127
        ]
      },
      {
        zip: "20006",
        lat: 38.898482,
        lon: -77.041205,
        bbox: [
          -77.04885,
          38.8921,
          -77.034593,
          38.903744
        ]
      },
      {
        zip: "20007",
        lat: 38.91262,
        lon: -77.077415,
        bbox: [
          -77.105168,
          38.891749,
          -77.050067,
          38.928005
        ]
      },
      {
        zip: "20008",
        lat: 38.935358,
        lon: -77.059403,
        bbox: [
          -77.074594,
          38.909634,
          -77.044515,
          38.958618
        ]
      },
      {
        zip: "20009",
        lat: 38.919855,
        lon: -77.037545,
        bbox: [
          -77.050181,
          38.910666,
          -77.027035,
          38.929744
        ]
      },
      {
        zip: "20010",
        lat: 38.932502,
        lon: -77.031319,
        bbox: [
          -77.050854,
          38.926264,
          -77.012142,
          38.938231
        ]
      },
      {
        zip: "20011",
        lat: 38.952948,
        lon: -77.023163,
        bbox: [
          -77.052113,
          38.932333,
          -76.987833,
          38.973248
        ]
      },
      {
        zip: "20012",
        lat: 38.978833,
        lon: -77.030784,
        bbox: [
          -77.05177,
          38.966863,
          -77.004602,
          38.995845
        ]
      },
      {
        zip: "20015",
        lat: 38.966643,
        lon: -77.058326,
        bbox: [
          -77.090522,
          38.943779,
          -77.039396,
          38.987244
        ]
      },
      {
        zip: "20016",
        lat: 38.938223,
        lon: -77.091437,
        bbox: [
          -77.119759,
          38.917305,
          -77.066383,
          38.957056
        ]
      },
      {
        zip: "20017",
        lat: 38.938153,
        lon: -76.992909,
        bbox: [
          -77.008956,
          38.919761,
          -76.977784,
          38.954454
        ]
      },
      {
        zip: "20018",
        lat: 38.925937,
        lon: -76.972804,
        bbox: [
          -77.00173,
          38.909978,
          -76.941923,
          38.94637
        ]
      },
      {
        zip: "20019",
        lat: 38.892114,
        lon: -76.941987,
        bbox: [
          -76.971757,
          38.86751,
          -76.909393,
          38.918584
        ]
      },
      {
        zip: "20020",
        lat: 38.862362,
        lon: -76.974443,
        bbox: [
          -77.005457,
          38.841776,
          -76.940592,
          38.881483
        ]
      },
      {
        zip: "20024",
        lat: 38.87524,
        lon: -77.029477,
        bbox: [
          -77.058494,
          38.850694,
          -77.005457,
          38.892101
        ]
      },
      {
        zip: "20032",
        lat: 38.831322,
        lon: -77.015303,
        bbox: [
          -77.04802,
          38.791645,
          -76.973069,
          38.860689
        ]
      },
      {
        zip: "20036",
        lat: 38.907033,
        lon: -77.041677,
        bbox: [
          -77.048813,
          38.902523,
          -77.035418,
          38.911534
        ]
      },
      {
        zip: "20037",
        lat: 38.892357,
        lon: -77.05376,
        bbox: [
          -77.064696,
          38.87131,
          -77.04624,
          38.910414
        ]
      },
      {
        zip: "20045",
        lat: 38.896732,
        lon: -77.030798,
        bbox: [
          -77.031964,
          38.896105,
          -77.029619,
          38.89735
        ]
      },
      {
        zip: "20052",
        lat: 38.898789,
        lon: -77.047787,
        bbox: [
          -77.050142,
          38.895979,
          -77.043457,
          38.900699
        ]
      },
      {
        zip: "20057",
        lat: 38.908971,
        lon: -77.075171,
        bbox: [
          -77.079266,
          38.905109,
          -77.071498,
          38.91269
        ]
      },
      {
        zip: "20059",
        lat: 38.92246,
        lon: -77.020042,
        bbox: [
          -77.022612,
          38.918991,
          -77.016816,
          38.927534
        ]
      },
      {
        zip: "20064",
        lat: 38.936371,
        lon: -76.99921,
        bbox: [
          -77.002983,
          38.931215,
          -76.994837,
          38.940745
        ]
      }
    ]
  },
  {
    id: "md-baltimore",
    name: "Baltimore",
    market: "Baltimore City",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -76.726084,
      39.183207,
      -76.514888,
      39.386206
    ],
    territories: [
      {
        id: "md-baltimore--baltimore",
        name: "Baltimore",
        zips: [
          "21201",
          "21202",
          "21205",
          "21206",
          "21207",
          "21208",
          "21209",
          "21210",
          "21211",
          "21212",
          "21213",
          "21214",
          "21215",
          "21216",
          "21217",
          "21218",
          "21222",
          "21223",
          "21224",
          "21225",
          "21226",
          "21227",
          "21229",
          "21230",
          "21231",
          "21234",
          "21236",
          "21237",
          "21239",
          "21251"
        ],
        bbox: [
          -76.726084,
          39.183207,
          -76.514888,
          39.386206
        ]
      }
    ],
    zipPoints: [
      {
        zip: "21201",
        lat: 39.294961,
        lon: -76.622341,
        bbox: [
          -76.634132,
          39.279052,
          -76.613901,
          39.311772
        ]
      },
      {
        zip: "21202",
        lat: 39.29712,
        lon: -76.6074,
        bbox: [
          -76.617137,
          39.279506,
          -76.59858,
          39.313008
        ]
      },
      {
        zip: "21205",
        lat: 39.302265,
        lon: -76.564053,
        bbox: [
          -76.600402,
          39.295049,
          -76.53273,
          39.31611
        ]
      },
      {
        zip: "21206",
        lat: 39.339336,
        lon: -76.537013,
        bbox: [
          -76.576547,
          39.307352,
          -76.496831,
          39.367498
        ]
      },
      {
        zip: "21207",
        lat: 39.324155,
        lon: -76.720213,
        bbox: [
          -76.746585,
          39.289755,
          -76.682509,
          39.359863
        ]
      },
      {
        zip: "21208",
        lat: 39.384017,
        lon: -76.72547,
        bbox: [
          -76.787091,
          39.352225,
          -76.662867,
          39.413281
        ]
      },
      {
        zip: "21209",
        lat: 39.372657,
        lon: -76.668039,
        bbox: [
          -76.700082,
          39.336389,
          -76.643338,
          39.395742
        ]
      },
      {
        zip: "21210",
        lat: 39.358691,
        lon: -76.635162,
        bbox: [
          -76.650922,
          39.331158,
          -76.616979,
          39.383147
        ]
      },
      {
        zip: "21211",
        lat: 39.328566,
        lon: -76.638939,
        bbox: [
          -76.657814,
          39.310997,
          -76.619462,
          39.345438
        ]
      },
      {
        zip: "21212",
        lat: 39.367827,
        lon: -76.614587,
        bbox: [
          -76.643259,
          39.340181,
          -76.595934,
          39.390841
        ]
      },
      {
        zip: "21213",
        lat: 39.315041,
        lon: -76.577264,
        bbox: [
          -76.602566,
          39.301682,
          -76.548924,
          39.333861
        ]
      },
      {
        zip: "21214",
        lat: 39.352143,
        lon: -76.564332,
        bbox: [
          -76.581932,
          39.331756,
          -76.54385,
          39.368631
        ]
      },
      {
        zip: "21215",
        lat: 39.345747,
        lon: -76.683665,
        bbox: [
          -76.720798,
          39.315224,
          -76.650494,
          39.370749
        ]
      },
      {
        zip: "21216",
        lat: 39.31082,
        lon: -76.671457,
        bbox: [
          -76.69876,
          39.294257,
          -76.647717,
          39.327755
        ]
      },
      {
        zip: "21217",
        lat: 39.30704,
        lon: -76.638328,
        bbox: [
          -76.654881,
          39.294902,
          -76.617664,
          39.32181
        ]
      },
      {
        zip: "21218",
        lat: 39.330402,
        lon: -76.602298,
        bbox: [
          -76.625917,
          39.310944,
          -76.574773,
          39.352207
        ]
      },
      {
        zip: "21222",
        lat: 39.264185,
        lon: -76.495229,
        bbox: [
          -76.540876,
          39.222702,
          -76.443482,
          39.292305
        ]
      },
      {
        zip: "21223",
        lat: 39.284252,
        lon: -76.653209,
        bbox: [
          -76.671582,
          39.265971,
          -76.631816,
          39.295918
        ]
      },
      {
        zip: "21224",
        lat: 39.275767,
        lon: -76.541931,
        bbox: [
          -76.58693,
          39.218408,
          -76.468965,
          39.307931
        ]
      },
      {
        zip: "21225",
        lat: 39.225965,
        lon: -76.615093,
        bbox: [
          -76.644557,
          39.202699,
          -76.585039,
          39.258598
        ]
      },
      {
        zip: "21226",
        lat: 39.211492,
        lon: -76.559508,
        bbox: [
          -76.611688,
          39.159452,
          -76.512872,
          39.256505
        ]
      },
      {
        zip: "21227",
        lat: 39.240226,
        lon: -76.67911,
        bbox: [
          -76.729712,
          39.21296,
          -76.618612,
          39.273887
        ]
      },
      {
        zip: "21229",
        lat: 39.285125,
        lon: -76.690803,
        bbox: [
          -76.72341,
          39.258105,
          -76.66467,
          39.306585
        ]
      },
      {
        zip: "21230",
        lat: 39.266287,
        lon: -76.620695,
        bbox: [
          -76.667055,
          39.237398,
          -76.571887,
          39.286618
        ]
      },
      {
        zip: "21231",
        lat: 39.287752,
        lon: -76.591974,
        bbox: [
          -76.60075,
          39.277306,
          -76.583467,
          39.298524
        ]
      },
      {
        zip: "21234",
        lat: 39.395002,
        lon: -76.532505,
        bbox: [
          -76.582208,
          39.358255,
          -76.477706,
          39.431705
        ]
      },
      {
        zip: "21236",
        lat: 39.387957,
        lon: -76.485438,
        bbox: [
          -76.537999,
          39.354435,
          -76.438961,
          39.424005
        ]
      },
      {
        zip: "21237",
        lat: 39.33936,
        lon: -76.494592,
        bbox: [
          -76.546243,
          39.297705,
          -76.440919,
          39.382054
        ]
      },
      {
        zip: "21239",
        lat: 39.365162,
        lon: -76.5871,
        bbox: [
          -76.600303,
          39.342743,
          -76.569997,
          39.38941
        ]
      },
      {
        zip: "21251",
        lat: 39.349922,
        lon: -76.580231,
        bbox: [
          -76.585947,
          39.345277,
          -76.573015,
          39.354844
        ]
      }
    ]
  },
  {
    id: "md-dc-maryland-suburbs",
    name: "DC Maryland Suburbs",
    market: "Montgomery / Prince George's",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -77.596333,
      38.469922,
      -76.600862,
      39.418952
    ],
    territories: [
      {
        id: "md-dc-maryland-suburbs--bethesda",
        name: "Bethesda",
        zips: [
          "20812",
          "20814",
          "20815",
          "20816",
          "20817",
          "20818",
          "20895"
        ],
        bbox: [
          -77.165036,
          38.933649,
          -77.071888,
          39.029042
        ]
      },
      {
        id: "md-dc-maryland-suburbs--silver-spring",
        name: "Silver Spring",
        zips: [
          "20901",
          "20903",
          "20910",
          "20912"
        ],
        bbox: [
          -77.071222,
          38.976673,
          -76.964534,
          39.02298
        ]
      },
      {
        id: "md-dc-maryland-suburbs--rockville",
        name: "Rockville",
        zips: [
          "20850",
          "20851",
          "20852",
          "20853",
          "20854",
          "20855"
        ],
        bbox: [
          -77.207622,
          39.047821,
          -77.100414,
          39.126843
        ]
      },
      {
        id: "md-dc-maryland-suburbs--gaithersburg",
        name: "Gaithersburg",
        zips: [
          "20877",
          "20878",
          "20879",
          "20880",
          "20886"
        ],
        bbox: [
          -77.265242,
          39.09745,
          -77.164161,
          39.173548
        ]
      },
      {
        id: "md-dc-maryland-suburbs--college-park",
        name: "College Park",
        zips: [
          "20705",
          "20740",
          "20742",
          "20770",
          "20783"
        ],
        bbox: [
          -76.969858,
          38.966326,
          -76.904507,
          39.029276
        ]
      },
      {
        id: "md-dc-maryland-suburbs--hyattsville",
        name: "Hyattsville",
        zips: [
          "20710",
          "20712",
          "20722",
          "20737",
          "20781",
          "20782"
        ],
        bbox: [
          -76.9779,
          38.940541,
          -76.933838,
          38.988463
        ]
      },
      {
        id: "md-dc-maryland-suburbs--surrounding-zips",
        name: "Surrounding ZIPs",
        zips: [
          "20607",
          "20608",
          "20613",
          "20623",
          "20706",
          "20707",
          "20708",
          "20715",
          "20716",
          "20720",
          "20721",
          "20735",
          "20743",
          "20744",
          "20745",
          "20746",
          "20747",
          "20748",
          "20762",
          "20769",
          "20772",
          "20774",
          "20784",
          "20785",
          "20832",
          "20833",
          "20837",
          "20838",
          "20839",
          "20841",
          "20842",
          "20860",
          "20861",
          "20862",
          "20866",
          "20868",
          "20871",
          "20872",
          "20874",
          "20876",
          "20882",
          "20896",
          "20902",
          "20904",
          "20905",
          "20906"
        ],
        bbox: [
          -77.596316,
          38.47226,
          -76.601384,
          39.39504
        ]
      }
    ],
    zipPoints: [
      {
        zip: "20607",
        lat: 38.6716,
        lon: -77.024779,
        bbox: [
          -77.085,
          38.6162,
          -76.9386,
          38.7044
        ]
      },
      {
        zip: "20608",
        lat: 38.586383,
        lon: -76.707014,
        bbox: [
          -76.7513,
          38.5359,
          -76.6722,
          38.6279
        ]
      },
      {
        zip: "20613",
        lat: 38.671794,
        lon: -76.805722,
        bbox: [
          -76.9666,
          38.5605,
          -76.6726,
          38.7365
        ]
      },
      {
        zip: "20623",
        lat: 38.742284,
        lon: -76.837431,
        bbox: [
          -76.86,
          38.7324,
          -76.8189,
          38.754
        ]
      },
      {
        zip: "20705",
        lat: 39.045027,
        lon: -76.900108,
        bbox: [
          -76.9646,
          39.016088,
          -76.847685,
          39.074885
        ]
      },
      {
        zip: "20706",
        lat: 38.965473,
        lon: -76.850911,
        bbox: [
          -76.9003,
          38.917,
          -76.8106,
          38.9985
        ]
      },
      {
        zip: "20707",
        lat: 39.095632,
        lon: -76.884238,
        bbox: [
          -76.9307,
          39.0622,
          -76.8272,
          39.1313
        ]
      },
      {
        zip: "20708",
        lat: 39.045407,
        lon: -76.83455,
        bbox: [
          -76.8767,
          39.0052,
          -76.7818,
          39.0953
        ]
      },
      {
        zip: "20710",
        lat: 38.942001,
        lon: -76.926246,
        bbox: [
          -76.943549,
          38.933001,
          -76.909422,
          38.953444
        ]
      },
      {
        zip: "20712",
        lat: 38.943006,
        lon: -76.965122,
        bbox: [
          -76.978384,
          38.931592,
          -76.955597,
          38.953985
        ]
      },
      {
        zip: "20715",
        lat: 38.986433,
        lon: -76.739646,
        bbox: [
          -76.7918,
          38.9506,
          -76.6939,
          39.0347
        ]
      },
      {
        zip: "20716",
        lat: 38.92734,
        lon: -76.714947,
        bbox: [
          -76.7508,
          38.8978,
          -76.6729,
          38.9558
        ]
      },
      {
        zip: "20720",
        lat: 38.99704,
        lon: -76.785841,
        bbox: [
          -76.8294,
          38.9438,
          -76.7508,
          39.0624
        ]
      },
      {
        zip: "20721",
        lat: 38.921057,
        lon: -76.788793,
        bbox: [
          -76.8469,
          38.8891,
          -76.7325,
          38.9506
        ]
      },
      {
        zip: "20722",
        lat: 38.935082,
        lon: -76.949441,
        bbox: [
          -76.962314,
          38.918584,
          -76.938507,
          38.949045
        ]
      },
      {
        zip: "20735",
        lat: 38.750307,
        lon: -76.905676,
        bbox: [
          -76.986,
          38.6929,
          -76.8376,
          38.8075
        ]
      },
      {
        zip: "20737",
        lat: 38.962437,
        lon: -76.915691,
        bbox: [
          -76.943045,
          38.94927,
          -76.889043,
          38.981109
        ]
      },
      {
        zip: "20740",
        lat: 39.001882,
        lon: -76.930969,
        bbox: [
          -76.965351,
          38.967898,
          -76.897509,
          39.03432
        ]
      },
      {
        zip: "20742",
        lat: 38.994183,
        lon: -76.94344,
        bbox: [
          -76.951399,
          38.990133,
          -76.937275,
          38.998689
        ]
      },
      {
        zip: "20743",
        lat: 38.883737,
        lon: -76.893686,
        bbox: [
          -76.9467,
          38.8557,
          -76.8384,
          38.9165
        ]
      },
      {
        zip: "20744",
        lat: 38.753655,
        lon: -76.98393,
        bbox: [
          -77.0372,
          38.6954,
          -76.9246,
          38.8148
        ]
      },
      {
        zip: "20745",
        lat: 38.805505,
        lon: -76.994886,
        bbox: [
          -77.0256,
          38.7775,
          -76.9627,
          38.8378
        ]
      },
      {
        zip: "20746",
        lat: 38.836649,
        lon: -76.91936,
        bbox: [
          -76.958,
          38.7989,
          -76.8679,
          38.8658
        ]
      },
      {
        zip: "20747",
        lat: 38.853469,
        lon: -76.88383,
        bbox: [
          -76.92,
          38.8259,
          -76.8446,
          38.8758
        ]
      },
      {
        zip: "20748",
        lat: 38.816949,
        lon: -76.941265,
        bbox: [
          -76.9842,
          38.7694,
          -76.8976,
          38.8549
        ]
      },
      {
        zip: "20762",
        lat: 38.807447,
        lon: -76.874629,
        bbox: [
          -76.902,
          38.7838,
          -76.8491,
          38.8297
        ]
      },
      {
        zip: "20769",
        lat: 38.988146,
        lon: -76.816342,
        bbox: [
          -76.8515,
          38.9563,
          -76.7853,
          39.0164
        ]
      },
      {
        zip: "20770",
        lat: 38.999829,
        lon: -76.885695,
        bbox: [
          -76.919621,
          38.971918,
          -76.851247,
          39.023856
        ]
      },
      {
        zip: "20772",
        lat: 38.778475,
        lon: -76.769109,
        bbox: [
          -76.8739,
          38.6883,
          -76.6846,
          38.8609
        ]
      },
      {
        zip: "20774",
        lat: 38.875902,
        lon: -76.769231,
        bbox: [
          -76.8669,
          38.8343,
          -76.67,
          38.9469
        ]
      },
      {
        zip: "20781",
        lat: 38.942261,
        lon: -76.936543,
        bbox: [
          -76.956372,
          38.912196,
          -76.91431,
          38.966121
        ]
      },
      {
        zip: "20782",
        lat: 38.964699,
        lon: -76.964852,
        bbox: [
          -76.99723,
          38.94637,
          -76.937927,
          38.98565
        ]
      },
      {
        zip: "20783",
        lat: 38.999815,
        lon: -76.968895,
        bbox: [
          -77.002436,
          38.961616,
          -76.943312,
          39.04013
        ]
      },
      {
        zip: "20784",
        lat: 38.951453,
        lon: -76.890297,
        bbox: [
          -76.931,
          38.927,
          -76.8643,
          38.9782
        ]
      },
      {
        zip: "20785",
        lat: 38.918491,
        lon: -76.882328,
        bbox: [
          -76.9295,
          38.8887,
          -76.8473,
          38.9569
        ]
      },
      {
        zip: "20812",
        lat: 38.966893,
        lon: -77.143667,
        bbox: [
          -77.149973,
          38.960017,
          -77.136146,
          38.972866
        ]
      },
      {
        zip: "20814",
        lat: 39.005051,
        lon: -77.102978,
        bbox: [
          -77.126504,
          38.977127,
          -77.078312,
          39.032604
        ]
      },
      {
        zip: "20815",
        lat: 38.983646,
        lon: -77.078536,
        bbox: [
          -77.112807,
          38.956767,
          -77.046709,
          39.011631
        ]
      },
      {
        zip: "20816",
        lat: 38.956252,
        lon: -77.118652,
        bbox: [
          -77.143113,
          38.934343,
          -77.090862,
          38.97359
        ]
      },
      {
        zip: "20817",
        lat: 38.998081,
        lon: -77.149216,
        bbox: [
          -77.212341,
          38.968997,
          -77.106252,
          39.037912
        ]
      },
      {
        zip: "20818",
        lat: 38.973184,
        lon: -77.161872,
        bbox: [
          -77.180215,
          38.965397,
          -77.145429,
          38.984883
        ]
      },
      {
        zip: "20832",
        lat: 39.151336,
        lon: -77.073319,
        bbox: [
          -77.1082,
          39.1155,
          -77.0401,
          39.185
        ]
      },
      {
        zip: "20833",
        lat: 39.205951,
        lon: -77.055549,
        bbox: [
          -77.1104,
          39.1592,
          -76.9974,
          39.2761
        ]
      },
      {
        zip: "20837",
        lat: 39.112188,
        lon: -77.408197,
        bbox: [
          -77.5021,
          39.0621,
          -77.3294,
          39.1798
        ]
      },
      {
        zip: "20838",
        lat: 39.223458,
        lon: -77.372126,
        bbox: [
          -77.3914,
          39.2122,
          -77.3533,
          39.2321
        ]
      },
      {
        zip: "20839",
        lat: 39.179051,
        lon: -77.41435,
        bbox: [
          -77.447,
          39.1541,
          -77.385,
          39.2067
        ]
      },
      {
        zip: "20841",
        lat: 39.185765,
        lon: -77.325804,
        bbox: [
          -77.3721,
          39.1056,
          -77.2508,
          39.2471
        ]
      },
      {
        zip: "20842",
        lat: 39.208216,
        lon: -77.424959,
        bbox: [
          -77.5277,
          39.1146,
          -77.3192,
          39.3047
        ]
      },
      {
        zip: "20850",
        lat: 39.090802,
        lon: -77.180921,
        bbox: [
          -77.253959,
          39.058376,
          -77.122726,
          39.12062
        ]
      },
      {
        zip: "20851",
        lat: 39.077641,
        lon: -77.120892,
        bbox: [
          -77.141489,
          39.061927,
          -77.102996,
          39.094238
        ]
      },
      {
        zip: "20852",
        lat: 39.05136,
        lon: -77.125061,
        bbox: [
          -77.157512,
          39.022454,
          -77.084327,
          39.081518
        ]
      },
      {
        zip: "20853",
        lat: 39.102336,
        lon: -77.094639,
        bbox: [
          -77.125434,
          39.057715,
          -77.072224,
          39.154846
        ]
      },
      {
        zip: "20854",
        lat: 39.034086,
        lon: -77.221434,
        bbox: [
          -77.316703,
          38.966735,
          -77.14579,
          39.087974
        ]
      },
      {
        zip: "20855",
        lat: 39.136997,
        lon: -77.131935,
        bbox: [
          -77.177642,
          39.101654,
          -77.098327,
          39.18584
        ]
      },
      {
        zip: "20860",
        lat: 39.150755,
        lon: -77.030691,
        bbox: [
          -77.051,
          39.1206,
          -77.0163,
          39.174
        ]
      },
      {
        zip: "20861",
        lat: 39.146504,
        lon: -76.998853,
        bbox: [
          -77.0204,
          39.1211,
          -76.9704,
          39.1678
        ]
      },
      {
        zip: "20862",
        lat: 39.180321,
        lon: -77.018799,
        bbox: [
          -77.0354,
          39.1633,
          -76.9989,
          39.1929
        ]
      },
      {
        zip: "20866",
        lat: 39.109671,
        lon: -76.934095,
        bbox: [
          -76.9615,
          39.0743,
          -76.9057,
          39.1418
        ]
      },
      {
        zip: "20868",
        lat: 39.125405,
        lon: -76.968357,
        bbox: [
          -76.9894,
          39.1128,
          -76.9503,
          39.1397
        ]
      },
      {
        zip: "20871",
        lat: 39.259203,
        lon: -77.281894,
        bbox: [
          -77.3451,
          39.214,
          -77.2285,
          39.3154
        ]
      },
      {
        zip: "20872",
        lat: 39.291427,
        lon: -77.216215,
        bbox: [
          -77.2741,
          39.2389,
          -77.161,
          39.3314
        ]
      },
      {
        zip: "20874",
        lat: 39.129003,
        lon: -77.297264,
        bbox: [
          -77.3438,
          39.0518,
          -77.2327,
          39.2066
        ]
      },
      {
        zip: "20876",
        lat: 39.207076,
        lon: -77.232839,
        bbox: [
          -77.2732,
          39.1647,
          -77.1974,
          39.2532
        ]
      },
      {
        zip: "20877",
        lat: 39.140701,
        lon: -77.188653,
        bbox: [
          -77.216854,
          39.111084,
          -77.149696,
          39.168268
        ]
      },
      {
        zip: "20878",
        lat: 39.113755,
        lon: -77.247809,
        bbox: [
          -77.296629,
          39.062713,
          -77.1876,
          39.161235
        ]
      },
      {
        zip: "20879",
        lat: 39.169919,
        lon: -77.174,
        bbox: [
          -77.23945,
          39.148708,
          -77.127082,
          39.201313
        ]
      },
      {
        zip: "20880",
        lat: 39.140782,
        lon: -77.174465,
        bbox: [
          -77.180274,
          39.134495,
          -77.166053,
          39.147445
        ]
      },
      {
        zip: "20882",
        lat: 39.231817,
        lon: -77.145188,
        bbox: [
          -77.2157,
          39.1721,
          -77.0651,
          39.2883
        ]
      },
      {
        zip: "20886",
        lat: 39.179516,
        lon: -77.197149,
        bbox: [
          -77.22371,
          39.152317,
          -77.151368,
          39.198036
        ]
      },
      {
        zip: "20895",
        lat: 39.026904,
        lon: -77.077774,
        bbox: [
          -77.11036,
          39.006309,
          -77.051992,
          39.046955
        ]
      },
      {
        zip: "20896",
        lat: 39.035234,
        lon: -77.095039,
        bbox: [
          -77.1026,
          39.0303,
          -77.0858,
          39.0441
        ]
      },
      {
        zip: "20901",
        lat: 39.021481,
        lon: -77.009213,
        bbox: [
          -77.033157,
          38.995864,
          -76.983629,
          39.04644
        ]
      },
      {
        zip: "20902",
        lat: 39.043824,
        lon: -77.042096,
        bbox: [
          -77.082,
          39.0156,
          -77.0067,
          39.0665
        ]
      },
      {
        zip: "20903",
        lat: 39.021335,
        lon: -76.982085,
        bbox: [
          -76.999565,
          38.988827,
          -76.962097,
          39.041316
        ]
      },
      {
        zip: "20904",
        lat: 39.0661,
        lon: -76.979189,
        bbox: [
          -77.0294,
          39.0312,
          -76.9286,
          39.0962
        ]
      },
      {
        zip: "20905",
        lat: 39.110503,
        lon: -76.99039,
        bbox: [
          -77.0372,
          39.0823,
          -76.9482,
          39.1487
        ]
      },
      {
        zip: "20906",
        lat: 39.088583,
        lon: -77.055234,
        bbox: [
          -77.0933,
          39.0397,
          -77.0217,
          39.1432
        ]
      },
      {
        zip: "20910",
        lat: 39.002383,
        lon: -77.036367,
        bbox: [
          -77.068237,
          38.983241,
          -77.004226,
          39.024932
        ]
      },
      {
        zip: "20912",
        lat: 38.981871,
        lon: -77.00104,
        bbox: [
          -77.026689,
          38.965673,
          -76.980456,
          38.9996
        ]
      }
    ]
  },
  {
    id: "pa-philadelphia",
    name: "Philadelphia",
    market: "Philadelphia",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -75.306226,
      39.845822,
      -74.929803,
      40.159634
    ],
    territories: [
      {
        id: "pa-philadelphia--philadelphia",
        name: "Philadelphia",
        zips: [
          "19102",
          "19103",
          "19104",
          "19106",
          "19107",
          "19111",
          "19112",
          "19114",
          "19115",
          "19116",
          "19118",
          "19119",
          "19120",
          "19121",
          "19122",
          "19123",
          "19124",
          "19125",
          "19126",
          "19127",
          "19128",
          "19129",
          "19130",
          "19131",
          "19132",
          "19133",
          "19134",
          "19135",
          "19136",
          "19137",
          "19138",
          "19139",
          "19140",
          "19141",
          "19142",
          "19143",
          "19144",
          "19145",
          "19146",
          "19147",
          "19148",
          "19149",
          "19150",
          "19151",
          "19152",
          "19153",
          "19154"
        ],
        bbox: [
          -75.306226,
          39.845822,
          -74.929803,
          40.159634
        ]
      }
    ],
    zipPoints: [
      {
        zip: "19102",
        lat: 39.952983,
        lon: -75.165474,
        bbox: [
          -75.169251,
          39.945231,
          -75.161959,
          39.960012
        ]
      },
      {
        zip: "19103",
        lat: 39.953017,
        lon: -75.173878,
        bbox: [
          -75.183296,
          39.945591,
          -75.165374,
          39.960795
        ]
      },
      {
        zip: "19104",
        lat: 39.95891,
        lon: -75.198399,
        bbox: [
          -75.214018,
          39.941116,
          -75.179126,
          39.977791
        ]
      },
      {
        zip: "19106",
        lat: 39.945697,
        lon: -75.142395,
        bbox: [
          -75.155169,
          39.925824,
          -75.13088,
          39.9602
        ]
      },
      {
        zip: "19107",
        lat: 39.951763,
        lon: -75.158667,
        bbox: [
          -75.165299,
          39.943835,
          -75.151632,
          39.959571
        ]
      },
      {
        zip: "19111",
        lat: 40.060686,
        lon: -75.080201,
        bbox: [
          -75.107033,
          40.036101,
          -75.056257,
          40.089124
        ]
      },
      {
        zip: "19112",
        lat: 39.889671,
        lon: -75.169865,
        bbox: [
          -75.196923,
          39.877208,
          -75.134996,
          39.902499
        ]
      },
      {
        zip: "19114",
        lat: 40.067784,
        lon: -75.003939,
        bbox: [
          -75.035087,
          40.039983,
          -74.974784,
          40.09486
        ]
      },
      {
        zip: "19115",
        lat: 40.090922,
        lon: -75.045934,
        bbox: [
          -75.074561,
          40.066025,
          -75.015528,
          40.112729
        ]
      },
      {
        zip: "19116",
        lat: 40.116506,
        lon: -75.014059,
        bbox: [
          -75.048542,
          40.09486,
          -74.97994,
          40.137992
        ]
      },
      {
        zip: "19118",
        lat: 40.072293,
        lon: -75.212425,
        bbox: [
          -75.240738,
          40.05046,
          -75.189203,
          40.092907
        ]
      },
      {
        zip: "19119",
        lat: 40.053011,
        lon: -75.192239,
        bbox: [
          -75.214554,
          40.032388,
          -75.167487,
          40.073174
        ]
      },
      {
        zip: "19120",
        lat: 40.034205,
        lon: -75.119844,
        bbox: [
          -75.139719,
          40.012085,
          -75.096603,
          40.053177
        ]
      },
      {
        zip: "19121",
        lat: 39.982306,
        lon: -75.179963,
        bbox: [
          -75.204417,
          39.971467,
          -75.156275,
          39.995365
        ]
      },
      {
        zip: "19122",
        lat: 39.97771,
        lon: -75.145722,
        bbox: [
          -75.159442,
          39.968726,
          -75.131297,
          39.986283
        ]
      },
      {
        zip: "19123",
        lat: 39.964065,
        lon: -75.145885,
        bbox: [
          -75.161772,
          39.955754,
          -75.125777,
          39.972234
        ]
      },
      {
        zip: "19124",
        lat: 40.017301,
        lon: -75.093877,
        bbox: [
          -75.127287,
          39.996063,
          -75.061339,
          40.040214
        ]
      },
      {
        zip: "19125",
        lat: 39.976295,
        lon: -75.124756,
        bbox: [
          -75.135513,
          39.962544,
          -75.112887,
          39.991945
        ]
      },
      {
        zip: "19126",
        lat: 40.055186,
        lon: -75.137307,
        bbox: [
          -75.150989,
          40.045697,
          -75.121565,
          40.067547
        ]
      },
      {
        zip: "19127",
        lat: 40.028526,
        lon: -75.227432,
        bbox: [
          -75.251298,
          40.012997,
          -75.206903,
          40.0444
        ]
      },
      {
        zip: "19128",
        lat: 40.050024,
        lon: -75.230034,
        bbox: [
          -75.264431,
          40.014908,
          -75.19332,
          40.083618
        ]
      },
      {
        zip: "19129",
        lat: 40.013389,
        lon: -75.184585,
        bbox: [
          -75.208008,
          39.999641,
          -75.161656,
          40.025343
        ]
      },
      {
        zip: "19130",
        lat: 39.967598,
        lon: -75.17494,
        bbox: [
          -75.193731,
          39.959007,
          -75.159442,
          39.975544
        ]
      },
      {
        zip: "19131",
        lat: 39.988629,
        lon: -75.21837,
        bbox: [
          -75.25,
          39.965846,
          -75.19132,
          40.011629
        ]
      },
      {
        zip: "19132",
        lat: 39.996519,
        lon: -75.171041,
        bbox: [
          -75.193986,
          39.986118,
          -75.149877,
          40.00733
        ]
      },
      {
        zip: "19133",
        lat: 39.992403,
        lon: -75.14143,
        bbox: [
          -75.154938,
          39.983166,
          -75.128292,
          40.00195
        ]
      },
      {
        zip: "19134",
        lat: 39.989648,
        lon: -75.108304,
        bbox: [
          -75.130822,
          39.968531,
          -75.083781,
          40.007695
        ]
      },
      {
        zip: "19135",
        lat: 40.022125,
        lon: -75.049753,
        bbox: [
          -75.074782,
          40.006007,
          -75.030527,
          40.037119
        ]
      },
      {
        zip: "19136",
        lat: 40.039723,
        lon: -75.019515,
        bbox: [
          -75.047074,
          40.016138,
          -74.987676,
          40.065647
        ]
      },
      {
        zip: "19137",
        lat: 39.99471,
        lon: -75.074034,
        bbox: [
          -75.098423,
          39.974776,
          -75.052664,
          40.013387
        ]
      },
      {
        zip: "19138",
        lat: 40.055957,
        lon: -75.159485,
        bbox: [
          -75.176758,
          40.040434,
          -75.146683,
          40.071732
        ]
      },
      {
        zip: "19139",
        lat: 39.961398,
        lon: -75.229718,
        bbox: [
          -75.251119,
          39.952462,
          -75.211207,
          39.96946
        ]
      },
      {
        zip: "19140",
        lat: 40.012279,
        lon: -75.145084,
        bbox: [
          -75.170357,
          39.998539,
          -75.123977,
          40.026127
        ]
      },
      {
        zip: "19141",
        lat: 40.037921,
        lon: -75.145377,
        bbox: [
          -75.156513,
          40.023328,
          -75.134705,
          40.051742
        ]
      },
      {
        zip: "19142",
        lat: 39.922759,
        lon: -75.233796,
        bbox: [
          -75.247715,
          39.909028,
          -75.216768,
          39.936497
        ]
      },
      {
        zip: "19143",
        lat: 39.943091,
        lon: -75.226594,
        bbox: [
          -75.251647,
          39.92523,
          -75.20506,
          39.957329
        ]
      },
      {
        zip: "19144",
        lat: 40.03277,
        lon: -75.175212,
        bbox: [
          -75.202553,
          40.014435,
          -75.153723,
          40.052241
        ]
      },
      {
        zip: "19145",
        lat: 39.914668,
        lon: -75.19193,
        bbox: [
          -75.216123,
          39.89184,
          -75.168423,
          39.937202
        ]
      },
      {
        zip: "19146",
        lat: 39.939187,
        lon: -75.184058,
        bbox: [
          -75.206072,
          39.930465,
          -75.165153,
          39.949512
        ]
      },
      {
        zip: "19147",
        lat: 39.936404,
        lon: -75.154729,
        bbox: [
          -75.168423,
          39.927365,
          -75.139983,
          39.945557
        ]
      },
      {
        zip: "19148",
        lat: 39.911772,
        lon: -75.151529,
        bbox: [
          -75.174959,
          39.892857,
          -75.129197,
          39.930593
        ]
      },
      {
        zip: "19149",
        lat: 40.03783,
        lon: -75.065542,
        bbox: [
          -75.091334,
          40.026556,
          -75.040594,
          40.05199
        ]
      },
      {
        zip: "19150",
        lat: 40.072513,
        lon: -75.171694,
        bbox: [
          -75.188461,
          40.060413,
          -75.154076,
          40.084649
        ]
      },
      {
        zip: "19151",
        lat: 39.975591,
        lon: -75.256202,
        bbox: [
          -75.280266,
          39.962705,
          -75.23689,
          39.99018
        ]
      },
      {
        zip: "19152",
        lat: 40.061571,
        lon: -75.046631,
        bbox: [
          -75.066316,
          40.040497,
          -75.024818,
          40.078587
        ]
      },
      {
        zip: "19153",
        lat: 39.883921,
        lon: -75.234497,
        bbox: [
          -75.276904,
          39.849831,
          -75.195229,
          39.926956
        ]
      },
      {
        zip: "19154",
        lat: 40.095059,
        lon: -74.981695,
        bbox: [
          -75.015528,
          40.065508,
          -74.955763,
          40.120457
        ]
      }
    ]
  },
  {
    id: "az-phoenix",
    name: "Phoenix",
    market: "Phoenix / Maricopa County",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -113.518689,
      32.38161,
      -110.856291,
      34.171619
    ],
    territories: [
      {
        id: "az-phoenix--phoenix",
        name: "Phoenix",
        zips: [
          "85003",
          "85004",
          "85006",
          "85007",
          "85009",
          "85012",
          "85013",
          "85014",
          "85015",
          "85016",
          "85017",
          "85018",
          "85019",
          "85020",
          "85021",
          "85022",
          "85023",
          "85024",
          "85027",
          "85028",
          "85029",
          "85031",
          "85032",
          "85033",
          "85035",
          "85041",
          "85043",
          "85045",
          "85048",
          "85050",
          "85051",
          "85053",
          "85083",
          "85085",
          "85301",
          "85302",
          "85304",
          "85306",
          "85308",
          "85310",
          "85339",
          "85353",
          "85392"
        ],
        bbox: [
          -112.355949,
          33.24001,
          -111.893637,
          33.968641
        ]
      },
      {
        id: "az-phoenix--mesa",
        name: "Mesa",
        zips: [
          "85203",
          "85204",
          "85205",
          "85206",
          "85207",
          "85208",
          "85209",
          "85210",
          "85212",
          "85213",
          "85215",
          "85234"
        ],
        bbox: [
          -111.919652,
          33.25859,
          -111.555534,
          33.531094
        ]
      },
      {
        id: "az-phoenix--scottsdale",
        name: "Scottsdale",
        zips: [
          "85054",
          "85250",
          "85251",
          "85253",
          "85254",
          "85255",
          "85258",
          "85259",
          "85260",
          "85262",
          "85266",
          "85268",
          "85331",
          "85377"
        ],
        bbox: [
          -111.977383,
          33.411398,
          -111.739477,
          33.936751
        ]
      },
      {
        id: "az-phoenix--glendale",
        name: "Glendale",
        zips: [
          "85037",
          "85303",
          "85305",
          "85307",
          "85335",
          "85340",
          "85345",
          "85355",
          "85381",
          "85382"
        ],
        bbox: [
          -112.486353,
          33.492569,
          -112.126752,
          33.71313
        ]
      },
      {
        id: "az-phoenix--chandler",
        name: "Chandler",
        zips: [
          "85224",
          "85225",
          "85226",
          "85248",
          "85286"
        ],
        bbox: [
          -111.989607,
          33.191409,
          -111.738041,
          33.373916
        ]
      },
      {
        id: "az-phoenix--tempe",
        name: "Tempe",
        zips: [
          "85008",
          "85034",
          "85040",
          "85042",
          "85044",
          "85201",
          "85202",
          "85257",
          "85281",
          "85282",
          "85283",
          "85284"
        ],
        bbox: [
          -111.98671,
          33.308474,
          -111.869116,
          33.476167
        ]
      },
      {
        id: "az-phoenix--gilbert",
        name: "Gilbert",
        zips: [
          "85142",
          "85233",
          "85249",
          "85295",
          "85296",
          "85297",
          "85298"
        ],
        bbox: [
          -111.854719,
          33.190143,
          -111.673108,
          33.400326
        ]
      },
      {
        id: "az-phoenix--peoria",
        name: "Peoria",
        zips: [
          "85086",
          "85087",
          "85351",
          "85363",
          "85373",
          "85378",
          "85383",
          "85387"
        ],
        bbox: [
          -112.466662,
          33.518215,
          -112.182999,
          33.98965
        ]
      },
      {
        id: "az-phoenix--surrounding-zips",
        name: "Surrounding ZIPs",
        zips: [
          "85323",
          "85326",
          "85338",
          "85374",
          "85375",
          "85379",
          "85388",
          "85395",
          "85396"
        ],
        bbox: [
          -112.81466,
          32.893164,
          -112.23234,
          33.759336
        ]
      }
    ],
    zipPoints: [
      {
        zip: "85003",
        lat: 33.45052,
        lon: -112.078344,
        bbox: [
          -112.082987,
          33.418894,
          -112.073304,
          33.4803
        ]
      },
      {
        zip: "85004",
        lat: 33.451609,
        lon: -112.06988,
        bbox: [
          -112.075864,
          33.420907,
          -112.064884,
          33.480261
        ]
      },
      {
        zip: "85006",
        lat: 33.465111,
        lon: -112.047778,
        bbox: [
          -112.066232,
          33.448279,
          -112.030154,
          33.480331
        ]
      },
      {
        zip: "85007",
        lat: 33.446798,
        lon: -112.090733,
        bbox: [
          -112.100103,
          33.406716,
          -112.078266,
          33.480614
        ]
      },
      {
        zip: "85008",
        lat: 33.463591,
        lon: -111.987519,
        bbox: [
          -112.031453,
          33.444474,
          -111.939109,
          33.480493
        ]
      },
      {
        zip: "85009",
        lat: 33.44456,
        lon: -112.126604,
        bbox: [
          -112.169052,
          33.40652,
          -112.093764,
          33.480697
        ]
      },
      {
        zip: "85012",
        lat: 33.50722,
        lon: -112.070248,
        bbox: [
          -112.078964,
          33.477964,
          -112.064987,
          33.538323
        ]
      },
      {
        zip: "85013",
        lat: 33.510005,
        lon: -112.082914,
        bbox: [
          -112.091378,
          33.479388,
          -112.073685,
          33.53849
        ]
      },
      {
        zip: "85014",
        lat: 33.509008,
        lon: -112.056647,
        bbox: [
          -112.069412,
          33.47928,
          -112.047475,
          33.538274
        ]
      },
      {
        zip: "85015",
        lat: 33.509063,
        lon: -112.101805,
        bbox: [
          -112.113007,
          33.479989,
          -112.090037,
          33.538637
        ]
      },
      {
        zip: "85016",
        lat: 33.509532,
        lon: -112.030419,
        bbox: [
          -112.050238,
          33.477299,
          -112.012827,
          33.544989
        ]
      },
      {
        zip: "85017",
        lat: 33.50893,
        lon: -112.123829,
        bbox: [
          -112.138654,
          33.476796,
          -112.112166,
          33.538618
        ]
      },
      {
        zip: "85018",
        lat: 33.519414,
        lon: -111.993115,
        bbox: [
          -112.038645,
          33.478209,
          -111.943277,
          33.574675
        ]
      },
      {
        zip: "85019",
        lat: 33.509465,
        lon: -112.143083,
        bbox: [
          -112.151692,
          33.480449,
          -112.134188,
          33.5385
        ]
      },
      {
        zip: "85020",
        lat: 33.56763,
        lon: -112.054825,
        bbox: [
          -112.080036,
          33.537725,
          -112.030097,
          33.60766
        ]
      },
      {
        zip: "85021",
        lat: 33.56044,
        lon: -112.094401,
        bbox: [
          -112.117244,
          33.535765,
          -112.070584,
          33.582551
        ]
      },
      {
        zip: "85022",
        lat: 33.626874,
        lon: -112.051141,
        bbox: [
          -112.078483,
          33.589488,
          -112.022606,
          33.654997
        ]
      },
      {
        zip: "85023",
        lat: 33.631553,
        lon: -112.094521,
        bbox: [
          -112.116543,
          33.607525,
          -112.071881,
          33.654735
        ]
      },
      {
        zip: "85024",
        lat: 33.69045,
        lon: -112.046316,
        bbox: [
          -112.083175,
          33.651376,
          -112.008376,
          33.726547
        ]
      },
      {
        zip: "85027",
        lat: 33.677089,
        lon: -112.102046,
        bbox: [
          -112.134877,
          33.647174,
          -112.065397,
          33.702011
        ]
      },
      {
        zip: "85028",
        lat: 33.581606,
        lon: -112.008136,
        bbox: [
          -112.041652,
          33.561512,
          -111.977579,
          33.597343
        ]
      },
      {
        zip: "85029",
        lat: 33.595455,
        lon: -112.110012,
        bbox: [
          -112.151518,
          33.578834,
          -112.063321,
          33.611102
        ]
      },
      {
        zip: "85031",
        lat: 33.494897,
        lon: -112.168337,
        bbox: [
          -112.186482,
          33.476846,
          -112.149713,
          33.509583
        ]
      },
      {
        zip: "85032",
        lat: 33.626241,
        lon: -112.003669,
        bbox: [
          -112.036133,
          33.593542,
          -111.974707,
          33.65525
        ]
      },
      {
        zip: "85033",
        lat: 33.494433,
        lon: -112.211922,
        bbox: [
          -112.242299,
          33.47815,
          -112.177741,
          33.509569
        ]
      },
      {
        zip: "85034",
        lat: 33.43465,
        lon: -112.019914,
        bbox: [
          -112.069326,
          33.412156,
          -111.961157,
          33.451431
        ]
      },
      {
        zip: "85035",
        lat: 33.471668,
        lon: -112.195393,
        bbox: [
          -112.237989,
          33.462133,
          -112.151673,
          33.480545
        ]
      },
      {
        zip: "85037",
        lat: 33.490378,
        lon: -112.264883,
        bbox: [
          -112.312825,
          33.46144,
          -112.237699,
          33.510515
        ]
      },
      {
        zip: "85040",
        lat: 33.405849,
        lon: -112.026571,
        bbox: [
          -112.082238,
          33.388899,
          -111.978259,
          33.42232
        ]
      },
      {
        zip: "85041",
        lat: 33.386439,
        lon: -112.109322,
        bbox: [
          -112.168413,
          33.344966,
          -112.073194,
          33.419933
        ]
      },
      {
        zip: "85042",
        lat: 33.359113,
        lon: -112.049488,
        bbox: [
          -112.100506,
          33.305066,
          -111.976114,
          33.395958
        ]
      },
      {
        zip: "85043",
        lat: 33.432311,
        lon: -112.197444,
        bbox: [
          -112.245544,
          33.391813,
          -112.151725,
          33.465992
        ]
      },
      {
        zip: "85044",
        lat: 33.339976,
        lon: -112.006168,
        bbox: [
          -112.049156,
          33.3052,
          -111.968468,
          33.377403
        ]
      },
      {
        zip: "85045",
        lat: 33.299764,
        lon: -112.106173,
        bbox: [
          -112.147914,
          33.29026,
          -112.068918,
          33.319706
        ]
      },
      {
        zip: "85048",
        lat: 33.303624,
        lon: -112.031934,
        bbox: [
          -112.08362,
          33.290546,
          -111.97155,
          33.32333
        ]
      },
      {
        zip: "85050",
        lat: 33.687369,
        lon: -111.99852,
        bbox: [
          -112.031176,
          33.653519,
          -111.963356,
          33.726576
        ]
      },
      {
        zip: "85051",
        lat: 33.559141,
        lon: -112.133223,
        bbox: [
          -112.151752,
          33.536183,
          -112.112216,
          33.581974
        ]
      },
      {
        zip: "85053",
        lat: 33.629595,
        lon: -112.131846,
        bbox: [
          -112.151791,
          33.607319,
          -112.114918,
          33.654682
        ]
      },
      {
        zip: "85054",
        lat: 33.675122,
        lon: -111.947602,
        bbox: [
          -111.977402,
          33.64463,
          -111.925333,
          33.698734
        ]
      },
      {
        zip: "85083",
        lat: 33.740333,
        lon: -112.163085,
        bbox: [
          -112.20632,
          33.698337,
          -112.114563,
          33.781851
        ]
      },
      {
        zip: "85085",
        lat: 33.756355,
        lon: -112.074269,
        bbox: [
          -112.135247,
          33.698256,
          -112.002515,
          33.801259
        ]
      },
      {
        zip: "85086",
        lat: 33.826409,
        lon: -112.12879,
        bbox: [
          -112.241955,
          33.768392,
          -112.021568,
          33.881695
        ]
      },
      {
        zip: "85087",
        lat: 33.926337,
        lon: -112.149106,
        bbox: [
          -112.264507,
          33.826812,
          -112.03059,
          34.04817
        ]
      },
      {
        zip: "85142",
        lat: 33.192997,
        lon: -111.666469,
        bbox: [
          -111.84017,
          33.117629,
          -111.563394,
          33.292819
        ]
      },
      {
        zip: "85201",
        lat: 33.433605,
        lon: -111.849252,
        bbox: [
          -111.891181,
          33.411156,
          -111.816055,
          33.469848
        ]
      },
      {
        zip: "85202",
        lat: 33.382524,
        lon: -111.874815,
        bbox: [
          -111.894544,
          33.356735,
          -111.856635,
          33.412516
        ]
      },
      {
        zip: "85203",
        lat: 33.44999,
        lon: -111.804034,
        bbox: [
          -111.822943,
          33.413271,
          -111.782549,
          33.489078
        ]
      },
      {
        zip: "85204",
        lat: 33.396655,
        lon: -111.787832,
        bbox: [
          -111.824875,
          33.378853,
          -111.746749,
          33.415453
        ]
      },
      {
        zip: "85205",
        lat: 33.432268,
        lon: -111.718063,
        bbox: [
          -111.753707,
          33.408338,
          -111.676096,
          33.451887
        ]
      },
      {
        zip: "85206",
        lat: 33.396866,
        lon: -111.717498,
        bbox: [
          -111.753989,
          33.379132,
          -111.678192,
          33.415675
        ]
      },
      {
        zip: "85207",
        lat: 33.453621,
        lon: -111.636318,
        bbox: [
          -111.684526,
          33.407795,
          -111.580629,
          33.49579
        ]
      },
      {
        zip: "85208",
        lat: 33.403011,
        lon: -111.631895,
        bbox: [
          -111.68471,
          33.38668,
          -111.580646,
          33.415433
        ]
      },
      {
        zip: "85209",
        lat: 33.378776,
        lon: -111.634773,
        bbox: [
          -111.691246,
          33.36121,
          -111.580655,
          33.40126
        ]
      },
      {
        zip: "85210",
        lat: 33.389549,
        lon: -111.843379,
        bbox: [
          -111.86403,
          33.356963,
          -111.81968,
          33.415123
        ]
      },
      {
        zip: "85212",
        lat: 33.320636,
        lon: -111.630879,
        bbox: [
          -111.695802,
          33.277383,
          -111.563299,
          33.365018
        ]
      },
      {
        zip: "85213",
        lat: 33.447679,
        lon: -111.769641,
        bbox: [
          -111.789846,
          33.409902,
          -111.747998,
          33.482861
        ]
      },
      {
        zip: "85215",
        lat: 33.511011,
        lon: -111.580304,
        bbox: [
          -111.787478,
          33.442467,
          -111.437984,
          33.580766
        ]
      },
      {
        zip: "85224",
        lat: 33.323513,
        lon: -111.876162,
        bbox: [
          -111.894558,
          33.287348,
          -111.85307,
          33.357052
        ]
      },
      {
        zip: "85225",
        lat: 33.317481,
        lon: -111.831673,
        bbox: [
          -111.859133,
          33.287336,
          -111.789585,
          33.361329
        ]
      },
      {
        zip: "85226",
        lat: 33.265193,
        lon: -111.946389,
        bbox: [
          -111.99557,
          33.204698,
          -111.893049,
          33.327578
        ]
      },
      {
        zip: "85233",
        lat: 33.352424,
        lon: -111.811515,
        bbox: [
          -111.842313,
          33.313699,
          -111.788336,
          33.379012
        ]
      },
      {
        zip: "85234",
        lat: 33.364783,
        lon: -111.739288,
        bbox: [
          -111.792203,
          33.344538,
          -111.687428,
          33.386477
        ]
      },
      {
        zip: "85248",
        lat: 33.214525,
        lon: -111.866675,
        bbox: [
          -111.948093,
          33.139418,
          -111.789222,
          33.26447
        ]
      },
      {
        zip: "85249",
        lat: 33.226517,
        lon: -111.799189,
        bbox: [
          -111.841354,
          33.203999,
          -111.75539,
          33.255099
        ]
      },
      {
        zip: "85250",
        lat: 33.529869,
        lon: -111.889902,
        bbox: [
          -111.92607,
          33.501969,
          -111.856578,
          33.567977
        ]
      },
      {
        zip: "85251",
        lat: 33.49405,
        lon: -111.920284,
        bbox: [
          -111.95783,
          33.472904,
          -111.88764,
          33.509605
        ]
      },
      {
        zip: "85253",
        lat: 33.54477,
        lon: -111.958743,
        bbox: [
          -112.013131,
          33.507848,
          -111.916445,
          33.582681
        ]
      },
      {
        zip: "85254",
        lat: 33.614709,
        lon: -111.951727,
        bbox: [
          -111.978317,
          33.579021,
          -111.916629,
          33.656264
        ]
      },
      {
        zip: "85255",
        lat: 33.68241,
        lon: -111.817678,
        bbox: [
          -111.960057,
          33.611426,
          -111.683404,
          33.727236
        ]
      },
      {
        zip: "85257",
        lat: 33.463546,
        lon: -111.914869,
        bbox: [
          -111.960976,
          33.436755,
          -111.888325,
          33.48039
        ]
      },
      {
        zip: "85258",
        lat: 33.563364,
        lon: -111.892696,
        bbox: [
          -111.926208,
          33.538298,
          -111.845684,
          33.582554
        ]
      },
      {
        zip: "85259",
        lat: 33.601041,
        lon: -111.809497,
        bbox: [
          -111.858572,
          33.567454,
          -111.760978,
          33.65348
        ]
      },
      {
        zip: "85260",
        lat: 33.609441,
        lon: -111.891088,
        bbox: [
          -111.926048,
          33.58072,
          -111.854105,
          33.64365
        ]
      },
      {
        zip: "85262",
        lat: 33.858241,
        lon: -111.801698,
        bbox: [
          -111.891278,
          33.723747,
          -111.670431,
          34.016477
        ]
      },
      {
        zip: "85266",
        lat: 33.76036,
        lon: -111.925014,
        bbox: [
          -111.978158,
          33.698726,
          -111.890608,
          33.813834
        ]
      },
      {
        zip: "85268",
        lat: 33.607174,
        lon: -111.739992,
        bbox: [
          -111.787379,
          33.567881,
          -111.69855,
          33.640491
        ]
      },
      {
        zip: "85281",
        lat: 33.428103,
        lon: -111.931606,
        bbox: [
          -111.978498,
          33.407376,
          -111.877226,
          33.464602
        ]
      },
      {
        zip: "85282",
        lat: 33.394288,
        lon: -111.932392,
        bbox: [
          -111.9786,
          33.37701,
          -111.879763,
          33.421916
        ]
      },
      {
        zip: "85283",
        lat: 33.364572,
        lon: -111.931945,
        bbox: [
          -111.978439,
          33.349074,
          -111.893247,
          33.385486
        ]
      },
      {
        zip: "85284",
        lat: 33.337195,
        lon: -111.934422,
        bbox: [
          -111.973159,
          33.320039,
          -111.893054,
          33.354832
        ]
      },
      {
        zip: "85286",
        lat: 33.27147,
        lon: -111.83155,
        bbox: [
          -111.893596,
          33.247636,
          -111.772635,
          33.292253
        ]
      },
      {
        zip: "85295",
        lat: 33.306401,
        lon: -111.738016,
        bbox: [
          -111.790066,
          33.286029,
          -111.686385,
          33.321674
        ]
      },
      {
        zip: "85296",
        lat: 33.335537,
        lon: -111.740064,
        bbox: [
          -111.796874,
          33.319128,
          -111.686925,
          33.350569
        ]
      },
      {
        zip: "85297",
        lat: 33.278432,
        lon: -111.736356,
        bbox: [
          -111.789674,
          33.261056,
          -111.685769,
          33.294221
        ]
      },
      {
        zip: "85298",
        lat: 33.239818,
        lon: -111.728201,
        bbox: [
          -111.772804,
          33.204678,
          -111.685633,
          33.27046
        ]
      },
      {
        zip: "85301",
        lat: 33.532205,
        lon: -112.178185,
        bbox: [
          -112.220548,
          33.509355,
          -112.150959,
          33.567096
        ]
      },
      {
        zip: "85302",
        lat: 33.567778,
        lon: -112.178191,
        bbox: [
          -112.211135,
          33.552782,
          -112.151655,
          33.584812
        ]
      },
      {
        zip: "85303",
        lat: 33.533976,
        lon: -112.220843,
        bbox: [
          -112.237831,
          33.508802,
          -112.202994,
          33.560185
        ]
      },
      {
        zip: "85304",
        lat: 33.595652,
        lon: -112.178138,
        bbox: [
          -112.206491,
          33.581695,
          -112.151252,
          33.610755
        ]
      },
      {
        zip: "85305",
        lat: 33.529964,
        lon: -112.255659,
        bbox: [
          -112.28114,
          33.508321,
          -112.237648,
          33.551969
        ]
      },
      {
        zip: "85306",
        lat: 33.623321,
        lon: -112.175695,
        bbox: [
          -112.203206,
          33.605405,
          -112.15102,
          33.639321
        ]
      },
      {
        zip: "85307",
        lat: 33.533962,
        lon: -112.308675,
        bbox: [
          -112.358916,
          33.507535,
          -112.272358,
          33.551361
        ]
      },
      {
        zip: "85308",
        lat: 33.660281,
        lon: -112.184914,
        bbox: [
          -112.240061,
          33.635541,
          -112.134367,
          33.697806
        ]
      },
      {
        zip: "85310",
        lat: 33.695304,
        lon: -112.171585,
        bbox: [
          -112.220481,
          33.668518,
          -112.13472,
          33.715075
        ]
      },
      {
        zip: "85323",
        lat: 33.418855,
        lon: -112.326131,
        bbox: [
          -112.3635,
          33.3626,
          -112.2725,
          33.4614
        ]
      },
      {
        zip: "85326",
        lat: 33.237196,
        lon: -112.585375,
        bbox: [
          -112.7745,
          32.9529,
          -112.3407,
          33.4647
        ]
      },
      {
        zip: "85331",
        lat: 33.886802,
        lon: -111.942801,
        bbox: [
          -112.03078,
          33.726249,
          -111.814751,
          34.010257
        ]
      },
      {
        zip: "85335",
        lat: 33.587213,
        lon: -112.328355,
        bbox: [
          -112.359036,
          33.550837,
          -112.303106,
          33.630806
        ]
      },
      {
        zip: "85338",
        lat: 33.372528,
        lon: -112.408257,
        bbox: [
          -112.48,
          33.2758,
          -112.3227,
          33.4618
        ]
      },
      {
        zip: "85339",
        lat: 33.239811,
        lon: -112.143176,
        bbox: [
          -112.30875,
          33.0868,
          -111.99522,
          33.411546
        ]
      },
      {
        zip: "85340",
        lat: 33.517915,
        lon: -112.423618,
        bbox: [
          -112.559914,
          33.464661,
          -112.306577,
          33.551709
        ]
      },
      {
        zip: "85345",
        lat: 33.572155,
        lon: -112.248391,
        bbox: [
          -112.311219,
          33.550818,
          -112.202812,
          33.596213
        ]
      },
      {
        zip: "85351",
        lat: 33.60638,
        lon: -112.282124,
        bbox: [
          -112.309963,
          33.565504,
          -112.254846,
          33.638343
        ]
      },
      {
        zip: "85353",
        lat: 33.417232,
        lon: -112.272735,
        bbox: [
          -112.323714,
          33.379291,
          -112.221265,
          33.46533
        ]
      },
      {
        zip: "85355",
        lat: 33.575179,
        lon: -112.453725,
        bbox: [
          -112.513526,
          33.508159,
          -112.346648,
          33.638793
        ]
      },
      {
        zip: "85363",
        lat: 33.584586,
        lon: -112.304899,
        bbox: [
          -112.311556,
          33.565371,
          -112.298692,
          33.606814
        ]
      },
      {
        zip: "85373",
        lat: 33.672536,
        lon: -112.29981,
        bbox: [
          -112.334168,
          33.637923,
          -112.259308,
          33.713629
        ]
      },
      {
        zip: "85374",
        lat: 33.644481,
        lon: -112.394983,
        bbox: [
          -112.4603,
          33.6236,
          -112.3303,
          33.6805
        ]
      },
      {
        zip: "85375",
        lat: 33.671613,
        lon: -112.356527,
        bbox: [
          -112.404,
          33.6387,
          -112.3247,
          33.6984
        ]
      },
      {
        zip: "85377",
        lat: 33.823765,
        lon: -111.915142,
        bbox: [
          -111.963589,
          33.79915,
          -111.873813,
          33.857285
        ]
      },
      {
        zip: "85378",
        lat: 33.641643,
        lon: -112.320089,
        bbox: [
          -112.356833,
          33.623477,
          -112.298492,
          33.667707
        ]
      },
      {
        zip: "85379",
        lat: 33.60206,
        lon: -112.373618,
        bbox: [
          -112.4096,
          33.5801,
          -112.3418,
          33.6243
        ]
      },
      {
        zip: "85381",
        lat: 33.609564,
        lon: -112.231721,
        bbox: [
          -112.263878,
          33.592485,
          -112.202475,
          33.627777
        ]
      },
      {
        zip: "85382",
        lat: 33.655506,
        lon: -112.247712,
        bbox: [
          -112.289999,
          33.620437,
          -112.202417,
          33.682553
        ]
      },
      {
        zip: "85383",
        lat: 33.802938,
        lon: -112.317343,
        bbox: [
          -112.452912,
          33.681548,
          -112.201622,
          33.920704
        ]
      },
      {
        zip: "85387",
        lat: 33.710268,
        lon: -112.448703,
        bbox: [
          -112.569537,
          33.638445,
          -112.359611,
          33.782284
        ]
      },
      {
        zip: "85388",
        lat: 33.607434,
        lon: -112.43415,
        bbox: [
          -112.4701,
          33.5807,
          -112.3938,
          33.6389
        ]
      },
      {
        zip: "85392",
        lat: 33.477126,
        lon: -112.309831,
        bbox: [
          -112.358006,
          33.457535,
          -112.272442,
          33.503993
        ]
      },
      {
        zip: "85395",
        lat: 33.482073,
        lon: -112.405167,
        bbox: [
          -112.4615,
          33.4577,
          -112.3409,
          33.5082
        ]
      },
      {
        zip: "85396",
        lat: 33.537581,
        lon: -112.646326,
        bbox: [
          -112.749,
          33.4273,
          -112.4615,
          33.6996
        ]
      }
    ]
  },
  {
    id: "az-tucson",
    name: "Tucson",
    market: "Tucson / Pima County",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -113.565022,
      31.339011,
      -110.216727,
      32.601238
    ],
    territories: [
      {
        id: "az-tucson--tucson",
        name: "Tucson",
        zips: [
          "85641",
          "85701",
          "85705",
          "85706",
          "85710",
          "85711",
          "85712",
          "85713",
          "85714",
          "85715",
          "85716",
          "85719",
          "85730",
          "85747",
          "85748",
          "85749",
          "85750",
          "85756"
        ],
        bbox: [
          -111.087004,
          31.964074,
          -110.678001,
          32.347343
        ]
      },
      {
        id: "az-tucson--oro-valley",
        name: "Oro Valley",
        zips: [
          "85704",
          "85718",
          "85737",
          "85739",
          "85742",
          "85755"
        ],
        bbox: [
          -111.038334,
          32.325254,
          -110.919242,
          32.493557
        ]
      },
      {
        id: "az-tucson--marana",
        name: "Marana",
        zips: [
          "85653",
          "85658",
          "85741",
          "85743",
          "85745"
        ],
        bbox: [
          -111.326232,
          32.292412,
          -111.007319,
          32.527598
        ]
      },
      {
        id: "az-tucson--sahuarita",
        name: "Sahuarita",
        zips: [
          "85614",
          "85629",
          "85746"
        ],
        bbox: [
          -111.019222,
          31.844439,
          -110.919053,
          32.013142
        ]
      },
      {
        id: "az-tucson--surrounding-zips",
        name: "Surrounding ZIPs",
        zips: [
          "85622",
          "85735",
          "85736",
          "85757"
        ],
        bbox: [
          -111.654124,
          31.63256,
          -110.946176,
          32.27114
        ]
      }
    ],
    zipPoints: [
      {
        zip: "85614",
        lat: 31.812411,
        lon: -110.929706,
        bbox: [
          -111.08011,
          31.693065,
          -110.806726,
          31.943346
        ]
      },
      {
        zip: "85622",
        lat: 31.803004,
        lon: -111.091051,
        bbox: [
          -111.1759,
          31.7259,
          -110.995,
          31.8772
        ]
      },
      {
        zip: "85629",
        lat: 31.914153,
        lon: -111.013348,
        bbox: [
          -111.226632,
          31.747358,
          -110.757187,
          32.030378
        ]
      },
      {
        zip: "85641",
        lat: 32.021138,
        lon: -110.64626,
        bbox: [
          -110.858221,
          31.797725,
          -110.451486,
          32.237213
        ]
      },
      {
        zip: "85653",
        lat: 32.389759,
        lon: -111.37909,
        bbox: [
          -111.590983,
          32.21595,
          -111.130877,
          32.553558
        ]
      },
      {
        zip: "85658",
        lat: 32.524589,
        lon: -111.136014,
        bbox: [
          -111.33821,
          32.379075,
          -110.964986,
          32.623449
        ]
      },
      {
        zip: "85701",
        lat: 32.217037,
        lon: -110.971338,
        bbox: [
          -110.98251,
          32.206727,
          -110.956459,
          32.229917
        ]
      },
      {
        zip: "85704",
        lat: 32.338799,
        lon: -110.984817,
        bbox: [
          -111.012978,
          32.28902,
          -110.952241,
          32.392185
        ]
      },
      {
        zip: "85705",
        lat: 32.271206,
        lon: -110.991724,
        bbox: [
          -111.044116,
          32.222505,
          -110.95945,
          32.315811
        ]
      },
      {
        zip: "85706",
        lat: 32.147828,
        lon: -110.935368,
        bbox: [
          -110.994013,
          32.127414,
          -110.875003,
          32.163354
        ]
      },
      {
        zip: "85710",
        lat: 32.214388,
        lon: -110.823663,
        bbox: [
          -110.858029,
          32.191754,
          -110.789709,
          32.239283
        ]
      },
      {
        zip: "85711",
        lat: 32.215025,
        lon: -110.883461,
        bbox: [
          -110.91112,
          32.192134,
          -110.854942,
          32.236215
        ]
      },
      {
        zip: "85712",
        lat: 32.252277,
        lon: -110.886418,
        bbox: [
          -110.911138,
          32.23437,
          -110.85354,
          32.275138
        ]
      },
      {
        zip: "85713",
        lat: 32.195254,
        lon: -111.015098,
        bbox: [
          -111.132406,
          32.172319,
          -110.909039,
          32.220829
        ]
      },
      {
        zip: "85714",
        lat: 32.169961,
        lon: -110.946558,
        bbox: [
          -110.994671,
          32.15763,
          -110.896373,
          32.177996
        ]
      },
      {
        zip: "85715",
        lat: 32.248989,
        lon: -110.831188,
        bbox: [
          -110.875051,
          32.235433,
          -110.781261,
          32.270232
        ]
      },
      {
        zip: "85716",
        lat: 32.242195,
        lon: -110.923528,
        bbox: [
          -110.943812,
          32.206917,
          -110.909235,
          32.28418
        ]
      },
      {
        zip: "85718",
        lat: 32.310777,
        lon: -110.918153,
        bbox: [
          -110.964396,
          32.268351,
          -110.866609,
          32.355679
        ]
      },
      {
        zip: "85719",
        lat: 32.246222,
        lon: -110.948769,
        bbox: [
          -110.965881,
          32.206811,
          -110.935081,
          32.28902
        ]
      },
      {
        zip: "85730",
        lat: 32.190644,
        lon: -110.729743,
        bbox: [
          -110.857948,
          32.154475,
          -110.652441,
          32.235472
        ]
      },
      {
        zip: "85735",
        lat: 32.103886,
        lon: -111.334503,
        bbox: [
          -111.5769,
          31.9213,
          -111.0713,
          32.2271
        ]
      },
      {
        zip: "85736",
        lat: 31.876198,
        lon: -111.374808,
        bbox: [
          -111.6053,
          31.6766,
          -111.2132,
          32.1148
        ]
      },
      {
        zip: "85737",
        lat: 32.414248,
        lon: -110.946861,
        bbox: [
          -111.013285,
          32.372602,
          -110.875875,
          32.460738
        ]
      },
      {
        zip: "85739",
        lat: 32.613724,
        lon: -111.007424,
        bbox: [
          -111.315886,
          32.440347,
          -110.781263,
          32.75764
        ]
      },
      {
        zip: "85741",
        lat: 32.336389,
        lon: -111.040774,
        bbox: [
          -111.089727,
          32.302944,
          -111.010422,
          32.359748
        ]
      },
      {
        zip: "85742",
        lat: 32.3898,
        lon: -111.051133,
        bbox: [
          -111.109401,
          32.347141,
          -111.00425,
          32.455726
        ]
      },
      {
        zip: "85743",
        lat: 32.305012,
        lon: -111.185508,
        bbox: [
          -111.291329,
          32.204422,
          -111.028339,
          32.403089
        ]
      },
      {
        zip: "85745",
        lat: 32.250123,
        lon: -111.062514,
        bbox: [
          -111.184422,
          32.188964,
          -110.979361,
          32.30882
        ]
      },
      {
        zip: "85746",
        lat: 32.06962,
        lon: -111.090488,
        bbox: [
          -111.217214,
          32.00036,
          -110.977186,
          32.184647
        ]
      },
      {
        zip: "85747",
        lat: 32.093168,
        lon: -110.772312,
        bbox: [
          -110.858401,
          32.000002,
          -110.648577,
          32.167226
        ]
      },
      {
        zip: "85748",
        lat: 32.219012,
        lon: -110.752137,
        bbox: [
          -110.791442,
          32.19125,
          -110.669824,
          32.246246
        ]
      },
      {
        zip: "85749",
        lat: 32.28128,
        lon: -110.726042,
        bbox: [
          -110.825542,
          32.235433,
          -110.65227,
          32.338309
        ]
      },
      {
        zip: "85750",
        lat: 32.299527,
        lon: -110.84288,
        bbox: [
          -110.877005,
          32.260077,
          -110.805702,
          32.337881
        ]
      },
      {
        zip: "85755",
        lat: 32.468351,
        lon: -110.981508,
        bbox: [
          -111.034155,
          32.42322,
          -110.927605,
          32.511341
        ]
      },
      {
        zip: "85756",
        lat: 32.07033,
        lon: -110.906256,
        bbox: [
          -110.994964,
          31.982649,
          -110.805797,
          32.163006
        ]
      },
      {
        zip: "85757",
        lat: 32.128356,
        lon: -111.122305,
        bbox: [
          -111.2177,
          32.1037,
          -111.063,
          32.1714
        ]
      }
    ]
  },
  {
    id: "nv-las-vegas",
    name: "Las Vegas",
    market: "Las Vegas Valley",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -116.045253,
      34.853713,
      -113.894491,
      37.001806
    ],
    territories: [
      {
        id: "nv-las-vegas--las-vegas",
        name: "Las Vegas",
        zips: [
          "89031",
          "89032",
          "89084",
          "89085",
          "89101",
          "89104",
          "89106",
          "89107",
          "89108",
          "89124",
          "89128",
          "89129",
          "89130",
          "89131",
          "89134",
          "89138",
          "89142",
          "89143",
          "89144",
          "89145",
          "89149",
          "89166"
        ],
        bbox: [
          -115.434128,
          36.1078,
          -115.034611,
          36.423235
        ]
      },
      {
        id: "nv-las-vegas--north-las-vegas",
        name: "North Las Vegas",
        zips: [
          "89030",
          "89081",
          "89086",
          "89110",
          "89115"
        ],
        bbox: [
          -115.237765,
          36.164801,
          -114.867236,
          36.45528
        ]
      },
      {
        id: "nv-las-vegas--henderson",
        name: "Henderson",
        zips: [
          "89002",
          "89005",
          "89011",
          "89012",
          "89014",
          "89015",
          "89044",
          "89052",
          "89074",
          "89122",
          "89156"
        ],
        bbox: [
          -115.237307,
          35.878347,
          -114.877542,
          36.148972
        ]
      },
      {
        id: "nv-las-vegas--paradise",
        name: "Paradise",
        zips: [
          "89102",
          "89109",
          "89119",
          "89120",
          "89121",
          "89123",
          "89158",
          "89169"
        ],
        bbox: [
          -115.22001,
          36.003756,
          -115.048218,
          36.141247
        ]
      },
      {
        id: "nv-las-vegas--spring-valley",
        name: "Spring Valley",
        zips: [
          "89103",
          "89113",
          "89117",
          "89118",
          "89135",
          "89146",
          "89147",
          "89148"
        ],
        bbox: [
          -115.324403,
          36.018496,
          -115.199197,
          36.153944
        ]
      },
      {
        id: "nv-las-vegas--enterprise",
        name: "Enterprise",
        zips: [
          "89139",
          "89141",
          "89161",
          "89178",
          "89179",
          "89183"
        ],
        bbox: [
          -115.331737,
          35.943883,
          -115.103003,
          36.081218
        ]
      }
    ],
    zipPoints: [
      {
        zip: "89002",
        lat: 35.998452,
        lon: -114.961812,
        bbox: [
          -115.013853,
          35.983112,
          -114.918841,
          36.015161
        ]
      },
      {
        zip: "89005",
        lat: 36.008778,
        lon: -114.848134,
        bbox: [
          -114.985531,
          35.901119,
          -114.722096,
          36.145969
        ]
      },
      {
        zip: "89011",
        lat: 36.084775,
        lon: -114.965124,
        bbox: [
          -115.049829,
          36.044362,
          -114.899394,
          36.130308
        ]
      },
      {
        zip: "89012",
        lat: 36.011917,
        lon: -115.043158,
        bbox: [
          -115.09298,
          35.983903,
          -114.990108,
          36.033387
        ]
      },
      {
        zip: "89014",
        lat: 36.061545,
        lon: -115.057671,
        bbox: [
          -115.100456,
          36.031788,
          -115.014048,
          36.085689
        ]
      },
      {
        zip: "89015",
        lat: 36.03889,
        lon: -114.928316,
        bbox: [
          -115.022005,
          35.976307,
          -114.875151,
          36.100914
        ]
      },
      {
        zip: "89030",
        lat: 36.212305,
        lon: -115.123134,
        bbox: [
          -115.161395,
          36.181189,
          -115.079971,
          36.247331
        ]
      },
      {
        zip: "89031",
        lat: 36.258457,
        lon: -115.170743,
        bbox: [
          -115.207594,
          36.239001,
          -115.125761,
          36.276883
        ]
      },
      {
        zip: "89032",
        lat: 36.222386,
        lon: -115.173585,
        bbox: [
          -115.208411,
          36.19562,
          -115.125063,
          36.24691
        ]
      },
      {
        zip: "89044",
        lat: 35.939868,
        lon: -115.056289,
        bbox: [
          -115.192823,
          35.895783,
          -114.950111,
          35.998324
        ]
      },
      {
        zip: "89052",
        lat: 35.979874,
        lon: -115.107942,
        bbox: [
          -115.157008,
          35.939874,
          -115.06556,
          36.023247
        ]
      },
      {
        zip: "89074",
        lat: 36.03637,
        lon: -115.081186,
        bbox: [
          -115.118803,
          36.007297,
          -115.028994,
          36.055336
        ]
      },
      {
        zip: "89081",
        lat: 36.258568,
        lon: -115.107048,
        bbox: [
          -115.134916,
          36.239693,
          -115.079616,
          36.276656
        ]
      },
      {
        zip: "89084",
        lat: 36.297486,
        lon: -115.156932,
        bbox: [
          -115.207239,
          36.274485,
          -115.079651,
          36.328452
        ]
      },
      {
        zip: "89085",
        lat: 36.309602,
        lon: -115.198175,
        bbox: [
          -115.20724,
          36.305681,
          -115.188994,
          36.313437
        ]
      },
      {
        zip: "89086",
        lat: 36.2836,
        lon: -115.109962,
        bbox: [
          -115.153271,
          36.268888,
          -115.079896,
          36.293245
        ]
      },
      {
        zip: "89101",
        lat: 36.172788,
        lon: -115.122324,
        bbox: [
          -115.154785,
          36.158827,
          -115.093691,
          36.188483
        ]
      },
      {
        zip: "89102",
        lat: 36.14534,
        lon: -115.186607,
        bbox: [
          -115.212427,
          36.125734,
          -115.15375,
          36.161611
        ]
      },
      {
        zip: "89103",
        lat: 36.112361,
        lon: -115.212148,
        bbox: [
          -115.243155,
          36.096083,
          -115.180403,
          36.12652
        ]
      },
      {
        zip: "89104",
        lat: 36.151188,
        lon: -115.10937,
        bbox: [
          -115.158667,
          36.14041,
          -115.062296,
          36.161275
        ]
      },
      {
        zip: "89106",
        lat: 36.182066,
        lon: -115.162487,
        bbox: [
          -115.192971,
          36.158893,
          -115.136674,
          36.203006
        ]
      },
      {
        zip: "89107",
        lat: 36.170517,
        lon: -115.209023,
        bbox: [
          -115.244628,
          36.158968,
          -115.172645,
          36.183508
        ]
      },
      {
        zip: "89108",
        lat: 36.205089,
        lon: -115.223683,
        bbox: [
          -115.246995,
          36.180752,
          -115.179247,
          36.247894
        ]
      },
      {
        zip: "89109",
        lat: 36.125965,
        lon: -115.163315,
        bbox: [
          -115.181834,
          36.093573,
          -115.134225,
          36.144305
        ]
      },
      {
        zip: "89110",
        lat: 36.173653,
        lon: -115.05548,
        bbox: [
          -115.099002,
          36.158873,
          -115.008004,
          36.191887
        ]
      },
      {
        zip: "89113",
        lat: 36.060204,
        lon: -115.262325,
        bbox: [
          -115.28438,
          36.020135,
          -115.242437,
          36.100084
        ]
      },
      {
        zip: "89115",
        lat: 36.253702,
        lon: -115.042936,
        bbox: [
          -115.111834,
          36.188129,
          -114.952556,
          36.309997
        ]
      },
      {
        zip: "89117",
        lat: 36.142673,
        lon: -115.280003,
        bbox: [
          -115.315828,
          36.12253,
          -115.242974,
          36.162725
        ]
      },
      {
        zip: "89118",
        lat: 36.077788,
        lon: -115.213011,
        bbox: [
          -115.252859,
          36.055807,
          -115.180461,
          36.100901
        ]
      },
      {
        zip: "89119",
        lat: 36.08452,
        lon: -115.146071,
        bbox: [
          -115.180606,
          36.053326,
          -115.116512,
          36.123583
        ]
      },
      {
        zip: "89120",
        lat: 36.080652,
        lon: -115.095868,
        bbox: [
          -115.118925,
          36.049539,
          -115.063923,
          36.100311
        ]
      },
      {
        zip: "89121",
        lat: 36.12141,
        lon: -115.091367,
        bbox: [
          -115.119184,
          36.09563,
          -115.060437,
          36.146264
        ]
      },
      {
        zip: "89122",
        lat: 36.103966,
        lon: -115.037825,
        bbox: [
          -115.065432,
          36.070862,
          -114.985327,
          36.137214
        ]
      },
      {
        zip: "89123",
        lat: 36.035216,
        lon: -115.149123,
        bbox: [
          -115.180957,
          36.01318,
          -115.113981,
          36.057578
        ]
      },
      {
        zip: "89124",
        lat: 36.340626,
        lon: -115.601124,
        bbox: [
          -115.895753,
          36.004106,
          -115.080595,
          36.600276
        ]
      },
      {
        zip: "89128",
        lat: 36.196784,
        lon: -115.264406,
        bbox: [
          -115.287669,
          36.176482,
          -115.243809,
          36.218634
        ]
      },
      {
        zip: "89129",
        lat: 36.23325,
        lon: -115.290253,
        bbox: [
          -115.334357,
          36.218209,
          -115.246574,
          36.251631
        ]
      },
      {
        zip: "89130",
        lat: 36.253481,
        lon: -115.226706,
        bbox: [
          -115.267452,
          36.199577,
          -115.196592,
          36.27862
        ]
      },
      {
        zip: "89131",
        lat: 36.306396,
        lon: -115.242557,
        bbox: [
          -115.288005,
          36.275999,
          -115.20644,
          36.335967
        ]
      },
      {
        zip: "89134",
        lat: 36.202627,
        lon: -115.307808,
        bbox: [
          -115.342408,
          36.177663,
          -115.278784,
          36.218634
        ]
      },
      {
        zip: "89135",
        lat: 36.095302,
        lon: -115.37165,
        bbox: [
          -115.450158,
          36.023474,
          -115.314083,
          36.161496
        ]
      },
      {
        zip: "89138",
        lat: 36.202093,
        lon: -115.364999,
        bbox: [
          -115.406575,
          36.146495,
          -115.32817,
          36.308161
        ]
      },
      {
        zip: "89139",
        lat: 36.034324,
        lon: -115.211139,
        bbox: [
          -115.243506,
          35.998983,
          -115.180486,
          36.057218
        ]
      },
      {
        zip: "89141",
        lat: 35.988147,
        lon: -115.207423,
        bbox: [
          -115.242657,
          35.955016,
          -115.180797,
          36.025459
        ]
      },
      {
        zip: "89142",
        lat: 36.148113,
        lon: -115.031001,
        bbox: [
          -115.065591,
          36.129789,
          -114.9904,
          36.163034
        ]
      },
      {
        zip: "89143",
        lat: 36.321692,
        lon: -115.292872,
        bbox: [
          -115.320193,
          36.295415,
          -115.278472,
          36.336243
        ]
      },
      {
        zip: "89144",
        lat: 36.177489,
        lon: -115.31943,
        bbox: [
          -115.342608,
          36.158933,
          -115.287006,
          36.193717
        ]
      },
      {
        zip: "89145",
        lat: 36.167493,
        lon: -115.276239,
        bbox: [
          -115.323317,
          36.158946,
          -115.242198,
          36.178469
        ]
      },
      {
        zip: "89146",
        lat: 36.14325,
        lon: -115.226789,
        bbox: [
          -115.248104,
          36.125446,
          -115.205854,
          36.163633
        ]
      },
      {
        zip: "89147",
        lat: 36.112892,
        lon: -115.279871,
        bbox: [
          -115.326619,
          36.096376,
          -115.243028,
          36.126176
        ]
      },
      {
        zip: "89148",
        lat: 36.063355,
        lon: -115.296763,
        bbox: [
          -115.315769,
          36.02029,
          -115.278726,
          36.100224
        ]
      },
      {
        zip: "89149",
        lat: 36.270796,
        lon: -115.294624,
        bbox: [
          -115.333482,
          36.247696,
          -115.240123,
          36.306706
        ]
      },
      {
        zip: "89156",
        lat: 36.159032,
        lon: -114.981742,
        bbox: [
          -115.062222,
          36.088284,
          -114.913048,
          36.238244
        ]
      },
      {
        zip: "89158",
        lat: 36.104781,
        lon: -115.176621,
        bbox: [
          -115.180482,
          36.100698,
          -115.172946,
          36.109231
        ]
      },
      {
        zip: "89161",
        lat: 36.035457,
        lon: -115.482829,
        bbox: [
          -115.659105,
          35.93264,
          -115.31591,
          36.194658
        ]
      },
      {
        zip: "89166",
        lat: 36.337311,
        lon: -115.468547,
        bbox: [
          -115.652416,
          36.188509,
          -115.293062,
          36.477316
        ]
      },
      {
        zip: "89169",
        lat: 36.124089,
        lon: -115.141811,
        bbox: [
          -115.16929,
          36.100831,
          -115.116936,
          36.144436
        ]
      },
      {
        zip: "89178",
        lat: 35.987826,
        lon: -115.295353,
        bbox: [
          -115.361061,
          35.952929,
          -115.236262,
          36.040949
        ]
      },
      {
        zip: "89179",
        lat: 35.891606,
        lon: -115.327935,
        bbox: [
          -115.444756,
          35.780821,
          -115.193194,
          35.998768
        ]
      },
      {
        zip: "89183",
        lat: 35.996194,
        lon: -115.157976,
        bbox: [
          -115.181916,
          35.961754,
          -115.114368,
          36.016913
        ]
      }
    ]
  },
  {
    id: "nv-reno",
    name: "Reno",
    market: "Reno / Sparks",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -120.073347,
      38.938952,
      -119.10367,
      42.224034
    ],
    territories: [
      {
        id: "nv-reno--reno",
        name: "Reno",
        zips: [
          "89439",
          "89501",
          "89503",
          "89506",
          "89508",
          "89509",
          "89511",
          "89512",
          "89519",
          "89521",
          "89523"
        ],
        bbox: [
          -120.027212,
          39.351968,
          -119.666229,
          39.750428
        ]
      },
      {
        id: "nv-reno--sparks",
        name: "Sparks",
        zips: [
          "89431",
          "89433",
          "89434",
          "89436",
          "89441",
          "89502"
        ],
        bbox: [
          -119.791304,
          39.500827,
          -119.639208,
          39.661646
        ]
      },
      {
        id: "nv-reno--surrounding-zips",
        name: "Surrounding ZIPs",
        zips: [
          "89402",
          "89442",
          "89451",
          "89510"
        ],
        bbox: [
          -120.073372,
          39.079108,
          -119.103728,
          40.331792
        ]
      }
    ],
    zipPoints: [
      {
        zip: "89402",
        lat: 39.230812,
        lon: -120.002411,
        bbox: [
          -120.0057,
          39.2211,
          -119.9976,
          39.2441
        ]
      },
      {
        zip: "89431",
        lat: 39.538618,
        lon: -119.750064,
        bbox: [
          -119.780815,
          39.501715,
          -119.691129,
          39.567912
        ]
      },
      {
        zip: "89433",
        lat: 39.597562,
        lon: -119.778137,
        bbox: [
          -119.808,
          39.563791,
          -119.739693,
          39.631709
        ]
      },
      {
        zip: "89434",
        lat: 39.540253,
        lon: -119.533223,
        bbox: [
          -119.738674,
          39.461869,
          -119.285993,
          39.641961
        ]
      },
      {
        zip: "89436",
        lat: 39.610869,
        lon: -119.698541,
        bbox: [
          -119.79488,
          39.557637,
          -119.605996,
          39.668837
        ]
      },
      {
        zip: "89439",
        lat: 39.523054,
        lon: -119.990021,
        bbox: [
          -120.034664,
          39.463185,
          -119.943718,
          39.57015
        ]
      },
      {
        zip: "89441",
        lat: 39.68139,
        lon: -119.687547,
        bbox: [
          -119.786791,
          39.61865,
          -119.580614,
          39.750368
        ]
      },
      {
        zip: "89442",
        lat: 39.695099,
        lon: -119.350888,
        bbox: [
          -119.569,
          39.5525,
          -119.1706,
          39.8114
        ]
      },
      {
        zip: "89451",
        lat: 39.267647,
        lon: -119.945278,
        bbox: [
          -120.0065,
          39.1655,
          -119.8803,
          39.331
        ]
      },
      {
        zip: "89501",
        lat: 39.526024,
        lon: -119.812624,
        bbox: [
          -119.821877,
          39.516514,
          -119.803216,
          39.537208
        ]
      },
      {
        zip: "89502",
        lat: 39.493822,
        lon: -119.746974,
        bbox: [
          -119.810104,
          39.450362,
          -119.68821,
          39.531149
        ]
      },
      {
        zip: "89503",
        lat: 39.541174,
        lon: -119.839926,
        bbox: [
          -119.874208,
          39.511414,
          -119.814623,
          39.571637
        ]
      },
      {
        zip: "89506",
        lat: 39.700803,
        lon: -119.826478,
        bbox: [
          -119.941469,
          39.559709,
          -119.719637,
          39.866733
        ]
      },
      {
        zip: "89508",
        lat: 39.785156,
        lon: -119.927229,
        bbox: [
          -120.001157,
          39.606794,
          -119.812893,
          39.924259
        ]
      },
      {
        zip: "89509",
        lat: 39.496376,
        lon: -119.82725,
        bbox: [
          -119.864689,
          39.473351,
          -119.789167,
          39.522987
        ]
      },
      {
        zip: "89510",
        lat: 39.936021,
        lon: -119.736938,
        bbox: [
          -119.9988,
          39.6226,
          -119.3884,
          40.2454
        ]
      },
      {
        zip: "89511",
        lat: 39.407436,
        lon: -119.888354,
        bbox: [
          -120.006276,
          39.31974,
          -119.746146,
          39.497821
        ]
      },
      {
        zip: "89512",
        lat: 39.553239,
        lon: -119.800761,
        bbox: [
          -119.826646,
          39.52954,
          -119.776063,
          39.579834
        ]
      },
      {
        zip: "89519",
        lat: 39.485217,
        lon: -119.86008,
        bbox: [
          -119.899688,
          39.461962,
          -119.806456,
          39.511866
        ]
      },
      {
        zip: "89521",
        lat: 39.372166,
        lon: -119.676076,
        bbox: [
          -119.792049,
          39.267729,
          -119.557382,
          39.468492
        ]
      },
      {
        zip: "89523",
        lat: 39.523932,
        lon: -119.913017,
        bbox: [
          -119.981225,
          39.490623,
          -119.838051,
          39.560318
        ]
      }
    ]
  },
  {
    id: "nm-albuquerque",
    name: "Albuquerque",
    market: "Albuquerque",
    status: "Expanding",
    coverage: "Expanding coverage",
    refresh: "Ongoing",
    bbox: [
      -107.281048,
      34.841262,
      -106.065896,
      35.247474
    ],
    territories: [
      {
        id: "nm-albuquerque--albuquerque",
        name: "Albuquerque",
        zips: [
          "87102",
          "87104",
          "87105",
          "87106",
          "87107",
          "87108",
          "87109",
          "87110",
          "87111",
          "87112",
          "87113",
          "87114",
          "87120",
          "87121",
          "87122",
          "87123"
        ],
        bbox: [
          -106.904912,
          34.925091,
          -106.439056,
          35.239674
        ]
      }
    ],
    zipPoints: [
      {
        zip: "87102",
        lat: 35.081109,
        lon: -106.646429,
        bbox: [
          -106.667395,
          35.040353,
          -106.612626,
          35.112254
        ]
      },
      {
        zip: "87104",
        lat: 35.102823,
        lon: -106.674918,
        bbox: [
          -106.692664,
          35.074992,
          -106.654487,
          35.127733
        ]
      },
      {
        zip: "87105",
        lat: 34.995069,
        lon: -106.686449,
        bbox: [
          -106.735238,
          34.870023,
          -106.637785,
          35.107115
        ]
      },
      {
        zip: "87106",
        lat: 35.008158,
        lon: -106.611774,
        bbox: [
          -106.663552,
          34.946786,
          -106.565409,
          35.107102
        ]
      },
      {
        zip: "87107",
        lat: 35.13749,
        lon: -106.643586,
        bbox: [
          -106.691182,
          35.105162,
          -106.602134,
          35.182827
        ]
      },
      {
        zip: "87108",
        lat: 35.072343,
        lon: -106.578318,
        bbox: [
          -106.604558,
          35.051247,
          -106.550441,
          35.087484
        ]
      },
      {
        zip: "87109",
        lat: 35.152848,
        lon: -106.575452,
        bbox: [
          -106.609829,
          35.127139,
          -106.533415,
          35.174731
        ]
      },
      {
        zip: "87110",
        lat: 35.108125,
        lon: -106.578167,
        bbox: [
          -106.610964,
          35.086111,
          -106.550592,
          35.130801
        ]
      },
      {
        zip: "87111",
        lat: 35.13825,
        lon: -106.515913,
        bbox: [
          -106.561039,
          35.109585,
          -106.473678,
          35.161413
        ]
      },
      {
        zip: "87112",
        lat: 35.100938,
        lon: -106.516216,
        bbox: [
          -106.552391,
          35.079114,
          -106.479945,
          35.117258
        ]
      },
      {
        zip: "87113",
        lat: 35.192463,
        lon: -106.57079,
        bbox: [
          -106.625546,
          35.14029,
          -106.496088,
          35.217944
        ]
      },
      {
        zip: "87114",
        lat: 35.197183,
        lon: -106.682068,
        bbox: [
          -106.763062,
          35.169411,
          -106.593295,
          35.217995
        ]
      },
      {
        zip: "87120",
        lat: 35.140979,
        lon: -106.765229,
        bbox: [
          -106.872784,
          35.065209,
          -106.652179,
          35.190439
        ]
      },
      {
        zip: "87121",
        lat: 35.010165,
        lon: -106.878191,
        bbox: [
          -107.098808,
          34.86961,
          -106.695208,
          35.218277
        ]
      },
      {
        zip: "87122",
        lat: 35.186847,
        lon: -106.48831,
        bbox: [
          -106.56058,
          35.155655,
          -106.415641,
          35.230666
        ]
      },
      {
        zip: "87123",
        lat: 35.062065,
        lon: -106.469884,
        bbox: [
          -106.552618,
          35.011795,
          -106.403855,
          35.113648
        ]
      }
    ]
  }
];
