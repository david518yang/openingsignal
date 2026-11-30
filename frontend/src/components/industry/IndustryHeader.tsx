"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Header from "@/components/landing/Header";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function IndustryHeader() {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();

    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
  }, []);

  return <Header session={session} hasBanner={false} />;
}
