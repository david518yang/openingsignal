"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Radar, GitMerge, UserSearch, Mail } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import ScannerAnimation from "./ScannerAnimation";
import EnrichmentAnimation from "./EnrichmentAnimation";
import LeadDetailCard from "./LeadDetailCard";
import NewsletterAnimation from "./NewsletterAnimation";

interface Feature {
  label: string;
  Icon: LucideIcon;
  title: string;
  description: string;
  visual: string;
}

const features: Feature[] = [
  {
    label: "Real time Monitoring",
    Icon: Radar,
    title: "Restaurants surface\nas soon as permits are filed",
    description:
      "AI agents monitor building permits, health inspections, licensing filings, social media, and business registrations daily across sources.",
    visual: "scanner",
  },
  {
    label: "Unified Timeline",
    Icon: GitMerge,
    title: "All the paperwork, connected",
    description:
      "Registrations, permits, inspections, and licenses — all linked so you see the full opening timeline in one place.",
    visual: "detail",
  },
  {
    label: "Direct Owner Contact",
    Icon: UserSearch,
    title: "Reach owners directly",
    description:
      "Verified names, emails, and phone numbers for every restaurant owner and operator.",
    visual: "enrichment",
  },
  {
    label: "Weekly Newsletter",
    Icon: Mail,
    title: "Your market, summarized weekly",
    description:
      "Personalized weekly digest with the latest openings, permit activity, and actionable leads in your territory.",
    visual: "newsletter",
  },
];

const renderVisual = (visual: string) => {
  switch (visual) {
    case "scanner":
      return <ScannerAnimation />;
    case "detail":
      return <LeadDetailCard />;
    case "enrichment":
      return <EnrichmentAnimation />;
    case "newsletter":
      return <NewsletterAnimation />;
    default:
      return null;
  }
};

export default function WhatItDoesSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="mt-12 sm:mt-14 lg:mt-16">
      {features.map((feature, index) => {
        const isEven = index % 2 === 0;

        return (
          <motion.div
            key={index}
            className="border-b border-slate-200/60 py-10 sm:py-14 lg:py-16 last:border-0"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.4,
            }}
          >
            {/* Constrain to max-w-7xl so content doesn't spread on ultrawide */}
            <div className="mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
              <div
                className={`grid grid-cols-1 items-center gap-6 sm:gap-8 lg:grid-cols-12 lg:gap-10 xl:gap-14`}
              >
                {/* Text column */}
                <div
                  className={`lg:col-span-5 ${
                    isEven ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  <div className="flex items-center gap-2.5 mb-3 sm:mb-4">
                    <feature.Icon className="w-5 h-5 text-slate-400" strokeWidth={1.5} />
                    <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                      {feature.label}
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl lg:text-4xl xl:text-[2.75rem] font-bold text-slate-900 leading-[1.1] tracking-tight whitespace-pre-line">
                    {feature.title}
                  </h3>
                  <p className="mt-3 sm:mt-4 text-slate-500 text-sm sm:text-base lg:text-lg leading-relaxed max-w-md">
                    {feature.description}
                  </p>
                </div>

                {/* Visual column */}
                <div
                  className={`lg:col-span-7 flex justify-center ${
                    isEven
                      ? "lg:order-2 lg:justify-end"
                      : "lg:order-1 lg:justify-start"
                  }`}
                >
                  {renderVisual(feature.visual)}
                </div>
              </div>
            </div>
          </motion.div>
        );
      })}
    </section>
  );
}
