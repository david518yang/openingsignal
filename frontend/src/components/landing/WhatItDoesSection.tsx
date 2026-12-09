"use client";

import MechanismDiagram from "@/components/MechanismDiagram";
import { motion, useReducedMotion } from "framer-motion";
import { GitMerge, RefreshCw, Store, UserSearch } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import CrmSyncAnimation from "./CrmSyncAnimation";
import EnrichmentAnimation from "./EnrichmentAnimation";
import NewsletterAnimation from "./NewsletterAnimation";
import RetailLeadsAnimation from "./RetailLeadsAnimation";

type FeatureVisual = "diagram" | "retail" | "contacts" | "crm" | "newsletter";

interface FeatureBadge {
  label: string;
  Icon: LucideIcon;
}

interface Feature {
  badge: FeatureBadge | null;
  title: string;
  description: string;
  visual: FeatureVisual;
}

const features: Feature[] = [
  {
    badge: { label: "Prospect Finder", Icon: GitMerge },
    title: "Every signal becomes one sales-ready lead",
    description:
      "OpeningSignal merges permits, inspections, licenses, web, and social activity into one lead with timing, confidence, contacts, and concept type.",
    visual: "diagram",
  },
  {
    badge: { label: "Retail Leads", Icon: Store },
    title: "Retail openings, not just restaurants",
    description:
      "Track new grocery stores, bottle shops, convenience stores, fitness studios, salons, and other storefronts before they open, with the same evidence and timing.",
    visual: "retail",
  },
  {
    badge: { label: "Contact Hub", Icon: UserSearch },
    title: "Reach operators directly",
    description:
      "Owner and operator names come from filings, permits, and documents. Optional enrichment adds direct phones and emails when the first source is not enough.",
    visual: "contacts",
  },
  {
    badge: { label: "CRM Sync", Icon: RefreshCw },
    title: "Send leads straight to your CRM",
    description:
      "Export any lead from its detail panel in one click. The owner, phone, opening window, and sources land in Salesforce, HubSpot, Freshworks, or Twenty.",
    visual: "crm",
  },
  {
    badge: null,
    title: "Know which accounts moved this week",
    description:
      "Reps get a territory briefing of new openings, changed timelines, and fresh evidence worth acting on.",
    visual: "newsletter",
  },
];

function renderVisual(visual: FeatureVisual) {
  switch (visual) {
    case "diagram":
      return <MechanismDiagram className="max-w-[980px]" />;
    case "retail":
      return (
        <div className="w-full max-w-[620px]">
          <RetailLeadsAnimation />
        </div>
      );
    case "crm":
      return (
        <div className="w-full max-w-[680px]">
          <CrmSyncAnimation />
        </div>
      );
    case "contacts":
      return (
        <div className="w-full max-w-[680px]">
          <EnrichmentAnimation />
        </div>
      );
    case "newsletter":
      return (
        <div className="w-full max-w-[620px]">
          <NewsletterAnimation />
        </div>
      );
  }
}

export default function WhatItDoesSection() {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section className="select-none border-y border-[#e1d9cd] bg-[#f8f4ec]/80 cursor-default">
      <div className="mx-auto max-w-[1280px] px-5 py-14 sm:px-8 sm:py-[4.5rem] lg:px-10 xl:px-12">
        <div className="divide-y divide-[#dfd7ca]">
          {features.map((feature, index) => {
            const isEven = index % 2 === 0;

            return (
              <motion.article
                className={`mx-auto grid w-full grid-cols-1 items-center gap-8 py-11 first:pt-7 last:pb-0 lg:grid-cols-12 lg:gap-9 xl:gap-10 ${
                  feature.visual === "diagram" ? "max-w-[1320px]" : "max-w-[1160px]"
                }`}
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 12 }}
                key={feature.title}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.3,
                  ease: [0.16, 1, 0.3, 1],
                }}
                viewport={{ once: true, amount: 0.24 }}
                whileInView={{ opacity: 1, y: 0 }}
              >
                <div
                  className={`mx-auto w-full max-w-[500px] ${
                    feature.visual === "diagram"
                      ? "lg:col-span-4"
                      : "lg:col-span-5"
                  } ${
                    isEven ? "lg:order-1" : "lg:order-2"
                  }`}
                >
                  {feature.badge === null ? null : (
                    <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#ded7ca] bg-[#fffdf8]/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-normal text-[#6f685d]">
                      <feature.badge.Icon className="h-3.5 w-3.5 text-[#315748]" />
                      {feature.badge.label}
                    </div>
                  )}
                  <h2 className="max-w-lg text-3xl font-semibold leading-[1.06] tracking-normal text-[#17211c] sm:text-4xl lg:text-[2.6rem]">
                    {feature.title}
                  </h2>
                  <p className="mt-5 max-w-md text-base leading-relaxed text-[#62685f] sm:text-lg">
                    {feature.description}
                  </p>
                </div>

                <div
                  className={`mx-auto w-full ${
                    feature.visual === "diagram"
                      ? "lg:col-span-8"
                      : "lg:col-span-7"
                  } ${
                    isEven ? "lg:order-2" : "lg:order-1"
                  }`}
                >
                  <div className="flex justify-center">
                    {renderVisual(feature.visual)}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
