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
import { AuthLoading, AuthShell } from "@/components/auth-shell";

function SignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const teamCode = searchParams.get("team");
  const refToken = searchParams.get("ref");
  const [isChecking, setIsChecking] = useState(true);
  const [referrerEmail, setReferrerEmail] = useState<string | null>(null);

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
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at")
          .eq("user_id", session.user.id)
          .single();

        await handlePostSignupRedirect(profile);
        // Don't set isChecking to false - keep showing loading while redirecting
      } else if (!teamCode) {
        // Self-serve signup is closed. Accounts are created on sales-led
        // flows only: team invites (?team=) render this page, and Stripe
        // payment links create accounts on /checkout/activate. Everyone else
        // books a demo from the landing page or signs in.
        router.replace("/sign-in");
      } else {
        setIsChecking(false);
      }
    };

    checkSession();

    // Validate referral token and show referrer attribution only
    if (refToken && /^[0-9a-f]{16}$/.test(refToken)) {
      fetch(`/api/referrals/validate?token=${refToken}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.valid && typeof data.referrer_email === "string") {
            setReferrerEmail(data.referrer_email);
          } else if (data.valid) {
            setReferrerEmail("a colleague");
          }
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
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at")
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
    return <AuthLoading />;
  }

  return (
    <AuthShell>
      {referrerEmail && (
        <div className="mb-4 rounded-surface border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-700">
          Referred by {referrerEmail}
        </div>
      )}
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
