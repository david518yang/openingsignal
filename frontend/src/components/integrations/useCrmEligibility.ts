"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { fetchCrmStatus } from "@/lib/crm-api";

const CrmEligibility = createContext(false);
export const useCrmEligibility = () => useContext(CrmEligibility);
export const useSalesforceEligibility = useCrmEligibility;

export function CrmSessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [result, setResult] = useState<{ userId: string; eligible: boolean } | null>(
    null,
  );
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) setResult(null);
      setUserId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetchCrmStatus()
      .then((status) => {
        if (!cancelled)
          setResult({
            userId,
            eligible: status.featureEnabled && status.teamAvailable,
          });
      })
      .catch(() => {
        /* The lead-specific check still retries when a lead opens. */
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);
  const eligible = Boolean(userId && result?.userId === userId && result.eligible);
  return createElement(CrmEligibility.Provider, { value: eligible }, children);
}

export const SalesforceSessionProvider = CrmSessionProvider;
