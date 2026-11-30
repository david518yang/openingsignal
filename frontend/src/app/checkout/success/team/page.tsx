"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";

function TeamCheckoutSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  const [statusMessage, setStatusMessage] = React.useState(
    "Confirming team subscription..."
  );

  React.useEffect(() => {
    const processSuccess = async () => {
      trackEvent("Team Checkout Success Page Loaded", { session_id: sessionId });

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

        if (!sessionId) {
          router.push("/pricing");

          return;
        }

        for (let attempt = 0; attempt < 6; attempt++) {
          setStatusMessage(
            attempt === 0
              ? "Confirming team subscription..."
              : "Preparing team seats..."
          );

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
            console.error("Team checkout confirmation failed:", errorText);
            trackEvent("Checkout Failed", {
              session_id: sessionId,
              error: "team_confirmation_response_not_ok",
            });
            router.push("/pricing?error=checkout_failed");

            return;
          }

          const confirmData = await confirmRes.json();

          if (confirmData.confirmed) {
            trackEvent("Team Checkout Confirmed", {
              session_id: sessionId,
              tier: confirmData.tier,
            });

            if (confirmData.tier === "team") {
              router.push("/onboarding/team");
            } else {
              router.push("/onboarding/survey");
            }

            return;
          }

          await new Promise((resolve) => setTimeout(resolve, 1500));
        }

        router.push("/pricing?error=checkout_pending");
      } catch (error) {
        console.error("Error processing team checkout success:", error);
        trackEvent("Checkout Failed", {
          session_id: sessionId,
          error: error instanceof Error ? error.message : "team_processing_error",
        });
        router.push("/pricing");
      }
    };

    processSuccess();
  }, [router, sessionId]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-lg font-semibold text-foreground">
          Team checkout complete
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{statusMessage}</p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
          <div
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"
            style={{ animationDelay: "0.2s" }}
          />
          <div
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"
            style={{ animationDelay: "0.4s" }}
          />
        </div>
      </div>
    </div>
  );
}

export default function TeamCheckoutSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading...
        </div>
      }
    >
      <TeamCheckoutSuccessContent />
    </Suspense>
  );
}
