-- Track every outbound enrichment API call (SearchBug, PDL, Whitepages).
-- This powers internal usage analytics and admin mapping dashboards.

CREATE TABLE IF NOT EXISTS contact_enrichment_api_calls (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL,
  restaurant_name TEXT,
  person_name TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('searchbug', 'pdl', 'whitepages')),
  endpoint TEXT,
  request_strategy TEXT,
  request_payload JSONB,
  response_status INTEGER,
  provider_status TEXT,
  matched BOOLEAN NOT NULL DEFAULT FALSE,
  likelihood NUMERIC(5,2),
  phone_count INTEGER NOT NULL DEFAULT 0,
  email_count INTEGER NOT NULL DEFAULT 0,
  latency_ms INTEGER,
  error TEXT,
  response_summary JSONB,
  city TEXT,
  state TEXT,
  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION
);

CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_created_at
ON contact_enrichment_api_calls(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_provider_created_at
ON contact_enrichment_api_calls(provider, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_user_created_at
ON contact_enrichment_api_calls(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_restaurant
ON contact_enrichment_api_calls(restaurant_id, created_at DESC);

ALTER TABLE contact_enrichment_api_calls ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'contact_enrichment_api_calls'
      AND policyname = 'Users can view own contact enrichment api calls'
  ) THEN
    CREATE POLICY "Users can view own contact enrichment api calls"
    ON contact_enrichment_api_calls
    FOR SELECT
    USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'contact_enrichment_api_calls'
      AND policyname = 'Users can insert own contact enrichment api calls'
  ) THEN
    CREATE POLICY "Users can insert own contact enrichment api calls"
    ON contact_enrichment_api_calls
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

COMMENT ON TABLE contact_enrichment_api_calls IS
'Per-provider enrichment API usage logs (SearchBug, PDL, Whitepages) used for billing analytics and admin map overlays.';

CREATE OR REPLACE VIEW openingsignal_admin_map AS
SELECT
  id,
  created_at,
  user_id,
  provider,
  provider_status,
  matched,
  likelihood,
  phone_count,
  email_count,
  latency_ms,
  restaurant_id,
  restaurant_name,
  person_name,
  city,
  state,
  lat,
  lon,
  request_strategy,
  response_status,
  error
FROM contact_enrichment_api_calls
WHERE lat IS NOT NULL AND lon IS NOT NULL;
