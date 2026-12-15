"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import { trackEvent } from "@/lib/mixpanel";
import { CheckoutActivateForm } from "@/components/CheckoutActivateForm";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import { linkCheckoutAndRedirect } from "@/lib/checkout-activation-client";
import { PLAN_LABELS, parsePlanTier } from "@/lib/plan-limits";

function checkoutPlanLabel(tier: string | undefined): string {
  const plan = parsePlanTier(tier);

  return plan ? PLAN_LABELS[plan] : tier ?? "paid";
}

type VerifyCheckoutResponse = {
  checkout_session_id: string;
  paid: boolean;
  active: boolean;
  tier: string;
  billing_cycle: string | null;
  customer_email: string | null;
  customer_name: string | null;
  claimed: boolean;
  claimed_by_user_id: string | null;
  error?: string;
};

function CheckoutActivateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  const [status, setStatus] = React.useState<
    "loading" | "ready" | "linking" | "error"
  >("loading");

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const [checkout, setCheckout] = React.useState<VerifyCheckoutResponse | null>(
    null
  );

  React.useEffect(() => {
    const run = async () => {
      if (!sessionId) {
        setStatus("error");
        setErrorMessage("Missing checkout session. Return to checkout and try again.");

        return;
      }

      trackEvent("Checkout Activate Page Loaded", { session_id: sessionId });

      try {
        const verifyRes = await fetch(
          `/api/stripe/verify-checkout-session?session_id=${encodeURIComponent(sessionId)}`
        );

        const verifyData = (await verifyRes.json()) as VerifyCheckoutResponse;

        if (!verifyRes.ok) {
          throw new Error(verifyData.error || "Unable to verify checkout");
        }

        if (!verifyData.paid || !verifyData.active) {
          setStatus("error");
          setErrorMessage(
            "Your payment is still processing. Refresh this page in a moment."
          );

          return;
        }

        setCheckout(verifyData);

        const supabase = getSupabaseClient();

        if (!supabase) {
          setStatus("ready");

          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          setStatus("ready");

          return;
        }

        if (
          verifyData.claimed &&
          verifyData.claimed_by_user_id &&
          verifyData.claimed_by_user_id !== session.user.id
        ) {
          setStatus("error");
          setErrorMessage(
            "This subscription is already linked to another account. Sign in with the checkout email or contact support."
          );

          return;
        }

        setStatus("linking");
        await initializeUserProfile(
          session.user.id,
          session.user.email,
          session.access_token
        );

        const linkResult = await linkCheckoutAndRedirect(
          session,
          sessionId,
          router
        );

        trackEvent("Checkout Activated", {
          session_id: sessionId,
          tier: linkResult.tier,
        });
      } catch (error) {
        console.error("Checkout activate error:", error);
        setStatus("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to activate your subscription."
        );
        trackEvent("Checkout Activate Failed", {
          session_id: sessionId,
          error: error instanceof Error ? error.message : "unknown",
        });
      }
    };

    run();
  }, [router, sessionId]);

  if (status === "loading" || status === "linking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9] px-4 py-12 text-[#17211c]">
        <div className="w-full max-w-md text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
            <svg
              className="h-7 w-7 text-emerald-500 animate-pulse"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-semibold">
              {status === "linking"
                ? "Activating your subscription"
                : "Confirming your payment"}
            </h1>
            <p className="mt-2 text-sm text-[#60675c]">
              {status === "linking"
                ? "Linking your Max plan to your account..."
                : "One moment while we verify checkout..."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9] px-4 py-12 text-[#17211c]">
        <main className="w-full max-w-lg text-center space-y-4">
          <h1 className="text-3xl font-semibold">Activation issue</h1>
          <p className="text-[#60675c]">{errorMessage}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => router.push("/sign-in")}
              className="rounded-md bg-[#17211c] px-4 py-2 text-sm font-medium text-white"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => router.push("/pricing")}
              className="rounded-md border border-[#d8d2c8] px-4 py-2 text-sm font-medium"
            >
              View pricing
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9] px-4 py-12 text-[#17211c]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-emerald-700">
            Payment confirmed
          </p>
          <h1 className="text-3xl font-semibold leading-tight">
            Create your OpeningSignal account
          </h1>
          <p className="text-sm text-[#60675c]">
            Your {checkoutPlanLabel(checkout?.tier)}{" "}
            plan is ready. Use the same email from checkout to activate access.
          </p>
        </div>
        <CheckoutActivateForm
          sessionId={sessionId!}
          checkoutEmail={checkout?.customer_email ?? ""}
          tier={checkout?.tier ?? "max"}
        />
      </div>
    </div>
  );
}

export default function CheckoutActivatePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading...
        </div>
      }
    >
      <CheckoutActivateContent />
    </Suspense>
  );
}
