# Dakota coverage verification — September 22, 2026

Read-only snapshot at 2026-09-22T00:55:37.056Z from `public.restaurants_prod`, restricted to `display_eligible IS TRUE AND state IN ('ND','SD')`. It contains 25 unique visible records with street address, city, ZIP and coordinates: 11 North Dakota and 14 South Dakota. Normal publication completed for the final Lakota and Belle Fourche additions before the snapshot. These counts describe current visible inventory, not complete statewide lead coverage.

The existing generator refreshed only North Dakota and South Dakota. ZIP points increased from 8 to 18 and city areas from 6 to 13. State discovery outlines remain unchanged.

| State | Cities with visible records | ZIP points |
|---|---|---|
| ND | Bismarck, Fargo, Grand Forks, Lakota, Mandan, Minot, Williston | 58102, 58103, 58203, 58344, 58503, 58554, 58701, 58801 |
| SD | Aberdeen, Belle Fourche, Brookings, Garretson, Rapid City, Sioux Falls | 57006, 57030, 57104, 57105, 57106, 57108, 57110, 57401, 57701, 57717 |

Validation: every generated ZIP matches an eligible production record in its city; every ZIP point lies inside the corresponding state geometry. All non-Dakota TypeScript coverage data, coverage/city GeoJSON features and bounds entries compare exactly to the prior version. TypeScript and whitespace checks pass. The generator rejects generation without an explicitly reviewed two-state production snapshot.

The Census TIGERweb place/ZCTA generator supplies geography; neither nearby ZIPs nor research-only held candidates were added. No account ZIP filters or database records were modified. Deployment and customer-browser checks are separate from these source and geometry checks.
