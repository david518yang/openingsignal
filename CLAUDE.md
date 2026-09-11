# OpeningSignal Frontend — Rules for Claude

Next.js app on Vercel. API routes talk to Supabase (project
`ophczyptgannnsfpiylm`) through PostgREST with the signed-in user's JWT, so
every query runs as `authenticated` with an **8 second statement timeout** on a
**2-core Micro instance shared with the backend batch pipeline**. That shared
box is the constraint behind every rule here.

## Database access rules (2026-09-11)

On 2026-09-11 the map was down for an hour. The statement hitting the timeout
was our own `/api/restaurants/pins`: the user's zip codes expanded to
`zip_code IN (...) OR zip_code LIKE '%z%' ...` plus `count: "exact"`, two table
scans per map load, on every load, for every user, while backend lanes had the
CPU pegged. Symptoms: 500 `{"error":"canceling statement due to statement
timeout"}`, then 401 from `oauth-guard` / `init-profile` because GoTrue's own
lookups timed out. It looks like an auth bug; it is database saturation.

1. **User-independent data is fetched once and cached in the process.**
   `restaurants_prod` is the same for every signed-in user (RLS is
   `authenticated -> true`, the only filter is `display_eligible`). Read it
   through `src/lib/restaurant-pins.ts` (60 s TTL, one in-flight fetch,
   stale copy served for 15 min if Supabase is slow) and filter in memory.
   Do not add a new route that re-queries the table per request.
2. **No `count: "exact"`.** It is a second scan of the filtered set. Count the
   rows you got back.
3. **No `LIKE '%x%'` / `ilike` filters on `restaurants_prod` or
   `restaurant_evidence_prod`.** They cannot use an index. Filter cached rows
   in memory (`filterRowsByZip`, `filterRowsByCategory`) or use an exact
   `in(...)`.
4. **No unbounded selects of jsonb columns.** `opening_estimate_json`,
   `address_details`, `lead_analysis_json` are TOAST'd; pulling them for 10k
   rows is the expensive part of a query. Page by primary key (`order("id")`
   + `range`) so Postgres never sorts on disk, and select only what you read.
5. **Every route keeps the per-request auth check** (`requireRestaurantMapAccess`)
   even when the data comes from the cache. The cache is a performance
   boundary, not a security one.
6. **Server-side fan-out is bounded.** A page load may issue at most one
   uncached query per user-specific table (pipeline, saved, profile) and none
   against the shared tables. `Promise.all` over four database queries per
   load is how the outage compounded.
7. **On the symptoms above, do not touch auth or redeploy.** Check the Supabase
   log explorer for `statement timeout` in `postgres_logs`; the fix is on the
   backend box (stop lanes) or in the query, not in Vercel.

Reference change: PR #154 (pins cache, in-memory filters, recently-added from
the same rows).

## Tests

`npm run typecheck`, `npm test` (node:test via tsx; pure helpers live outside
modules that import `server-only` so they can be tested), `npm run lint`.
