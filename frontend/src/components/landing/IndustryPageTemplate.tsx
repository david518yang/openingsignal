"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowDown,
  Calendar,
  Clock,
  Users,
  Lock,
  BarChart3,
  Network,
  Target,
  Database,
  Briefcase,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase-client";
import Header from "./Header";
import Footer from "./Footer";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";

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

interface KeyMetric {
  value: number;
  suffix: string;
  label: string;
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

interface IndustryPageProps {
  // Hero
  headline: string;
  badges: HeroBadge[];

  // Timeline
  timelineSteps: string[];
  engageAt: number;
  keyMetric: KeyMetric;

  // Pain Points - NO body text
  painPoints: PainPoint[];

  // Data Sources - just names
  dataSources: string[];

  // Use Cases - NO body text
  useCases: UseCase[];

  // ROI
  roiBreakeven: ROIBreakeven;
  roiItems: ROIItem[];

  // FAQ (max 2)
  faqs: FAQ[];

  // Final CTA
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

// Static metric display component
function MetricDisplay({
  value,
  suffix,
  label,
}: {
  value: number;
  suffix: string;
  label: string;
}) {
  return (
    <div className="text-center">
      <div className="text-4xl sm:text-5xl font-bold text-emerald-600">
        {value}
        {suffix}
      </div>
      <div className="text-sm text-slate-600 mt-1">{label}</div>
    </div>
  );
}

// Animation variants
const fadeInUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export default function IndustryPageTemplate({
  headline,
  badges,
  timelineSteps,
  engageAt,
  keyMetric,
  painPoints,
  dataSources,
  useCases,
  roiBreakeven,
  roiItems,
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

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-[#d4d7dd] flex flex-col">
        <Header session={session} hasBanner={false} />

        <main className="flex-1">
          {/* Hero Section - Streamlined */}
          <motion.section
            initial="hidden"
            animate="visible"
            variants={staggerContainer}
            className="pt-24 pb-12 px-4 sm:px-8"
          >
            <div className="max-w-4xl mx-auto text-center">
              <motion.h1
                variants={fadeInUp}
                className="text-2xl sm:text-4xl lg:text-5xl font-bold text-slate-900 leading-tight"
              >
                {headline}
              </motion.h1>

              <motion.div
                variants={fadeInUp}
                className="mt-6 flex flex-wrap gap-3 justify-center"
              >
                {badges.map((badge, index) => (
                  <Badge
                    key={index}
                    variant="secondary"
                    className="px-4 py-2 text-sm bg-white/80 text-slate-700 border border-slate-200"
                  >
                    <span className="font-bold text-emerald-600 mr-1.5">
                      {badge.value}
                    </span>
                    {badge.label}
                  </Badge>
                ))}
              </motion.div>

              <motion.div variants={fadeInUp} className="mt-8">
                <Link
                  href={session ? "/restaurantmap" : "/sign-up"}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-600 hover:shadow-xl"
                >
                  Get Early Access
                  <ArrowUpRight size={18} />
                </Link>
              </motion.div>
            </div>
          </motion.section>

          <Separator className="max-w-4xl mx-auto bg-slate-300" />

          {/* Visual Timeline Section */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
            className="py-12 px-4 sm:px-8"
          >
            <div className="max-w-5xl mx-auto">
              {/* Horizontal Timeline */}
              <motion.div
                variants={fadeInUp}
                className="relative overflow-x-auto pb-4"
              >
                <div className="flex items-center justify-between min-w-max md:min-w-0 gap-2 sm:gap-0 pt-10">
                  {timelineSteps.map((step, index) => (
                    <div
                      key={index}
                      className="flex flex-col items-center relative flex-1"
                    >
                      {/* Connector line */}
                      {index > 0 && (
                        <div
                          className={`absolute top-4 right-1/2 w-full h-0.5 -translate-y-1/2 ${
                            index <= engageAt
                              ? "bg-emerald-400"
                              : "bg-slate-300"
                          }`}
                          style={{ zIndex: 0 }}
                        />
                      )}

                      {/* Engage Here arrow indicator */}
                      {index === engageAt && (
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 flex flex-col items-center">
                          <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wide whitespace-nowrap">
                            Engage Here
                          </span>
                          <ArrowDown className="w-4 h-4 text-emerald-500 mt-0.5" />
                        </div>
                      )}

                      {/* Checkpoint */}
                      <div
                        className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                          index === engageAt
                            ? "bg-emerald-500 text-white shadow-lg shadow-emerald-500/40"
                            : index < engageAt
                              ? "bg-emerald-400 text-white"
                              : "bg-slate-200 text-slate-500"
                        }`}
                      >
                        {index + 1}
                      </div>

                      {/* Label */}
                      <span
                        className={`mt-2 text-[11px] sm:text-xs text-center max-w-[80px] ${
                          index === engageAt
                            ? "font-bold text-emerald-700"
                            : "text-slate-600"
                        }`}
                      >
                        {step}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* Key Metric Counter */}
              <motion.div variants={fadeInUp} className="mt-10">
                <MetricDisplay
                  value={keyMetric.value}
                  suffix={keyMetric.suffix}
                  label={keyMetric.label}
                />
              </motion.div>
            </div>
          </motion.section>

          {/* Pain Points - Condensed */}
          <section className="py-10 px-4 sm:px-8 bg-slate-100/50">
            <div className="max-w-5xl mx-auto">
              <motion.div
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-100px" }}
                variants={staggerContainer}
                className="flex flex-wrap justify-center gap-4 sm:gap-6"
              >
                {painPoints.map((point, index) => {
                  const IconComponent = iconMap[point.icon];
                  return (
                    <Tooltip key={index}>
                      <TooltipTrigger asChild>
                        <motion.div
                          variants={fadeInUp}
                          className="flex items-center gap-3 px-4 py-3 rounded-lg bg-white border border-slate-200 hover:border-red-200 hover:bg-red-50/50 transition-colors cursor-default"
                        >
                          <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center flex-shrink-0">
                            <IconComponent className="w-4 h-4 text-red-500" />
                          </div>
                          <span className="text-sm font-medium text-slate-800">
                            {point.headline}
                          </span>
                        </motion.div>
                      </TooltipTrigger>
                      {point.tooltip && (
                        <TooltipContent className="max-w-xs bg-slate-900 text-white border-slate-800">
                          <p>{point.tooltip}</p>
                        </TooltipContent>
                      )}
                    </Tooltip>
                  );
                })}
              </motion.div>
            </div>
          </section>

          {/* Data Sources + Use Cases - Tabbed */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeInUp}
            className="py-12 px-4 sm:px-8"
          >
            <div className="max-w-3xl mx-auto">
              <Tabs defaultValue="sources" className="w-full">
                <TabsList className="grid w-full grid-cols-2 bg-slate-200/70">
                  <TabsTrigger
                    value="sources"
                    className="data-[state=active]:bg-white"
                  >
                    <Database className="w-4 h-4 mr-2" />
                    Data Sources
                  </TabsTrigger>
                  <TabsTrigger
                    value="usecases"
                    className="data-[state=active]:bg-white"
                  >
                    <Briefcase className="w-4 h-4 mr-2" />
                    Use Cases
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="sources" className="mt-6">
                  <div className="flex flex-wrap gap-2 justify-center">
                    {dataSources.map((source, index) => (
                      <Badge
                        key={index}
                        variant="outline"
                        className="px-3 py-1.5 text-sm bg-white border-slate-300 text-slate-700"
                      >
                        {source}
                      </Badge>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="usecases" className="mt-6">
                  <div className="flex flex-wrap gap-3 justify-center">
                    {useCases.map((useCase, index) => {
                      const IconComponent = iconMap[useCase.icon];
                      return (
                        <div
                          key={index}
                          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200"
                        >
                          <IconComponent className="w-4 h-4 text-emerald-600" />
                          <span className="text-sm font-medium text-slate-700">
                            {useCase.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </motion.section>

          <Separator className="max-w-4xl mx-auto bg-slate-300" />

          {/* ROI Section - Prominent */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
            className="py-16 px-4 sm:px-8 bg-gradient-to-b from-emerald-50/50 to-transparent"
          >
            <div className="max-w-4xl mx-auto text-center">
              <motion.div variants={fadeInUp}>
                <MetricDisplay
                  value={roiBreakeven.deals}
                  suffix=""
                  label={roiBreakeven.label}
                />
              </motion.div>

              <motion.div
                variants={fadeInUp}
                className="mt-10 flex flex-wrap justify-center gap-6 sm:gap-10"
              >
                {roiItems.map((item, index) => (
                  <div key={index} className="text-center">
                    <div className="text-xl sm:text-2xl font-bold text-slate-900">
                      {item.value}
                    </div>
                    <div className="text-sm text-slate-600 mt-1">
                      {item.label}
                    </div>
                  </div>
                ))}
              </motion.div>
            </div>
          </motion.section>

          {/* FAQ Section - shadcn Accordion */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={fadeInUp}
            className="py-12 px-4 sm:px-8"
          >
            <div className="max-w-2xl mx-auto">
              <h3 className="text-lg font-bold text-slate-900 mb-4 text-center">
                Common questions
              </h3>
              <Accordion type="single" collapsible defaultValue="item-0">
                {faqs.slice(0, 2).map((faq, index) => (
                  <AccordionItem
                    key={index}
                    value={`item-${index}`}
                    className="border-slate-200"
                  >
                    <AccordionTrigger className="text-sm text-slate-900 hover:no-underline hover:text-emerald-600">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-slate-600">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </motion.section>

          {/* Final CTA Section - Simplified */}
          <motion.section
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
            className="py-16 px-4 sm:px-8"
          >
            <div className="max-w-2xl mx-auto text-center">
              <motion.h2
                variants={fadeInUp}
                className="text-xl sm:text-2xl font-bold text-slate-900"
              >
                {finalHeadline}
              </motion.h2>
              <motion.div
                variants={fadeInUp}
                className="mt-8 flex flex-col sm:flex-row gap-3 justify-center"
              >
                <Link
                  href={session ? "/restaurantmap" : "/sign-up"}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-emerald-600 hover:shadow-xl"
                >
                  Get Started Free
                  <ArrowUpRight size={18} />
                </Link>
                <a
                  href="https://calendly.com/matt-openingsignal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-slate-300 px-6 py-4 text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md"
                >
                  <Calendar size={16} />
                  Talk to Sales
                </a>
              </motion.div>
            </div>
          </motion.section>
        </main>

        <Footer />
      </div>
    </TooltipProvider>
  );
}
