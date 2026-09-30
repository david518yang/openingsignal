-- Ops-assigned contact-enrichment tier that overrides the billing tier's
-- monthly cap (/api/pdl/enrich + usePaidStatus). Billing `tier` stays owned by
-- Stripe; this column is independent of it.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS enrichment_tier text;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_enrichment_tier_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_enrichment_tier_check
  CHECK (enrichment_tier IS NULL OR enrichment_tier IN ('unlimited'));

COMMENT ON COLUMN public.profiles.enrichment_tier IS
  'Ops-assigned contact-enrichment override. ''unlimited'' removes the monthly enrichment cap. Only service_role/postgres can change it.';

-- update_own_profile lets users write their own row, so pin this column for
-- client roles the same way protect_demo_completed pins demo_completed.
-- SECURITY INVOKER on purpose: current_user must be the caller's role.
CREATE OR REPLACE FUNCTION public.protect_enrichment_tier()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.enrichment_tier := NULL;
    ELSE
      NEW.enrichment_tier := OLD.enrichment_tier;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_enrichment_tier ON public.profiles;
CREATE TRIGGER protect_enrichment_tier
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_enrichment_tier();

-- Usage alert: when an unlimited-enrichment user passes 100 unlocks in a UTC
-- calendar month, queue one Telegram alert per target into the checkout
-- notification outbox (drained by scripts.agents.run_checkout_notifications).
-- dedupe_key makes it fire once per user per month.
CREATE OR REPLACE FUNCTION public.notify_enrichment_usage_threshold()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_threshold CONSTANT integer := 100;
  v_profile record;
  v_count integer;
  v_month text;
  v_message text;
  v_target text;
BEGIN
  SELECT email, full_name, company_name, tier, enrichment_tier
    INTO v_profile
    FROM profiles
   WHERE user_id = NEW.user_id::text
   LIMIT 1;

  IF NOT FOUND OR v_profile.enrichment_tier IS DISTINCT FROM 'unlimited' THEN
    RETURN NEW;
  END IF;

  v_count := get_monthly_enrichment_count(NEW.user_id);
  IF v_count <= v_threshold THEN
    RETURN NEW;
  END IF;

  v_month := to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM');
  v_message := concat_ws(E'\n',
    'OpeningSignal enrichment usage alert',
    format('%s has used %s contact enrichments in %s (over %s).',
      concat_ws(' ', v_profile.full_name, '<' || v_profile.email || '>'),
      v_count, v_month, v_threshold),
    'Company: ' || v_profile.company_name,
    format('Plan: %s + unlimited enrichment tier', coalesce(v_profile.tier, 'unknown')),
    'User: ' || NEW.user_id::text
  );

  FOREACH v_target IN ARRAY ARRAY['sos_pipeline_telegram', 'matt_openclaw_telegram'] LOOP
    INSERT INTO internal_notification_deliveries
      (topic, target, dedupe_key, user_id, message, payload)
    VALUES (
      'enrichment.usage_threshold',
      v_target,
      format('enrichment.usage_threshold:%s:%s:%s:%s', NEW.user_id, v_month, v_threshold, v_target),
      NEW.user_id::text,
      v_message,
      jsonb_build_object(
        'email', v_profile.email,
        'month', v_month,
        'count', v_count,
        'threshold', v_threshold,
        'notificationTarget', v_target
      )
    )
    ON CONFLICT (dedupe_key) DO NOTHING;
  END LOOP;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- An alert must never block a paid enrichment unlock.
  RAISE WARNING 'notify_enrichment_usage_threshold failed: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS notify_enrichment_usage_threshold ON public.user_contact_enrichments;
CREATE TRIGGER notify_enrichment_usage_threshold
  AFTER INSERT ON public.user_contact_enrichments
  FOR EACH ROW EXECUTE FUNCTION public.notify_enrichment_usage_threshold();
