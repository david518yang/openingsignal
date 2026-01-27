"use client";

import HeroMap from "@/components/landing/HeroMap";
import StatsSection from "@/components/landing/StatsSection";
import WhatItDoesSection from "@/components/landing/WhatItDoesSection";
import SignalSourcesSection from "@/components/landing/SignalSourcesSection";
import LeadShowcaseSection from "@/components/landing/LeadShowcaseSection";
import FinalCTASection from "@/components/landing/FinalCTASection";
import Footer from "@/components/landing/Footer";
import { ArrowUpRight, Calendar, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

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
  const [scrolled, setScrolled] = useState(false);
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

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
        <div className="flex items-center justify-center gap-2 text-sm font-medium">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>Live this week — Los Angeles · Orange County · San Diego</span>
        </div>
      </div>

      {/* Fixed Navbar */}
      <header className="fixed z-50 top-10 left-0 right-0 pt-10 pb-6 px-6 sm:px-12">
        <div className="w-full max-w-7xl mx-auto relative">
          {/* Rounded background that appears on scroll */}
          <div
            className={`absolute -inset-x-8 -inset-y-5 sm:-inset-x-10 rounded-2xl transition-all duration-300 ${
              scrolled
                ? "bg-white/95 backdrop-blur-sm shadow-lg opacity-100"
                : "opacity-0"
            }`}
          />
          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="text-2xl font-bold tracking-tight text-slate-900 transition-all duration-300 hover:opacity-80"
              >
                OpeningSignal
              </Link>
            </div>
            <div className="flex items-center gap-8">
              <Link
                href="/pricing"
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
              >
                Pricing
              </Link>
              <Link
                href={session ? "/restaurantmap" : "/sign-in"}
                className="text-sm font-medium text-slate-600 transition-colors duration-200 hover:text-slate-900 whitespace-nowrap"
              >
                {session ? "Dashboard" : "Sign In"}
              </Link>
              <Link
                href={session ? "/restaurantmap" : "/sign-up"}
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B82F6] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] hover:shadow-lg whitespace-nowrap"
              >
                Find Leads
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </header>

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

            {/* Coverage Area Badge */}
            <motion.div
              className="flex items-center gap-2 mt-3 text-xs sm:text-sm text-slate-500"
              variants={itemVariants}
            >
              <MapPin size={14} className="text-emerald-500" />
              <span>
                Now covering{" "}
                <span className="font-medium text-slate-700">Los Angeles</span>{" "}
                ·{" "}
                <span className="font-medium text-slate-700">
                  Orange County
                </span>{" "}
                · <span className="font-medium text-slate-700">San Diego</span>
              </span>
            </motion.div>
            <motion.div
              className="flex flex-col sm:flex-row flex-wrap justify-center gap-3"
              variants={itemVariants}
            >
              <Link
                href={session ? "/restaurantmap" : "/sign-up"}
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-[#10B981] px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-[#10B981]/25 transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-[#0ea568] hover:shadow-xl hover:shadow-[#10B981]/30 animate-glow-pulse"
              >
                See Leads in Your Territory
                <ArrowUpRight
                  size={16}
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
              <a
                href="https://calendly.com/matt-openingsignal"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:border-slate-400 hover:shadow-md"
              >
                <Calendar size={16} />
                See How It Works — 15 min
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
      <FinalCTASection calendlyUrl="https://calendly.com/matt-openingsignal" />
      <Footer />
    </div>
  );
}
