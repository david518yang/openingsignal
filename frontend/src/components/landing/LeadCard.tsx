"use client";

import { motion } from "framer-motion";

import Image from "next/image";

export type Lead = {
  title: string;
  status: string;
  area?: string;
  signal?: string;
  signalTone?: "good" | "warn" | "bad";
  signalPulse?: boolean;
};

type LeadCardProps = {
  lead: Lead;
};

export function LeadCard({ lead }: LeadCardProps) {
  const signalTone = lead.signalTone ?? "good";
  const signalPulse = lead.signalPulse ?? true;

  const signalDotClass =
    signalTone === "bad"
      ? "bg-rose-500"
      : signalTone === "warn"
      ? "bg-amber-500"
      : "bg-emerald-500";

  const signalPillClass =
    signalTone === "bad"
      ? "border-rose-200/70 bg-rose-50/80 text-rose-900"
      : signalTone === "warn"
      ? "border-amber-200/70 bg-amber-50/80 text-amber-900"
      : "border-emerald-200/70 bg-emerald-50/80 text-emerald-900";

  return (
    <motion.div
      key={lead.title}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="relative w-[120px] sm:w-[220px] rounded-lg border border-black/5 bg-white shadow-xl shadow-black/10 backdrop-blur-xl"
    >
      <div className="px-2 pt-2 sm:px-3 sm:pt-3 text-left">
        <div className="text-xs sm:text-[14px] font-semibold leading-tight text-slate-900">
          {lead.title}
        </div>
        <div className="mt-0.5 hidden sm:flex items-center gap-0.5 text-[9px] sm:text-[10px] font-medium tracking-wider text-slate-500">
          <Image
            src="/icons/map-pin.webp"
            alt=""
            width={8}
            height={8}
            className="h-2 w-auto object-contain"
          />
          {lead.area || "Los Angeles"}
        </div>
      </div>

      <div className="border-t border-slate-100 px-2 py-1 sm:px-3 sm:py-2 text-left">
        <div className="hidden sm:block text-[11px] leading-snug text-slate-600 font-medium text-left">
          {lead.status}
        </div>

        {lead.signal ? (
          <div className="mt-1 mb-1 sm:mt-2 sm:mb-2 flex items-center gap-1">
            <span
              className={`h-1.5 w-1.5 rounded-full ${signalDotClass} ${
                signalPulse ? "animate-pulse" : ""
              }`}
            />
            <span className="text-[10px] leading-none text-slate-500 truncate max-w-full">
              {lead.signal}
            </span>
          </div>
        ) : null}
      </div>

      <div className="absolute bottom-[-8px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-black/5 bg-white" />
    </motion.div>
  );
}

export default LeadCard;
