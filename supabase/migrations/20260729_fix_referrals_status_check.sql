-- Allow the new referral lifecycle statuses.
-- Production was rejecting inserts with status='sent' via referrals_status_check
-- (still constrained to legacy pending/completed/rewarded).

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
      -- legacy values kept for rolling compatibility
      'pending',
      'completed',
      'rewarded'
    )
  );
