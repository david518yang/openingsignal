"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Header from "@/components/landing/Header";
import { hasStoredSupabaseSession } from "@/lib/client-profile-cache";

export default function IndustryHeader() {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    if (!hasStoredSupabaseSession()) return;
    let cancelled = false;

    void import("@/lib/supabase-client").then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const supabase = getSupabaseClient();

      if (!supabase) return;
      void supabase.auth.getSession().then(({ data }) => {
        if (!cancelled) setSession(data.session);
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return <Header session={session} hasBanner={false} />;
}
