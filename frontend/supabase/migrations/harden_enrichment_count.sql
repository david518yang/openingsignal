-- Rename column: pdl_enrichment_count → monthly_enrichment_count
-- (multiple APIs are called, not just PDL)
ALTER TABLE profiles RENAME COLUMN pdl_enrichment_count TO monthly_enrichment_count;

-- Index for efficient monthly count queries on user_contact_enrichments
CREATE INDEX IF NOT EXISTS idx_uce_user_created
  ON user_contact_enrichments (user_id, created_at);

-- RPC: get current month's enrichment count from source of truth
-- Counts rows in user_contact_enrichments for the current calendar month.
-- This replaces the fragile read-from-profiles approach.
CREATE OR REPLACE FUNCTION get_monthly_enrichment_count(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COUNT(*)::INTEGER
  FROM user_contact_enrichments
  WHERE user_id = p_user_id
    AND created_at >= date_trunc('month', now() AT TIME ZONE 'UTC');
$$;

-- Backfill: sync the cache column with actual user_contact_enrichments rows
-- for the current month so the realtime subscription displays correctly.
UPDATE profiles p
SET monthly_enrichment_count = sub.cnt
FROM (
  SELECT user_id, COUNT(*)::INTEGER AS cnt
  FROM user_contact_enrichments
  WHERE created_at >= date_trunc('month', now() AT TIME ZONE 'UTC')
  GROUP BY user_id
) sub
WHERE p.user_id = sub.user_id::text;
