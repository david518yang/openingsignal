-- Migration: Add business entity search cache table
-- This caches California SOS search results to avoid repeated headless browser scraping

-- Create table for caching business entity search results
CREATE TABLE IF NOT EXISTS business_entity_search_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Search query (normalized for better cache hits)
    search_query TEXT NOT NULL,
    query_hash TEXT NOT NULL UNIQUE, -- MD5 hash of normalized query for fast lookup
    
    -- Search results (stored as JSONB for flexibility)
    results JSONB NOT NULL,
    
    -- Metadata
    search_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_accessed TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    access_count INTEGER DEFAULT 1,
    
    -- Optional: track if results were successful
    has_results BOOLEAN DEFAULT TRUE,
    result_count INTEGER DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_business_search_query_hash ON business_entity_search_cache(query_hash);
CREATE INDEX IF NOT EXISTS idx_business_search_query ON business_entity_search_cache(search_query);
CREATE INDEX IF NOT EXISTS idx_business_search_date ON business_entity_search_cache(search_date DESC);
CREATE INDEX IF NOT EXISTS idx_business_search_accessed ON business_entity_search_cache(last_accessed DESC);

-- Function to update last_accessed timestamp when cache is hit
CREATE OR REPLACE FUNCTION update_business_search_access()
RETURNS TRIGGER AS $$
BEGIN
    NEW.last_accessed = NOW();
    NEW.access_count = OLD.access_count + 1;
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update timestamps
CREATE TRIGGER trigger_update_business_search_timestamp
    BEFORE UPDATE ON business_entity_search_cache
    FOR EACH ROW
    EXECUTE FUNCTION update_business_search_access();

-- Add RLS policies
ALTER TABLE business_entity_search_cache ENABLE ROW LEVEL SECURITY;

-- Allow read access for authenticated and anonymous users
CREATE POLICY "Allow read access for all" ON business_entity_search_cache
    FOR SELECT
    USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

-- Allow insert for authenticated users
CREATE POLICY "Allow insert for authenticated" ON business_entity_search_cache
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'anon');

-- Allow update for authenticated users (for access tracking)
CREATE POLICY "Allow update for authenticated" ON business_entity_search_cache
    FOR UPDATE
    USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

-- Grant permissions
GRANT SELECT, INSERT, UPDATE ON business_entity_search_cache TO anon, authenticated;

-- Comment for documentation
COMMENT ON TABLE business_entity_search_cache IS 'Caches California SOS business entity search results to avoid repeated headless browser scraping';
COMMENT ON COLUMN business_entity_search_cache.query_hash IS 'MD5 hash of normalized search query for fast lookup';
COMMENT ON COLUMN business_entity_search_cache.results IS 'JSONB containing the full search results from California SOS';
COMMENT ON COLUMN business_entity_search_cache.access_count IS 'Number of times this cached result has been accessed';

