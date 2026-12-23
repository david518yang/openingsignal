"use client";

import { Suspense, useLayoutEffect } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  getPostAuthRedirectResult,
  ONBOARDING_PROFILE_SELECT,
  type OnboardingProfileSnapshot,
} from "@/lib/onboarding-routing";
import { withTeamAccess } from "@/lib/plan-access";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import type { Session } from "@supabase/supabase-js";
import {
  captureSignUpTokensFromWindow,
  captureSignUpUnlockFromWindow,
  rememberSignUpUnlock,
  resolveSignUpAccess,
  type SignUpTokens,
  type SignUpUnlockReason,
} from "@/lib/signup-access";

async function verifySignUpAccess(
  tokens: SignUpTokens
): Promise<SignUpUnlockReason | null> {
  const clientReason = resolveSignUpAccess({
    team: tokens.team,
    utmSource: tokens.utmSource,
    ref: tokens.ref,
    demo: tokens.demo,
    migrate: tokens.migrate,
  });

  const params = new URLSearchParams();

  if (tokens.team) params.set("team", tokens.team);

  if (tokens.ref) params.set("ref", tokens.ref);

  if (tokens.demo) params.set("demo", tokens.demo);

  if (tokens.utmSource) params.set("utm_source", tokens.utmSource);

  if (tokens.migrate) params.set("migrate", tokens.migrate);

  if (params.toString()) {
    try {
      const response = await fetch(`/api/signup/access?${params.toString()}`);
      const data = await response.json().catch(() => ({}));

      if (
        data?.allowed === true &&
        (data.reason === "team" ||
          data.reason === "referral" ||
          data.reason === "demo" ||
          data.reason === "migration")
      ) {
        return data.reason;
      }
    } catch (error) {
      console.error("Signup access check failed:", error);
    }
  }

  // Shareable demo / migration links do not need a database token.
  if (clientReason === "demo" || clientReason === "migration") {
    return clientReason;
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
    captureSignUpUnlockFromWindow();
  }, []);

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

  const handlePostSignupRedirect = async (
    profile: OnboardingProfileSnapshot | null,
    reason: SignUpUnlockReason | null
  ) => {
    const { destination } = getPostAuthRedirectResult(profile, {
      unlockReason: reason,
    });

    router.replace(destination);
  };

  const finishSignup = async (session: Session, reason: SignUpUnlockReason | null) => {
    const supabase = getSupabaseClient();

    if (!supabase) return;
    await initializeUserProfile(session.user.id, session.user.email, session.access_token);

    if (teamCode) await attemptJoinTeam(session.access_token);

    const { data: profile } = await supabase
      .from("profiles")
      .select(ONBOARDING_PROFILE_SELECT)
      .eq("user_id", session.user.id)
      .single();

    await handlePostSignupRedirect(await withTeamAccess(supabase, profile), reason);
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
        await finishSignup(session, reason);
      } else if (!reason) {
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
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setIsChecking(true);
        // Profile initialization calls auth APIs; run after the auth lock releases.
        setTimeout(() => {
          void finishSignup(session, captureSignUpUnlockFromWindow());
        }, 0);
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
      <SignUpForm
        variant={
          unlockReason === "migration"
            ? "migration"
            : unlockReason === "demo"
              ? "demo"
              : "default"
        }
      />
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
