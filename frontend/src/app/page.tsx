"use client";

import Footer from "@/components/landing/Footer";
import Header from "@/components/landing/Header";
import HeroMap from "@/components/landing/HeroMap";
import { trackEvent } from "@/lib/mixpanel";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock3,
  Search,
  Wine,
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { Session } from "@supabase/supabase-js";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const marketplaceNeeds = [
  {
    restaurant: "Northside Pasta Lab",
    market: "Silver Lake",
    image: "/images/point-of-sale.jpg",
    service: "POS + KDS",
    bid: "KDS terminals + handheld checkout setup",
    stage: "Build-Out Active",
    stageTone: "bg-amber-100 text-amber-800 border-amber-200",
    opensIn: "36 days",
    bidWindow: "Open 4 days",
    budget: "$24k-$38k",
    scope: "80-seat full service",
  },
  {
    restaurant: "Westline Grill House",
    market: "Culver City",
    image: "/images/payroll.jpg",
    service: "Payroll",
    bid: "Payroll + tip compliance onboarding",
    stage: "Health Pre-Inspection",
    stageTone: "bg-emerald-100 text-emerald-800 border-emerald-200",
    opensIn: "14 days",
    bidWindow: "Open 2 days",
    budget: "$900-$1.4k/mo",
    scope: "55 launch staff",
  },
  {
    restaurant: "Sunset Bento Kitchen",
    market: "Koreatown",
    image: "/images/loyalty.jpg",
    service: "Loyalty",
    bid: "Rewards app + SMS sign-up flow",
    stage: "Permit Signed-Off",
    stageTone: "bg-sky-100 text-sky-800 border-sky-200",
    opensIn: "27 days",
    bidWindow: "Open 5 days",
    budget: "$6k-$12k",
    scope: "65-seat fast casual",
  },
  {
    restaurant: "Harborline Oyster Bar",
    market: "Long Beach",
    image: "/images/alcohol-distribution.jpg",
    service: "Alcohol Distributor",
    bid: "Wine + spirits distributor onboarding",
    stage: "ABC 41 Passed",
    stageTone: "bg-amber-100 text-amber-800 border-amber-200",
    opensIn: "19 days",
    bidWindow: "Open 3 days",
    budget: "$8k-$14k/mo",
    scope: "95-seat bar + dining",
  },
  {
    restaurant: "Fresco Verde Trattoria",
    market: "Pasadena",
    image: "/images/food-distributors.jpg",
    service: "Food Distribution",
    bid: "Produce + proteins primary vendor bid",
    stage: "Pre-Opening Ops",
    stageTone: "bg-emerald-100 text-emerald-800 border-emerald-200",
    opensIn: "22 days",
    bidWindow: "Open 4 days",
    budget: "$18k-$26k/mo",
    scope: "120-seat upscale casual",
  },
  {
    restaurant: "Riverside Smokehouse",
    market: "Downtown LA",
    image: "/images/equipment.jpg",
    service: "Kitchen Equipment",
    bid: "Line equipment + final install package",
    stage: "Final Plan Check",
    stageTone: "bg-indigo-100 text-indigo-800 border-indigo-200",
    opensIn: "31 days",
    bidWindow: "Open 6 days",
    budget: "$42k-$68k",
    scope: "110-seat full service",
  },
];

const heroSourceLogos = [
  { src: "/icons/google-maps.png", alt: "Google Maps" },
  { src: "/icons/yelp_icon.svg", alt: "Yelp" },
  { src: "/icons/Instagram_icon.png", alt: "Instagram" },
  { src: "/icons/eater.svg", alt: "Eater" },
];

const heroLeadStages = [
  {
    key: "business-registration",
    labelTop: "Business",
    labelBottom: "Registration",
    complete: true,
  },
  {
    key: "building-permit",
    labelTop: "Building",
    labelBottom: "Permit",
    complete: true,
  },
  {
    key: "alcohol-license",
    labelTop: "Alcohol",
    labelBottom: "License",
    complete: false,
    pending: true,
  },
  {
    key: "health-inspection",
    labelTop: "Health",
    labelBottom: "Inspection",
    complete: false,
  },
  {
    key: "grand-opening",
    labelTop: "Grand",
    labelBottom: "Opening",
    complete: false,
  },
];

const heroLeadSignals = [
  {
    source: "LA County Public Health",
    logo: "/icons/ladph.png",
    signal: "Pre-open inspection scheduled",
    evidence: "inspection confirmed for first week of april",
    updated: "2h ago",
    tone: "border-amber-200 bg-amber-50",
  },
  {
    source: "LA Building & Safety",
    logo: "/icons/tools-icon.png",
    signal: "Construction completed",
    evidence: "Tenant Improvement construction finalized, $75k valuation",
    updated: "5d ago",
    tone: "border-emerald-200 bg-emerald-50",
  },
  {
    source: "California ABC",
    logo: "/icons/caabc.png",
    signal: "Type 47 pending",
    evidence: "Type 47 enables on-sale beer, wine, and spirits at eating places.",
    updated: "20d ago",
    tone: "border-amber-200 bg-amber-50",
  },
];

export default function LandingPage() {
  const [session, setSession] = useState<Session | null>(null);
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
    <div
      id="landing-page"
      className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#edf1f5] text-slate-900"
    >
      <div className="fixed z-[60] top-0 left-0 right-0 bg-slate-800 px-4 py-2 text-center text-white">
        <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium sm:gap-2 sm:text-sm">
          <span className="relative flex h-2 w-2 flex-shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
          </span>
          <span>
            Live Now in Los Angeles, Orange County, San Diego, San Bernardino
          </span>
        </div>
      </div>

      <Header session={session} />

      <main className="relative z-10 flex-1 pt-20">
        <section className="w-full px-4 pb-6 sm:px-8 sm:pb-10 lg:px-14">
          <motion.div
            className="mx-auto mt-24 grid max-w-7xl items-start gap-5 lg:grid-cols-12"
            initial="hidden"
            animate="visible"
            variants={containerVariants}
          >
            <motion.div
              className="lg:col-span-7 lg:pr-6"
              variants={itemVariants}
            >
              <h1 className="mt-4 text-balance text-5xl font-semibold leading-[1] sm:text-[4.2rem] lg:text-[4.85rem]">
                <span className="inline text-slate-900">
                  Find new restaurants
                </span>
                <span className="mt-3 block text-slate-700">
                  before they open.
                </span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Save time finding high-intent restaurant buyers. See verified
                needs and pre-opening stage in one view for your
                territory.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  onClick={() => {
                    trackEvent("CTA Clicked", {
                      cta_text: "See High-Intent Buyers",
                      cta_location: "hero",
                    });
                    router.push(session ? "/restaurantmap" : "/sign-up");
                  }}
                  className="group inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
                >
                  See High-Intent Buyers
                  <ArrowUpRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </button>
                <a
                  href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent("CTA Clicked", {
                      cta_text: "Book 15-min Demo",
                      cta_location: "hero",
                    });
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-7 py-3.5 text-base font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md"
                >
                  <Calendar size={16} />
                  Book 15-min Demo
                </a>
              </div>

              <div className="mt-7 grid gap-2.5 text-[15px] text-slate-700 sm:grid-cols-3">
                <div className="inline-flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                  Verified signals
                </div>
                <div className="inline-flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                  Current data
                </div>
                <div className="inline-flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-emerald-600" />
                  High intent leads
                </div>
              </div>

              <div className="mt-8 border-t border-slate-200 pt-5">
                <p className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Used by teams selling into opening restaurants
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-7">
                  <Image
                    src="/logos/sysco.png"
                    alt="Sysco"
                    width={160}
                    height={40}
                    className="h-9 w-auto object-contain"
                  />
                  <Image
                    src="/logos/paychex.png"
                    alt="Paychex"
                    width={138}
                    height={30}
                    className="h-7 w-auto object-contain"
                  />
                </div>
              </div>
            </motion.div>

            <motion.div
              className="mx-auto w-full max-w-[34rem] text-slate-900 lg:col-span-5 lg:mx-0 lg:justify-self-end lg:max-w-[30rem]"
              variants={itemVariants}
            >
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xl font-semibold leading-tight">
                      Boo&apos;s Silverlake
                    </p>
                    <p className="mt-0.5 text-sm text-slate-500">
                      1411 W Sunset Blvd, Los Angeles
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    Mar 19-Apr 18
                  </span>
                </div>
                <p className="mt-3.5 text-sm font-medium text-slate-800">
                  Needs now: POS setup and payroll onboarding before opening
                </p>
                <div className="mt-3 flex w-full flex-col gap-2">
                  {heroLeadSignals.map((signal) => (
                    <div
                      key={`${signal.source}-${signal.signal}`}
                      className={`w-full rounded-xl border px-2.5 py-2 ${signal.tone}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          <Image
                            src={signal.logo}
                            alt={signal.source}
                            width={12}
                            height={12}
                            className="h-3 w-3 object-contain"
                          />
                          {signal.source}
                        </span>
                        <span className="inline-flex max-w-[56%] items-center justify-end gap-1 text-right text-[11px] font-semibold text-slate-900">
                          {signal.source === "California ABC" && (
                            <Wine className="h-3 w-3 shrink-0 text-amber-700" />
                          )}
                          <span className="truncate">{signal.signal}</span>
                        </span>
                      </div>
                      <div className="mt-1 flex items-end justify-between gap-2">
                        <p
                          className="min-w-0 flex-1 truncate text-[10px] leading-tight text-slate-600"
                          title={signal.evidence}
                        >
                          {signal.evidence}
                        </p>
                        <span className="shrink-0 text-[10px] font-medium leading-tight text-slate-500">
                          {signal.updated}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Timeline
                  </p>
                  <div className="mt-2 grid grid-cols-5">
                    {heroLeadStages.map((stage, index) => (
                      <div key={stage.key} className="relative flex flex-col items-center text-center">
                        {index < heroLeadStages.length - 1 ? (
                          <span
                            className={`pointer-events-none absolute left-1/2 top-2.5 h-0.5 w-full -translate-y-1/2 ${
                              stage.complete
                                ? "bg-emerald-500"
                                : stage.pending
                                ? "bg-amber-300"
                                : "bg-slate-200"
                            }`}
                          />
                        ) : null}
                        <div
                          className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                            stage.complete
                              ? "bg-emerald-500 text-white"
                              : stage.pending
                              ? "bg-amber-200 text-amber-800"
                              : "bg-slate-200 text-slate-400"
                          }`}
                        >
                          {stage.complete ? "✓" : "•"}
                        </div>
                        <span
                          className={`mt-1.5 text-[9px] font-medium leading-[1.15] ${
                            stage.complete
                              ? "text-slate-700"
                              : stage.pending
                              ? "text-amber-700"
                              : "text-slate-500"
                          }`}
                        >
                          <span className="block">{stage.labelTop}</span>
                          <span className="block">{stage.labelBottom}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mt-4 text-right text-[10px] font-medium uppercase tracking-wide text-slate-500">
                  Updated 3h ago
                </p>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  Verified From
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {heroSourceLogos.map((source) => (
                    <span
                      key={source.alt}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1"
                    >
                      <Image
                        src={source.src}
                        alt={source.alt}
                        width={14}
                        height={14}
                        className="h-3.5 w-3.5 object-contain"
                      />
                      <span className="text-[10px] text-slate-700">{source.alt}</span>
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => router.push(session ? "/restaurantmap" : "/sign-up")}
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-sky-700 transition-colors hover:text-sky-800"
              >
                Open full territory view
                <ArrowRight size={15} />
              </button>
            </motion.div>
          </motion.div>

          <motion.div
            className="mx-auto mt-12 max-w-7xl rounded-3xl border border-white/70 bg-white/80 p-3 shadow-xl shadow-slate-900/5 sm:mt-14 sm:p-5 lg:mt-16"
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.55,
              ease: [0.25, 0.46, 0.45, 0.94],
            }}
          >
            <div className="mb-3 flex flex-col justify-between gap-3 px-1 sm:flex-row sm:items-center sm:px-0">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.1em] text-slate-500 sm:text-base">
                  Territory Restaurant Map View
                </p>
                <p className="mt-1 text-base text-slate-600 sm:text-lg">
                  Explore opportunities by verified need, buyer signal, and
                  opening stage in one workspace.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 size={14} />
                Signals are validated before surfacing
              </span>
            </div>
            <HeroMap />
          </motion.div>
        </section>

        <section className="px-4 pb-10 sm:px-8 sm:pb-14 lg:px-14">
          <div className="mx-auto max-w-7xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:p-7">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Live Vendor Marketplace
                </p>
                <h3 className="mt-1 text-xl font-semibold text-slate-900 sm:text-2xl">
                  Open bids from restaurants preparing to launch
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Prioritized by opening stage, time-to-open, and estimated
                  service budget.
                </p>
              </div>
              <div className="w-full lg:max-w-md">
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-500">
                  <Search size={15} className="text-slate-400" />
                  <span>Search for locations and services...</span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {marketplaceNeeds.slice(0, 3).map((lead) => (
                <motion.article
                  key={`${lead.restaurant}-${lead.service}`}
                  className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.45,
                    ease: [0.25, 0.46, 0.45, 0.94],
                  }}
                >
                  <div className="relative h-36 overflow-hidden rounded-xl border border-slate-200">
                    <Image
                      src={lead.image}
                      alt={`${lead.restaurant} open vendor bid`}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />
                    <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-700">
                      Open Bid
                    </span>
                    <span
                      className={`absolute right-2 top-2 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${lead.stageTone}`}
                    >
                      {lead.stage}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-lg font-semibold leading-tight text-slate-900">
                          {lead.restaurant}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {lead.market} • {lead.scope}
                        </p>
                      </div>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {lead.service}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-slate-800">
                      {lead.bid}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Opens In
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-slate-800">
                          <Clock3 size={12} className="text-slate-500" />
                          {lead.opensIn}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Est. Budget
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-800">
                          {lead.budget}
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] font-medium text-slate-500">
                      {lead.bidWindow}
                    </p>
                  </div>
                </motion.article>
              ))}
              {marketplaceNeeds.slice(3).map((lead) => (
                <motion.article
                  key={`${lead.restaurant}-${lead.service}`}
                  className="hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md md:block"
                  initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.45,
                    ease: [0.25, 0.46, 0.45, 0.94],
                  }}
                >
                  <div className="relative h-36 overflow-hidden rounded-xl border border-slate-200">
                    <Image
                      src={lead.image}
                      alt={`${lead.restaurant} open vendor bid`}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/35 via-transparent to-transparent" />
                    <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-slate-700">
                      Open Bid
                    </span>
                    <span
                      className={`absolute right-2 top-2 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${lead.stageTone}`}
                    >
                      {lead.stage}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-lg font-semibold leading-tight text-slate-900">
                          {lead.restaurant}
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {lead.market} • {lead.scope}
                        </p>
                      </div>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {lead.service}
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-medium text-slate-800">
                      {lead.bid}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Opens In
                        </p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-sm font-semibold text-slate-800">
                          <Clock3 size={12} className="text-slate-500" />
                          {lead.opensIn}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Est. Budget
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-800">
                          {lead.budget}
                        </p>
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] font-medium text-slate-500">
                      {lead.bidWindow}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-12 sm:px-8 sm:pb-16 lg:px-14">
          <motion.div
            className="mx-auto max-w-7xl overflow-hidden rounded-3xl border border-slate-900 bg-slate-900 px-6 py-10 text-white shadow-xl shadow-slate-900/25 sm:px-10"
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.45,
              ease: [0.25, 0.46, 0.45, 0.94],
            }}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-200">
              Run outbound on signals you can trust
            </p>
            <h3 className="mt-2 max-w-3xl text-2xl font-semibold leading-tight sm:text-4xl">
              Turn verified restaurant demand into pipeline before competitors
              even know the deal exists.
            </h3>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <button
                onClick={() => {
                  trackEvent("CTA Clicked", {
                    cta_text: "Open My Territory",
                    cta_location: "final",
                  });
                  router.push(session ? "/restaurantmap" : "/sign-up");
                }}
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-400"
              >
                Open My Territory
                <ArrowUpRight
                  size={16}
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </button>
              <a
                href="https://calendly.com/matt-openingsignal/openingsignal-demo-remote"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackEvent("CTA Clicked", {
                    cta_text: "Talk to Sales",
                    cta_location: "final",
                  });
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/20"
              >
                Talk to Sales
                <Calendar size={16} />
              </a>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-300" />
                Start free with live territory filters
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-300" />
                No credit card required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-300" />
                CRM export-ready opportunities
              </span>
            </div>
          </motion.div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
