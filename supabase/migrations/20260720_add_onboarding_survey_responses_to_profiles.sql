ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_survey_responses JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.profiles.onboarding_survey_responses IS
'Flexible, user-scoped response object for onboarding survey answers. New questionnaire fields should be stored as JSON properties instead of new profile columns.';
