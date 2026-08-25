"use client";

import { Suspense, useLayoutEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  getPostAuthRedirectResult,
  type OnboardingProfileSnapshot,
} from "@/lib/onboarding-routing";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import {
  captureSignUpTokensFromWindow,
  rememberSignUpUnlock,
  type SignUpTokens,
  type SignUpUnlockReason,
} from "@/lib/signup-access";

async function verifySignUpAccess(
  tokens: SignUpTokens
): Promise<SignUpUnlockReason | null> {
  const params = new URLSearchParams();
  if (tokens.team) params.set("team", tokens.team);
  if (tokens.ref) params.set("ref", tokens.ref);
  if (tokens.demo) params.set("demo", tokens.demo);
  if (!params.toString()) return null;

  try {
    const response = await fetch(`/api/signup/access?${params.toString()}`);
    const data = await response.json().catch(() => ({}));
    if (
      data?.allowed === true &&
      (data.reason === "team" || data.reason === "referral" || data.reason === "demo")
    ) {
      return data.reason;
    }
  } catch (error) {
    console.error("Signup access check failed:", error);
  }
  return null;
}

function SignUpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const teamCode = searchParams.get("team");
  const [isChecking, setIsChecking] = useState(true);
  const [unlockReason, setUnlockReason] = useState<SignUpUnlockReason | null | undefined>(
    undefined
  );

  // Capture tokens before MixpanelProvider's useEffect strips `ref` from the URL.
  useLayoutEffect(() => {
    captureSignUpTokensFromWindow();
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

  // Function to determine redirect after sign-up
  const handlePostSignupRedirect = async (profile: OnboardingProfileSnapshot | null) => {
    const { destination } = getPostAuthRedirectResult(profile);
    router.replace(destination);
  };

  useEffect(() => {
    const checkSession = async () => {
      const tokens = captureSignUpTokensFromWindow();
      const reason = await verifySignUpAccess(tokens);
      if (reason) {
        rememberSignUpUnlock(reason);
      }
      setUnlockReason(reason);

      const supabase = getSupabaseClient();
      if (!supabase) {
        if (!reason) {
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
        if (teamCode) {
          await attemptJoinTeam(session.access_token);
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes, team_id, industry, subscription_status, map_access_granted_at, subscription_cancel_at")
          .eq("user_id", session.user.id)
          .single();

        await handlePostSignupRedirect(profile);
      } else if (!reason) {
        // Self-serve signup is closed. Unlock only after a server-verified
        // team UUID, referral token, or admin-issued demo token.
        // utm_source=demo is not an unlock.
        router.replace("/sign-in");
      } else {
        setIsChecking(false);
      }
    };

    void checkSession();

    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        setIsChecking(true);

        if (teamCode) {
          await attemptJoinTeam(session.access_token);
        }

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
