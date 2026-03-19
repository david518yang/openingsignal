"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";
import { trackEvent } from "@/lib/mixpanel";

function CheckoutSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [statusMessage, setStatusMessage] = React.useState("Confirming subscription...");
  const [isLoaded, setIsLoaded] = React.useState(false);

  // Redirect to restaurantmap after payment
  React.useEffect(() => {
    const processSuccess = async () => {
      trackEvent("Checkout Success Page Loaded", { session_id: sessionId });

      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          router.push("/sign-in");
          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.push("/sign-in");
          return;
        }

        let confirmedTier: string | null = null;
        if (!sessionId) {
          // No session_id means invalid checkout flow
          router.push("/pricing");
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

            if (!confirmRes.ok) {
              const errorText = await confirmRes.text();
              console.error("Checkout confirmation failed:", errorText);
              trackEvent("Checkout Failed", { session_id: sessionId, error: "confirmation_response_not_ok" });
              router.push("/pricing?error=checkout_failed");
              return;
            }

            const confirmData = await confirmRes.json();
            confirmedTier = confirmData.tier;
            if (confirmData.confirmed) {
              trackEvent("Checkout Confirmed", { session_id: sessionId, tier: confirmedTier });
              break;
            }
          } catch (e) {
            console.error("Checkout confirmation error:", e);
            trackEvent("Checkout Failed", { session_id: sessionId, error: e instanceof Error ? e.message : "confirmation_error" });
            router.push("/pricing?error=checkout_error");
            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 1500));
        }

        if (!confirmedTier) {
          router.push("/pricing?error=checkout_pending");
          return;
        }

        // Redirect based on tier: team goes to team onboarding, others go straight to the map
        if (confirmedTier === "team") {
          router.push("/onboarding/team");
        } else {
          router.push("/restaurantmap");
        }
      } catch (err) {
        console.error("Error processing checkout success:", err);
        trackEvent("Checkout Failed", { session_id: sessionId, error: err instanceof Error ? err.message : "processing_error" });
        router.push("/pricing");
      } finally {
        setIsLoaded(true);
      }
    };

    processSuccess();
  }, [router, sessionId]);

  // Just show loading while redirecting
  if (!isLoaded) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">{statusMessage}</p>
          <div className="flex items-center justify-center gap-2">
            <div className="h-2 w-2 bg-primary rounded-full animate-pulse"></div>
            <div className="h-2 w-2 bg-primary rounded-full animate-pulse" style={{ animationDelay: "0.2s" }}></div>
            <div className="h-2 w-2 bg-primary rounded-full animate-pulse" style={{ animationDelay: "0.4s" }}></div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="ml-20 flex justify-center items-center min-h-screen">Loading...</div>}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
