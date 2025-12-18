"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { useState } from "react";
import { getPublicAppUrl } from "@/lib/utils";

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
 * 1. Gets Supabase token via getSession()
 * 2. Calls backend: POST /api/stripe/create-checkout-session
 * 3. Handles expired/invalid tokens with 401 errors
 * 4. Redirects to Stripe checkout URL
 */
export default function UpgradeButton({
  // Price is selected server-side; this is now only used for UI copy or legacy callers.
  priceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID || "price_1Pxy...",
  buttonText = "💳 Upgrade Now - $49/month",
  className = "w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 cursor-pointer transition",
  onError,
  onSuccess,
}: UpgradeButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(true);

  const handleSubscribe = async () => {
    // Reset state
    setError(null);
    setLoading(true);

    try {
      console.log("\n========== UPGRADE BUTTON: Step 1 - Get Token ==========");

      // Step 1: Get Supabase session
      const supabase = getSupabaseClient();
      if (!supabase) {
        const errorMsg =
          "Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session) {
        const errorMsg = "You must be signed in to subscribe";
        console.error("✗ No session found:", sessionError);
        setError(errorMsg);
        onError?.(errorMsg);
        setLoading(false);
        return;
      }

      const token = session.access_token;
      console.log("✓ Token received: YES");
      console.log("  - Token length:", token.length, "bytes");
      console.log("  - Token header:", token.substring(0, 50) + "...");
      console.log("✓ Token valid, proceeding...\n");

      // Step 2: Call frontend API route (which forwards to backend)
      const frontendUrl = getPublicAppUrl();
      const apiUrl = `${frontendUrl}/api/stripe/create-checkout-session`;

      console.log(
        "========== UPGRADE BUTTON: Step 2 - Call Frontend API =========="
      );
      console.log("POST", apiUrl);
      console.log("Headers: {");
      console.log("  Authorization: Bearer [token]");
      console.log("  Content-Type: application/json");
      console.log("}");

      // Server builds success/cancel URLs + validates price ID; client sends no sensitive params.
      const requestBody = {};

      console.log("Body:", JSON.stringify(requestBody, null, 2));
      console.log("Sending request...\n");

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      // Step 3: Handle response
      console.log(
        "========== UPGRADE BUTTON: Step 3 - Handle Response =========="
      );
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
      const { url, session_id } = data as { url?: string; session_id?: string };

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
      console.log(
        "\n========== UPGRADE BUTTON: Step 4 - Redirect to Stripe =========="
      );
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

  return (
    <div className="space-y-2">
      <button
        onClick={handleSubscribe}
        disabled={loading}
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
