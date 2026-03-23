"use client";

import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import ScannerAnimation from "./ScannerAnimation";
import EnrichmentAnimation from "./EnrichmentAnimation";
import LeadDetailCard from "./LeadDetailCard";

export default function WhatItDoesSection() {
  const prefersReducedMotion = useReducedMotion();

  const features = [
    {
      label: "Real-time Monitoring",
      icon: "/icons/radar.png",
      title: "Restaurants surface\nas soon as permits are filed",
      description:
        "Daily monitoring of permit filings, health pre-inspections, and alcohol license applications\nacross LA County",
      visual: "scanner",
    },
    {
      label: "Unified Timeline",
      icon: "/icons/planning.png",
      title: "All the paperwork, connected",
      description:
        "Registrations · Permits · Inspections · Licenses\nAll connected, so you see the full opening timeline in one place",
      visual: "detail",
    },
    {
      label: "Contact Enrichment",
      icon: "/icons/contact-mail.png",
      title: "Direct contact to decision makers",
      description:
        "Verified names, emails, and phone numbers attached to every lead. Export ready as CSV",
      visual: "enrichment",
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
      default:
        return null;
    }
  };

  return (
    <section className="py-0">
      <div className="w-full">
        {features.map((feature, index) => (
          <motion.div
            key={index}
            className="py-8 sm:py-12 border-b border-slate-300/50 last:border-0"
            initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.6,
              ease: [0.25, 0.46, 0.45, 0.94],
            }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 lg:gap-12 items-center">
              {/* Text on left - 5 columns */}
              <motion.div
                className="text-left order-2 md:order-1 md:col-span-5"
                initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.5,
                  delay: prefersReducedMotion ? 0 : 0.1,
                  ease: [0.25, 0.46, 0.45, 0.94],
                }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <Image src={feature.icon} alt="" width={24} height={24} className="w-6 h-6" />
                  <span className="text-sm font-medium uppercase tracking-wider text-slate-500">
                    {feature.label}
                  </span>
                </div>
                <h3 className="text-2xl sm:text-3xl lg:text-4xl font-semibold text-slate-900 mb-3 whitespace-pre-line leading-tight">
                  {feature.title}
                </h3>
                <p className="text-slate-500 text-sm sm:text-base font-light leading-relaxed whitespace-pre-line max-w-lg">
                  {feature.description}
                </p>
              </motion.div>

              {/* Visual on right - 7 columns */}
              <motion.div
                className="flex justify-center md:justify-end order-1 md:order-2 md:col-span-7"
                initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.5,
                  delay: prefersReducedMotion ? 0 : 0.2,
                  ease: [0.25, 0.46, 0.45, 0.94],
                }}
              >
                {renderVisual(feature.visual)}
              </motion.div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
