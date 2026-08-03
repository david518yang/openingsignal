"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Calendar } from "lucide-react";
import { trackEvent } from "@/lib/mixpanel";

interface FinalCTASectionProps {
  calendlyUrl?: string;
}

export default function FinalCTASection({
  calendlyUrl = "https://calendly.com/matt-openingsignal/openingsignal-demo-remote",
}: FinalCTASectionProps) {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const prefersReducedMotion = useReducedMotion();
  const router = useRouter();

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.1,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: prefersReducedMotion ? 0 : 0.4,
        ease: [0.25, 0.46, 0.45, 0.94] as const,
      },
    },
  };

  return (
    <section ref={ref} className="py-8 sm:py-12 px-4 sm:px-8">
      <motion.div
        className="max-w-3xl mx-auto text-center"
        initial="hidden"
        animate={isInView ? "visible" : "hidden"}
        variants={containerVariants}
      >
        <motion.h2
          className="text-xl sm:text-2xl font-bold text-slate-900 mb-3"
          variants={itemVariants}
        >
          Get early access to every new restaurant lead
        </motion.h2>
        <motion.p
          className="text-slate-600 mb-6 text-sm sm:text-base"
          variants={itemVariants}
        >
          Stop losing deals to faster reps.
        </motion.p>
        <motion.div
          className="flex flex-col sm:flex-row gap-3 justify-center"
          variants={itemVariants}
        >
          <button
            onClick={() => {
              trackEvent("CTA Clicked", {
                cta_text: "Get My First Leads Free",
                cta_location: "final",
              });
              router.push("/onboarding/survey");
            }}
            className="group inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-emerald-400 animate-glow-pulse"
          >
            Get My First Leads Free
            <ArrowUpRight
              size={16}
              className="transition-transform duration-200 group-hover:translate-x-0.5"
            />
          </button>
          <a
            href={calendlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackEvent("CTA Clicked", {
                cta_text: "Talk to Sales",
                cta_location: "final",
              });
            }}
            className="group inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:border-slate-400 hover:shadow-md"
          >
            Talk to Sales
            <Calendar
              size={16}
              className="transition-transform duration-200 group-hover:scale-110"
            />
          </a>
        </motion.div>
      </motion.div>
    </section>
  );
}
