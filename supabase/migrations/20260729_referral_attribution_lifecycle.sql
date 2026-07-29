-- Referral program: attribution-based lifecycle with referrer-only reward.
-- Status progression: sent → opened → account_created → free_trial → active_subscription

-- Ensure base table exists (older environments may already have it).
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL,
  referred_email text NOT NULL,
  referral_token text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'sent',
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  referred_stripe_customer_id text,
  referred_subscription_id text
);

ALTER TABLE referrals
  ADD COLUMN IF NOT EXISTS referred_user_id uuid,
  ADD COLUMN IF NOT EXISTS opened_at timestamptz,
  ADD COLUMN IF NOT EXISTS account_created_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS referrer_rewarded_at timestamptz,
  ADD COLUMN IF NOT EXISTS referrer_stripe_subscription_id text;

-- Migrate legacy statuses into the new lifecycle.
UPDATE referrals
SET status = CASE status
  WHEN 'pending' THEN 'sent'
  WHEN 'completed' THEN 'free_trial'
  WHEN 'rewarded' THEN 'active_subscription'
  ELSE status
END
WHERE status IN ('pending', 'completed', 'rewarded');

UPDATE referrals
SET referrer_rewarded_at = COALESCE(referrer_rewarded_at, completed_at, now())
WHERE status = 'active_subscription'
  AND referrer_rewarded_at IS NULL;

UPDATE referrals
SET trial_started_at = COALESCE(trial_started_at, completed_at)
WHERE status IN ('free_trial', 'active_subscription')
  AND trial_started_at IS NULL
  AND completed_at IS NOT NULL;

-- Replace unique index to cover the new active statuses.
DROP INDEX IF EXISTS idx_referrals_unique_active_referral;

CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_unique_active_referral
ON referrals (referrer_user_id, referred_email)
WHERE status IN (
  'sent',
  'opened',
  'account_created',
  'free_trial',
  'active_subscription',
  -- legacy values kept briefly for rolling deploys
  'pending',
  'completed',
  'rewarded'
);

CREATE INDEX IF NOT EXISTS idx_referrals_referred_user_id
ON referrals (referred_user_id)
WHERE referred_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_referrals_referred_stripe_customer_id
ON referrals (referred_stripe_customer_id)
WHERE referred_stripe_customer_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_referrals_token
ON referrals (referral_token);

-- Keep status check in sync with the new lifecycle (also applied by
-- 20260729_fix_referrals_status_check.sql for already-migrated DBs).
ALTER TABLE referrals DROP CONSTRAINT IF EXISTS referrals_status_check;

ALTER TABLE referrals
  ADD CONSTRAINT referrals_status_check
  CHECK (
    status IN (
      'sent',
      'opened',
      'account_created',
      'free_trial',
      'active_subscription',
      'pending',
      'completed',
      'rewarded'
    )
  );
