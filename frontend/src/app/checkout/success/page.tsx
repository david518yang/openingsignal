"use client";

import React, { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase-client";

function CheckoutSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const [isLoaded, setIsLoaded] = React.useState(false);

  // Redirect to restaurantmap after payment
  React.useEffect(() => {
    const processSuccess = async () => {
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

        // Fast-path: confirm checkout immediately (securely) instead of polling for webhook latency.
        if (sessionId) {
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
              console.warn(
                "Checkout confirmation failed, falling back to webhook wait:",
                await confirmRes.text()
              );
            }
          } catch (e) {
            console.warn("Checkout confirmation error:", e);
          }
        }

        // Redirect to territory onboarding to set up zip codes
        router.push("/territory/onboarding");
      } catch (err) {
        console.error("Error processing checkout success:", err);
        router.push("/restaurantmap");
      } finally {
        setIsLoaded(true);
      }
    };

    processSuccess();
  }, [router]);

  // Just show loading while redirecting
  if (!isLoaded) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">Processing payment...</p>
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
