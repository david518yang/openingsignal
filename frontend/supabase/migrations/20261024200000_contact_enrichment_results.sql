-- FM-OS-241: durable store for paid Person Enrich results.
--
-- The enrich route used to save the provider's phone/email on
-- restaurants_prod.people with the user's JWT. restaurants_prod only has a
-- SELECT policy for authenticated users, so that UPDATE matched 0 rows and the
-- paid result was never saved. The cache check never hit, and repeat clicks
-- paid SearchBug again ($0.79 each).
--
-- One row per lead + person (person_key = the route's normalized name).
-- person_patch holds the person fields a later lookup reveals from cache.
-- provider_response keeps SearchBug's request and returned people so the
-- accuracy of a paid answer can be audited later.
--
-- RLS is on with no policies: only the enrich route's service-role client
-- reads or writes it. A signed-in user cannot read a paid contact without
-- going through the route, which charges the user's lookup quota.

CREATE TABLE IF NOT EXISTS public.contact_enrichment_results (
  restaurant_id TEXT NOT NULL,
  person_key TEXT NOT NULL,
  person_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  match_status TEXT,
  phone TEXT,
  email TEXT,
  person_patch JSONB NOT NULL,
  provider_response JSONB,
  lookup_id UUID,
  user_id UUID,
  retrieved_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (restaurant_id, person_key)
);

ALTER TABLE public.contact_enrichment_results ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.contact_enrichment_results FROM anon, authenticated;
