"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { getCheckoutSuccessReturnPath, getPostAuthRedirectResult, ONBOARDING_PROFILE_SELECT } from "@/lib/onboarding-routing";
import { withTeamAccess } from "@/lib/plan-access";
import { readReusableSignupUnlockFromClient } from "@/lib/signup-access";
import { linkCheckoutAndRedirect } from "@/lib/checkout-activation-client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";

export default function SignInPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const checkoutSessionId = searchParams.get("session_id");
  const checkoutActivation = searchParams.get("checkout") === "activate";
  const [isChecking, setIsChecking] = useState(true);

  // Resolve the post-auth destination, honouring ?next= for deep links
  const resolveDestination = (defaultDestination: string) => {
    const checkoutReturn = getCheckoutSuccessReturnPath(nextUrl);

    if (checkoutReturn) return checkoutReturn;

    // Only allow ?next= to override if the default destination is /restaurantmap
    // (i.e. the user is fully onboarded and paid). This prevents skipping
    // pricing/onboarding steps via a crafted URL.
    if (nextUrl && defaultDestination === "/restaurantmap") {
      return nextUrl;
    }

    return defaultDestination;
  };

  const handleAuthenticatedRedirect = async (
    session: NonNullable<Awaited<ReturnType<NonNullable<ReturnType<typeof getSupabaseClient>>["auth"]["getSession"]>>["data"]["session"]>
  ) => {
    if (checkoutActivation && checkoutSessionId) {
      try {
        await linkCheckoutAndRedirect(session, checkoutSessionId, router);

        return;
      } catch (linkError) {
        console.error("Checkout activation link failed:", linkError);
        router.replace(
          `/checkout/activate?session_id=${encodeURIComponent(checkoutSessionId)}&error=link_failed`
        );

        return;
      }
    }

    const supabase = getSupabaseClient();

    if (!supabase) return;

    const { data: profile } = await supabase
      .from("profiles")
      .select(ONBOARDING_PROFILE_SELECT)
      .eq("user_id", session.user.id)
      .single();

    const { destination } = getPostAuthRedirectResult(await withTeamAccess(supabase, profile), {
      unlockReason: readReusableSignupUnlockFromClient(),
    });

    router.replace(resolveDestination(destination));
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
        await handleAuthenticatedRedirect(session);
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
        await handleAuthenticatedRedirect(session);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, nextUrl, checkoutSessionId, checkoutActivation]);

  if (isChecking) {
    return <AuthLoading />;
  }

  if (searchParams.get("reset") === "1") {
    return (
      <AuthShell>
        <ForgotPasswordForm />
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <LoginForm
        migration={searchParams.get("migrate") === "1"}
        checkoutSessionId={checkoutSessionId}
        checkoutActivation={checkoutActivation}
      />
    </AuthShell>
  );
}
