-- Persist the contact payload each user unlocked, and count only direct
-- phone/email unlocks in the monthly enrichment counter.

ALTER TABLE user_contact_enrichments
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS phone_type TEXT,
  ADD COLUMN IF NOT EXISTS carrier TEXT,
  ADD COLUMN IF NOT EXISTS carrier_type TEXT,
  ADD COLUMN IF NOT EXISTS sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS confidence NUMERIC,
  ADD COLUMN IF NOT EXISTS retrieved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verification_grade TEXT,
  ADD COLUMN IF NOT EXISTS provider_agreement TEXT,
  ADD COLUMN IF NOT EXISTS has_direct_contact BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS unlocked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$
BEGIN
  ALTER TABLE user_contact_enrichments
    ADD CONSTRAINT user_contact_enrichments_verification_grade_check
    CHECK (
      verification_grade IS NULL
      OR verification_grade IN ('A', 'B', 'C', 'D', 'F')
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE user_contact_enrichments
    ADD CONSTRAINT user_contact_enrichments_provider_agreement_check
    CHECK (
      provider_agreement IS NULL
      OR provider_agreement IN (
        'unanimous',
        'partial',
        'conflicting',
        'single_source'
      )
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_uce_user_unlocked_direct
  ON user_contact_enrichments (user_id, unlocked_at)
  WHERE has_direct_contact IS TRUE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'user_contact_enrichments'
      AND policyname = 'Users can update own enrichments'
  ) THEN
    CREATE POLICY "Users can update own enrichments"
      ON user_contact_enrichments FOR UPDATE
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

WITH matched_people AS (
  SELECT DISTINCT ON (uce.id)
    uce.id,
    NULLIF(person_obj ->> 'phone', '') AS phone,
    NULLIF(person_obj ->> 'email', '') AS email,
    NULLIF(person_obj ->> 'phone_type', '') AS phone_type,
    NULLIF(person_obj ->> 'carrier', '') AS carrier,
    NULLIF(person_obj ->> 'carrier_type', '') AS carrier_type,
    CASE
      WHEN jsonb_typeof(person_obj -> 'sources') = 'array'
        THEN person_obj -> 'sources'
      ELSE '[]'::jsonb
    END AS sources,
    CASE
      WHEN (person_obj ->> 'confidence') ~ '^-?[0-9]+(\.[0-9]+)?$'
        THEN (person_obj ->> 'confidence')::numeric
      ELSE NULL
    END AS confidence,
    CASE
      WHEN NULLIF(person_obj ->> 'retrieved_at', '') IS NOT NULL
        THEN (person_obj ->> 'retrieved_at')::timestamptz
      ELSE NULL
    END AS retrieved_at,
    CASE
      WHEN NULLIF(person_obj ->> 'verification_grade', '') IN ('A', 'B', 'C', 'D', 'F')
        THEN NULLIF(person_obj ->> 'verification_grade', '')
      ELSE NULL
    END AS verification_grade,
    CASE
      WHEN NULLIF(person_obj ->> 'provider_agreement', '') IN (
        'unanimous',
        'partial',
        'conflicting',
        'single_source'
      )
        THEN NULLIF(person_obj ->> 'provider_agreement', '')
      ELSE NULL
    END AS provider_agreement
  FROM user_contact_enrichments uce
  JOIN restaurants_prod r
    ON r.id::text = uce.restaurant_id
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE
      WHEN jsonb_typeof(r.people::jsonb) = 'array' THEN r.people::jsonb
      ELSE '[]'::jsonb
    END
  ) AS person_obj
  WHERE btrim(regexp_replace(lower(COALESCE(person_obj ->> 'name', '')), '[^a-z0-9]+', ' ', 'g'))
    = btrim(regexp_replace(lower(COALESCE(uce.person_name, '')), '[^a-z0-9]+', ' ', 'g'))
  ORDER BY uce.id, NULLIF(person_obj ->> 'retrieved_at', '') DESC NULLS LAST
)
UPDATE user_contact_enrichments uce
SET
  phone = COALESCE(uce.phone, matched_people.phone),
  email = COALESCE(uce.email, matched_people.email),
  phone_type = COALESCE(uce.phone_type, matched_people.phone_type),
  carrier = COALESCE(uce.carrier, matched_people.carrier),
  carrier_type = COALESCE(uce.carrier_type, matched_people.carrier_type),
  sources = CASE
    WHEN uce.sources = '[]'::jsonb THEN matched_people.sources
    ELSE uce.sources
  END,
  confidence = COALESCE(uce.confidence, matched_people.confidence),
  retrieved_at = COALESCE(uce.retrieved_at, matched_people.retrieved_at),
  verification_grade = COALESCE(uce.verification_grade, matched_people.verification_grade),
  provider_agreement = COALESCE(uce.provider_agreement, matched_people.provider_agreement),
  has_direct_contact = uce.has_direct_contact
    OR matched_people.phone IS NOT NULL
    OR matched_people.email IS NOT NULL,
  unlocked_at = CASE
    WHEN uce.unlocked_at IS NULL
      AND (matched_people.phone IS NOT NULL OR matched_people.email IS NOT NULL)
      THEN COALESCE(matched_people.retrieved_at, uce.created_at)
    ELSE uce.unlocked_at
  END,
  updated_at = now()
FROM matched_people
WHERE uce.id = matched_people.id;

WITH direct_api_calls AS (
  SELECT
    user_id,
    restaurant_id,
    person_name,
    MIN(created_at) AS first_direct_contact_at
  FROM contact_enrichment_api_calls
  WHERE user_id IS NOT NULL
    AND restaurant_id IS NOT NULL
    AND person_name IS NOT NULL
    AND (phone_count > 0 OR email_count > 0)
  GROUP BY user_id, restaurant_id, person_name
)
UPDATE user_contact_enrichments uce
SET
  has_direct_contact = TRUE,
  unlocked_at = COALESCE(uce.unlocked_at, direct_api_calls.first_direct_contact_at, uce.created_at),
  updated_at = now()
FROM direct_api_calls
WHERE uce.user_id = direct_api_calls.user_id
  AND uce.restaurant_id = direct_api_calls.restaurant_id
  AND uce.person_name = direct_api_calls.person_name;

CREATE OR REPLACE FUNCTION get_monthly_enrichment_count(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COUNT(*)::INTEGER
  FROM user_contact_enrichments
  WHERE user_id = p_user_id
    AND has_direct_contact IS TRUE
    AND COALESCE(unlocked_at, created_at) >= date_trunc('month', now() AT TIME ZONE 'UTC');
$$;

UPDATE profiles p
SET monthly_enrichment_count = COALESCE(
  (
    SELECT COUNT(*)::INTEGER
    FROM user_contact_enrichments uce
    WHERE uce.user_id::text = p.user_id
      AND uce.has_direct_contact IS TRUE
      AND COALESCE(uce.unlocked_at, uce.created_at) >= date_trunc('month', now() AT TIME ZONE 'UTC')
  ),
  0
);
