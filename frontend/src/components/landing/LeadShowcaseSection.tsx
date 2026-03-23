"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { Check, Circle, Globe } from "lucide-react";

export default function LeadShowcaseSection() {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });
  const prefersReducedMotion = useReducedMotion();

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.15,
      },
    },
  };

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

  const cardVariants = {
    hidden: {
      opacity: 0,
      scale: prefersReducedMotion ? 1 : 0.95,
      y: prefersReducedMotion ? 0 : 20,
    },
    visible: {
      opacity: 1,
      scale: 1,
      y: 0,
      transition: {
        duration: prefersReducedMotion ? 0 : 0.6,
        ease: [0.25, 0.46, 0.45, 0.94] as const,
      },
    },
  };

  return (
    <section
      ref={ref}
      id="lead-showcase"
      className="py-8 sm:py-12 px-4 sm:px-8"
    >
      <div className="max-w-5xl mx-auto">
        <motion.div
          className="text-center mb-8"
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          variants={containerVariants}
        >
          <motion.p
            className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2"
            variants={headerVariants}
          >
            Lead Intelligence
          </motion.p>
          <motion.h2
            className="text-2xl sm:text-3xl font-bold text-slate-900"
            variants={headerVariants}
          >
            Everything you need to close
          </motion.h2>
        </motion.div>

        {/* Map with Floating Card */}
        <motion.div
          className="relative max-w-5xl mx-auto"
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          variants={cardVariants}
        >
          {/* Map Image */}
          <div className="rounded-xl overflow-hidden shadow-lg border border-slate-200">
            <Image
              src="/images/restaurant-map-view.png"
              alt="OpeningSignal restaurant map view showing restaurant leads on a map with filters and detail panels"
              width={1280}
              height={720}
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 90vw, 1080px"
              className="w-full h-auto"
              priority={false}
            />
          </div>

          {/* Mobile Lead Card Overlay */}
          <div className="absolute bottom-2 right-2 w-44 lg:hidden">
            <div className="rounded-lg border border-slate-200 bg-white/95 backdrop-blur-sm shadow-lg overflow-hidden">
              <div className="px-2.5 py-2">
                <h3 className="font-bold text-slate-900 text-[11px] truncate">
                  Boo&apos;s Silverlake
                </h3>
                <p className="text-[9px] text-slate-500 truncate">
                  4501 Fountain Ave, LA
                </p>
                <div className="flex items-center gap-1 mt-1.5">
                  <span className="text-[8px] font-medium text-amber-700 bg-amber-100 px-1 py-0.5 rounded">
                    Early 34%
                  </span>
                  <span className="text-[8px] font-medium text-blue-700 bg-blue-100 px-1 py-0.5 rounded">
                    New
                  </span>
                </div>

                {/* Mini Timeline */}
                <div className="flex items-center gap-0.5 mt-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 flex items-center justify-center">
                    <Check className="w-2 h-2 text-white" />
                  </div>
                  <div className="flex-1 h-0.5 bg-emerald-500" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500 flex items-center justify-center">
                    <Check className="w-2 h-2 text-white" />
                  </div>
                  <div className="flex-1 h-0.5 bg-slate-200" />
                  <div className="w-3 h-3 rounded-full bg-slate-200" />
                  <div className="flex-1 h-0.5 bg-slate-200" />
                  <div className="w-3 h-3 rounded-full bg-slate-200" />
                </div>
                <div className="flex justify-between text-[7px] text-slate-400 mt-0.5">
                  <span>Biz</span>
                  <span>Permit</span>
                  <span>Health</span>
                  <span>Open</span>
                </div>

                <div className="mt-2 pt-2 border-t border-slate-100 space-y-1.5">
                  <div>
                    <p className="text-[8px] text-slate-400">Est. Opening</p>
                    <p className="text-[10px] font-semibold text-slate-900">
                      Jan-Apr 2026
                    </p>
                  </div>
                  <div>
                    <p className="text-[8px] text-slate-400">Building Permit</p>
                    <p className="text-[10px] font-medium text-slate-700">
                      Ventilation, $70K
                    </p>
                  </div>
                </div>
              </div>

              {/* Contact */}
              <div className="px-2.5 py-1.5 bg-slate-50 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center text-white text-[8px] font-medium">
                    ZS
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-900 text-[9px] truncate">
                      Zabrina Schultz
                    </p>
                    <p className="text-[8px] text-slate-500">(323) 661-1955</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Floating Lead Card */}
          <div className="absolute top-6 right-6 w-96 hidden lg:block">
            <div className="rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100">
                <div className="flex items-center justify-between mb-1">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">
                      Boo&apos;s Silverlake
                    </h3>
                    <p className="text-sm text-slate-500">
                      1411 W Sunset Blvd, Los Angeles, CA 90026
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">
                      Jan-Apr 2026
                    </p>
                    <p className="text-xs text-slate-400">Est. Opening</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-[10px] font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                    Early Signal 34%
                  </span>
                  <span className="text-[10px] font-medium text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                    New
                  </span>
                </div>

                {/* Timeline */}
                <div className="mt-4 flex items-center gap-0.5">
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-[8px] text-slate-600 whitespace-nowrap">
                      Business
                    </span>
                  </div>
                  <div className="flex-1 h-0.5 bg-emerald-500 -mt-4" />
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center">
                      <Check className="w-3 h-3 text-white" />
                    </div>
                    <span className="text-[8px] text-slate-600 whitespace-nowrap">
                      Permit
                    </span>
                  </div>
                  <div className="flex-1 h-0.5 bg-slate-200 -mt-4" />
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center">
                      <Circle className="w-2 h-2 text-slate-400" />
                    </div>
                    <span className="text-[8px] text-slate-500 whitespace-nowrap">
                      Health
                    </span>
                  </div>
                  <div className="flex-1 h-0.5 bg-slate-200 -mt-4" />
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center">
                      <Circle className="w-2 h-2 text-slate-400" />
                    </div>
                    <span className="text-[8px] text-slate-500 whitespace-nowrap">
                      Alcohol
                    </span>
                  </div>
                  <div className="flex-1 h-0.5 bg-slate-200 -mt-4" />
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-5 h-5 rounded-full bg-slate-200 flex items-center justify-center">
                      <Circle className="w-2 h-2 text-slate-400" />
                    </div>
                    <span className="text-[8px] text-slate-500 whitespace-nowrap">
                      Opening
                    </span>
                  </div>
                </div>
              </div>

              {/* Details */}
              <div className="px-5 py-4 space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-400 mb-0.5">Entity</p>
                    <p className="text-slate-900 font-medium">
                      Boo&apos;s Silverlake, LLC
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 mb-0.5">Concept</p>
                    <p className="text-slate-900 font-medium">
                      Limited-Service Restaurant
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-0.5">
                    Building Permits
                  </p>
                  <p className="text-slate-900">
                    $50,000 - Interior tenant improvement, hood & ansul removal
                  </p>
                  <p className="text-slate-900">
                    $95,000 - Combine 3 kitchen bays at catering shop
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-0.5">ABC License</p>
                  <div className="flex items-center gap-2">
                    <p className="text-slate-900">
                      Type 47 - On-Sale General Eating Place
                    </p>
                    <span className="text-[10px] font-medium text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                      PENDING
                    </span>
                  </div>
                </div>
              </div>

              {/* Web Presence */}
              <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap gap-2">
                <a
                  href="https://www.boosphilly.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-blue-600 bg-blue-50 px-2.5 py-1.5 rounded-md hover:bg-blue-100 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" />
                  boosphilly.com
                </a>
                <a
                  href="https://www.yelp.com/biz/boos-philly-cheesesteaks-silverlake-los-angeles-2"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-red-600 bg-red-50 px-2.5 py-1.5 rounded-md hover:bg-red-100 transition-colors"
                >
                  <Image
                    src="/icons/yelp_icon.svg"
                    alt="Yelp"
                    width={14}
                    height={14}
                    className="w-3.5 h-3.5"
                  />
                  yelp.com
                </a>
                <a
                  href="https://www.facebook.com/Boosphillysilverlake/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 px-2.5 py-1.5 rounded-md hover:bg-blue-100 transition-colors"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  facebook.com
                </a>
              </div>

              {/* Contact */}
              <div className="px-5 py-4 bg-slate-50 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-white text-sm font-medium">
                      ZS
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 text-sm">
                        Zabrina Schultz
                      </p>
                      <p className="text-xs text-slate-500">Filing Agent</p>
                    </div>
                  </div>
                  <span className="text-sm font-medium text-slate-700">
                    (323) 661-1955
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
