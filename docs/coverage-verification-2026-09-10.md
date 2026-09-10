# Coverage page verification — September 10, 2026

Live database: `ophczyptgannnsfpiylm`, `public.restaurants_prod`. Read-only queries used the same `display_eligible = true` gate as the restaurant API and grouped by normalized state/city. Counts are a snapshot, not coverage completeness or source-health certification. No database records were changed.

Added 14 Florida county areas, Denver and Fort Collins, five Indiana areas (Indianapolis Metro, Fort Wayne, Lafayette, South Bend, Evansville), and Buffalo/Rochester. Smaller surrounding cities appear within their county/metro rather than as separate markets. These additions use `Expanding` and `Ongoing`; database presence does not establish a daily collection SLA or statewide coverage.

| State | Representative city | Visible records | Pre-open records | Latest record created |
| --- | --- | ---: | ---: | --- |
| CO | denver | 53 | 27 | 2026-09-09 |
| CO | fort collins | 4 | 3 | 2026-09-09 |
| FL | miami | 66 | 29 | 2026-09-09 |
| FL | orlando | 52 | 44 | 2026-09-09 |
| FL | tampa | 47 | 29 | 2026-09-09 |
| FL | fort lauderdale | 36 | 23 | 2026-09-09 |
| FL | west palm beach | 31 | 17 | 2026-09-09 |
| FL | st. petersburg | 18 | 12 | 2026-09-09 |
| FL | sarasota | 10 | 8 | 2026-09-09 |
| FL | jacksonville | 8 | 6 | 2026-09-09 |
| FL | kissimmee | 8 | 7 | 2026-09-02 |
| FL | stuart | 7 | 5 | 2026-08-25 |
| FL | naples | 5 | 5 | 2026-09-09 |
| FL | sanford | 5 | 3 | 2026-09-06 |
| FL | port richey | 4 | 3 | 2026-09-04 |
| FL | bradenton | 3 | 3 | 2026-09-09 |
| FL | zephyrhills | 3 | 3 | 2026-08-30 |
| IN | indianapolis | 50 | 18 | 2026-09-07 |
| IN | fort wayne | 29 | 23 | 2026-09-07 |
| IN | fishers | 15 | 12 | 2026-08-24 |
| IN | lafayette | 8 | 4 | 2026-09-07 |
| IN | west lafayette | 8 | 4 | 2026-08-26 |
| IN | evansville | 7 | 2 | 2026-09-07 |
| IN | south bend | 6 | 4 | 2026-08-25 |
| NY | buffalo | 10 | 6 | 2026-08-23 |
| NY | rochester | 10 | 7 | 2026-09-03 |

Geometry and styling: regenerated the new areas using the existing `frontend/scripts/generate-coverage-data.mjs` Census TIGERweb county/place/ZCTA workflow. County shapes, city shapes, bounds, camera padding and ZIP assignment match the original pipeline. Florida Orange County is named `Orange County (Orlando)` to avoid colliding with California. New CO/FL/IN state silhouettes come from TIGERweb State_County layer 0, simplified at 0.015 degrees and projected to Mercator; they retain black fills, proportional viewBoxes, 12-unit margins, and the existing 28px CSS mask/currentColor treatment.

Verification: TypeScript check, focused Next lint, whitespace check; GeoJSON bounding boxes recomputed from geometry, unique feature IDs, nonempty territories/ZIPs and bounds references; browser checks for Florida/Colorado/Indiana/New York selection, Miami city zoom, and 390px mobile layout without horizontal page overflow. Desktop and mobile map renders inspected visually. The original local checkout's unrelated edits remain untouched; work is isolated on `codex/coverage-florida-colorado` from current `origin/main`.

