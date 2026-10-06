-- Newsletter readiness: profile columns only (frontend copy).
--
-- The full migration (lead_classifications, lead_newsletter_facts,
-- profile_lead_preferences, newsletter_candidates and these same profile
-- columns) lives in the backend repo as
-- migrations/20261007_newsletter_readiness.sql. This file carries only the
-- profiles part, with identical column names, so the onboarding survey and
-- settings can write what each user sells into. Idempotent: safe to apply
-- before or after the backend migration.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_internal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS operator_types_wanted text[],
  ADD COLUMN IF NOT EXISTS service_styles_wanted text[];

COMMENT ON COLUMN public.profiles.operator_types_wanted IS
  'Survey: which openings the user sells into. Values from lead_classifications.operator_type (independent_first, local_expansion, regional_group, franchise_unit, national_chain, relocation, reopening, ownership_change, concept_swap).';
COMMENT ON COLUMN public.profiles.service_styles_wanted IS
  'Survey: which formats the user sells into. Values from lead_classifications.service_style (full_service, fast_casual, qsr, cafe_coffee, bakery_dessert, bar_nightlife, food_hall_stall, ghost_kitchen, catering_mobile, grocery_market).';
COMMENT ON COLUMN public.profiles.is_internal IS
  'Internal or test account: excluded from newsletter drafting and customer metrics. Only service_role/postgres can change it.';

-- Users write their own answers. The table-level UPDATE grant to
-- authenticated already covers these columns; the explicit column grant
-- documents the intent and keeps working if the table grant is ever narrowed.
GRANT SELECT (operator_types_wanted, service_styles_wanted, is_internal)
  ON public.profiles TO authenticated;
GRANT INSERT (operator_types_wanted, service_styles_wanted),
      UPDATE (operator_types_wanted, service_styles_wanted)
  ON public.profiles TO authenticated;

-- A column-level REVOKE cannot override the table-level UPDATE grant that
-- authenticated holds on profiles, so pin is_internal for client roles with a
-- trigger, the same way protect_enrichment_tier pins enrichment_tier.
-- SECURITY INVOKER on purpose: current_user must be the caller's role.
CREATE OR REPLACE FUNCTION public.protect_is_internal()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_internal := false;
    ELSE
      NEW.is_internal := OLD.is_internal;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_is_internal ON public.profiles;
CREATE TRIGGER protect_is_internal
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_is_internal();

-- PostgREST picks up the new columns without a restart.
NOTIFY pgrst, 'reload schema';
