-- Create user_restaurant_pipeline table
-- This table stores per-user pipeline status for restaurants.
-- Only non-'new' statuses are stored to save space (new is the default).

CREATE TABLE IF NOT EXISTS user_restaurant_pipeline (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL,
  pipeline_stage TEXT NOT NULL CHECK (pipeline_stage IN ('contacted', 'engaged', 'meeting_set', 'won', 'lost')),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, restaurant_id)
);

-- Index for efficient lookups by user
CREATE INDEX IF NOT EXISTS idx_user_restaurant_pipeline_user_id
ON user_restaurant_pipeline(user_id);

-- RLS policies
ALTER TABLE user_restaurant_pipeline ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own pipeline entries"
ON user_restaurant_pipeline FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own pipeline entries"
ON user_restaurant_pipeline FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own pipeline entries"
ON user_restaurant_pipeline FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own pipeline entries"
ON user_restaurant_pipeline FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE user_restaurant_pipeline IS 'Per-user pipeline status. Only non-new statuses stored to save space.';
