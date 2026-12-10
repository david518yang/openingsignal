-- Performance indexes, compact materialized JSON columns, and aggregate RPCs.
-- All statements are idempotent and safe to re-run.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Trigram GIN indexes for multi-ZIP LIKE '%zip%' pin & zip-count queries
CREATE INDEX IF NOT EXISTS idx_restaurants_prod_zip_trgm_eligible
  ON public.restaurants_prod USING gin (zip_code gin_trgm_ops)
  WHERE display_eligible IS TRUE;

CREATE INDEX IF NOT EXISTS idx_retail_leads_prod_zip_trgm_eligible
  ON public.retail_leads_prod USING gin (zip_code gin_trgm_ops)
  WHERE display_eligible IS TRUE;

-- 2. Partial primary-key indexes for display_eligible scans & keyset pagination
CREATE INDEX IF NOT EXISTS idx_restaurants_prod_eligible_id
  ON public.restaurants_prod (id)
  WHERE display_eligible IS TRUE;

CREATE INDEX IF NOT EXISTS idx_retail_leads_prod_eligible_id
  ON public.retail_leads_prod (id)
  WHERE display_eligible IS TRUE;

-- 3. Territory job lead listing index
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'restaurants_prod' AND column_name = 'job_id'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_restaurants_prod_job_created_eligible
      ON public.restaurants_prod (job_id, created_at DESC)
      WHERE display_eligible IS TRUE';
  END IF;
END $$;

-- 4. Evidence & photo hydration composite/partial indexes
CREATE INDEX IF NOT EXISTS idx_restaurant_evidence_prod_rest_collected_active
  ON public.restaurant_evidence_prod (restaurant_id, collected_at DESC NULLS LAST)
  WHERE (raw_data->>'revoked_at') IS NULL;

CREATE INDEX IF NOT EXISTS idx_retail_evidence_prod_rest_collected
  ON public.retail_evidence_prod (restaurant_id, collected_at DESC NULLS LAST);

CREATE INDEX IF NOT EXISTS idx_lead_photos_prod_rest_primary_useful
  ON public.lead_photos_prod (restaurant_id, is_primary DESC, collected_at DESC);

-- Covering partial index for /coverage live lead counts (enables Index Only Scan)
CREATE INDEX IF NOT EXISTS idx_restaurants_prod_eligible_zip_first_at
  ON public.restaurants_prod (zip_code, first_display_eligible_at)
  WHERE display_eligible IS TRUE;

-- 5. Referrals, profiles, and teams lookup indexes
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_created
  ON public.referrals (referrer_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_team_id
  ON public.profiles (team_id)
  WHERE team_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_stripe_customer_id
  ON public.profiles (stripe_customer_id)
  WHERE stripe_customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_lower_email
  ON public.profiles (lower(email));

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_internal'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_profiles_is_internal
      ON public.profiles (user_id)
      WHERE is_internal IS TRUE';
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_teams_owner_id
  ON public.teams (owner_id);

-- 6. Compact materialized JSONB columns (pin_zoning + list_analysis)
-- Eliminates 10x TOAST decompression of lead_analysis_json (~9KB) and 3x of
-- address_details (~700B) per row on every pin and list query, following the
-- same pattern already used by pin_estimate.
ALTER TABLE public.restaurants_prod
  ADD COLUMN IF NOT EXISTS pin_zoning jsonb,
  ADD COLUMN IF NOT EXISTS list_analysis jsonb;

ALTER TABLE public.retail_leads_prod
  ADD COLUMN IF NOT EXISTS pin_zoning jsonb,
  ADD COLUMN IF NOT EXISTS list_analysis jsonb;

CREATE OR REPLACE FUNCTION public.extract_pin_zoning(ad jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN ad IS NULL THEN NULL
    ELSE NULLIF(
      jsonb_strip_nulls(
        jsonb_build_object(
          'land_use', CASE
            WHEN ad->'land_use'->'verdict'->>'site_kind' IS NOT NULL
              THEN jsonb_build_object('verdict', jsonb_build_object('site_kind', ad->'land_use'->'verdict'->'site_kind'))
            ELSE NULL
          END,
          'zoning', NULLIF(
            jsonb_strip_nulls(
              jsonb_build_object(
                'is_residential', ad->'zoning'->'is_residential',
                'classification', ad->'zoning'->'classification'
              )
            ),
            '{}'::jsonb
          )
        )
      ),
      '{}'::jsonb
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.extract_list_analysis(la jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN la IS NULL THEN NULL
    ELSE NULLIF(
      jsonb_strip_nulls(
        jsonb_build_object(
          'establishment_type_label', la->'establishment_type_label',
          'establishment_type', la->'establishment_type',
          'alcohol_program', la->'alcohol_program',
          'alcohol_detail', la->'alcohol_detail',
          'scale_scope', la->'scale_scope',
          'operator_profile', la->'operator_profile',
          'retail_category', la->'retail_category',
          'retail_subcategory', la->'retail_subcategory',
          'instagram', la->'instagram',
          'facebook', la->'facebook',
          'yelp', la->'yelp',
          'website', la->'website'
        )
      ),
      '{}'::jsonb
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.sync_compact_lead_json()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.pin_zoning := public.extract_pin_zoning(NEW.address_details);
  NEW.list_analysis := public.extract_list_analysis(NEW.lead_analysis_json);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_restaurants_prod_compact_json ON public.restaurants_prod;
CREATE TRIGGER trg_restaurants_prod_compact_json
  BEFORE INSERT OR UPDATE OF address_details, lead_analysis_json
  ON public.restaurants_prod
  FOR EACH ROW EXECUTE FUNCTION public.sync_compact_lead_json();

DROP TRIGGER IF EXISTS trg_retail_leads_prod_compact_json ON public.retail_leads_prod;
CREATE TRIGGER trg_retail_leads_prod_compact_json
  BEFORE INSERT OR UPDATE OF address_details, lead_analysis_json
  ON public.retail_leads_prod
  FOR EACH ROW EXECUTE FUNCTION public.sync_compact_lead_json();

-- Backfill existing rows
UPDATE public.restaurants_prod
SET
  pin_zoning = public.extract_pin_zoning(address_details),
  list_analysis = public.extract_list_analysis(lead_analysis_json)
WHERE pin_zoning IS NULL AND (address_details IS NOT NULL OR lead_analysis_json IS NOT NULL);

UPDATE public.retail_leads_prod
SET
  pin_zoning = public.extract_pin_zoning(address_details),
  list_analysis = public.extract_list_analysis(lead_analysis_json)
WHERE pin_zoning IS NULL AND (address_details IS NOT NULL OR lead_analysis_json IS NOT NULL);

-- 7. Single-query SQL aggregate RPC for /coverage live lead counts
-- Replaces 9+ sequential OFFSET pagination queries over restaurants_prod.
CREATE OR REPLACE FUNCTION public.coverage_zip_lead_counts()
RETURNS TABLE (
  zip5 text,
  visible bigint,
  new30 bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT
    left(regexp_replace(coalesce(zip_code, ''), '\D', '', 'g'), 5) AS zip5,
    count(*)::bigint AS visible,
    count(*) FILTER (
      WHERE first_display_eligible_at IS NOT NULL
        AND first_display_eligible_at > now() - interval '30 days'
    )::bigint AS new30
  FROM public.restaurants_prod
  WHERE display_eligible IS TRUE
  GROUP BY 1
  HAVING length(left(regexp_replace(coalesce(zip_code, ''), '\D', '', 'g'), 5)) = 5;
$$;

ANALYZE public.restaurants_prod;
ANALYZE public.retail_leads_prod;
ANALYZE public.restaurant_evidence_prod;
ANALYZE public.lead_photos_prod;
ANALYZE public.referrals;
ANALYZE public.profiles;
ANALYZE public.teams;
