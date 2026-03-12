-- Per-user contact enrichment tracking table
-- Controls which users can see enriched contact data in the detail panel

CREATE TABLE user_contact_enrichments (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL,
  person_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, restaurant_id, person_name)
);

CREATE INDEX idx_uce_user_restaurant
  ON user_contact_enrichments(user_id, restaurant_id);

ALTER TABLE user_contact_enrichments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own enrichments"
  ON user_contact_enrichments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own enrichments"
  ON user_contact_enrichments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Backfill from existing enrichment calls so users retain access to data they already paid for
INSERT INTO user_contact_enrichments (user_id, restaurant_id, person_name, created_at)
SELECT DISTINCT ON (user_id, restaurant_id, person_name)
  user_id, restaurant_id, person_name, MIN(created_at)
FROM contact_enrichment_api_calls
WHERE user_id IS NOT NULL AND restaurant_id IS NOT NULL AND person_name IS NOT NULL
GROUP BY user_id, restaurant_id, person_name
ON CONFLICT DO NOTHING;
