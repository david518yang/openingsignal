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
  text: string;
};

export const statusConfig: Record<LeadStatus, StatusConfig> = {
  newly_opened: { label: "NEWLY OPENED", bg: "bg-[#315748]", text: "text-white" },
  opening_soon: {
    label: "OPENING SOON",
    bg: "bg-[#fbbf24]",
    text: "text-[#3f2a08]",
  },
  in_planning: { label: "IN PLANNING", bg: "bg-[#596f7a]", text: "text-white" },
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
    <div className="flex min-w-0 items-center gap-0.5 overflow-hidden sm:gap-1">
      {visible.map((s) => (
        <span
          key={s}
          className="inline-block max-w-[62px] overflow-hidden text-ellipsis whitespace-nowrap rounded-full bg-[#fbf8f2] px-1.5 py-px text-[7px] font-medium leading-tight text-[#697267] sm:max-w-[76px] sm:px-1.5 sm:text-[8px]"
        >
          {s}
        </span>
      ))}
      {remaining > 0 && (
        <span className="shrink-0 whitespace-nowrap text-[7px] font-medium text-[#9a968b] sm:text-[8px]">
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
      className="relative w-[148px] rounded-[0.9rem] border border-[#ded7ca] bg-[#fffdf8] text-left shadow-[0_16px_32px_rgba(31,42,35,0.14)] sm:w-[210px]"
    >
      {/* Status header band */}
      <div className={`px-1.5 py-1 sm:px-2.5 sm:py-1 ${config.bg}`}>
        <span
          className={`text-[7.5px] font-bold uppercase tracking-normal sm:text-[9px] ${config.text}`}
        >
          {config.label}
        </span>
      </div>

      {/* Card body */}
      <div className="px-2 pt-1.5 pb-1 sm:px-2.5 sm:pt-1.5 sm:pb-1">
        <p className="truncate text-[10px] font-bold leading-tight text-[#1f2c24] sm:text-[12px]">
          {lead.restaurantName}
        </p>
        <div className="mt-0.5 flex min-w-0 items-center gap-0.5 overflow-hidden sm:gap-1">
          {lead.ownerName ? (
            <>
              <span className="min-w-0 shrink truncate text-[8px] text-[#62685f] sm:text-[10px]">
                {lead.ownerName}
              </span>
              {lead.ownerPhone && (
                <>
                  <span className="shrink-0 text-[8px] text-[#d3cabd] sm:text-[10px]">&middot;</span>
                  <a
                    href={`tel:${lead.ownerPhone}`}
                    className="pointer-events-auto flex shrink-0 items-center gap-0.5 text-[8px] text-[#62685f] sm:text-[10px]"
                  >
                    <Phone className="h-2.5 w-2.5 shrink-0 sm:h-2.5 sm:w-2.5" />
                    <span className="hidden whitespace-nowrap sm:inline">{lead.ownerPhone}</span>
                  </a>
                </>
              )}
            </>
          ) : (
            <span className="text-[8px] italic text-[#9a968b] sm:text-[10px]">
              Owner TBD
            </span>
          )}
        </div>
      </div>

      {/* Footer: neighborhood, opening, sources */}
      <div className="border-t border-[#eee7dc] bg-[#fbf8f2] px-2 py-1 sm:px-2.5 sm:py-1">
        <div className="mb-0.5 flex min-w-0 items-center justify-between gap-1">
          <span className="flex min-w-0 items-center gap-0.5 truncate text-[8px] text-[#8c887d] sm:text-[9px]">
            <MapPin className="h-2.5 w-2.5 shrink-0 sm:h-2.5 sm:w-2.5" />
            <span className="truncate">{lead.neighborhood}</span>
          </span>
          <span className="shrink-0 whitespace-nowrap text-[8px] font-medium text-[#315748] sm:text-[9px]">
            {openingText}
          </span>
        </div>
        <SourcePills sources={lead.sources} />
      </div>

      {/* Triangle pointer */}
      <div className="absolute bottom-[-7px] left-1/2 z-10 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-[#ded7ca] bg-[#fffdf8] shadow-[4px_4px_8px_rgba(31,42,35,0.08)]" />
    </motion.div>
  );
}

export default MapLeadCard;
