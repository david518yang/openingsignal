-- Supabase Database Schema for Restaurant Finder
-- Run this in your Supabase SQL editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable PostGIS for geographic queries (optional but recommended)
CREATE EXTENSION IF NOT EXISTS postgis;

-- Create enum types
CREATE TYPE restaurant_type AS ENUM (
    'full_service',
    'limited_service', 
    'takeout',
    'bar',
    'cafe',
    'bakery',
    'unknown'
);

CREATE TYPE license_status AS ENUM (
    'pending',
    'issued',
    'active',
    'expired',
    'unknown'
);

CREATE TYPE data_source_type AS ENUM (
    'alcohol_permit',
    'building_permit',
    'health_inspection',
    'business_registry'
);

-- Main restaurants table
CREATE TABLE restaurants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    
    -- Core information
    business_name TEXT NOT NULL,
    dba_name TEXT,
    restaurant_type restaurant_type DEFAULT 'unknown',
    
    -- Location
    street_address TEXT NOT NULL,
    city TEXT NOT NULL,
    zip_code TEXT NOT NULL,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    location_point GEOGRAPHY(POINT, 4326), -- PostGIS point for spatial queries
    
    -- Contact & administrative
    mailing_address TEXT,
    location_account TEXT,
    
    -- Permits & licenses
    has_alcohol_license BOOLEAN DEFAULT FALSE,
    alcohol_license_number TEXT,
    alcohol_license_status license_status,
    building_permit_number TEXT,
    building_permit_status TEXT,
    
    -- Dates
    location_start_date TIMESTAMP WITH TIME ZONE,
    location_end_date TIMESTAMP WITH TIME ZONE,
    permit_issue_date TIMESTAMP WITH TIME ZONE,
    last_inspection_date TIMESTAMP WITH TIME ZONE,
    
    -- Construction details
    construction_valuation DECIMAL(12, 2),
    work_description TEXT,
    
    -- Classification
    naics_code TEXT,
    naics_description TEXT,
    council_district INTEGER,
    
    -- Data quality metrics
    confidence_score DECIMAL(5, 2) DEFAULT 0.0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
    source_count INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT valid_coordinates CHECK (
        (latitude IS NULL AND longitude IS NULL) OR
        (latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)
    )
);

-- Data sources tracking table (one-to-many relationship)
CREATE TABLE restaurant_data_sources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
    source data_source_type NOT NULL,
    record_id TEXT NOT NULL,
    confidence DECIMAL(3, 2) CHECK (confidence >= 0 AND confidence <= 1),
    matched_on TEXT[], -- Array of field names that matched
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Prevent duplicate source records
    UNIQUE(restaurant_id, source, record_id)
);

-- Raw data staging tables (for tracking original records)
CREATE TABLE alcohol_permits_raw (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    license_type TEXT,
    file_number TEXT UNIQUE,
    license_status TEXT,
    orig_issue_date TIMESTAMP WITH TIME ZONE,
    premise_address TEXT,
    premise_city TEXT,
    premise_zip TEXT,
    dba_name TEXT,
    mail_address TEXT,
    county TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE building_permits_raw (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    permit_number TEXT UNIQUE,
    primary_address TEXT,
    zip_code TEXT,
    permit_type TEXT,
    permit_sub_type TEXT,
    use_description TEXT,
    submitted_date TIMESTAMP WITH TIME ZONE,
    issue_date TIMESTAMP WITH TIME ZONE,
    status TEXT,
    valuation DECIMAL(12, 2),
    work_description TEXT,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE business_registry_raw (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location_account TEXT UNIQUE,
    business_name TEXT,
    dba_name TEXT,
    street_address TEXT,
    city TEXT,
    zip_code TEXT,
    naics_code TEXT,
    naics_description TEXT,
    council_district INTEGER,
    location_start_date TIMESTAMP WITH TIME ZONE,
    location_end_date TIMESTAMP WITH TIME ZONE,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX idx_restaurants_zip ON restaurants(zip_code);
CREATE INDEX idx_restaurants_city ON restaurants(city);
CREATE INDEX idx_restaurants_name ON restaurants(business_name);
CREATE INDEX idx_restaurants_confidence ON restaurants(confidence_score DESC);
CREATE INDEX idx_restaurants_start_date ON restaurants(location_start_date DESC);
CREATE INDEX idx_restaurants_location ON restaurants USING GIST(location_point);

CREATE INDEX idx_data_sources_restaurant ON restaurant_data_sources(restaurant_id);
CREATE INDEX idx_data_sources_type ON restaurant_data_sources(source);

CREATE INDEX idx_alcohol_file_number ON alcohol_permits_raw(file_number);
CREATE INDEX idx_building_permit_number ON building_permits_raw(permit_number);
CREATE INDEX idx_business_account ON business_registry_raw(location_account);

-- Function to update location_point from lat/lon
CREATE OR REPLACE FUNCTION update_location_point()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.latitude IS NOT NULL AND NEW.longitude IS NOT NULL THEN
        NEW.location_point := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update location_point
CREATE TRIGGER trigger_update_location_point
    BEFORE INSERT OR UPDATE OF latitude, longitude
    ON restaurants
    FOR EACH ROW
    EXECUTE FUNCTION update_location_point();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER trigger_update_restaurants_timestamp
    BEFORE UPDATE ON restaurants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Create views for easier querying

-- High confidence restaurants (score >= 70)
CREATE VIEW high_confidence_restaurants AS
SELECT * FROM restaurants
WHERE confidence_score >= 70
ORDER BY confidence_score DESC, location_start_date DESC;

-- Recently opened restaurants (last 6 months)
CREATE VIEW recent_restaurants AS
SELECT * FROM restaurants
WHERE location_start_date >= NOW() - INTERVAL '6 months'
ORDER BY location_start_date DESC;

-- Restaurants with alcohol licenses
CREATE VIEW restaurants_with_alcohol AS
SELECT * FROM restaurants
WHERE has_alcohol_license = TRUE
ORDER BY location_start_date DESC;

-- Summary statistics view
CREATE VIEW restaurant_stats AS
SELECT
    COUNT(*) as total_restaurants,
    COUNT(*) FILTER (WHERE confidence_score >= 70) as high_confidence_count,
    COUNT(*) FILTER (WHERE has_alcohol_license = TRUE) as alcohol_license_count,
    COUNT(*) FILTER (WHERE location_start_date >= NOW() - INTERVAL '6 months') as recent_count,
    AVG(confidence_score) as avg_confidence_score,
    COUNT(DISTINCT city) as city_count
FROM restaurants;

-- Row Level Security (RLS) - Enable if needed
ALTER TABLE restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE alcohol_permits_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE building_permits_raw ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_registry_raw ENABLE ROW LEVEL SECURITY;

-- Create policies (adjust based on your auth requirements)
-- For now, allow all operations for authenticated users
CREATE POLICY "Allow read access for authenticated users" ON restaurants
    FOR SELECT
    USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

CREATE POLICY "Allow insert for authenticated users" ON restaurants
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Allow update for authenticated users" ON restaurants
    FOR UPDATE
    USING (auth.role() = 'authenticated');

-- Similar policies for other tables
CREATE POLICY "Allow read access" ON restaurant_data_sources
    FOR SELECT
    USING (auth.role() = 'authenticated' OR auth.role() = 'anon');

CREATE POLICY "Allow insert" ON restaurant_data_sources
    FOR INSERT
    WITH CHECK (auth.role() = 'authenticated');

-- Grant necessary permissions
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Comments for documentation
COMMENT ON TABLE restaurants IS 'Main table storing corroborated restaurant data from multiple sources';
COMMENT ON TABLE restaurant_data_sources IS 'Tracks which data sources contributed to each restaurant record';
COMMENT ON COLUMN restaurants.confidence_score IS 'Score from 0-100 indicating data quality based on source count and completeness';
COMMENT ON COLUMN restaurants.location_point IS 'PostGIS geography point for spatial queries';
