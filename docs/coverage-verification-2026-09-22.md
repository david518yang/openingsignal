# Dakota coverage verification — September 22, 2026

Read-only snapshot at 2026-09-22T00:55:37.056Z from `public.restaurants_prod`, restricted to `display_eligible IS TRUE AND state IN ('ND','SD')`. It contains 25 unique visible records with street address, city, ZIP and coordinates: 11 North Dakota and 14 South Dakota. Normal publication completed for the final Lakota and Belle Fourche additions before the snapshot. These counts describe current visible inventory, not complete statewide lead coverage.

The existing generator refreshed only North Dakota and South Dakota. ZIP points increased from 8 to 18 and city areas from 6 to 13. State discovery outlines remain unchanged.

| State | Cities with visible records | ZIP points |
|---|---|---|
| ND | Bismarck, Fargo, Grand Forks, Lakota, Mandan, Minot, Williston | 58102, 58103, 58203, 58344, 58503, 58554, 58701, 58801 |
| SD | Aberdeen, Belle Fourche, Brookings, Garretson, Rapid City, Sioux Falls | 57006, 57030, 57104, 57105, 57106, 57108, 57110, 57401, 57701, 57717 |

Validation: every generated ZIP matches an eligible production record in its city; every ZIP point lies inside the corresponding state geometry. All non-Dakota TypeScript coverage data, coverage/city GeoJSON features and bounds entries compare exactly to the prior version. TypeScript and whitespace checks pass. The generator rejects generation without an explicitly reviewed two-state production snapshot.

The Census TIGERweb place/ZCTA generator supplies geography; neither nearby ZIPs nor research-only held candidates were added. No account ZIP filters or database records were modified. Deployment and customer-browser checks are separate from these source and geometry checks.

## Refresh after PR 201 — September 22, 2026 (evening)

PR 201 refreshed both states from 45 visible rows (ND 9 ZIPs / 7 cities, SD 13 ZIPs / 8 cities). A new read-only snapshot of `public.restaurants_prod` with `display_eligible IS TRUE` (9,008 rows, all states; 46 in ND/SD) was taken after that merge. One more ND row had become visible at 2026-09-22T17:01Z: a pre-opening QDOBA at 330 Business Loop West, Jamestown 58401. It qualified through the chain-opening rule in backend PR 906.

| State | Cities with visible records | ZIP points |
|---|---|---|
| ND | Bismarck, Fargo, Grand Forks, **Jamestown**, Lakota, Mandan, Minot, Williston | 58102, 58103, 58104, 58203, 58344, **58401**, 58503, 58554, 58701, 58801 |
| SD | Aberdeen, Belle Fourche, Brookings, Garretson, Rapid City, Sioux Falls, Sturgis, Watertown (unchanged) | 57006, 57030, 57104, 57105, 57106, 57107, 57108, 57110, 57201, 57401, 57701, 57717, 57785 (unchanged) |

The existing generator refreshed only the two state areas. Every other area's TypeScript data and GeoJSON/bounds features match the previous version exactly.

**New tooling.** Refreshes no longer depend on a hand-built snapshot:

- `npm run coverage:snapshot -- --out=<file> [--states=ND,SD] [--verified]` reads eligible production geography. It only reads, never writes.
- `npm run coverage:check -- [--snapshot=<file>] [--receipt-dir=<dir>]` compares the committed assets with production. It exits 1 on ND/SD drift.
- `npm run coverage:generate -- --dakota-production=<verified snapshot>` runs the existing generator for the two state areas.

Non-Dakota areas are still derived from Census geography, so the check reports them for information only. `frontend/scripts/coverage-zip-exclusions.json` lists eligible ZIPs that have no Census ZCTA and so cannot be emitted. Two cases were seen earlier today: ND 58122 and SD 57056. Their source addresses have since been corrected, and they are kept only as explained exceptions.
