"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { isCrmCandidate } from "@/lib/crm-access";
import { getSupabaseClient } from "@/lib/supabase-client";
import { fetchCrmStatus } from "@/lib/crm-api";
import { readSharedProfile } from "@/lib/shared-profile-read";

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
    const client = getSupabaseClient();

    if (!client) return;
    let cancelled = false;
    // Shared with the paid-status hook and Mixpanel (one read per page start).
    void readSharedProfile(client, userId)
      .then(async ({ data, error }) => {
        if (cancelled) return;

        if (error || !isCrmCandidate(data)) {
          setResult({ userId, eligible: false });

          return;
        }

        try {
          const status = await fetchCrmStatus();

          if (!cancelled)
            setResult({
              userId,
              eligible: status.featureEnabled && status.teamAvailable,
            });
        } catch {
          if (!cancelled) setResult({ userId, eligible: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);
  const eligible = Boolean(userId && result?.userId === userId && result.eligible);

  return createElement(CrmEligibility.Provider, { value: eligible }, children);
}

export const SalesforceSessionProvider = CrmSessionProvider;
