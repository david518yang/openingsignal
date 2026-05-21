"use client";

import MechanismDiagram from "@/components/MechanismDiagram";
import { motion, useReducedMotion } from "framer-motion";
import { GitMerge, Mail, UserSearch } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import EnrichmentAnimation from "./EnrichmentAnimation";
import NewsletterAnimation from "./NewsletterAnimation";

type FeatureVisual = "diagram" | "contacts" | "newsletter";

interface Feature {
  eyebrow: string;
  Icon: LucideIcon;
  title: string;
  description: string;
  visual: FeatureVisual;
}

const features: Feature[] = [
  {
    eyebrow: "Prospect Finder",
    Icon: GitMerge,
    title: "Every signal becomes one sales-ready lead",
    description:
      "Permits, inspections, licenses, social media activity, press coverage, and Google Maps, synthesized into an actionable lead with owner contact, opening timeline, and concept type.",
    visual: "diagram",
  },
  {
    eyebrow: "Contact Hub",
    Icon: UserSearch,
    title: "Reach operators directly",
    description:
      "Owner and operator names and contact info are extracted directly from documents and filings. Optional enrichment surfaces deeper contact info, like direct phone numbers, when you need it.",
    visual: "contacts",
  },
  {
    eyebrow: "Weekly Newsletter",
    Icon: Mail,
    title: "Know which accounts moved this week",
    description:
      "Every Monday, reps get a territory-specific briefing of newly added openings, changed timelines, and fresh evidence.",
    visual: "newsletter",
  },
];

function renderVisual(visual: FeatureVisual) {
  switch (visual) {
    case "diagram":
      return <MechanismDiagram className="max-w-[980px]" />;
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
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 18 }}
                key={feature.title}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.44,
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
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#ded7ca] bg-[#fffdf8]/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-normal text-[#6f685d]">
                    <feature.Icon className="h-3.5 w-3.5 text-[#315748]" />
                    {feature.eyebrow}
                  </div>
                  <h3 className="max-w-lg text-3xl font-semibold leading-[1.06] tracking-normal text-[#17211c] sm:text-4xl lg:text-[2.6rem]">
                    {feature.title}
                  </h3>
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
