"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { isCrmCandidate } from "@/lib/crm-access";
import {
  getSharedClientProfile,
  hasStoredSupabaseSession,
} from "@/lib/client-profile-cache";

const CrmEligibility = createContext(false);
export const useCrmEligibility = () => useContext(CrmEligibility);
export const useSalesforceEligibility = useCrmEligibility;

function routeUsesCrm(pathname: string | null): boolean {
  if (!pathname) return false;

  return (
    pathname.startsWith("/restaurantmap") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/detail-panel-preview")
  );
}

export function CrmSessionProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [userId, setUserId] = useState<string | null>(null);

  const [result, setResult] = useState<{ userId: string; eligible: boolean } | null>(
    null,
  );

  const activeRoute = routeUsesCrm(pathname);

  useEffect(() => {
    if (!activeRoute && !hasStoredSupabaseSession()) return;

    if (!activeRoute) return;

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    void import("@/lib/supabase-client").then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const client = getSupabaseClient();

      if (!client) return;

      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((_event, session) => {
        if (cancelled) return;

        if (!session) setResult(null);
        setUserId(session?.user.id ?? null);
      });

      unsubscribe = () => subscription.unsubscribe();
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [activeRoute]);

  useEffect(() => {
    if (!activeRoute || !userId) return;

    // Already resolved for this user in this session
    if (result?.userId === userId) return;

    let cancelled = false;

    void Promise.all([
      import("@/lib/supabase-client"),
      import("@/lib/crm-api"),
    ]).then(async ([{ getSupabaseClient }, { fetchCrmStatus }]) => {
      if (cancelled) return;
      const client = getSupabaseClient();

      if (!client) return;

      try {
        const data = await getSharedClientProfile(client, userId);

        if (cancelled) return;

        if (!isCrmCandidate(data)) {
          setResult({ userId, eligible: false });

          return;
        }

        const status = await fetchCrmStatus();

        if (!cancelled) {
          setResult({
            userId,
            eligible: status.featureEnabled && status.teamAvailable,
          });
        }
      } catch {
        if (!cancelled) setResult({ userId, eligible: false });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeRoute, userId, result?.userId]);

  const eligible = Boolean(userId && result?.userId === userId && result.eligible);

  return createElement(CrmEligibility.Provider, { value: eligible }, children);
}

export const SalesforceSessionProvider = CrmSessionProvider;
