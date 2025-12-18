"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function AuthCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const run = async () => {
      // With PKCE + detectSessionInUrl, supabase-js will exchange automatically.
      // This page just waits for the session and then redirects.
      const errorDescription = searchParams.get("error_description");
      const error = searchParams.get("error");
      if (error || errorDescription) {
        console.error("OAuth error:", { error, errorDescription });
        router.replace("/sign-in");
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        // If Supabase isn't configured client-side, we can't complete OAuth exchange.
        router.replace("/sign-in");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes")
          .eq("user_id", session.user.id)
          .single();

        if (profile?.tier) {
          // Check if zipcodes are set
          if (!profile.zipcodes || profile.zipcodes.length === 0) {
             router.replace("/territory/onboarding");
          } else {
             router.replace("/restaurantmap");
          }
        } else {
          router.replace("/paywall");
        }
        return;
      }

      // If session isn't ready yet, give it a moment and retry once.
      setTimeout(async () => {
        const {
          data: { session: session2 },
        } = await supabase.auth.getSession();

        if (session2) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("tier, zipcodes")
            .eq("user_id", session2.user.id)
            .single();

          if (profile?.tier) {
            // Check if zipcodes are set
            if (!profile.zipcodes || profile.zipcodes.length === 0) {
              router.replace("/territory/onboarding");
            } else {
              router.replace("/restaurantmap");
            }
          } else {
            router.replace("/paywall");
          }
        } else {
          router.replace("/sign-in");
        }
      }, 750);
    };

    run();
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
