ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS notification_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS notification_preferences_completed_at TIMESTAMPTZ;

COMMENT ON COLUMN public.profiles.notification_preferences IS
'User-selected lead notification cadences and plan-aware delivery preferences.';

COMMENT ON COLUMN public.profiles.notification_preferences_completed_at IS
'Timestamp when the user completed or skipped notification preference setup.';
