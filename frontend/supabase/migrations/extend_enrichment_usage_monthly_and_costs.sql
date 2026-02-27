-- Extend enrichment usage tracking with:
-- 1) monthly counter metadata on profiles
-- 2) per-lookup and cost tracking on contact_enrichment_api_calls
-- 3) admin summary views for dashboard cost reporting

ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS enrichment_usage_month DATE;

UPDATE profiles
SET enrichment_usage_month = COALESCE(enrichment_usage_month, date_trunc('month', NOW())::date)
WHERE enrichment_usage_month IS NULL;

ALTER TABLE contact_enrichment_api_calls
ADD COLUMN IF NOT EXISTS lookup_id UUID,
ADD COLUMN IF NOT EXISTS is_billable BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS estimated_cost_usd NUMERIC(10,4) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_lookup_id
ON contact_enrichment_api_calls(lookup_id);

CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_billable_created
ON contact_enrichment_api_calls(is_billable, created_at DESC);

DROP VIEW IF EXISTS openingsignal_admin_map;

CREATE VIEW openingsignal_admin_map AS
SELECT
  id,
  lookup_id,
  created_at,
  user_id,
  provider,
  provider_status,
  matched,
  likelihood,
  phone_count,
  email_count,
  latency_ms,
  is_billable,
  estimated_cost_usd,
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

CREATE OR REPLACE VIEW openingsignal_admin_enrichment_costs_daily AS
SELECT
  date_trunc('day', created_at)::date AS day,
  provider,
  COUNT(*) AS provider_calls,
  COUNT(*) FILTER (WHERE is_billable) AS billable_calls,
  SUM(estimated_cost_usd) AS estimated_cost_usd,
  AVG(latency_ms) AS avg_latency_ms,
  SUM(phone_count) AS phones_returned,
  SUM(email_count) AS emails_returned
FROM contact_enrichment_api_calls
GROUP BY 1, 2
ORDER BY 1 DESC, 2;

CREATE OR REPLACE VIEW openingsignal_admin_enrichment_costs_monthly AS
SELECT
  date_trunc('month', created_at)::date AS month,
  provider,
  COUNT(*) AS provider_calls,
  COUNT(*) FILTER (WHERE is_billable) AS billable_calls,
  SUM(estimated_cost_usd) AS estimated_cost_usd,
  COUNT(DISTINCT user_id) AS active_users
FROM contact_enrichment_api_calls
GROUP BY 1, 2
ORDER BY 1 DESC, 2;
