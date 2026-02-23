ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS searchbug_lookup_count integer NOT NULL DEFAULT 0;
