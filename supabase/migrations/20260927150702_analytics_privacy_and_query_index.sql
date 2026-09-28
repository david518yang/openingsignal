-- Engagement includes customer identities. Only trusted server clients may read it.
ALTER VIEW public.openingsignal_admin_engagement SET (security_invoker = true);
ALTER VIEW public.openingsignal_admin_engagement_users SET (security_invoker = true);
REVOKE ALL ON public.openingsignal_admin_engagement,
  public.openingsignal_admin_engagement_users,
  public.user_engagement_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.openingsignal_admin_engagement,
  public.openingsignal_admin_engagement_users TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.user_engagement_events TO service_role;

-- Supports the admin panel's bounded date window and stable keyset pagination.
CREATE INDEX IF NOT EXISTS idx_user_engagement_events_time_id
  ON public.user_engagement_events (event_time, id);
