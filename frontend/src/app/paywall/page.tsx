"use client";

import Link from "next/link";
import UpgradeButton from "@/components/UpgradeButton";
import { supabase } from "@/lib/supabase-client";
import { useEffect, useState } from "react";

export default function PaywallPage() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        setIsSignedIn(!!session);
      } catch (error) {
        console.error("Error checking auth:", error);
      } finally {
        setIsLoaded(true);
      }
    };

    checkAuth();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setIsSignedIn(!!session);
      }
    );

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  if (!isLoaded) {
    return <div className="flex min-h-screen items-center justify-center">Loading...</div>;
  }

  if (!isSignedIn) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4">
        <div className="max-w-md space-y-8 text-center">
          <div>
            <h1 className="text-4xl font-bold">🔒 Sign In Required</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Please sign in to access this feature.
            </p>
          </div>
          <Link
            href="/sign-in"
            className="rounded-lg bg-primary px-8 py-4 font-semibold text-primary-foreground hover:bg-primary/90 inline-block"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ml-20 flex min-h-screen flex-col items-center justify-center px-4">
      <div className="max-w-md space-y-8 text-center">
        <div>
          <h1 className="text-4xl font-bold">🔒 Premium Feature</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            The Restaurant Map is a premium feature. Upgrade your account to get started.
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-secondary/50 p-8">
          <div>
            <h3 className="font-semibold">What you'll get:</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <span className="text-green-500">✓</span> Interactive Restaurant Map
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-500">✓</span> Real-time Opening Data
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-500">✓</span> Territory Tools
              </li>
              <li className="flex items-center gap-2">
                <span className="text-green-500">✓</span> Advanced Analytics
              </li>
            </ul>
          </div>

          <UpgradeButton
            priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID}
            onError={(error) => console.error("Upgrade failed:", error)}
            onSuccess={(sessionId) => console.log("Checkout started:", sessionId)}
          />
        </div>

        <Link
          href="/"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to Home
        </Link>
      </div>
    </div>
  );
}
