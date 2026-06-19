CREATE TABLE IF NOT EXISTS public.marketing_lead_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_type TEXT NOT NULL,
  source TEXT,
  email TEXT,
  name TEXT,
  company_name TEXT,
  phone TEXT,
  page_path TEXT,
  user_id TEXT,
  plan TEXT,
  intent TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  hubspot_status TEXT,
  hubspot_contact_id TEXT,
  hubspot_error TEXT,
  notification_statuses TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  notified_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_marketing_lead_events_created
  ON public.marketing_lead_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketing_lead_events_email
  ON public.marketing_lead_events (lower(email))
  WHERE email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_marketing_lead_events_user
  ON public.marketing_lead_events (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_marketing_lead_events_type
  ON public.marketing_lead_events (event_type, created_at DESC);

ALTER TABLE public.marketing_lead_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.set_marketing_lead_events_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SET search_path = public;

DROP TRIGGER IF EXISTS trg_marketing_lead_events_updated_at
  ON public.marketing_lead_events;

CREATE TRIGGER trg_marketing_lead_events_updated_at
  BEFORE UPDATE ON public.marketing_lead_events
  FOR EACH ROW
  EXECUTE FUNCTION public.set_marketing_lead_events_updated_at();

COMMENT ON TABLE public.marketing_lead_events IS
'Internal marketing funnel events captured before checkout. RLS intentionally has no public policies; API routes write with service-role clients.';
