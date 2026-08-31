"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import { initMixpanel, identifyUser, trackEvent, setOnceUserProps } from "@/lib/mixpanel";
import {
  getPostAuthRedirectResult,
  ONBOARDING_PROFILE_SELECT,
} from "@/lib/onboarding-routing";
import {
  captureSignUpUnlockFromWindow,
  readOAuthSignupUnlock,
  rememberSignUpUnlock,
} from "@/lib/signup-access";
import {
  isOAuthSignupProvider,
  normalizeOAuthSignupUnlock,
} from "@/lib/oauth-signup-policy";
import type { Session } from "@supabase/supabase-js";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import { linkCheckoutAndRedirect } from "@/lib/checkout-activation-client";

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

    // Check for ?next= deep-link parameter
    const callbackUrl = new URL(window.location.href);
    const nextUrl = callbackUrl.searchParams.get("next");
    const checkoutSessionId = callbackUrl.searchParams.get("session_id");
    const checkoutActivation =
      callbackUrl.searchParams.get("checkout") === "activate";

    const handleSessionRedirect = async (session: Session) => {
      const unlockFromQuery = normalizeOAuthSignupUnlock(
        callbackUrl.searchParams.get("unlock")
      );
      if (unlockFromQuery) {
        rememberSignUpUnlock(unlockFromQuery);
      }
      const unlock = unlockFromQuery ?? readOAuthSignupUnlock();

      const createdAt = new Date(session.user.created_at).getTime();
      const lastSignIn = new Date(
        session.user.last_sign_in_at ?? session.user.created_at
      ).getTime();
      const isNewUser = Math.abs(lastSignIn - createdAt) < 2000;
      const isNewOAuth =
        isNewUser && isOAuthSignupProvider(session.user.app_metadata?.provider);

      try {
        const guard = await fetch("/api/auth/oauth-guard", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ unlock }),
        });
        const guardData = await guard.json().catch(() => ({}));
        const blocked =
          (!guard.ok && Boolean(guardData?.blocked)) ||
          (!guard.ok && isNewOAuth && !unlock);
        if (blocked) {
          await supabase.auth.signOut({ scope: "local" });
          router.replace("/sign-in?error=oauth_signup_blocked");
          return;
        }
      } catch (guardError) {
        console.error("OAuth guard failed:", guardError);
        if (isNewOAuth && !unlock) {
          await supabase.auth.signOut({ scope: "local" });
          router.replace("/sign-in?error=oauth_signup_blocked");
          return;
        }
      }

      // Ensure Mixpanel is initialized (may race with MixpanelProvider)
      initMixpanel();

      // Identify user in Mixpanel
      identifyUser(session.user.id, {
        $email: session.user.email,
      });

      // Only set signup_date once (never overwrite for returning users)
      setOnceUserProps({
        signup_date: new Date().toISOString(),
      });

      // Track sign-up for new users only — await so the request completes
      // before we navigate away
      if (isNewUser) {
        await trackEvent("Sign Up", {
          method: "google",
          email: session.user.email,
        });
      }

      // Ensure signups and OAuth callbacks persist the profile before routing.
      await initializeUserProfile(
        session.user.id,
        session.user.email,
        session.access_token
      );

      if (checkoutActivation && checkoutSessionId) {
        try {
          await linkCheckoutAndRedirect(
            session,
            checkoutSessionId,
            router
          );
          return;
        } catch (linkError) {
          console.error("Checkout activation link failed:", linkError);
          router.replace(
            `/checkout/activate?session_id=${encodeURIComponent(checkoutSessionId)}&error=link_failed`
          );
          return;
        }
      }

      // Query profile for routing.
      const { data: profile } = await supabase
        .from("profiles")
        .select(ONBOARDING_PROFILE_SELECT)
        .eq("user_id", session.user.id)
        .maybeSingle();

      const unlockReason = captureSignUpUnlockFromWindow();
      const { destination } = getPostAuthRedirectResult(profile, {
        unlockReason,
      });
      // Honour deep-link redirect if user is fully onboarded
      const finalDestination =
        nextUrl && destination === "/restaurantmap" ? nextUrl : destination;
      router.replace(finalDestination);
    };

    const handleCallback = async () => {
      const url = new URL(window.location.href);
      const error = url.searchParams.get("error");
      const errorDescription = url.searchParams.get("error_description");

      if (error || errorDescription) {
        console.error("OAuth error:", { error, errorDescription });
        const blocked =
          (errorDescription || "").toLowerCase().includes("existing opening signal") ||
          (errorDescription || "").toLowerCase().includes("signups with");
        router.replace(blocked ? "/sign-in?error=oauth_signup_blocked" : "/sign-in");
        return;
      }

      // Check for authorization code (email confirmation or OAuth)
      const code = url.searchParams.get("code");
      if (code) {
        const { data, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          // Common cause: PKCE code verifier missing because the link was
          // opened in a different browser/tab than sign-up, or localStorage
          // was cleared. If the user already has a live session (e.g. the
          // original tab completed sign-in), fall through to that instead
          // of bouncing them to /sign-in.
          const { data: existing } = await supabase.auth.getSession();
          if (existing.session) {
            console.warn(
              "Code exchange failed but session already exists, proceeding:",
              exchangeError.message
            );
            await handleSessionRedirect(existing.session);
            return;
          }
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
