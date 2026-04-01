"use client";

import { motion } from "framer-motion";
import { MapPin, Phone } from "lucide-react";

export type LeadStatus = "newly_opened" | "opening_soon" | "in_planning";

export type LeadCard = {
  id: string;
  restaurantName: string;
  ownerName: string | null;
  ownerPhone: string | null;
  neighborhood: string;
  status: LeadStatus;
  sources: string[]; // e.g. ["Building Permit", "ABC License", "Yelp"]
  estimatedOpening: string | null; // "Jun 2026" or null
  coordinates: {
    latitude: number;
    longitude: number;
  };
};

type StatusConfig = {
  label: string;
  bg: string;
};

export const statusConfig: Record<LeadStatus, StatusConfig> = {
  newly_opened: { label: "NEWLY OPENED", bg: "bg-[#22c55e]" },
  opening_soon: { label: "OPENING SOON", bg: "bg-[#f59e0b]" },
  in_planning: { label: "IN PLANNING", bg: "bg-[#3b82f6]" },
};

type MapLeadCardProps = {
  lead: LeadCard;
};

/** Render compact source pills, truncating with "+N" if they overflow */
function SourcePills({ sources }: { sources: string[] }) {
  const maxVisible = 2;
  const visible = sources.slice(0, maxVisible);
  const remaining = sources.length - maxVisible;

  return (
    <div className="flex items-center gap-0.5 sm:gap-1 min-w-0 overflow-hidden">
      {visible.map((s) => (
        <span
          key={s}
          className="inline-block px-1 sm:px-1.5 py-px rounded-full bg-slate-100 text-slate-500 text-[6px] sm:text-[8px] font-medium leading-tight whitespace-nowrap overflow-hidden text-ellipsis max-w-[52px] sm:max-w-[76px]"
        >
          {s}
        </span>
      ))}
      {remaining > 0 && (
        <span className="shrink-0 text-slate-400 text-[6px] sm:text-[8px] font-medium whitespace-nowrap">
          +{remaining}
        </span>
      )}
    </div>
  );
}

export function MapLeadCard({ lead }: MapLeadCardProps) {
  const config = statusConfig[lead.status];

  const openingText =
    lead.status === "newly_opened"
      ? "Recently opened"
      : lead.estimatedOpening
        ? `Est. opening: ${lead.estimatedOpening}`
        : "Timeline TBD";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.96 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="relative w-[130px] sm:w-[210px] rounded-lg border border-slate-200 bg-white shadow-lg shadow-black/10 overflow-hidden text-left"
    >
      {/* Status header band */}
      <div className={`px-1.5 py-[3px] sm:px-2.5 sm:py-1 ${config.bg}`}>
        <span className="text-[7px] sm:text-[9px] font-bold text-white uppercase tracking-wider">
          {config.label}
        </span>
      </div>

      {/* Card body */}
      <div className="px-1.5 pt-1 pb-0.5 sm:px-2.5 sm:pt-1.5 sm:pb-1">
        <p className="font-bold text-slate-900 text-[9px] sm:text-[12px] leading-tight truncate">
          {lead.restaurantName}
        </p>
        <div className="flex items-center gap-0.5 sm:gap-1 mt-0.5 min-w-0 overflow-hidden">
          {lead.ownerName ? (
            <>
              <span className="text-slate-600 text-[7px] sm:text-[10px] truncate shrink min-w-0">
                {lead.ownerName}
              </span>
              {lead.ownerPhone && (
                <>
                  <span className="text-slate-300 text-[7px] sm:text-[10px] shrink-0">&middot;</span>
                  <a
                    href={`tel:${lead.ownerPhone}`}
                    className="text-slate-500 text-[7px] sm:text-[10px] flex items-center gap-0.5 pointer-events-auto shrink-0"
                  >
                    <Phone className="w-2 h-2 sm:w-2.5 sm:h-2.5 shrink-0" />
                    <span className="hidden sm:inline whitespace-nowrap">{lead.ownerPhone}</span>
                  </a>
                </>
              )}
            </>
          ) : (
            <span className="text-slate-400 text-[7px] sm:text-[10px] italic">
              Owner TBD
            </span>
          )}
        </div>
      </div>

      {/* Footer: neighborhood, opening, sources */}
      <div className="px-1.5 py-[3px] sm:px-2.5 sm:py-1 bg-slate-50 border-t border-slate-100">
        <div className="flex items-center justify-between gap-1 mb-0.5 min-w-0">
          <span className="flex items-center gap-0.5 text-slate-400 text-[7px] sm:text-[9px] min-w-0 truncate">
            <MapPin className="w-2 h-2 sm:w-2.5 sm:h-2.5 shrink-0" />
            <span className="truncate">{lead.neighborhood}</span>
          </span>
          <span className="text-[7px] sm:text-[9px] text-emerald-600 font-medium shrink-0 whitespace-nowrap">
            {openingText}
          </span>
        </div>
        <SourcePills sources={lead.sources} />
      </div>

      {/* Triangle pointer */}
      <div className="absolute bottom-[-5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-r border-b border-slate-200 bg-white" />
    </motion.div>
  );
}

export default MapLeadCard;
