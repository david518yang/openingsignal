"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import {
  applyGa4Campaign,
  attachOutboundLinkTracking,
  setAnalyticsAuthToken,
} from "@/lib/analytics";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  isNewsletterLanding,
  isOrganicGoogleLanding,
  isPaidGoogleLanding,
} from "@/lib/analytics-core";
import {
  initMixpanel,
  captureSource,
  getAttributionProperties,
  identifyUser,
  resetMixpanelIdentity,
  trackEvent,
} from "@/lib/mixpanel";

export default function MixpanelProvider() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPageRef = useRef<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    initMixpanel();
    attachOutboundLinkTracking(trackEvent);
    const attribution = captureSource();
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

    if (isNewsletterLanding(landingProps)) {
      trackEvent("Newsletter App Link Opened", landingProps);
    }

    if (window.location.pathname.startsWith("/restaurantmap") && restaurantId) {
      trackEvent("Restaurant Deep Link Opened", landingProps);
    }
  }, []);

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

    const syncIdentity = (session: Session | null) => {
      if (!isMounted) return;

      if (!session?.user) {
        setIsAuthenticated(false);
        setAnalyticsAuthToken(null);
        resetMixpanelIdentity();
        Sentry.setUser(null);
        return;
      }

      setIsAuthenticated(true);
      setAnalyticsAuthToken(session.access_token);
      identifyUser(session.user.id, session.user.email ? { $email: session.user.email } : undefined);
      Sentry.setUser({
        id: session.user.id,
        email: session.user.email ?? undefined,
      });
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      syncIdentity(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncIdentity(session);
    });

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!pathname) return;

    const queryParams = new URLSearchParams(searchParams?.toString() ?? "");
    const queryKeys = Array.from(new Set(queryParams.keys())).sort();
    const queryKeySig = queryKeys.join(",");
    const pageKey = queryKeySig ? `${pathname}?${queryKeySig}` : pathname;
    if (lastTrackedPageRef.current === pageKey) return;
    lastTrackedPageRef.current = pageKey;

    const props: Record<string, unknown> = {
      ...getAttributionProperties(),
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
