"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Clock,
  Users,
  Lock,
  BarChart3,
  Network,
  Target,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import { captureWarmLeadEvent } from "@/lib/marketing-capture";
import { trackEvent } from "@/lib/mixpanel";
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
  badges?: { label: string; value: string }[];
  strikeZone: StrikeZone;
  timelineSteps: TimelineStep[];
  engageAt: number;
  insight: { text: string; highlight?: string };
  painPoints: PainPoint[];
  dataSources?: string[];
  useCases?: { icon: IconType; title: string }[];
  roiBreakeven?: { deals: number; label: string };
  roiItems?: { label: string; value: string }[];
  faqs: FAQ[];
  finalHeadline: string;
}

function FaqJsonLd({ items }: { items: FAQ[] }) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
      }}
    />
  );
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
  strikeZone,
  timelineSteps,
  engageAt,
  insight,
  painPoints,
  faqs,
  finalHeadline,
}: IndustryPageProps) {
  const [session, setSession] = useState<any>(null);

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

  const handleDemoClick = (ctaLocation: string) => {
    trackEvent("CTA Clicked", {
      cta_text: "Book a Demo",
      cta_location: ctaLocation,
    });
    if (session?.user?.email) {
      captureWarmLeadEvent({
        eventType: "demo.intent",
        source: ctaLocation,
        email: session.user.email,
        intent: "demo",
      });
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {faqs.length > 0 && <FaqJsonLd items={faqs} />}
      <Header session={session} hasBanner={false} />

      <main className="flex-1">
        {/* Hero */}
        <section className="pt-20 pb-6 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto">
            <div className="grid lg:grid-cols-5 gap-8 items-center">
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

                <p className="text-slate-600 text-sm sm:text-base leading-relaxed mb-5 max-w-xl">
                  {strikeZone.valueProposition}
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={CALENDLY_DEMO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleDemoClick("industry_hero")}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-emerald-600 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98]"
                  >
                    <Calendar size={16} />
                    Book a Demo
                  </a>
                  {session ? (
                    <Link
                      href="/restaurantmap"
                      className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
                    >
                      Open Map
                      <ArrowRight size={14} />
                    </Link>
                  ) : null}
                </div>
              </div>

              <div className="lg:col-span-2">
                {strikeZone.image ? (
                  <Image
                    src={strikeZone.image}
                    alt={`${strikeZone.phase} industry illustration`}
                    width={600}
                    height={400}
                    className="w-full h-auto rounded-xl object-cover"
                    sizes="(max-width: 1024px) 100vw, 40vw"
                  />
                ) : (
                  <div className="w-full aspect-[3/2] bg-slate-100 rounded-xl" />
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Timeline + Insight */}
        <section className="px-4 sm:px-6 pb-5">
          <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-4">
            {/* Timeline */}
            <div className="bg-white rounded-xl p-5 border border-slate-200 md:col-span-2">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">When to engage</h2>
              <div className="flex items-start">
                {timelineSteps.map((step, index) => (
                  <div key={step.event} className="flex-1 flex flex-col items-center">
                    <span className={`mb-2 text-[10px] sm:text-xs text-center leading-tight ${
                      index === engageAt ? "font-semibold text-emerald-700" : "text-slate-600"
                    }`}>
                      {step.event}
                    </span>
                    <div className="w-full flex items-center">
                      <div className={`flex-1 h-0.5 ${
                        index === 0 ? "bg-transparent" : index <= engageAt ? "bg-emerald-400" : "bg-slate-200"
                      }`} />
                      <div className="relative flex-shrink-0">
                        {index === engageAt && (
                          <div className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping opacity-75" />
                        )}
                        <div className={`relative w-2.5 h-2.5 rounded-full ${
                          index === engageAt ? "bg-emerald-500"
                          : index < engageAt ? "bg-emerald-400"
                          : "bg-slate-300"
                        }`} />
                      </div>
                      <div className={`flex-1 h-0.5 ${
                        index === timelineSteps.length - 1 ? "bg-transparent" : index < engageAt ? "bg-emerald-400" : "bg-slate-200"
                      }`} />
                    </div>
                    {step.timing && (
                      <span className="mt-1 text-[10px] sm:text-xs text-slate-400">{step.timing}</span>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-right text-[10px] text-slate-400">Example timeline. Actual timing varies by location.</p>
            </div>

            {/* Insight */}
            <div className="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
              <h2 className="text-[10px] font-semibold text-emerald-700 uppercase tracking-wide mb-2">The real window</h2>
              <p className="text-sm leading-relaxed text-slate-700">{insight.text}</p>
              {insight.highlight && (
                <span className="block mt-3 text-emerald-600 font-medium text-sm">{insight.highlight}</span>
              )}
            </div>
          </div>
        </section>

        {/* Pain Points + FAQ */}
        <section className="px-4 sm:px-6 pb-5">
          <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-xl p-5 border border-slate-200">
              <h2 className="text-xs font-semibold text-slate-900 mb-3">Without early data</h2>
              <div className="space-y-2.5">
                {painPoints.map((point) => {
                  const Icon = iconMap[point.icon];
                  return (
                    <div key={point.headline} className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      <span className="text-sm text-slate-600">{point.headline}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {faqs.length > 0 && (
              <div className="bg-white rounded-xl p-5 border border-slate-200">
                <h2 className="text-xs font-semibold text-slate-900 mb-3">FAQ</h2>
                <Accordion type="single" collapsible className="space-y-0">
                  {faqs.map((faq) => (
                    <AccordionItem key={faq.question} value={faq.question} className="border-0">
                      <AccordionTrigger className="text-sm text-slate-700 hover:no-underline py-2 font-medium">
                        {faq.question}
                      </AccordionTrigger>
                      <AccordionContent className="text-sm text-slate-500 pb-2">
                        {faq.answer}
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            )}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="px-4 sm:px-6 pb-10">
          <div className="max-w-5xl mx-auto">
            <div className="rounded-xl p-6 border border-slate-200 border-l-4 border-l-emerald-500 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{finalHeadline}</h2>
                <p className="text-sm text-slate-500 mt-1">
                  We will walk you through live coverage in your territory.
                </p>
              </div>
              <a
                href={CALENDLY_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleDemoClick("industry_final")}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-emerald-600 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 active:scale-[0.98]"
              >
                <Calendar size={16} />
                Book a Demo
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
