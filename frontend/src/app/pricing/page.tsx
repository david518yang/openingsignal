"use client";

import { useState, useEffect } from "react";
import { usePaidStatus } from "@/hooks/usePaidStatus";
import { getSupabaseClient } from "@/lib/supabase-client";
import Header from "@/components/landing/Header";
import Footer from "@/components/landing/Footer";
import BillingToggle from "@/components/landing/BillingToggle";
import PricingCard from "@/components/landing/PricingCard";
import FAQSection from "@/components/landing/FAQSection";

export default function PricingPage() {
  const { isPaid, userTier, isLoaded } = usePaidStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [session, setSession] = useState<any>(null);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const [isAnnual, setIsAnnual] = useState(true);
  const [teamSeats, setTeamSeats] = useState(5);

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setIsLoggedIn(false);
        return;
      }
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      setIsLoggedIn(!!session);
    };
    checkSession();
  }, []);

  const handleCheckout = async (tier: "pro" | "team") => {
    setLoading(true);
    setError("");

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("Configuration error. Please try again later.");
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
        body: JSON.stringify({
          tier,
          billingCycle: isAnnual ? "annual" : "monthly",
          seats: tier === "team" ? teamSeats : undefined,
        }),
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

      const {
        data: { session },
      } = await supabase.auth.getSession();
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
      <div className="flex justify-center items-center min-h-screen bg-[#d4d7dd]">
        <div className="animate-pulse text-slate-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#d4d7dd] flex flex-col">
      <Header session={session} hasBanner={false} />

      <main className="flex-1 px-4 pt-24 pb-12">
        <div className="max-w-2xl mx-auto">
          {/* Page Header */}
          <div className="text-center mb-2">
            <h1 className="text-2xl font-bold text-slate-900">
              Choose your plan
            </h1>
          </div>

          {/* Trust signal */}
          <p className="text-center text-xs text-slate-500 mb-6">
            First month free · Cancel anytime
          </p>

          {/* Billing Toggle */}
          <div className="mb-6">
            <BillingToggle isAnnual={isAnnual} onChange={setIsAnnual} />
          </div>

          {/* Pricing Cards - Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PricingCard
              tier="pro"
              isAnnual={isAnnual}
              onCheckout={() => handleCheckout("pro")}
              loading={loading}
              isPaid={isPaid}
              userTier={userTier}
              isLoggedIn={isLoggedIn}
              onManageSubscription={handleManageSubscription}
              calendlyUrl="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
            />
            <PricingCard
              tier="team"
              isAnnual={isAnnual}
              seats={teamSeats}
              onSeatsChange={setTeamSeats}
              onCheckout={() => handleCheckout("team")}
              loading={loading}
              isPaid={isPaid}
              userTier={userTier}
              isLoggedIn={isLoggedIn}
              onManageSubscription={handleManageSubscription}
              calendlyUrl="https://calendly.com/matt-openingsignal/openingsignal-team-plan-inquiry"
            />
          </div>

          {error && (
            <p className="mt-4 text-center text-sm text-red-500">{error}</p>
          )}

          {/* Talk to Sales */}
          <div className="mt-6 text-center">
            <a
              href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-slate-600 hover:text-slate-900 underline"
            >
              Questions? Talk to sales
            </a>
          </div>

          {/* FAQ Section */}
          <FAQSection />
        </div>
      </main>

      <Footer />
    </div>
  );
}
