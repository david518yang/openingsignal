"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { getPostAuthRedirectResult } from "@/lib/onboarding-routing";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/login-form";

export default function SignInPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const [isChecking, setIsChecking] = useState(true);

  // Resolve the post-auth destination, honouring ?next= for deep links
  const resolveDestination = (defaultDestination: string) => {
    // Only allow ?next= to override if the default destination is /restaurantmap
    // (i.e. the user is fully onboarded and paid). This prevents skipping
    // pricing/onboarding steps via a crafted URL.
    if (nextUrl && defaultDestination === "/restaurantmap") {
      return nextUrl;
    }
    return defaultDestination;
  };

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setIsChecking(false);
        return;
      }

        const {
          data: { session },
        } = await supabase.auth.getSession();
      if (session) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, team_id, zipcodes, industry, subscription_status, map_access_granted_at")
          .eq("user_id", session.user.id)
          .single();

        const { destination } = getPostAuthRedirectResult(profile);
        router.replace(resolveDestination(destination));
        // Don't set isChecking to false - keep showing loading while redirecting
      } else {
        setIsChecking(false);
      }
    };

    checkSession();

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session) {
        setIsChecking(true);
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, team_id, zipcodes, industry, subscription_status, map_access_granted_at")
          .eq("user_id", session.user.id)
          .single();

        const { destination } = getPostAuthRedirectResult(profile);
        router.replace(resolveDestination(destination));
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, nextUrl]);

  if (isChecking) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <LoginForm />
      </div>
    </div>
  );
}
