"use client";

import React, { Suspense } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter, useSearchParams } from "next/navigation";

function CheckoutSuccessContent() {
  const { user, isLoaded } = useUser();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session_id");

  // Reload user data and redirect to restaurantmap
  React.useEffect(() => {
    const processSuccess = async () => {
      if (user && isLoaded) {
        try {
          // Reload user data from Clerk to get updated subscription status
          await user.reload();
        } catch (err) {
          console.error("Failed to reload user data:", err);
          // Continue to redirect even if reload fails
        }

        // Redirect to restaurantmap
        router.push("/restaurantmap");
      }
    };

    processSuccess();
  }, [user, isLoaded, router]);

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
