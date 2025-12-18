"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import Link from "next/link";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function PricingPage() {
  const router = useRouter();
  const { isPaid, isLoaded } = usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleCheckout = async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError(
          "Supabase is not configured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
        );
        setLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        setError("Please sign in to subscribe.");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const errorData = await response.json();
        setError(errorData.error || "Failed to create checkout session");
        setLoading(false);
        return;
      }

      const { url } = await response.json();

      if (url) {
        window.location.href = url;
      }
    } catch (err) {
      setError("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="ml-20 flex justify-center items-center min-h-screen">
        Loading...
      </div>
    );
  }

  return (
    <div className="ml-20 min-h-screen bg-background px-4 py-12">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold">Simple, Transparent Pricing</h1>
          <p className="mt-4 text-xl text-muted-foreground">
            Choose the plan that's right for you
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid gap-8 md:grid-cols-2 mb-12">
          {/* Free Plan */}
          <div className="rounded-lg border border-border bg-secondary/50 p-8">
            <h3 className="text-2xl font-bold">Free</h3>
            <p className="mt-2 text-muted-foreground">Perfect to get started</p>
            <div className="mt-6">
              <p className="text-4xl font-bold">$0</p>
              <p className="text-muted-foreground">/month</p>
            </div>
            <ul className="mt-8 space-y-4">
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Territory Search</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Basic Filters</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-gray-400">✗</span>
                <span className="text-gray-400">Interactive Map</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-gray-400">✗</span>
                <span className="text-gray-400">Export Data</span>
              </li>
            </ul>
            <button
              disabled
              className="mt-8 w-full rounded-lg border border-border px-6 py-3 font-semibold text-muted-foreground opacity-50 cursor-not-allowed"
            >
              Current Plan
            </button>
          </div>

          {/* Pro Plan */}
          <div className="relative rounded-lg border-2 border-primary bg-secondary/50 p-8">
            <div className="absolute -top-4 right-8 bg-primary text-primary-foreground px-4 py-1 rounded-full text-sm font-semibold">
              Most Popular
            </div>
            <h3 className="text-2xl font-bold">Pro</h3>
            <p className="mt-2 text-muted-foreground">
              For serious restaurant hunters
            </p>
            <div className="mt-6">
              <p className="text-4xl font-bold">$29</p>
              <p className="text-muted-foreground">/month</p>
            </div>
            <ul className="mt-8 space-y-4">
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Territory Search</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Interactive Map</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Advanced Filters</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Export Data</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="text-green-500">✓</span>
                <span>Priority Support</span>
              </li>
            </ul>
            <button
              onClick={handleCheckout}
              disabled={loading || isPaid}
              className={`mt-8 w-full rounded-lg px-6 py-3 font-semibold text-white transition ${
                isPaid
                  ? "bg-gray-500 cursor-not-allowed opacity-50"
                  : "bg-primary hover:bg-primary/90 disabled:opacity-50"
              }`}
            >
              {isPaid
                ? "Current Plan"
                : loading
                ? "Processing..."
                : "Subscribe Now"}
            </button>
          </div>
        </div>

        {/* Features Comparison */}
        <div className="rounded-lg border border-border bg-secondary/50 p-8">
          <h3 className="mb-6 text-2xl font-bold">Feature Comparison</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4">Feature</th>
                  <th className="text-center py-3 px-4">Free</th>
                  <th className="text-center py-3 px-4">Pro</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-border">
                  <td className="py-3 px-4">Territory Search</td>
                  <td className="text-center">✓</td>
                  <td className="text-center">✓</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 px-4">Interactive Map</td>
                  <td className="text-center text-gray-400">—</td>
                  <td className="text-center">✓</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 px-4">Advanced Filters</td>
                  <td className="text-center text-gray-400">—</td>
                  <td className="text-center">✓</td>
                </tr>
                <tr className="border-b border-border">
                  <td className="py-3 px-4">Export CSV/Excel</td>
                  <td className="text-center text-gray-400">—</td>
                  <td className="text-center">✓</td>
                </tr>
                <tr>
                  <td className="py-3 px-4">Priority Support</td>
                  <td className="text-center text-gray-400">—</td>
                  <td className="text-center">✓</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-8 rounded-lg bg-red-500/20 p-4 text-red-700">
            {error}
          </div>
        )}

        {/* FAQ */}
        <div className="mt-12">
          <h3 className="mb-6 text-2xl font-bold">FAQ</h3>
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-secondary/50 p-6">
              <h4 className="font-semibold">Can I cancel anytime?</h4>
              <p className="mt-2 text-muted-foreground">
                Yes! You can cancel your subscription at any time from your
                billing dashboard.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-secondary/50 p-6">
              <h4 className="font-semibold">
                What payment methods do you accept?
              </h4>
              <p className="mt-2 text-muted-foreground">
                We accept all major credit cards via Stripe.
              </p>
            </div>
            <div className="rounded-lg border border-border bg-secondary/50 p-6">
              <h4 className="font-semibold">Is there a free trial?</h4>
              <p className="mt-2 text-muted-foreground">
                Currently we don't offer a free trial, but you can explore the
                free tier first.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-12 text-center">
          <p className="text-muted-foreground">
            Have questions?{" "}
            <a
              href="mailto:support@openingsignal.com"
              className="text-primary hover:underline"
            >
              Contact us
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
