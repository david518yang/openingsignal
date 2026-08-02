-- Grants unlimited saved ZIP codes for direct/guest checkout onboarding clients.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS unlimited_zipcodes BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS profiles_unlimited_zipcodes_idx
  ON public.profiles (unlimited_zipcodes)
  WHERE unlimited_zipcodes = true;
