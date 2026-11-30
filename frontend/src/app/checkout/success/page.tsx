"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import { trackEvent } from "@/lib/mixpanel";
import { getCheckoutSuccessReturnPath } from "@/lib/onboarding-routing";

function CheckoutSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [statusMessage, setStatusMessage] = useState("Confirming subscription...");

  // Confirm and save the subscription before continuing to onboarding.
  useEffect(() => {
    const processSuccess = async () => {
      trackEvent("Checkout Success Page Loaded", { session_id: sessionId });

      try {
        const returnPath = getCheckoutSuccessReturnPath(
          `/checkout/success?${new URLSearchParams({ session_id: sessionId ?? "" })}`
        );

        if (!returnPath) {
          router.replace("/pricing");

          return;
        }

        const signInHref = `/sign-in?${new URLSearchParams({ next: returnPath })}`;
        const supabase = getSupabaseClient();

        if (!supabase) {
          router.replace(signInHref);

          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.replace(signInHref);

          return;
        }

        for (let attempt = 0; attempt < 6; attempt++) {
          setStatusMessage(
            attempt === 0
              ? "Confirming subscription..."
              : "Waiting for billing to finish syncing..."
          );

          try {
            const confirmRes = await fetch(
              "/api/stripe/confirm-checkout-session",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({ session_id: sessionId }),
              }
            );

            if (confirmRes.status === 401) {
              router.replace(signInHref);

              return;
            }

            if (!confirmRes.ok) {
              const errorText = await confirmRes.text();
              console.error("Checkout confirmation failed:", errorText);
              trackEvent("Checkout Failed", { session_id: sessionId, error: "confirmation_response_not_ok" });
              router.push("/pricing?error=checkout_failed");

              return;
            }

            const confirmData = await confirmRes.json();

            if (confirmData.confirmed) {
              trackEvent("Checkout Confirmed", { session_id: sessionId, tier: confirmData.tier });
              router.replace(confirmData.redirect);

              return;
            }
          } catch (e) {
            console.error("Checkout confirmation error:", e);
            trackEvent("Checkout Failed", { session_id: sessionId, error: e instanceof Error ? e.message : "confirmation_error" });
            router.push("/pricing?error=checkout_error");

            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 1500));
        }

        router.replace("/pricing?error=checkout_pending");
      } catch (err) {
        console.error("Error processing checkout success:", err);
        trackEvent("Checkout Failed", { session_id: sessionId, error: err instanceof Error ? err.message : "processing_error" });
        router.push("/pricing");
      }
    };

    processSuccess();
  }, [router, sessionId]);

  // Just show loading while redirecting
  return (
      <div className="flex justify-center items-center min-h-screen bg-background">
        <div className="text-center space-y-5 max-w-sm px-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
            <svg className="h-7 w-7 text-emerald-500 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">You&apos;re in!</h1>
            <p className="mt-1 text-sm text-muted-foreground">{statusMessage}</p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <div className="h-1.5 w-1.5 bg-primary rounded-full animate-pulse"></div>
            <div className="h-1.5 w-1.5 bg-primary rounded-full animate-pulse" style={{ animationDelay: "0.2s" }}></div>
            <div className="h-1.5 w-1.5 bg-primary rounded-full animate-pulse" style={{ animationDelay: "0.4s" }}></div>
          </div>
        </div>
      </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="ml-20 flex justify-center items-center min-h-screen">Loading...</div>}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
