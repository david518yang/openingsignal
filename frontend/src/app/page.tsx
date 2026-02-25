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
} from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { Session } from "@supabase/supabase-js";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const valueBlocks = [
  {
    title: "Start with leads likely to buy now",
    body: "See which operators are actively in-market, so your reps spend time where deals can actually move.",
  },
  {
    title: "Lead with the need they already have",
    body: "Every record shows what they are evaluating, so outreach feels relevant from the first touch.",
  },
  {
    title: "Run a clean path to close",
    body: "Work each account by stage, priority, and next step in one view, from first contact to signed deal.",
  },
];

const marketplaceNeeds = [
  {
    restaurant: "Northside Pasta Lab",
    market: "Silver Lake",
    category: "POS",
    need: "KDS + handheld checkout rollout",
    stage: "Permit Approved",
    stageClass: "bg-amber-100 text-amber-800",
    buyerSignal: "Active buying",
    verified: "Operator RFP activity + permit scope",
    freshness: "Verified 3h ago",
  },
  {
    restaurant: "Casa Mar Azul",
    market: "Echo Park",
    category: "Food Distribution",
    need: "Seafood + produce distributor shortlist",
    stage: "Health Pre-Inspection",
    stageClass: "bg-emerald-100 text-emerald-800",
    buyerSignal: "Vendor review in progress",
    verified: "Ordering setup request from ownership",
    freshness: "Verified today",
  },
  {
    restaurant: "Clover & Smoke BBQ",
    market: "Culver City",
    category: "Equipment",
    need: "Ventilation + line equipment package",
    stage: "Build-Out Active",
    stageClass: "bg-indigo-100 text-indigo-800",
    buyerSignal: "Scope finalized",
    verified: "Contractor filings + operator confirmation",
    freshness: "Verified 7h ago",
  },
  {
    restaurant: "Cafe Solstice",
    market: "West Hollywood",
    category: "Payroll",
    need: "Tip-compliant payroll and onboarding stack",
    stage: "Entity + Lease Finalized",
    stageClass: "bg-slate-200 text-slate-700",
    buyerSignal: "Budget planning",
    verified: "Hiring pulse + manager call notes",
    freshness: "Verified yesterday",
  },
  {
    restaurant: "Yuzu Nori Bar",
    market: "Santa Monica",
    category: "Alcohol Distribution",
    need: "Wine and sake supplier onboarding",
    stage: "ABC Pending",
    stageClass: "bg-rose-100 text-rose-700",
    buyerSignal: "Program sourcing",
    verified: "ABC filing + beverage program notes",
    freshness: "Verified 1d ago",
  },
];

const heroSourceLogos = [
  { src: "/icons/google-maps.png", alt: "Google Maps" },
  { src: "/icons/yelp_icon.svg", alt: "Yelp" },
  { src: "/icons/Instagram_icon.png", alt: "Instagram" },
  { src: "/icons/whatnow.png", alt: "What Now" },
  { src: "/icons/eater.svg", alt: "Eater" },
];

const heroLeadStages = [
  { label: "Business", complete: true },
  { label: "Permit", complete: true },
  { label: "Health", complete: false },
  { label: "Alcohol", complete: false },
  { label: "Opening", complete: false },
];

const stagePlaybook = [
  {
    stage: "Entity Filed",
    window: "Early planning",
    signal: "New LLC/corp + restaurant intent indicators",
    action: "Lead with planning systems and setup partners",
    tone: "bg-slate-200 text-slate-700",
  },
  {
    stage: "Permit + Build-Out",
    window: "Build phase",
    signal: "Kitchen, MEP, and TI permits with budget scope",
    action: "Position equipment, POS, and infrastructure offers",
    tone: "bg-amber-100 text-amber-800",
  },
  {
    stage: "Pre-Opening Ops",
    window: "Launch prep",
    signal: "Health pre-inspection, ABC progress, hiring bursts",
    action: "Close payroll, distribution, and launch enablement",
    tone: "bg-emerald-100 text-emerald-800",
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
        <section className="w-full px-4 pb-8 sm:px-8 sm:pb-12 lg:px-14">
          <motion.div
            className="mx-auto mt-24 grid max-w-7xl items-start gap-5 lg:grid-cols-12"
            initial="hidden"
            animate="visible"
            variants={containerVariants}
          >
            <motion.div
              className="rounded-3xl border border-white/70 bg-white/85 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-8 lg:col-span-7"
              variants={itemVariants}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700">
                Restaurant Buyer Signals
              </span>
              <h1 className="mt-5 text-balance text-3xl font-semibold leading-tight sm:text-5xl lg:text-[3.25rem]">
                Know who is buying
                <span className="mt-2 block text-slate-500">
                  before they open.
                </span>
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Save time finding high-intent restaurant buyers. See verified
                needs and pre-opening stage in one marketplace view for your
                territory.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <button
                  onClick={() => {
                    trackEvent("CTA Clicked", {
                      cta_text: "See High-Intent Buyers",
                      cta_location: "hero",
                    });
                    router.push(session ? "/restaurantmap" : "/sign-up");
                  }}
                  className="group inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl"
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
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md"
                >
                  <Calendar size={16} />
                  Book 15-min Demo
                </a>
              </div>

              <div className="mt-6 grid gap-2 text-sm text-slate-700 sm:grid-cols-3">
                <div className="inline-flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  Who is buying
                </div>
                <div className="inline-flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  What they need
                </div>
                <div className="inline-flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  When to reach out
                </div>
              </div>

              <div className="mt-7 border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Used by teams selling into opening restaurants
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-6">
                  <Image
                    src="/logos/sysco.png"
                    alt="Sysco"
                    width={160}
                    height={40}
                    className="h-8 w-auto object-contain"
                  />
                  <Image
                    src="/logos/paychex.png"
                    alt="Paychex"
                    width={138}
                    height={30}
                    className="h-6 w-auto object-contain"
                  />
                </div>
              </div>
            </motion.div>

            <motion.div
              className="rounded-3xl border border-white/70 bg-slate-900 p-5 text-white shadow-xl shadow-slate-900/20 lg:col-span-5 lg:p-6"
              variants={itemVariants}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-200">
                    Live Signal Brief
                  </p>
                  <h2 className="mt-2 text-xl font-semibold">
                    One lead, fully explained
                  </h2>
                </div>
                <div className="rounded-full border border-emerald-300/40 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                  Verified
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-white/15 bg-white/95 p-4 text-slate-900">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">Boo&apos;s Silverlake</p>
                    <p className="text-xs text-slate-500">
                      1411 W Sunset Blvd, Los Angeles
                    </p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    Jan-Apr 2026
                  </span>
                </div>
                <p className="mt-3 text-sm font-medium text-slate-800">
                  Needs now: POS setup and payroll onboarding before opening
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-100 px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Buyer Signal
                    </p>
                    <p className="text-xs font-semibold text-slate-800">
                      Vendor review in progress
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-100 px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Building Permit
                    </p>
                    <p className="text-xs font-semibold text-slate-800">
                      $95K tenant improvement
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-100 px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Alcohol License
                    </p>
                    <p className="text-xs font-semibold text-slate-800">
                      Type 47 pending
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-100 px-2.5 py-2">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Last Verified
                    </p>
                    <p className="text-xs font-semibold text-slate-800">
                      Today, 3:12 PM
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Timeline
                  </p>
                  <div className="mt-2 flex items-center">
                    {heroLeadStages.map((stage, index) => (
                      <div
                        key={stage.label}
                        className="flex flex-1 items-center last:flex-none"
                      >
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                              stage.complete
                                ? "bg-emerald-500 text-white"
                                : "bg-slate-200 text-slate-400"
                            }`}
                          >
                            {stage.complete ? "✓" : "•"}
                          </div>
                          <span
                            className={`mt-1 text-[9px] font-medium ${
                              stage.complete ? "text-slate-700" : "text-slate-500"
                            }`}
                          >
                            {stage.label}
                          </span>
                        </div>
                        {index < heroLeadStages.length - 1 ? (
                          <div
                            className={`mb-4 h-0.5 flex-1 ${
                              stage.complete ? "bg-emerald-500" : "bg-slate-200"
                            }`}
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-300">
                  Verified From
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {heroSourceLogos.map((source) => (
                    <span
                      key={source.alt}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2 py-1"
                    >
                      <Image
                        src={source.src}
                        alt={source.alt}
                        width={14}
                        height={14}
                        className="h-3.5 w-3.5 object-contain"
                      />
                      <span className="text-[10px] text-slate-200">{source.alt}</span>
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => router.push(session ? "/restaurantmap" : "/sign-up")}
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cyan-100 transition-colors hover:text-white"
              >
                Open full territory marketplace
                <ArrowRight size={15} />
              </button>
            </motion.div>
          </motion.div>

          <motion.div
            className="mx-auto mt-6 max-w-7xl rounded-3xl border border-white/70 bg-white/80 p-3 shadow-xl shadow-slate-900/5 sm:p-5"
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

        <section className="px-4 py-10 sm:px-8 sm:py-14 lg:px-14">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Close high-intent leads faster
              </p>
              <h2 className="mt-3 text-2xl font-semibold leading-tight sm:text-4xl">
                Less list building, more conversations that close.
              </h2>
            </div>
            <div className="mt-7 grid gap-4 lg:grid-cols-3">
              {valueBlocks.map((block) => (
                <motion.div
                  key={block.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.45,
                    ease: [0.25, 0.46, 0.45, 0.94],
                  }}
                >
                  <h3 className="text-lg font-semibold text-slate-900">
                    {block.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {block.body}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-4 pb-10 sm:px-8 sm:pb-14 lg:px-14">
          <div className="mx-auto max-w-7xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:p-7">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Verified Needs Board
                </p>
                <h3 className="mt-1 text-xl font-semibold text-slate-900">
                  Marketplace view across categories and stages
                </h3>
              </div>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                Verified by operator and stage signals
              </span>
            </div>

            <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
              <div className="min-w-[860px]">
                <div className="grid grid-cols-12 bg-slate-50 px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <span className="col-span-3">Restaurant / Market</span>
                  <span className="col-span-3">Verified Need</span>
                  <span className="col-span-2">Pre-open Stage</span>
                  <span className="col-span-2">Buyer Signal</span>
                  <span className="col-span-2">Verification</span>
                </div>
                {marketplaceNeeds.map((lead) => (
                  <div
                    key={`${lead.restaurant}-${lead.category}`}
                    className="grid grid-cols-12 border-t border-slate-100 px-4 py-3 text-sm"
                  >
                    <div className="col-span-3 pr-3">
                      <p className="font-semibold text-slate-900">{lead.restaurant}</p>
                      <p className="text-xs text-slate-500">{lead.market}</p>
                    </div>
                    <div className="col-span-3 pr-3">
                      <p className="font-medium text-slate-800">{lead.need}</p>
                      <p className="text-xs text-slate-500">{lead.category}</p>
                    </div>
                    <div className="col-span-2 pr-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${lead.stageClass}`}
                      >
                        {lead.stage}
                      </span>
                    </div>
                    <div className="col-span-2 pr-3">
                      <p className="text-xs font-medium text-slate-700">{lead.buyerSignal}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-slate-600">{lead.verified}</p>
                      <p className="text-[11px] text-slate-400">{lead.freshness}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="px-4 pb-12 sm:px-8 sm:pb-16 lg:px-14">
          <div className="mx-auto max-w-7xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Pre-opening stage intelligence
            </p>
            <h3 className="mt-2 text-2xl font-semibold text-slate-900 sm:text-3xl">
              Know what to sell at every opening stage
            </h3>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
              Openingsignal tracks progression from legal setup through
              build-out and launch readiness, so your team can sequence outreach
              around actual readiness instead of guessing timing.
            </p>

            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {stagePlaybook.map((step) => (
                <div
                  key={step.stage}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
                >
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${step.tone}`}
                  >
                    {step.stage}
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-900">
                    {step.window}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">{step.signal}</p>
                  <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Best move
                    </p>
                    <p className="mt-1 text-sm text-slate-800">{step.action}</p>
                  </div>
                </div>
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
