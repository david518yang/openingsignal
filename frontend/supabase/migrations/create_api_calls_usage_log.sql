-- General API-call ledger for provider usage and cost reporting.
-- Contact enrichment still writes the legacy contact_enrichment_api_calls table;
-- this table is the broader Supabase api_calls sink used for cost analytics.

CREATE TABLE IF NOT EXISTS api_calls (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  lookup_id UUID,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  feature TEXT NOT NULL,
  provider TEXT NOT NULL,
  endpoint TEXT,
  method TEXT,
  status_code INTEGER,
  success BOOLEAN NOT NULL DEFAULT FALSE,
  is_billable BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_cost_usd NUMERIC(10,4) NOT NULL DEFAULT 0,
  units INTEGER NOT NULL DEFAULT 1,
  escalation_level INTEGER,
  restaurant_id TEXT,
  restaurant_name TEXT,
  person_name TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

ALTER TABLE api_calls
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS lookup_id UUID,
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS feature TEXT,
  ADD COLUMN IF NOT EXISTS provider TEXT,
  ADD COLUMN IF NOT EXISTS endpoint TEXT,
  ADD COLUMN IF NOT EXISTS method TEXT,
  ADD COLUMN IF NOT EXISTS status_code INTEGER,
  ADD COLUMN IF NOT EXISTS success BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_billable BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(10,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS units INTEGER DEFAULT 1,
  ADD COLUMN IF NOT EXISTS escalation_level INTEGER,
  ADD COLUMN IF NOT EXISTS restaurant_id TEXT,
  ADD COLUMN IF NOT EXISTS restaurant_name TEXT,
  ADD COLUMN IF NOT EXISTS person_name TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

UPDATE api_calls
SET
  feature = COALESCE(feature, 'unknown'),
  created_at = COALESCE(created_at, NOW()),
  provider = COALESCE(provider, 'unknown'),
  success = COALESCE(success, FALSE),
  is_billable = COALESCE(is_billable, FALSE),
  estimated_cost_usd = COALESCE(estimated_cost_usd, 0),
  units = COALESCE(units, 1),
  metadata = COALESCE(metadata, '{}'::jsonb);

ALTER TABLE api_calls
  ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN feature SET NOT NULL,
  ALTER COLUMN provider SET NOT NULL,
  ALTER COLUMN success SET NOT NULL,
  ALTER COLUMN is_billable SET NOT NULL,
  ALTER COLUMN estimated_cost_usd SET NOT NULL,
  ALTER COLUMN units SET NOT NULL,
  ALTER COLUMN metadata SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_api_calls_created_at
ON api_calls(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_calls_feature_created_at
ON api_calls(feature, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_calls_provider_created_at
ON api_calls(provider, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_calls_user_created_at
ON api_calls(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_calls_lookup_id
ON api_calls(lookup_id)
WHERE lookup_id IS NOT NULL;

ALTER TABLE api_calls ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'api_calls'
      AND policyname = 'Users can view own api calls'
  ) THEN
    CREATE POLICY "Users can view own api calls"
    ON api_calls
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
      AND tablename = 'api_calls'
      AND policyname = 'Users can insert own api calls'
  ) THEN
    CREATE POLICY "Users can insert own api calls"
    ON api_calls
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

COMMENT ON TABLE api_calls IS
'General provider API usage ledger with billable flags, estimated costs, and escalation metadata.';
