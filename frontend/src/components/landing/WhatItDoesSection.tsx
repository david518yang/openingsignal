"use client";

import MechanismDiagram from "@/components/MechanismDiagram";
import { cn } from "@/lib/utils";
import { MotionConfig, useReducedMotion } from "framer-motion";
import { Mail, RefreshCw, Store, UserSearch } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import CrmSyncAnimation from "./CrmSyncAnimation";
import EnrichmentAnimation from "./EnrichmentAnimation";
import LeadTimes from "./LeadTimes";
import NewsletterAnimation from "./NewsletterAnimation";
import RetailLeadsAnimation from "./RetailLeadsAnimation";

interface Feature {
  Icon: LucideIcon;
  title: string;
  description: string;
  visual: ReactNode;
}

const FEATURES: Feature[] = [
  {
    Icon: UserSearch,
    title: "Reach operators directly",
    description:
      "Owner and operator names come from filings, permits, and documents. Optional enrichment adds direct phones and emails when the first source is not enough.",
    visual: <EnrichmentAnimation />,
  },
  {
    Icon: RefreshCw,
    title: "CRM Export",
    description:
      "OpeningSignal creates new contacts and opportunities in your CRM. We currently support Salesforce, HubSpot, Freshworks, and Twenty.",
    visual: <CrmSyncAnimation />,
  },
  {
    Icon: Mail,
    title: "Know which accounts moved this week",
    description:
      "Filter leads in your territory based on recent evidence and analysis worth acting on.",
    visual: <NewsletterAnimation />,
  },
  {
    Icon: Store,
    title: "Retail openings",
    description:
      "Track new grocery stores, markets, fitness studios, salons, and other storefronts before they open, with the same evidence and timing.",
    visual: <RetailLeadsAnimation />,
  },
];

/** Returns the feature whose visual crosses the middle of the screen. */
function useActiveFeature() {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const list = listRef.current;

    if (!list) return;

    const rows = Array.from(list.children);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(rows.indexOf(entry.target));
        }
      },
      { rootMargin: "-55% 0px -44% 0px" },
    );

    for (const row of rows) observer.observe(row);

    return () => observer.disconnect();
  }, []);

  return { active, listRef };
}

/**
 * Desktop: the feature list stays pinned while the product visuals scroll past
 * it. Phones: each visual follows its own text.
 */
export default function WhatItDoesSection() {
  const { active, listRef } = useActiveFeature();
  const prefersReducedMotion = useReducedMotion();

  const goTo = (index: number) => {
    listRef.current?.children[index]?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "center",
    });
  };

  return (
    <section className="border-y border-[#e1d9cd] bg-[#f8f4ec]/80">
      <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 sm:py-24 lg:px-10 xl:px-12">
        <div className="mx-auto max-w-[46rem] text-center">
          <h2 className="text-balance text-3xl font-semibold leading-[1.06] tracking-normal text-[#17211c] sm:text-5xl">
            Every signal becomes one sales-ready lead
          </h2>
          <p className="mx-auto mt-5 max-w-[58ch] text-pretty text-base leading-relaxed text-[#4e584f] sm:text-lg">
            OpeningSignal merges permits, inspections, licenses, web, and social activity into one lead with timing,
            confidence, contacts, and concept type.
          </p>
        </div>
        <div className="mt-10 flex justify-center sm:mt-12">
          <MechanismDiagram className="max-w-[1080px]" />
        </div>
        <LeadTimes />

        <div className="mt-20 border-t border-[#dfd7ca] lg:mt-24 lg:grid lg:grid-cols-12 lg:gap-14 lg:pt-6">
          <div className="hidden lg:col-span-5 lg:block">
            <ul className="sticky top-[7.75rem] flex h-[calc(100svh-7.75rem)] flex-col justify-center gap-1">
              {FEATURES.map((feature, index) => (
                <li
                  key={feature.title}
                  className={cn(
                    "rounded-[1.1rem] border px-5 transition-[background-color,border-color,box-shadow] duration-500 motion-reduce:transition-none",
                    index === active
                      ? "border-[#ded7ca] bg-[#fffdf8] shadow-[0_14px_36px_rgba(36,42,38,0.06)]"
                      : "border-transparent",
                  )}
                >
                  <button
                    type="button"
                    aria-current={index === active}
                    onClick={() => goTo(index)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-sm py-3.5 text-left text-lg font-semibold [@media(max-height:760px)]:py-2 leading-snug outline-offset-2 transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-[#047857] motion-reduce:transition-none xl:text-2xl",
                      index === active ? "text-[#17211c]" : "text-[#757a70] hover:text-[#17211c]",
                    )}
                  >
                    <feature.Icon
                      className={cn("h-5 w-5 shrink-0", index === active ? "text-[#047857]" : "text-[#8a867c]")}
                      aria-hidden="true"
                    />
                    {feature.title}
                  </button>
                  <div
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none",
                      index === active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="overflow-hidden pl-8 text-base leading-relaxed">
                      <p className="max-w-[44ch] pb-5 text-[#4e584f]">{feature.description}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div ref={listRef} className="lg:col-span-7">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="border-b border-[#dfd7ca] py-12 last:border-b-0 last:pb-0 lg:flex lg:min-h-[74svh] lg:items-center lg:justify-center lg:border-b-0 lg:py-8 lg:last:pb-8"
              >
                <div className="mb-7 lg:hidden">
                  <h2 className="max-w-lg text-balance text-3xl font-semibold leading-[1.06] tracking-normal text-[#17211c] sm:text-4xl">
                    {feature.title}
                  </h2>
                  <p className="mt-4 max-w-[48ch] text-pretty text-base leading-relaxed text-[#4e584f] sm:text-lg">
                    {feature.description}
                  </p>
                </div>
                <div className="mx-auto w-full max-w-[680px]">
                  <MotionConfig reducedMotion="user">{feature.visual}</MotionConfig>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
