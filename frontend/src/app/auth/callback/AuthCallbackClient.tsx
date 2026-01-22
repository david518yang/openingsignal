"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import type { Session } from "@supabase/supabase-js";

export default function AuthCallbackClient() {
  const router = useRouter();
  const hasHandled = useRef(false);

  useEffect(() => {
    // Prevent double execution in React Strict Mode
    if (hasHandled.current) return;
    hasHandled.current = true;

    const supabase = getSupabaseClient();
    if (!supabase) {
      router.replace("/sign-in");
      return;
    }

    const handleSessionRedirect = async (session: Session) => {
      // FIRST: Ensure profile exists (create if needed)
      const { error: upsertError } = await supabase
        .from("profiles")
        .upsert(
          { user_id: session.user.id, email: session.user.email },
          { onConflict: "user_id" }
        );

      if (upsertError) {
        console.error("Failed to create profile:", upsertError);
      }

      // THEN: Query profile for routing
      const { data: profile } = await supabase
        .from("profiles")
        .select("tier, zipcodes")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (profile?.tier) {
        if (!profile.zipcodes || profile.zipcodes.length === 0) {
          router.replace("/territory/onboarding");
        } else {
          router.replace("/restaurantmap");
        }
      } else {
        router.replace("/pricing");
      }
    };

    const handleCallback = async () => {
      const url = new URL(window.location.href);
      const error = url.searchParams.get("error");
      const errorDescription = url.searchParams.get("error_description");

      if (error || errorDescription) {
        console.error("OAuth error:", { error, errorDescription });
        router.replace("/sign-in");
        return;
      }

      // Let Supabase's detectSessionInUrl handle the PKCE exchange automatically
      // Just listen for auth state changes
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        async (event, session) => {
          if (event === "SIGNED_IN" && session) {
            subscription.unsubscribe();
            await handleSessionRedirect(session);
          }
        }
      );

      // Also check if session already exists (user already logged in)
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        subscription.unsubscribe();
        await handleSessionRedirect(session);
        return;
      }

      // Timeout fallback - if no session after 10 seconds, redirect to sign-in
      setTimeout(() => {
        subscription.unsubscribe();
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (session) {
            handleSessionRedirect(session);
          } else {
            router.replace("/sign-in");
          }
        });
      }, 10000);
    };

    handleCallback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="text-center space-y-2">
        <p className="text-lg font-semibold">Signing you in…</p>
        <p className="text-sm text-muted-foreground">
          Completing OAuth redirect.
        </p>
      </div>
    </div>
  );
}
