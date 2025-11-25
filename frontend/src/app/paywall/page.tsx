"use client";

import { SignedIn } from "@clerk/nextjs";
import Link from "next/link";
import UpgradeButton from "@/components/UpgradeButton";

export default function PaywallPage() {
  return (
    <SignedIn>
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
    </SignedIn>
  );
}
