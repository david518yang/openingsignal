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
      // FIRST: Ensure profile exists (create if needed) - DO NOT set tier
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
        .select("tier, zipcodes, industry")
        .eq("user_id", session.user.id)
        .maybeSingle();

      // Check if user has a paid tier (pro, team, or trial)
      const hasPaidTier = profile?.tier === "pro" || profile?.tier === "team" || profile?.tier === "trial";

      if (hasPaidTier) {
        // Check onboarding progress
        if (!profile.industry) {
          router.replace("/onboarding/survey");
        } else if (!profile.zipcodes || profile.zipcodes.length === 0) {
          router.replace("/onboarding/territory");
        } else {
          router.replace("/restaurantmap");
        }
      } else {
        // Free or no tier - need to upgrade via Stripe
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

      // Check for authorization code (email confirmation or OAuth)
      const code = url.searchParams.get("code");
      if (code) {
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          console.error("Code exchange failed:", exchangeError);
          router.replace("/sign-in");
          return;
        }
        if (data.session) {
          await handleSessionRedirect(data.session);
          return;
        }
      }

      // Fallback: check if session already exists
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await handleSessionRedirect(session);
        return;
      }

      // No code and no session - redirect to sign-in
      router.replace("/sign-in");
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
