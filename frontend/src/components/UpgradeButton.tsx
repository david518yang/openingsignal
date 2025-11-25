"use client";

import { useAuth, useUser } from "@clerk/nextjs";
import { useState } from "react";

interface UpgradeButtonProps {
  priceId?: string;
  buttonText?: string;
  className?: string;
  onError?: (error: string) => void;
  onSuccess?: (sessionId: string) => void;
}

/**
 * UpgradeButton Component
 *
 * Implements the spec:
 * 1. Gets Clerk token via getToken()
 * 2. Calls backend: POST /api/payments/create-checkout-session
 * 3. Handles expired/invalid tokens with 401 errors
 * 4. Redirects to Stripe checkout URL
 *
 * Spec Reference: Frontend Specification (Next.js) - Component: CheckoutButton.tsx
 */
export default function UpgradeButton({
  priceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID || "price_1Pxy...",
  buttonText = "💳 Upgrade Now - $29/month",
  className = "w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer transition",
  onError,
  onSuccess,
}: UpgradeButtonProps) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubscribe = async () => {
    // Reset state
    setError(null);
    setLoading(true);

    try {
      // Step 0: Wait for Clerk to fully load
      if (!isLoaded) {
        const errorMsg = "Please wait for authentication to load...";
        setError(errorMsg);
        setLoading(false);
        return;
      }

      // Step 1: Get Clerk token
      if (!isSignedIn) {
        const errorMsg = "You must be signed in to subscribe";
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      console.log("\n========== UPGRADE BUTTON: Step 1 - Get Token ==========");
      console.log("isSignedIn:", isSignedIn);
      console.log("isLoaded:", isLoaded);

      let token;
      try {
        // getToken() returns the Clerk session JWT
        // It may return null if user is not signed in or token is not available
        token = await getToken({
          // Don't specify template - use default session token
          // If you need a specific JWT, you can pass template here
        });
        console.log("✓ Token received:", token ? "YES" : "NO");
        if (token) {
          console.log("  - Token length:", token.length, "bytes");
          console.log("  - Token header:", token.substring(0, 50) + "...");
        }
      } catch (err) {
        console.error("✗ Error getting token:", err);
        // Fallback: token might still work, continue to next step
      }

      if (!token) {
        const errorMsg = "Failed to get authentication token. Please sign in again or refresh the page.";
        console.error("✗ Token is null.", { isSignedIn, isLoaded, userId: user?.id });
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }
      console.log("✓ Token valid, proceeding...\n");

      // Step 2: Call backend to create checkout session
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const backendUrl = `${apiUrl}/api/stripe/create-checkout-session`;

      console.log("========== UPGRADE BUTTON: Step 2 - Call Backend ==========");
      console.log("POST", backendUrl);
      console.log("Headers: {");
      console.log("  Authorization: Bearer [token]");
      console.log("  Content-Type: application/json");
      console.log("}");

      const appUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
      const requestBody = {
        price_id: priceId,
        success_url: `${appUrl}/checkout/success`,
        cancel_url: `${appUrl}/paywall`,
      };

      console.log("Body:", JSON.stringify(requestBody, null, 2));
      console.log("Sending request...\n");

      const response = await fetch(backendUrl, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      // Step 3: Handle response
      console.log("========== UPGRADE BUTTON: Step 3 - Handle Response ==========");
      console.log("Response status:", response.status, response.statusText);
      console.log("Content-Type:", response.headers.get("content-type"));

      if (response.status === 401) {
        // Token expired or invalid
        console.error("✗ HTTP 401 Unauthorized - Token rejected by backend");
        const errorMsg =
          "Your session has expired. Please sign in again to continue.";
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      if (!response.ok) {
        console.error("✗ HTTP Error:", response.status, response.statusText);
        let errorMsg = "Failed to create checkout session";
        try {
          const data = await response.json();
          console.error("Error response body:", data);
          errorMsg = data.error || data.detail || errorMsg;
        } catch {
          errorMsg = `Server error: ${response.status} ${response.statusText}`;
        }
        console.error("Final error message:", errorMsg);
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      // Step 4: Parse response and redirect
      console.log("✓ HTTP 200 OK - Parsing response...");
      const data = await response.json();
      console.log("Response body:", data);
      const { url, session_id } = data;

      if (!url) {
        console.error("✗ No checkout URL in response");
        const errorMsg = "No checkout URL received from server";
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      console.log("✓ Checkout URL received:", url);
      console.log("✓ Session ID:", session_id);

      // Success callback
      if (session_id) {
        onSuccess?.(session_id);
      }

      // Step 5: Redirect to Stripe checkout
      console.log("\n========== UPGRADE BUTTON: Step 4 - Redirect to Stripe ==========");
      console.log("Redirecting to:", url);
      console.log("=====================================\n");
      window.location.href = url;
    } catch (err) {
      const errorMsg =
        err instanceof Error ? err.message : "An unexpected error occurred";
      console.error("\n========== UPGRADE BUTTON: EXCEPTION ==========");
      console.error("✗ Exception caught:", err);
      console.error("Error message:", errorMsg);
      console.error("====================================\n");
      setError(errorMsg);
      onError?.(errorMsg);
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return (
      <button disabled className={className}>
        Loading...
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <button
        onClick={handleSubscribe}
        disabled={loading || !isSignedIn}
        className={className}
      >
        {loading ? "Processing..." : buttonText}
      </button>
      {error && (
        <div className="rounded-lg bg-red-500/20 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
    </div>
  );
}
