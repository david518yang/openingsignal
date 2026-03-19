"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  initMixpanel,
  captureSource,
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
    captureSource();
    trackEvent("Session Started", {
      page: window.location.pathname,
      referrer: document.referrer,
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
    const queryKeys = Array.from(new Set(queryParams.keys())).sort();
    const queryKeySig = queryKeys.join(",");
    const pageKey = queryKeySig ? `${pathname}?${queryKeySig}` : pathname;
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

    trackEvent("Page Viewed", props);
  }, [pathname, searchParams, isAuthenticated]);

  return null;
}
