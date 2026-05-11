"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  initMixpanel,
  captureAttribution,
  identifyUser,
  resetMixpanelIdentity,
  trackEvent,
} from "@/lib/mixpanel";

const SENSITIVE_URL_PARAMS = [
  "code",
  "error",
  "error_description",
  "access_token",
  "refresh_token",
  "token_hash",
  "session_id",
  "gclid",
  "gbraid",
  "wbraid",
  "dclid",
  "gad_source",
] as const;
const GOOGLE_ADS_CLICK_ID_KEYS = ["gclid", "gbraid", "wbraid", "dclid"] as const;
const PAID_SEARCH_MEDIUMS = new Set([
  "cpc",
  "ppc",
  "paid",
  "paid_search",
  "sem",
]);

function safeCurrentPageUrl() {
  const url = new URL(window.location.href);
  for (const key of SENSITIVE_URL_PARAMS) {
    url.searchParams.delete(key);
  }
  return url.toString();
}

export default function MixpanelProvider() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedPageRef = useRef<string | null>(null);
  const lastTrackedGoogleAdsLandingRef = useRef<string | null>(null);
  const lastTrackedOrganicSearchLandingRef = useRef<string | null>(null);
  const lastTrackedNewsletterOpenRef = useRef<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    initMixpanel();
    const attribution = captureAttribution();
    trackEvent("Session Started", {
      page: window.location.pathname,
      referrer: document.referrer,
      ...(attribution?.eventProps ?? {}),
    });
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setIsAuthenticated(false);
      resetMixpanelIdentity();
      Sentry.setUser(null);
      return;
    }

    let isMounted = true;

    const syncIdentity = (session: Session | null) => {
      if (!isMounted) return;

      if (!session?.user) {
        setIsAuthenticated(false);
        resetMixpanelIdentity();
        Sentry.setUser(null);
        return;
      }

      setIsAuthenticated(true);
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
    const attribution = captureAttribution();
    const queryKeys = Array.from(new Set(queryParams.keys())).sort();
    const queryKeySig = queryKeys.join(",");
    const pageKey = queryKeySig ? `${pathname}?${queryKeySig}` : pathname;
    if (lastTrackedPageRef.current === pageKey) return;
    lastTrackedPageRef.current = pageKey;

    const props: Record<string, unknown> = {
      page_path: pathname,
      page_url: safeCurrentPageUrl(),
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
    Object.assign(props, attribution?.eventProps ?? {});

    trackEvent("Page Viewed", props);
  }, [pathname, searchParams, isAuthenticated]);

  useEffect(() => {
    if (!pathname || isAuthenticated === null) return;

    const attribution = captureAttribution();
    if (!attribution?.hasCurrentAttribution) return;

    const current = attribution.current;
    const trafficSource = (
      current.utm_source ||
      current.traffic_source ||
      ""
    ).toLowerCase();
    const trafficMedium = (
      current.utm_medium ||
      current.traffic_medium ||
      ""
    ).toLowerCase();
    const clickIdType =
      current.google_ads_click_id_type ||
      GOOGLE_ADS_CLICK_ID_KEYS.find((key) => Boolean(current[key]));
    const isGoogleAdsLanding =
      Boolean(clickIdType) ||
      (trafficSource === "google" && PAID_SEARCH_MEDIUMS.has(trafficMedium));
    const isOrganicSearchLanding =
      current.traffic_channel === "organic_search" &&
      current.search_engine === "google";

    if (isGoogleAdsLanding) {
      const eventKey = [
        pathname,
        current.utm_campaign || "",
        clickIdType || "",
      ].join("|");
      if (lastTrackedGoogleAdsLandingRef.current !== eventKey) {
        lastTrackedGoogleAdsLandingRef.current = eventKey;
        trackEvent("Google Ads Landing Opened", {
          page_path: pathname,
          page_url: safeCurrentPageUrl(),
          is_authenticated: isAuthenticated,
          traffic_channel: "paid_search",
          google_ads_click_id_type: clickIdType || undefined,
          ...(attribution.eventProps ?? {}),
        });
      }
    }

    if (isOrganicSearchLanding) {
      const eventKey = [
        pathname,
        current.search_engine || "",
        current.referring_domain || "",
      ].join("|");
      if (lastTrackedOrganicSearchLandingRef.current !== eventKey) {
        lastTrackedOrganicSearchLandingRef.current = eventKey;
        trackEvent("Organic Search Landing Opened", {
          page_path: pathname,
          page_url: safeCurrentPageUrl(),
          is_authenticated: isAuthenticated,
          traffic_channel: "organic_search",
          search_engine: current.search_engine,
          referring_domain: current.referring_domain,
          ...(attribution.eventProps ?? {}),
        });
      }
    }
  }, [pathname, searchParams, isAuthenticated]);

  useEffect(() => {
    if (pathname !== "/restaurantmap" || isAuthenticated === null) return;

    const queryParams = new URLSearchParams(searchParams?.toString() ?? "");
    const restaurantId = queryParams.get("id")?.trim();
    if (!restaurantId) return;

    const attribution = captureAttribution();
    const utmSource = (queryParams.get("utm_source") || "").toLowerCase();
    const utmMedium = (queryParams.get("utm_medium") || "").toLowerCase();
    const utmCampaign = queryParams.get("utm_campaign") || "";

    if (utmSource !== "newsletter") return;

    const eventKey = [
      restaurantId,
      utmSource,
      utmMedium,
      utmCampaign,
      queryParams.get("utm_content") || attribution?.current.utm_content || "",
    ].join("|");
    if (lastTrackedNewsletterOpenRef.current === eventKey) return;
    lastTrackedNewsletterOpenRef.current = eventKey;

    trackEvent("Newsletter App Link Opened", {
      restaurant_id: restaurantId,
      destination: "restaurantmap",
      page_path: pathname,
      page_url: safeCurrentPageUrl(),
      referrer: document.referrer || undefined,
      is_authenticated: isAuthenticated,
      ...(attribution?.eventProps ?? {}),
    });
  }, [pathname, searchParams, isAuthenticated]);

  return null;
}
