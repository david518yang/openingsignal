"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Clock,
  Users,
  Lock,
  BarChart3,
  Network,
  Target,
  Database,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase-client";
import Header from "./Header";
import Footer from "./Footer";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

type IconType =
  | "clock"
  | "calendar"
  | "users"
  | "lock"
  | "chart"
  | "network"
  | "target";

interface PainPoint {
  icon: IconType;
  headline: string;
  tooltip?: string;
}

interface UseCase {
  icon: IconType;
  title: string;
}

interface Insight {
  text: string;
  highlight?: string;
}

interface ROIBreakeven {
  deals: number;
  label: string;
}

interface ROIItem {
  label: string;
  value: string;
}

interface HeroBadge {
  label: string;
  value: string;
}

interface FAQ {
  question: string;
  answer: string;
}

interface StrikeZone {
  timing: string;
  phase: string;
  uxHook: string;
  valueProposition: string;
  image?: string;
}

interface TimelineStep {
  event: string;
  timing?: string;
}

interface IndustryPageProps {
  headline: string;
  badges: HeroBadge[];
  strikeZone: StrikeZone;
  timelineSteps: TimelineStep[];
  engageAt: number;
  insight: Insight;
  painPoints: PainPoint[];
  dataSources: string[];
  useCases: UseCase[];
  roiBreakeven: ROIBreakeven;
  roiItems: ROIItem[];
  faqs: FAQ[];
  finalHeadline: string;
}

const iconMap: Record<IconType, React.ComponentType<{ className?: string }>> = {
  clock: Clock,
  calendar: Calendar,
  users: Users,
  lock: Lock,
  chart: BarChart3,
  network: Network,
  target: Target,
};

export default function IndustryPageTemplate({
  headline,
  badges,
  strikeZone,
  timelineSteps,
  engageAt,
  insight,
  painPoints,
  dataSources,
  useCases,
  roiBreakeven,
  roiItems,
  faqs,
  finalHeadline,
}: IndustryPageProps) {
  const [session, setSession] = useState<any>(null);
  const [isAnnual, setIsAnnual] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
    };
    checkSession();
  }, []);

  return (
    <div className="min-h-screen bg-[#d4d7dd] flex flex-col">
      <Header session={session} hasBanner={false} />

      <main className="flex-1">
        {/* Hero Section - With Image */}
        <section className="pt-20 pb-8 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <div className="grid lg:grid-cols-5 gap-8 items-start">
              {/* Left: Text Content */}
              <div className="lg:col-span-3">
                <div className="flex items-center gap-2 mb-3">
                  <Badge variant="secondary" className="text-xs bg-emerald-100 text-emerald-700 border-0">
                    {strikeZone.phase}
                  </Badge>
                  <span className="text-xs text-slate-500">{strikeZone.timing}</span>
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 leading-snug mb-4">
                  {strikeZone.uxHook}
                </h1>

                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  {strikeZone.valueProposition}
                </p>

                <div className="flex flex-wrap gap-3">
                  <Link
                    href={session ? "/restaurantmap" : "/sign-up"}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600"
                  >
                    Start Free Trial
                    <ArrowUpRight size={16} />
                  </Link>
                  <Link
                    href="/#lead-showcase"
                    className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                  >
                    See Sample Lead
                  </Link>
                </div>
              </div>

              {/* Right: Image */}
              <div className="lg:col-span-2 hidden lg:block">
                {strikeZone.image ? (
                  <img
                    src={strikeZone.image}
                    alt=""
                    className="w-full h-72 object-cover"
                  />
                ) : (
                  <div className="w-full h-72 bg-slate-200 flex items-center justify-center">
                    <span className="text-slate-400 text-sm">Industry Image</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Main Grid Section */}
        <section className="px-4 sm:px-6 pb-8">
          <div className="max-w-6xl mx-auto">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">

              {/* Timeline Card */}
              <div className="bg-white rounded-xl p-5 border border-slate-200 lg:col-span-2">
                <h3 className="text-sm font-semibold text-slate-900 mb-4">Opening Timeline</h3>
                <div className="flex items-start">
                  {timelineSteps.map((step, index) => (
                    <div key={index} className="flex-1 flex flex-col items-center">
                      <span className={`mb-2 text-[10px] text-center leading-tight ${
                        index === engageAt ? "font-medium text-emerald-700" : "text-slate-700"
                      }`}>
                        {step.event}
                      </span>
                      <div className="w-full flex items-center">
                        <div
                          className={`flex-1 h-0.5 ${
                            index === 0 ? "bg-transparent" : index <= engageAt ? "bg-emerald-400" : "bg-slate-200"
                          }`}
                        />
                        <div className="relative flex-shrink-0">
                          {index === engageAt && (
                            <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping opacity-75" />
                          )}
                          <div
                            className={`relative w-2.5 h-2.5 rounded-full ${
                              index === engageAt
                                ? "bg-emerald-500"
                                : index < engageAt
                                  ? "bg-emerald-400"
                                  : "bg-slate-300"
                            }`}
                          />
                        </div>
                        <div
                          className={`flex-1 h-0.5 ${
                            index === timelineSteps.length - 1 ? "bg-transparent" : index < engageAt ? "bg-emerald-400" : "bg-slate-200"
                          }`}
                        />
                      </div>
                      {step.timing && (
                        <span className="mt-1 text-[9px] text-slate-400">
                          {step.timing}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Insight Card */}
              <div className="bg-emerald-500 rounded-xl p-4 text-white">
                <h3 className="text-[10px] font-medium text-emerald-100 uppercase tracking-wide mb-2">Why It Matters</h3>
                <p className="text-sm leading-relaxed">
                  {insight.text}
                  {insight.highlight && (
                    <span className="block mt-2 text-emerald-100 font-medium">{insight.highlight}</span>
                  )}
                </p>
              </div>

              {/* Pain Points, Data Sources, Use Cases - Compact Row */}
              <div className="bg-white rounded-xl p-4 border border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Without early data</h3>
                <div className="space-y-1.5">
                  {painPoints.map((point, index) => {
                    const IconComponent = iconMap[point.icon];
                    return (
                      <div key={index} className="flex items-center gap-2">
                        <IconComponent className="w-3 h-3 text-red-400 flex-shrink-0" />
                        <span className="text-[11px] text-slate-600">{point.headline}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl p-4 border border-slate-200">
                <div className="flex items-center gap-1.5 mb-2">
                  <Database className="w-3 h-3 text-slate-400" />
                  <h3 className="text-xs font-semibold text-slate-900">Data Sources</h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {dataSources.map((source, index) => (
                    <span
                      key={index}
                      className="px-2.5 py-1.5 text-xs bg-slate-100 text-slate-600 rounded-md"
                    >
                      {source}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl p-4 border border-slate-200">
                <h3 className="text-xs font-semibold text-slate-900 mb-2">Use Cases</h3>
                <div className="space-y-1">
                  {useCases.map((useCase, index) => {
                    const IconComponent = iconMap[useCase.icon];
                    return (
                      <div key={index} className="flex items-center gap-1.5">
                        <IconComponent className="w-3 h-3 text-emerald-500" />
                        <span className="text-[11px] text-slate-700">{useCase.title}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* ROI Card - Spans 2 columns on lg */}
              <div className="bg-slate-900 rounded-xl p-5 text-white md:col-span-2 lg:col-span-2">
                <div className="flex items-end mb-4" style={{ display: 'grid', gridTemplateColumns: `repeat(${roiItems.length + 1}, 1fr)`, gap: '1rem' }}>
                  <h3 className="text-sm font-semibold" style={{ gridColumn: `span ${roiItems.length}` }}>ROI Breakdown</h3>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span className={isAnnual ? "text-slate-500" : "text-white"}>Monthly</span>
                    <button
                      onClick={() => setIsAnnual(!isAnnual)}
                      className={`relative w-7 h-4 rounded-full transition-colors ${
                        isAnnual ? "bg-emerald-500" : "bg-slate-600"
                      }`}
                    >
                      <div
                        className={`absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform ${
                          isAnnual ? "translate-x-3.5" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                    <span className={isAnnual ? "text-white" : "text-slate-500"}>Annually</span>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${roiItems.length + 1}, 1fr)`, gap: '1rem' }}>
                  {roiItems.map((item, index) => (
                    <div key={index}>
                      <div className="text-lg font-bold text-white">{item.value}</div>
                      <div className="text-xs text-slate-400">{item.label}</div>
                    </div>
                  ))}
                  <div>
                    <div className="text-lg font-bold text-white">{isAnnual ? "$79/mo" : "$99/mo"}</div>
                    <div className="text-xs text-slate-400">OpeningSignal Pro</div>
                  </div>
                </div>
              </div>

              {/* FAQ Card */}
              <div className="bg-white rounded-xl p-5 border border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">FAQ</h3>
                <Accordion type="single" collapsible className="space-y-1">
                  {faqs.slice(0, 2).map((faq, index) => (
                    <AccordionItem
                      key={index}
                      value={`item-${index}`}
                      className="border-0"
                    >
                      <AccordionTrigger className="text-xs text-slate-700 hover:no-underline py-2 font-medium">
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-xs text-slate-500 pb-2">
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>

            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="px-4 sm:px-6 pb-12">
          <div className="max-w-6xl mx-auto">
            <div className="bg-slate-100 rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{finalHeadline}</h2>
                <p className="text-sm text-slate-500 mt-1">Start your 7-day free trial today.</p>
              </div>
              <div className="flex gap-3">
                <Link
                  href={session ? "/restaurantmap" : "/sign-up"}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600"
                >
                  Get Started
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Map Preview Section */}
        <section className="px-4 sm:px-6 pb-16">
          <div className="max-w-6xl mx-auto">
            <h3 className="text-center text-lg font-semibold text-slate-900 mb-6">Everything you need to close</h3>
            <div className="rounded-xl overflow-hidden shadow-2xl border border-slate-200">
              <img
                src="/images/restaurant-map-view.png"
                alt="OpeningSignal restaurant map view"
                className="w-full h-auto"
              />
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
