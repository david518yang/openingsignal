-- Add Trestle as an allowed provider and add verification tracking columns
-- to support phone-person verification via Trestle Real Contact API.

-- Allow 'trestle' as a provider value
ALTER TABLE contact_enrichment_api_calls
  DROP CONSTRAINT IF EXISTS contact_enrichment_api_calls_provider_check;

ALTER TABLE contact_enrichment_api_calls
  ADD CONSTRAINT contact_enrichment_api_calls_provider_check
  CHECK (provider IN ('searchbug', 'pdl', 'whitepages', 'trestle'));

-- Add verification and cost tracking columns (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'contact_enrichment_api_calls'
      AND column_name = 'lookup_id'
  ) THEN
    ALTER TABLE contact_enrichment_api_calls ADD COLUMN lookup_id UUID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'contact_enrichment_api_calls'
      AND column_name = 'is_billable'
  ) THEN
    ALTER TABLE contact_enrichment_api_calls ADD COLUMN is_billable BOOLEAN DEFAULT FALSE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'contact_enrichment_api_calls'
      AND column_name = 'estimated_cost_usd'
  ) THEN
    ALTER TABLE contact_enrichment_api_calls ADD COLUMN estimated_cost_usd NUMERIC(8,4) DEFAULT 0;
  END IF;
END $$;

-- Add index for lookup_id to group multi-provider calls from same enrichment
CREATE INDEX IF NOT EXISTS idx_contact_enrichment_api_calls_lookup_id
ON contact_enrichment_api_calls(lookup_id)
WHERE lookup_id IS NOT NULL;
