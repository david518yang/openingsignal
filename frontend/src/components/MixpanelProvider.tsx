"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState } from "react";
import { readSharedProfile } from "@/lib/shared-profile-read";
import { usePathname, useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import {
  applyGa4Campaign,
  attachOutboundLinkTracking,
  setAnalyticsAuthToken,
} from "@/lib/analytics";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  extractAttributionFromSearch,
  isNewsletterLanding,
  isOrganicGoogleLanding,
  aiAssistantSource,
  isPaidGoogleLanding,
} from "@/lib/analytics-core";
import {
  initMixpanel,
  captureSource,
  identifyUser,
  resetMixpanelIdentity,
  stopInternalTracking,
  trackEvent,
} from "@/lib/mixpanel";
import { isInternalUser } from "@/lib/internal-users";

export default function MixpanelProvider() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPageRef = useRef<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    initMixpanel();
    attachOutboundLinkTracking(trackEvent);
    captureSource();
  }, []);

  const landingTracked = useRef(false);
  useEffect(() => {
    if (isAuthenticated === null || landingTracked.current) return;
    landingTracked.current = true;
    const attribution = extractAttributionFromSearch(window.location.search);
    applyGa4Campaign(attribution);
    const params = new URLSearchParams(window.location.search);
    const restaurantId = params.get("id") || params.get("restaurantId");

    const landingProps: Record<string, unknown> = {
      ...attribution,
      page_path: window.location.pathname,
      page_url: window.location.href,
    };

    if (document.referrer) {
      landingProps.referrer = document.referrer;
    }

    if (restaurantId) {
      landingProps.restaurant_id = restaurantId;
    }

    trackEvent("Session Started", {
      ...attribution,
      page: window.location.pathname,
      referrer: document.referrer,
    });

    if (isPaidGoogleLanding(landingProps)) {
      trackEvent("Google Ads Landing Opened", landingProps);
    } else if (isOrganicGoogleLanding(landingProps)) {
      trackEvent("Organic Search Landing Opened", landingProps);
    }

    const aiAssistant = aiAssistantSource(landingProps);

    if (aiAssistant) {
      trackEvent("AI Assistant Landing Opened", { ...landingProps, ai_assistant: aiAssistant });
    }

    if (isNewsletterLanding(landingProps)) {
      trackEvent("Newsletter App Link Opened", landingProps);
    }

    if (window.location.pathname.startsWith("/restaurantmap") && restaurantId) {
      trackEvent("Restaurant Deep Link Opened", landingProps);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const supabase = getSupabaseClient();

    if (!supabase) {
      setIsAuthenticated(false);
      setAnalyticsAuthToken(null);
      resetMixpanelIdentity();
      Sentry.setUser(null);

      return;
    }

    let isMounted = true;
    let latestIdentity: string | null = null;

    const syncIdentity = (session: Session | null) => {
      if (!isMounted) return;

      if (!session?.user) {
        latestIdentity = null;
        setIsAuthenticated(false);
        setAnalyticsAuthToken(null);
        resetMixpanelIdentity();
        Sentry.setUser(null);

        return;
      }

      latestIdentity = session.user.id;
      setAnalyticsAuthToken(session.access_token, session.user.id);

      if (isInternalUser(session.user.id)) {
        // Staff (e.g. Matt previewing newsletter links): no profile, events, or replays.
        stopInternalTracking();
        Sentry.getReplay()?.stop();
        Sentry.setUser(null);
        setIsAuthenticated(true);

        return;
      }

      identifyUser(session.user.id, session.user.email ? { $email: session.user.email } : undefined);
      // Shared with the paid-status hook and the CRM check (one read per page start).
      void readSharedProfile(supabase, session.user.id)
        .then(({ data }) => {
          if (!isMounted || latestIdentity !== session.user.id) return;

          if (isInternalUser(session.user.id, data?.tier)) {
            stopInternalTracking();
            Sentry.getReplay()?.stop();
          } else if (data) identifyUser(session.user.id, { tier: data.tier, subscription_status: data.subscription_status });
          setIsAuthenticated(true);
        }, () => { if (isMounted && latestIdentity === session.user.id) setIsAuthenticated(true); });
      Sentry.setUser({
        id: session.user.id,
        email: session.user.email ?? undefined,
      });
    };

    let authEventReceived = false;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!authEventReceived) syncIdentity(session);
    }).catch(() => { if (!authEventReceived) syncIdentity(null); });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      authEventReceived = true;
      syncIdentity(session);
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!pathname || isAuthenticated === null) return;

    const queryParams = new URLSearchParams(searchParams?.toString() ?? "");
    const queryKeys = Array.from(new Set(queryParams.keys())).sort();
    const leadId = queryParams.get("id") || queryParams.get("restaurantId") || "";
    const pageKey = `${pathname}:${leadId}`;

    if (lastTrackedPageRef.current === pageKey) return;
    lastTrackedPageRef.current = pageKey;

    const props: Record<string, unknown> = {
      page_path: pathname,
      page_url: window.location.href,
      page_title: document.title,
    };

    if (queryKeys.length > 0) {
      props.page_query_keys = queryKeys;
    }

    if (document.referrer) {
      props.referrer = document.referrer;
    }

    if (isAuthenticated !== null) {
      props.is_authenticated = isAuthenticated;
    }

    const restaurantId = queryParams.get("id") || queryParams.get("restaurantId");

    if (restaurantId) {
      props.restaurant_id = restaurantId;
    }

    trackEvent("Page Viewed", props);
  }, [pathname, searchParams, isAuthenticated]);

  return null;
}
