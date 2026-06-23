"use client";

import { Suspense } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  getPostAuthRedirectResult,
  type OnboardingProfileSnapshot,
} from "@/lib/onboarding-routing";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";

function SignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const teamCode = searchParams.get("team");
  const refToken = searchParams.get("ref");
  const [isChecking, setIsChecking] = useState(true);
  const [hasValidReferral, setHasValidReferral] = useState(false);

  // Function to attempt to join team
  const attemptJoinTeam = async (accessToken: string) => {
    if (!teamCode) return false;

    try {
      const response = await fetch("/api/teams/join", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ inviteCode: teamCode }),
      });

      if (response.ok) {
        return true;
      } else {
        const data = await response.json();
        return false;
      }
    } catch (err) {
      console.error("Error joining team:", err);
      return false;
    }
  };

  // Function to determine redirect after sign-up
  const handlePostSignupRedirect = async (profile: OnboardingProfileSnapshot | null) => {
    const { destination } = getPostAuthRedirectResult(profile);
    router.replace(destination);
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
        // If there's a team code, try to join the team first
        if (teamCode) {
          await attemptJoinTeam(session.access_token);
        }

        // Refresh profile data after potential team join
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at")
          .eq("user_id", session.user.id)
          .single();

        await handlePostSignupRedirect(profile);
        // Don't set isChecking to false - keep showing loading while redirecting
      } else {
        setIsChecking(false);
      }
    };

    checkSession();

    // Validate referral token
    if (refToken && /^[0-9a-f]{16}$/.test(refToken)) {
      fetch(`/api/referrals/validate?token=${refToken}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.valid) setHasValidReferral(true);
        })
        .catch(() => {});
    }

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session) {
        setIsChecking(true);

        // If there's a team code, try to join the team
        if (teamCode) {
          await attemptJoinTeam(session.access_token);
        }

        // Refresh profile data
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at")
          .eq("user_id", session.user.id)
          .single();

        await handlePostSignupRedirect(profile);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [router, teamCode]);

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
        {hasValidReferral && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-medium text-emerald-700">
            You&apos;ve been referred! Get 50% off your first month.
          </div>
        )}
        <SignUpForm />
      </div>
    </div>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
          <div className="text-center space-y-2">
            <p className="text-lg font-semibold">Loading...</p>
          </div>
        </div>
      }
    >
      <SignUpContent />
    </Suspense>
  );
}
