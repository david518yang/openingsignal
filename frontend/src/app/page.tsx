"use client";

import HeroMap from "@/components/landing/HeroMap";
import HeroCarousel from "@/components/landing/HeroCarousel";
import StatsSection from "@/components/landing/StatsSection";
import WhatItDoesSection from "@/components/landing/WhatItDoesSection";
import SignalSourcesSection from "@/components/landing/SignalSourcesSection";
import LeadShowcaseSection from "@/components/landing/LeadShowcaseSection";
import FinalCTASection from "@/components/landing/FinalCTASection";
import Footer from "@/components/landing/Footer";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useRouter } from "next/navigation";

const focusStyle = {
  position: "relative" as const,
  padding: "0.15em 0.35em",
  borderRadius: "0.5rem",
  background: "rgba(240, 243, 248, 0.9)",
  boxShadow:
    "0 10px 30px rgba(0, 0, 0, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.8)",
};

export default function LandingPage() {
  const [session, setSession] = useState<any>(null);
  const router = useRouter();

  useEffect(() => {
    // If Supabase redirects back to "/" with a PKCE code, forward to our callback route.
    // This keeps the auth flow consistent and avoids getting stuck on the landing page.
    const params = new URLSearchParams(window.location.search);
    if (params.get("code") && window.location.pathname === "/") {
      router.replace(`/auth/callback?${params.toString()}`);
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setSession(null);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [router]);

  return (
    <div className="flex flex-col bg-[#d4d7dd] text-slate-900">
      <section className="pb-6 pt-6 w-full px-0 sm:px-10 lg:px-16">
        <div className="w-full max-w-none sm:max-w-5xl mx-auto">
          <header className="mb-8 flex items-center justify-between px-4">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="text-xl font-bold tracking-tight text-slate-900 transition hover:opacity-80"
              >
                OpeningSignal
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href={session ? "/restaurantmap" : "/sign-in"}
                className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md whitespace-nowrap"
              >
                {session ? "Dashboard" : "Sign In"}
              </Link>
              <Link
                href={session ? "/restaurantmap" : "/sign-up"}
                className="inline-flex items-center gap-1 rounded-full bg-[#3B82F6] px-3 py-1.5 text-xs font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] hover:shadow-lg hover:shadow-[#3B82F6]/30 whitespace-nowrap"
              >
                Find Leads
                <ArrowUpRight size={14} />
              </Link>
            </div>
          </header>

          <div className="mt-24 flex flex-col items-center justify-center gap-4 text-center sm:mt-12">
            <div className="space-y-3 max-w-3xl px-4 sm:px-0">
              <h1 className="text-3xl xs:text-4xl sm:text-6xl font-semibold leading-tight text-balance">
                Find New Restaurants
                <br className="sm:hidden" />{" "}
                <span style={focusStyle} className="sm:mt-2 inline-block">
                  before they open
                </span>
              </h1>
              <p className="mt-4 sm:mt-6 text-[11px] sm:text-base text-slate-600 max-w-[90%] mx-auto">
                OpeningSignal surfaces early restaurant leads across LA by{" "}
                <br className="hidden sm:block" />
                tracking permits, licenses, inspections, and online signals.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href={session ? "/restaurantmap" : "/sign-up"}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#10B981]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0ea568] hover:shadow-xl hover:shadow-[#10B981]/30"
              >
                Find leads in your territory
                <ArrowUpRight size={16} />
              </Link>
            </div>

            {/* HeroMap inserted here */}
            <div className="w-full max-w-none sm:max-w-5xl mt-4 px-0 ">
              <HeroMap />
            </div>

            <div className="mt-2 w-full max-w-4xl">
              <HeroCarousel />
            </div>
          </div>
        </div>
      </section>

      {/* Additional Sections */}
      <StatsSection />
      <WhatItDoesSection />
      <SignalSourcesSection />
      <LeadShowcaseSection />
      <FinalCTASection calendlyUrl="#" />
      <Footer />
    </div>
  );
}
