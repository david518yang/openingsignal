-- Referral program hardening.
--
-- Adds the columns the referral flow needs to (a) bind a referral to a real
-- account instead of a free-text email string, (b) expire stale tokens, and
-- (c) record how each reward was granted so rewards can be capped and audited.

alter table public.referrals
  add column if not exists referred_user_id uuid references auth.users(id),
  add column if not exists expires_at timestamptz,
  add column if not exists rewarded_at timestamptz,
  add column if not exists reward_coupon_id text,
  add column if not exists revoked_reason text;

-- 'expired'  — token aged out before it was redeemed
-- 'revoked'  — redeemed but disqualified after the fact (refund, fraud review)
alter table public.referrals drop constraint if exists referrals_status_check;
alter table public.referrals add constraint referrals_status_check
  check (status = any (array['pending', 'completed', 'rewarded', 'expired', 'revoked']));

-- A given account may only ever be the referred party once, across all referrers.
create unique index if not exists idx_referrals_unique_referred_user
  on public.referrals (referred_user_id)
  where referred_user_id is not null
    and status = any (array['pending', 'completed', 'rewarded']);

create index if not exists idx_referrals_referrer_rewarded_at
  on public.referrals (referrer_user_id, rewarded_at)
  where rewarded_at is not null;

-- Existing pending invites were created without an expiry. Give them the
-- standard 30-day window measured from when they were sent.
update public.referrals
set expires_at = created_at + interval '30 days'
where expires_at is null;
