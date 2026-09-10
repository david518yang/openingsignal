"use client";

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { salesforceRequest, type SalesforceStatus } from "@/lib/salesforce-api";

const SalesforceEligibility = createContext(false);
export const useSalesforceEligibility = () => useContext(SalesforceEligibility);

// Retained by the root layout across navigation; cleared when authentication changes.
// Only visibility is reused, never connection state or per-lead receipts.
export function SalesforceSessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [result, setResult] = useState<{ userId: string; eligible: boolean } | null>(null);
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) setResult(null);
      setUserId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void salesforceRequest<SalesforceStatus>("status").then(status => {
      if (!cancelled) setResult({ userId, eligible: status.featureEnabled && status.teamAvailable });
    }).catch(() => { /* The lead-specific check still retries when a lead opens. */ });
    return () => { cancelled = true; };
  }, [userId]);
  const eligible = Boolean(userId && result?.userId === userId && result.eligible);
  return createElement(SalesforceEligibility.Provider, { value: eligible }, children);
}
