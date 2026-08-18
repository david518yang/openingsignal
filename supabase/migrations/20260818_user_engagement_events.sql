-- Product engagement events (lead views, outbound clicks, newsletter landings).
-- Written by /api/analytics/events with the service role. The admin map and
-- /admin/engagement read openingsignal_admin_engagement*.

CREATE TABLE IF NOT EXISTS public.user_engagement_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  event_name TEXT NOT NULL,
  event_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  user_id TEXT,
  anonymous_id TEXT,
  session_id TEXT,
  page_path TEXT,
  page_url TEXT,
  restaurant_id TEXT,
  restaurant_name TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  utm_term TEXT,
  referrer TEXT,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_user_engagement_events_created
  ON public.user_engagement_events (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_engagement_events_name_created
  ON public.user_engagement_events (event_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_engagement_events_user_created
  ON public.user_engagement_events (user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_engagement_events_restaurant_created
  ON public.user_engagement_events (restaurant_id, created_at DESC)
  WHERE restaurant_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_engagement_events_campaign_created
  ON public.user_engagement_events (utm_campaign, created_at DESC)
  WHERE utm_campaign IS NOT NULL;

ALTER TABLE public.user_engagement_events ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.user_engagement_events IS
'Customer product engagement (lead views, link clicks, newsletter UTMs). RLS has no public policies; API routes write with the service role. Admin reads via openingsignal_admin_engagement views.';

CREATE OR REPLACE VIEW public.openingsignal_admin_engagement AS
SELECT
  e.id,
  e.created_at,
  e.event_time,
  e.event_name,
  e.user_id,
  p.email AS user_email,
  p.tier AS user_tier,
  p.company_name,
  e.anonymous_id,
  e.page_path,
  e.page_url,
  e.restaurant_id,
  e.restaurant_name,
  e.utm_source,
  e.utm_medium,
  e.utm_campaign,
  e.utm_content,
  e.utm_term,
  e.referrer,
  e.properties
FROM public.user_engagement_events e
LEFT JOIN public.profiles p ON p.user_id = e.user_id;

COMMENT ON VIEW public.openingsignal_admin_engagement IS
'Admin map / engagement dashboard feed: one row per saved product analytics event, joined to profile email.';

CREATE OR REPLACE VIEW public.openingsignal_admin_engagement_users AS
SELECT
  e.user_id,
  p.email AS user_email,
  p.tier AS user_tier,
  p.company_name,
  COUNT(*) AS event_count,
  COUNT(*) FILTER (WHERE e.event_name = 'Lead Viewed') AS leads_viewed,
  COUNT(*) FILTER (WHERE e.event_name = 'Outbound Link Clicked') AS links_clicked,
  COUNT(*) FILTER (WHERE e.event_name = 'Newsletter App Link Opened') AS newsletter_clicks,
  COUNT(*) FILTER (WHERE e.event_name = 'Lead Saved') AS leads_saved,
  COUNT(*) FILTER (WHERE e.event_name = 'Contact Lookup Completed') AS contact_lookups,
  MAX(e.created_at) AS last_seen_at,
  MIN(e.created_at) AS first_seen_at
FROM public.user_engagement_events e
LEFT JOIN public.profiles p ON p.user_id = e.user_id
WHERE e.user_id IS NOT NULL
GROUP BY e.user_id, p.email, p.tier, p.company_name;

COMMENT ON VIEW public.openingsignal_admin_engagement_users IS
'Per-user engagement rollup for the admin panel.';
