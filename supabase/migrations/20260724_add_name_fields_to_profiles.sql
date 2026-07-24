ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS job_position TEXT;

COMMENT ON COLUMN public.profiles.full_name IS
'Rep name captured in the onboarding survey, or backfilled from OAuth identity metadata.';

COMMENT ON COLUMN public.profiles.job_position IS
'Rep job title captured in the onboarding survey.';

-- Backfill from survey responses already stored as JSONB
UPDATE public.profiles p
SET full_name = NULLIF(TRIM(p.onboarding_survey_responses->>'full_name'), '')
WHERE p.full_name IS NULL
  AND NULLIF(TRIM(p.onboarding_survey_responses->>'full_name'), '') IS NOT NULL;

UPDATE public.profiles p
SET job_position = NULLIF(TRIM(p.onboarding_survey_responses->>'job_position'), '')
WHERE p.job_position IS NULL
  AND NULLIF(TRIM(p.onboarding_survey_responses->>'job_position'), '') IS NOT NULL;

-- Backfill remaining names from OAuth identity metadata
UPDATE public.profiles p
SET full_name = COALESCE(
  NULLIF(TRIM(u.raw_user_meta_data->>'full_name'), ''),
  NULLIF(TRIM(u.raw_user_meta_data->>'name'), '')
)
FROM auth.users u
WHERE u.id::text = p.user_id
  AND p.full_name IS NULL
  AND COALESCE(
    NULLIF(TRIM(u.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(u.raw_user_meta_data->>'name'), '')
  ) IS NOT NULL;
