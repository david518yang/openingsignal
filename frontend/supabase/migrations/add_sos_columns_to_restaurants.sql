-- Migration: Add SOS (Secretary of State) data columns to restaurants table
-- Description: Adds comprehensive SOS business filing information to the restaurants table

-- Add business_description column (SOS purpose statement)
ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS business_description TEXT;

-- Add authorized_employees column (array of authorized agent employees with names/addresses)
ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS authorized_employees JSONB DEFAULT '[]'::jsonb;

-- Add management_structure column (how the LLC is managed)
ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS management_structure TEXT;

-- Note: People data (including organizers, managers, etc.) is stored in the existing 'people' column
-- Each person entry includes: name, role, address, source, document_type, document_date

-- Add sos_filing_date column (SOS filing date)
ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS sos_filing_date DATE;

-- Add sos_status column (SOS status: Active, Suspended, etc.)
ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS sos_status TEXT;

-- Add sos_last_updated column (last updated timestamp from SOS)
ALTER TABLE restaurants
ADD COLUMN IF NOT EXISTS sos_last_updated TIMESTAMP WITH TIME ZONE;

-- Add comments to describe the columns
COMMENT ON COLUMN restaurants.business_description IS 'Business description from SOS purpose statement (e.g., "Handcrafted cakes, breads, pastries, and preserves")';
COMMENT ON COLUMN restaurants.authorized_employees IS 'Array of authorized agent employees with names and addresses';
COMMENT ON COLUMN restaurants.management_structure IS 'Description of how the LLC is managed (e.g., "Member-Managed", "Manager-Managed")';
COMMENT ON COLUMN restaurants.people IS 'Array of all people associated with the business including organizers, managers, agents, etc. from CA SOS documents. Each entry includes: name, role, address, source, document_type, document_date';
COMMENT ON COLUMN restaurants.sos_filing_date IS 'Date when the business was filed with the Secretary of State';
COMMENT ON COLUMN restaurants.sos_status IS 'Current SOS status (e.g., "Active", "Suspended", "Dissolved")';
COMMENT ON COLUMN restaurants.sos_last_updated IS 'Timestamp when the SOS data was last updated';

-- Create indexes for commonly queried columns
CREATE INDEX IF NOT EXISTS idx_restaurants_sos_status ON restaurants(sos_status);
CREATE INDEX IF NOT EXISTS idx_restaurants_sos_filing_date ON restaurants(sos_filing_date);
