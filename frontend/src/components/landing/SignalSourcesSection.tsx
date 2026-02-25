"use client";

import { SiInstagram } from "@icons-pack/react-simple-icons";
import { HardHat, Building2, Instagram, Star } from "lucide-react";
import { useMemo, useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

export default function SignalSourcesSection() {
  const signals = useMemo(
    () => [
      {
        icon: HardHat,
        type: "Building Permit",
        business: "Panera Bread",
        data: "Change of use to restaurant",
        detail: "864 N Vermont Ave • $350K",
        date: "Issued Jan 2026",
        color: "border-amber-500",
        bgColor: "bg-amber-50",
        iconBg: "bg-amber-500",
      },
      {
        icon: Building2,
        type: "CA SOS Filing",
        business: "Jaopaya Thai Restaurant Inc",
        data: "New corporation registered",
        detail: "7321 Reseda Blvd, Reseda",
        date: "Filed Jan 2026",
        color: "border-slate-500",
        bgColor: "bg-slate-50",
        iconBg: "bg-slate-500",
      },
      {
        icon: SiInstagram,
        type: "Instagram",
        business: "@thenightwemetla",
        data: '"Soft opening this weekend!"',
        detail: "788 S La Brea Ave • 1.2K followers",
        date: "Posted 3 days ago",
        color: "border-pink-500",
        bgColor: "bg-pink-50",
        iconBg: "bg-pink-500",
      },
      {
        icon: HardHat,
        type: "Building Permit",
        business: "Eats Restaurants LLC",
        data: "Retail to restaurant conversion",
        detail: "18711 Ventura Blvd • $450K",
        date: "CofO Dec 2025",
        color: "border-amber-500",
        bgColor: "bg-amber-50",
        iconBg: "bg-amber-500",
      },
      {
        icon: Star,
        type: "Yelp",
        business: "Mochinut Sherman Oaks",
        data: "Coming Soon • Mochi Donuts",
        detail: "4954 Van Nuys Blvd #109",
        date: "Listed Jan 2026",
        color: "border-orange-500",
        bgColor: "bg-orange-50",
        iconBg: "bg-orange-500",
      },
      {
        icon: Building2,
        type: "CA SOS Filing",
        business: "Evo Hospitality Group Co",
        data: "New corporation registered",
        detail: "928 S Western Ave, LA",
        date: "Filed Dec 2025",
        color: "border-slate-500",
        bgColor: "bg-slate-50",
        iconBg: "bg-slate-500",
      },
      {
        icon: HardHat,
        type: "Building Permit",
        business: "Paredes Tacos Mexico",
        data: "Retail to take-out restaurant",
        detail: "19301 Saticoy St, Reseda • $125K",
        date: "CofO Jan 2026",
        color: "border-amber-500",
        bgColor: "bg-amber-50",
        iconBg: "bg-amber-500",
      },
      {
        icon: SiInstagram,
        type: "Instagram",
        business: "@mochinut_shermanoaks",
        data: '"Now hiring! Grand opening soon"',
        detail: "Sherman Oaks • 2.1K followers",
        date: "Posted 1 week ago",
        color: "border-pink-500",
        bgColor: "bg-pink-50",
        iconBg: "bg-pink-500",
      },
      {
        icon: Building2,
        type: "CA SOS Filing",
        business: "Supreme Kai LLC",
        data: "New LLC registered",
        detail: "8548 Lankershim, Sun Valley",
        date: "Filed Nov 2025",
        color: "border-slate-500",
        bgColor: "bg-slate-50",
        iconBg: "bg-slate-500",
      },
      {
        icon: Star,
        type: "Yelp",
        business: "The Night We Met",
        data: "Coming Soon • Cocktail Bar",
        detail: "788 S La Brea Ave, LA",
        date: "Listed Jan 2026",
        color: "border-orange-500",
        bgColor: "bg-orange-50",
        iconBg: "bg-orange-500",
      },
      {
        icon: HardHat,
        type: "Building Permit",
        business: "Sodexo Cafe",
        data: "Tenant improvement to cafe",
        detail: "1245 Wilshire Blvd • $200K",
        date: "Issued Jan 2026",
        color: "border-amber-500",
        bgColor: "bg-amber-50",
        iconBg: "bg-amber-500",
      },
      {
        icon: SiInstagram,
        type: "Instagram",
        business: "@paborito.la",
        data: '"Menu sneak peek! Filipino fusion"',
        detail: "East Hollywood • 847 followers",
        date: "Posted 2 days ago",
        color: "border-pink-500",
        bgColor: "bg-pink-50",
        iconBg: "bg-pink-500",
      },
    ],
    [],
  );

  const SignalCard = ({ signal }: { signal: (typeof signals)[0] }) => (
    <div className="shrink-0 w-[180px] sm:w-[240px]">
      <div className="flex flex-col rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden h-full transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300">
        {/* Header */}
        <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2">
          <div
            className={`w-5 h-5 rounded ${signal.iconBg} flex items-center justify-center`}
          >
            <signal.icon className="w-3 h-3 text-white" />
          </div>
          <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
            {signal.type}
          </span>
        </div>

        {/* Content */}
        <div className="px-3 py-2.5 flex-1">
          <p className="font-medium text-slate-900 text-xs">
            {signal.business}
          </p>
          <p className="text-slate-600 text-[11px] mt-1 font-mono">
            {signal.data}
          </p>
          <p className="text-slate-400 text-[10px] mt-0.5">{signal.detail}</p>
        </div>

        {/* Footer */}
        <div className="px-3 py-1.5 bg-slate-50 border-t border-slate-100">
          <p className="text-slate-400 text-[10px]">{signal.date}</p>
        </div>
      </div>
    </div>
  );

  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const prefersReducedMotion = useReducedMotion();

  const headerVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: prefersReducedMotion ? 0 : 0.5,
        ease: [0.25, 0.46, 0.45, 0.94] as const,
      },
    },
  };

  return (
    <section ref={ref} className="py-8 sm:py-12 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto">
        <motion.div
          className="text-center mb-8"
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          variants={headerVariants}
        >
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">
            Data Pipeline
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Aggregating signals from many sources
          </h2>
        </motion.div>

        {/* Marquee container */}
        <div className="relative overflow-hidden">
          {/* Gradient fade edges */}
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 sm:w-32 bg-gradient-to-r from-[#d4d7dd] to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 sm:w-32 bg-gradient-to-l from-[#d4d7dd] to-transparent" />

          {/* Scrolling track */}
          <div className="animate-os-marquee-slow flex w-max will-change-transform">
            {/* First set */}
            <div className="flex gap-2 sm:gap-3 pr-2 sm:pr-3">
              {signals.map((signal, index) => (
                <SignalCard
                  key={`${signal.business}-${index}`}
                  signal={signal}
                />
              ))}
            </div>

            {/* Duplicate set for seamless loop */}
            <div
              className="flex gap-2 sm:gap-3 pr-2 sm:pr-3"
              aria-hidden="true"
            >
              {signals.map((signal, index) => (
                <SignalCard
                  key={`${signal.business}-${index}-dup`}
                  signal={signal}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
