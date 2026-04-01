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
            className="border-b border-slate-200/60 py-12 sm:py-16 lg:py-20 last:border-0"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.4,
            }}
          >
            <div
              className={`grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-0 ${
                isEven ? "" : ""
              }`}
            >
              {/* Text column */}
              <div
                className={`px-6 sm:px-8 lg:col-span-5 lg:px-0 ${
                  isEven ? "lg:order-1" : "lg:order-2"
                }`}
                style={{
                  paddingLeft: isEven
                    ? "max(1.5rem, calc((100vw - 80rem) / 2 + 3.5rem))"
                    : undefined,
                  paddingRight: !isEven
                    ? "max(1.5rem, calc((100vw - 80rem) / 2 + 3.5rem))"
                    : undefined,
                }}
              >
                <div className="flex items-center gap-2.5 mb-4">
                  <feature.Icon className="w-5 h-5 text-slate-400" strokeWidth={1.5} />
                  <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                    {feature.label}
                  </span>
                </div>
                <h3 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-slate-900 leading-[1.1] tracking-tight whitespace-pre-line">
                  {feature.title}
                </h3>
                <p className="mt-4 text-slate-500 text-base sm:text-lg leading-relaxed max-w-md">
                  {feature.description}
                </p>
              </div>

              {/* Visual column — touches viewport edge */}
              <div
                className={`px-6 sm:px-8 lg:col-span-7 lg:px-0 overflow-hidden ${
                  isEven
                    ? "lg:order-2 lg:pl-8 lg:pr-6 xl:pr-10 flex justify-center lg:justify-end"
                    : "lg:order-1 lg:pr-8 lg:pl-6 xl:pl-10 flex justify-center lg:justify-start"
                }`}
              >
                {renderVisual(feature.visual)}
              </div>
            </div>
          </motion.div>
        );
      })}
    </section>
  );
}
