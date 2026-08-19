"use client";

import { Suspense, useLayoutEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  buildCheckoutQuery,
  getPostAuthRedirectResult,
  onboardingSurveyHref,
  type OnboardingProfileSnapshot,
} from "@/lib/onboarding-routing";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import {
  captureSignUpUnlockFromWindow,
  type SignUpUnlockReason,
} from "@/lib/signup-access";

function SignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const teamCode = searchParams.get("team");
  const [isChecking, setIsChecking] = useState(true);
  const [unlockReason, setUnlockReason] = useState<SignUpUnlockReason | null | undefined>(
    undefined
  );

  // Capture unlock before MixpanelProvider's useEffect strips `ref` from the URL.
  useLayoutEffect(() => {
    setUnlockReason(captureSignUpUnlockFromWindow());
  }, []);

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
        body: JSON.stringify({ teamId: teamCode }),
      });

      return response.ok;
    } catch (err) {
      console.error("Error joining team:", err);
      return false;
    }
  };

  const checkoutQuery = buildCheckoutQuery({
    intent: searchParams.get("intent"),
    plan: searchParams.get("plan"),
    billingCycle: searchParams.get("billingCycle"),
    seats: searchParams.get("seats"),
  });

  // Function to determine redirect after sign-up
  const handlePostSignupRedirect = async (profile: OnboardingProfileSnapshot | null) => {
    const { destination } = getPostAuthRedirectResult(profile);
    router.replace(
      destination === "/onboarding/survey"
        ? onboardingSurveyHref(checkoutQuery)
        : destination
    );
  };

  useEffect(() => {
    if (unlockReason === undefined) return;

    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        if (!unlockReason) {
          router.replace("/sign-in");
          return;
        }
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
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at")
          .eq("user_id", session.user.id)
          .maybeSingle();

        await handlePostSignupRedirect(profile);
        // Don't set isChecking to false - keep showing loading while redirecting
      } else if (!unlockReason) {
        // Self-serve signup is closed. Unlock via:
        // - ?team= (team invite)
        // - ?utm_source=demo (Matt's post-demo share link)
        // - ?ref= (referral token emailed after outreach)
        // Everyone else books a demo from the landing page or signs in.
        // Stripe payment links still create accounts on /checkout/activate.
        router.replace("/sign-in");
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
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        setIsChecking(true);

        // If there's a team code, try to join the team
        if (teamCode) {
          await attemptJoinTeam(session.access_token);
        }

        // Refresh profile data
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at")
          .eq("user_id", session.user.id)
          .maybeSingle();

        await handlePostSignupRedirect(profile);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [checkoutQuery, router, teamCode, unlockReason]);

  if (isChecking || unlockReason === undefined) {
    return <AuthLoading />;
  }

  return (
    <AuthShell>
      <SignUpForm />
    </AuthShell>
  );
}

export default function SignUpPage() {
  return (
    <Suspense
      fallback={
        <AuthLoading />
      }
    >
      <SignUpContent />
    </Suspense>
  );
}
