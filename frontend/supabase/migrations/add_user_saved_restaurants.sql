-- Create user_saved_restaurants table
-- This table stores per-user saved restaurant locations.

CREATE TABLE IF NOT EXISTS user_saved_restaurants (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, restaurant_id)
);

-- Index for quick per-user retrieval (used by restaurant map filters)
CREATE INDEX IF NOT EXISTS idx_user_saved_restaurants_user_id_created_at
ON user_saved_restaurants(user_id, created_at DESC);

-- RLS policies
ALTER TABLE user_saved_restaurants ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own saved restaurants"
ON user_saved_restaurants FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own saved restaurants"
ON user_saved_restaurants FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own saved restaurants"
ON user_saved_restaurants FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own saved restaurants"
ON user_saved_restaurants FOR DELETE USING (auth.uid() = user_id);

COMMENT ON TABLE user_saved_restaurants IS 'Per-user saved restaurants.';
