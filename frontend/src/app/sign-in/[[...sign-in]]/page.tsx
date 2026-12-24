"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { onAuthSession } from "@/lib/on-auth-session";
import { getCheckoutSuccessReturnPath, getPostAuthRedirectResult, ONBOARDING_PROFILE_SELECT } from "@/lib/onboarding-routing";
import { withTeamAccess } from "@/lib/plan-access";
import { readReusableSignupUnlockFromClient } from "@/lib/signup-access";
import { linkCheckoutAndRedirect } from "@/lib/checkout-activation-client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { ForgotPasswordForm } from "@/components/forgot-password-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";

/** Past this, the account check shows a way out instead of a spinner. */
const ACCOUNT_CHECK_TIMEOUT_MS = 15_000;

export default function SignInPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next");
  const checkoutSessionId = searchParams.get("session_id");
  const checkoutActivation = searchParams.get("checkout") === "activate";
  const [isChecking, setIsChecking] = useState(true);
  const [checkFailed, setCheckFailed] = useState(false);
  const isRedirecting = useRef(false);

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

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(ONBOARDING_PROFILE_SELECT)
      .eq("user_id", session.user.id)
      .single();

    // Only a missing row means no plan; a failed read must not send a payer to pricing.
    if (profileError && profileError.code !== "PGRST116") throw profileError;

    const { destination } = getPostAuthRedirectResult(await withTeamAccess(supabase, profile), {
      unlockReason: readReusableSignupUnlockFromClient(),
    });

    router.replace(resolveDestination(destination));
  };

  useEffect(() => {
    const supabase = getSupabaseClient();

    if (!supabase) {
      setIsChecking(false);

      return;
    }

    // The first event is always the stored session, or null when there is none.
    return onAuthSession(supabase, (session) => {
      if (isRedirecting.current) return;

      if (!session) {
        setIsChecking(false);

        return;
      }

      isRedirecting.current = true;
      setIsChecking(true);

      // On success, keep the loading state until the next page replaces this one.
      handleAuthenticatedRedirect(session).catch((error) => {
        console.error("Account check failed:", error);
        isRedirecting.current = false;
        setCheckFailed(true);
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, nextUrl, checkoutSessionId, checkoutActivation]);

  useEffect(() => {
    if (!isChecking) return;

    const timer = setTimeout(() => setCheckFailed(true), ACCOUNT_CHECK_TIMEOUT_MS);

    return () => clearTimeout(timer);
  }, [isChecking]);

  if (isChecking && checkFailed) {
    return (
      <AuthShell>
        <div
          role="alert"
          className="flex flex-col items-center gap-4 rounded-surface border border-warm-border bg-warm-raised px-5 py-6 text-center text-sm font-medium text-brand-ink shadow-surface"
        >
          <p>We could not load your account. Please try again.</p>
          <Button type="button" onClick={() => window.location.reload()}>
            Try again
          </Button>
        </div>
      </AuthShell>
    );
  }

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
        redirectHandledByPage
      />
    </AuthShell>
  );
}
