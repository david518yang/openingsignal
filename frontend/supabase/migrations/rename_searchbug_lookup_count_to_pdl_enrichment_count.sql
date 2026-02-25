-- Rename legacy lookup credit column to PDL naming and preserve existing values.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'searchbug_lookup_count'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'pdl_enrichment_count'
  ) THEN
    ALTER TABLE public.profiles
      RENAME COLUMN searchbug_lookup_count TO pdl_enrichment_count;
  END IF;
END $$;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS pdl_enrichment_count integer;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'searchbug_lookup_count'
  ) THEN
    UPDATE public.profiles
    SET pdl_enrichment_count = COALESCE(pdl_enrichment_count, searchbug_lookup_count, 0)
    WHERE pdl_enrichment_count IS NULL OR pdl_enrichment_count = 0;
  END IF;
END $$;

UPDATE public.profiles
SET pdl_enrichment_count = 0
WHERE pdl_enrichment_count IS NULL;

ALTER TABLE public.profiles
  ALTER COLUMN pdl_enrichment_count SET DEFAULT 0;

ALTER TABLE public.profiles
  ALTER COLUMN pdl_enrichment_count SET NOT NULL;
