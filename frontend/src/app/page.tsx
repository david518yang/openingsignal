"use client";

import HeroMap from "@/components/landing/HeroMap";
import HeroCarousel from "@/components/landing/HeroCarousel";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase-client";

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

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  return (
    <div className="flex flex-col bg-[#d4d7dd] text-slate-900">
      <section className="pb-6 pt-4 w-full px-6 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-5xl">
          <header className="mb-8 flex items-center justify-between">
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
                className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
              >
                {session ? "Dashboard" : "Sign In"}
              </Link>
              <Link
                href={session ? "/restaurantmap" : "/sign-up"}
                className="inline-flex items-center gap-2 rounded-full bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-[#3B82F6]/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#2563eb] hover:shadow-lg hover:shadow-[#3B82F6]/30"
              >
                Find Leads
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </header>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 text-center sm:mt-12">
            <div className="space-y-3 max-w-3xl">
              <h1 className="text-4xl font-semibold leading-tight sm:text-6xl">
                Find New Restaurants
                <br />
                <span style={focusStyle} className="mt-1 inline-block">
                  before they open
                </span>
              </h1>
              <p className="mt-6 text-sm text-slate-600">
                OpeningSignal surfaces early restaurant leads across LA by
                <br />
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

            <div className="mt-2 w-full max-w-4xl">
              <HeroCarousel />
            </div>
          </div>
        </div>
      </section>

      <section className="w-full px-6 pb-32 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-5xl">
          <HeroMap />
        </div>
      </section>
    </div>
  );
}
