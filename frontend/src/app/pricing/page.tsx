"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";

export default function PricingPage() {
  const { isPaid, isLoaded } = usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setIsLoggedIn(false);
        return;
      }
      const { data: { session } } = await supabase.auth.getSession();
      setIsLoggedIn(!!session);
    };
    checkSession();
  }, []);

  const handleCheckout = async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error. Please try again later.");
        setLoading(false);
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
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

  const handleManageSubscription = async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error. Please try again later.");
        setLoading(false);
        return;
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setError("Please sign in to manage your subscription.");
        setLoading(false);
        return;
      }

      const response = await fetch("/api/stripe/create-portal-session", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ return_url: window.location.href }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        setError(errorData.error || "Failed to open billing portal");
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

  if (!isLoaded || isLoggedIn === null) {
    return (
      <div className="ml-20 flex justify-center items-center min-h-screen">
        Loading...
      </div>
    );
  }

  const features = [
    "New leads updated daily",
    "Comprehensive territory coverage",
    "Interactive map",
    "Advanced filters",
    "Exportable leads and contacts",
    "Priority support",
  ];

  return (
    <div className="min-h-screen bg-[#d4d7dd]">
      {/* Fixed Navbar - matching landing page style */}
      <header className="fixed z-50 top-0 left-0 right-0 pt-10 pb-6 px-6 sm:px-12">
        <div className="w-full max-w-4xl mx-auto relative">
          {/* Rounded background */}
          <div className="absolute -inset-x-8 -inset-y-5 sm:-inset-x-10 rounded-2xl bg-white/95 backdrop-blur-sm shadow-lg" />
          <div className="relative flex items-center justify-between">
            <Link
              href="/"
              className="text-2xl font-bold tracking-tight text-slate-900 transition-all duration-300 hover:opacity-80"
            >
              OpeningSignal
            </Link>
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md whitespace-nowrap"
              >
                Home
              </Link>
              <Link
                href={isLoggedIn && isPaid ? "/restaurantmap" : "/sign-up"}
                className="inline-flex items-center gap-1 rounded-full bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-[#2563eb] hover:shadow-lg hover:shadow-[#3B82F6]/30 whitespace-nowrap"
              >
                Find Leads
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </header>

      <div className="px-4 pt-32 pb-16">
        <div className="mx-auto max-w-4xl">
          {/* Page Title */}
          <div className="text-center mb-12">
            <h1 className="text-3xl font-bold">Find new restaurant leads before anyone else</h1>
            <p className="mt-3 text-muted-foreground">
              Join hundreds of sales teams using OpeningSignal
            </p>
          </div>

        <div className="flex flex-col md:flex-row gap-12 items-center justify-center">
          {/* Pricing Card */}
          <div className="w-full max-w-md rounded-xl border border-border bg-secondary/50 p-10 text-center">
            <p className="text-sm text-muted-foreground tracking-wide">Pro</p>

            <div className="mt-3">
              <span className="text-5xl font-semibold">$49</span>
              <span className="text-muted-foreground">/mo</span>
            </div>

            <p className="mt-2 text-sm text-primary">
              1 month free
            </p>

            <ul className="mt-8 space-y-2 text-left text-sm text-muted-foreground">
              {features.map((feature) => (
                <li key={feature} className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-muted-foreground/50" />
                  {feature}
                </li>
              ))}
            </ul>

            <div className="mt-8">
              {!isLoggedIn ? (
                <Link
                  href="/sign-up"
                  className="block w-full rounded-lg bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90 transition"
                >
                  Sign Up
                </Link>
              ) : isPaid ? (
                <div className="space-y-3">
                  <p className="text-green-500 font-medium">You're already a paid subscriber</p>
                  <button
                    onClick={handleManageSubscription}
                    disabled={loading}
                    className="block w-full rounded-lg border border-border px-6 py-3 font-semibold text-muted-foreground hover:bg-secondary transition disabled:opacity-50"
                  >
                    {loading ? "Loading..." : "Manage Subscription"}
                  </button>
                </div>
              ) : (
                <button
                  onClick={handleCheckout}
                  disabled={loading}
                  className="w-full rounded-lg bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90 transition disabled:opacity-50"
                >
                  {loading ? "Processing..." : "Start Free Trial"}
                </button>
              )}
            </div>

            {error && (
              <p className="mt-4 text-sm text-red-500">{error}</p>
            )}
          </div>

          {/* Side Info */}
          <div className="w-full max-w-xs space-y-6 text-sm">
            <div>
              <p className="font-medium">How it works</p>
              <p className="mt-1 text-muted-foreground">
                We scan permits, licenses, and public records daily to surface new restaurant projects in your territory.
              </p>
            </div>
            <div>
              <p className="font-medium">Who it's for</p>
              <p className="mt-1 text-muted-foreground">
                Food & beverage distributors, equipment suppliers, POS vendors, and anyone selling to restaurants.
              </p>
            </div>
            <div>
              <p className="font-medium">Questions?</p>
              <p className="mt-1 text-muted-foreground">
                <a href="mailto:support@openingsignal.com" className="text-primary hover:underline">
                  Email support@openingsignal.com
                </a>
              </p>
              <p className="mt-2 text-muted-foreground">Cancel anytime.</p>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
