"use client";

import HeroMap from "@/components/landing/HeroMap";
import StatsSection from "@/components/landing/StatsSection";
import WhatItDoesSection from "@/components/landing/WhatItDoesSection";
import SignalSourcesSection from "@/components/landing/SignalSourcesSection";
import LeadShowcaseSection from "@/components/landing/LeadShowcaseSection";
import FinalCTASection from "@/components/landing/FinalCTASection";
import Footer from "@/components/landing/Footer";
import Header from "@/components/landing/Header";
import { ArrowUpRight, Calendar } from "lucide-react";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { trackEvent } from "@/lib/mixpanel";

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
  const prefersReducedMotion = useReducedMotion();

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

  // Hero animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.15,
        delayChildren: prefersReducedMotion ? 0 : 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: prefersReducedMotion ? 0 : 0.5,
        ease: [0.25, 0.46, 0.45, 0.94] as const,
      },
    },
  };

  return (
    <div className="flex flex-col bg-[#d4d7dd] text-slate-900">
      {/* Launch Banner */}
      <div className="fixed z-[60] top-0 left-0 right-0 bg-slate-800 text-white text-center py-2 px-4">
        <div className="flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm font-medium">
          <span className="relative flex h-2 w-2 flex-shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>Live this week — Los Angeles · Orange County · San Diego</span>
        </div>
      </div>

      {/* Fixed Navbar */}
      <Header session={session} />

      <section className="pb-6 pt-20 w-full px-0 sm:px-10 lg:px-16">
        <div className="w-full max-w-none sm:max-w-7xl mx-auto">
          <motion.div
            className="mt-24 flex flex-col items-center justify-center gap-4 text-center sm:mt-12"
            initial="hidden"
            animate="visible"
            variants={containerVariants}
          >
            <motion.div
              className="space-y-3 max-w-3xl px-4 sm:px-0"
              variants={itemVariants}
            >
              <h1 className="text-3xl xs:text-4xl sm:text-6xl font-semibold leading-tight text-balance">
                Find New Restaurants
                <br className="sm:hidden" />{" "}
                <span style={focusStyle} className="sm:mt-2 inline-block">
                  before they open
                </span>
              </h1>
            </motion.div>
            <motion.p
              className="mt-4 sm:mt-6 text-[11px] sm:text-base text-slate-600 max-w-[90%] mx-auto"
              variants={itemVariants}
            >
              Get to new restaurants first.{" "}
              <span className="font-semibold text-slate-700">
                Close deals before your competitors even know they exist.
              </span>
            </motion.p>

            <motion.div
              className="flex flex-row flex-wrap justify-center gap-2 sm:gap-3"
              variants={itemVariants}
            >
              <button
                onClick={() => {
                  trackEvent("CTA Clicked", {
                    cta_text: "See Leads in Your Territory",
                    cta_location: "hero",
                  });
                  router.push(session ? "/restaurantmap" : "/sign-up");
                }}
                className="group inline-flex items-center justify-center gap-1 sm:gap-2 rounded-xl bg-[#10B981] px-3 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-[#10B981]/25 transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-[#0ea568] hover:shadow-xl hover:shadow-[#10B981]/30 animate-glow-pulse"
              >
                See Leads in Your Territory
                <ArrowUpRight
                  size={14}
                  className="transition-transform duration-200 group-hover:translate-x-0.5 sm:w-4 sm:h-4"
                />
              </button>
              <a
                href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent("CTA Clicked", {
                    cta_text: "Book Demo",
                    cta_location: "hero",
                  });
                }}
                className="inline-flex items-center justify-center gap-1 sm:gap-2 rounded-xl bg-white border border-slate-300 px-3 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:border-slate-400 hover:shadow-md"
              >
                <Calendar size={14} className="sm:w-4 sm:h-4" />
                <span className="sm:hidden">Book Demo</span>
                <span className="hidden sm:inline">See How It Works — 15 min</span>
              </a>
            </motion.div>

            {/* HeroMap inserted here */}
            <motion.div className="w-full mt-4 px-0" variants={itemVariants}>
              <HeroMap />
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Additional Sections */}
      <StatsSection />
      <WhatItDoesSection />
      <SignalSourcesSection />
      <LeadShowcaseSection />
      <FinalCTASection calendlyUrl="https://calendly.com/matt-openingsignal/openingsignal-demo-remote" />
      <Footer />
    </div>
  );
}
