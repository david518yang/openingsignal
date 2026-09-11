# Agent Rules — OpeningSignal Frontend

Same content and authority as `CLAUDE.md`; read that file. The short form of
the database rules:

- Supabase is a 2-core box shared with the batch pipeline; app queries have an
  8 s timeout. 500 "statement timeout" and 401 from `oauth-guard` mean
  saturation, not an auth bug.
- Shared, user-independent data (`restaurants_prod`) is read through the
  process cache in `src/lib/restaurant-pins.ts` and filtered in memory.
- No `count: "exact"`, no `LIKE '%x%'` filters, no unbounded jsonb selects,
  page by primary key.
- Keep `requireRestaurantMapAccess` on every route; the cache is not a
  security boundary.
