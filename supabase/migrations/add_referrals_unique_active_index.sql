-- Prevent duplicate active referrals for the same referrer + email combination.
-- This guards against race conditions where two simultaneous POST requests
-- both pass the JS-level duplicate check.
CREATE UNIQUE INDEX IF NOT EXISTS idx_referrals_unique_active_referral
ON referrals (referrer_user_id, referred_email)
WHERE status IN ('pending', 'completed', 'rewarded');
