"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Header from "@/components/landing/Header";
import { LeadBrowser } from "@/components/newsletter/LeadBrowser";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function NewsletterEditPage() {
  const { userTier, isLoaded } = usePaidStatus();
  const [session, setSession] = useState<Session | null>(null);
  const isAdmin = (userTier ?? "").trim().toLowerCase() === "admin";

  useEffect(() => {
    const load = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const {
        data: { session: nextSession },
      } = await supabase.auth.getSession();
      setSession(nextSession);
    };
    void load();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-5 pb-16 pt-20 md:px-8">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight">
            Newsletter picker
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Sort territory leads by score, added-to-database, pipeline activity,
            or latest official license / permit. Score stays the default so
            undated pre-opens are not buried.
          </p>

          {!isLoaded ? (
            <p className="mt-8 text-sm text-muted-foreground">
              Checking admin access…
            </p>
          ) : !session ? (
            <p className="mt-8 text-sm text-muted-foreground">
              <a href="/sign-in" className="underline underline-offset-2">
                Sign in
              </a>{" "}
              as an admin.
            </p>
          ) : !isAdmin ? (
            <p className="mt-8 text-sm text-muted-foreground">
              Admin only. This picker is for newsletter drafting.
            </p>
          ) : (
            <div className="mt-8">
              <LeadBrowser accessToken={session.access_token} />
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
