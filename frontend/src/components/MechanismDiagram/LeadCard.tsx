"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarClock,
  FileText,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  Store,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { showcaseLeads } from "@/components/landing/showcaseLeads";
import { LEAD_CARD } from "./lines";

type LeadCardProps = {
  inView: boolean;
  reducedMotion: boolean;
};

type SnapshotChipProps = {
  children: string;
  tone?: "green" | "amber" | "gray";
};

type PersonContact = {
  kind: "email" | "phone";
  name: string;
  role: string;
  value: string;
};

const PEOPLE_PHONE_FALLBACKS = [
  "(310) 555-0186",
  "(714) 555-0198",
  "(949) 555-0126",
  "(626) 555-0149",
];

const SOURCE_HIGHLIGHTS = [
  "Building Permit",
  "Business Registration",
  "FBN Formation",
  "Health Plan Check",
  "ABC / License",
  "Web Presence",
];

const SECONDARY_CONTACTS: Record<string, PersonContact> = {
  "jimmy-bs-san-clemente": {
    kind: "email",
    name: "Maya Torres",
    role: "Opening GM",
    value: "maya@jimmybs.co",
  },
  "lighthouse-huntington": {
    kind: "email",
    name: "Ryan Cole",
    role: "Head chef",
    value: "chef@lighthousehb.com",
  },
  "mee-greet-overland": {
    kind: "email",
    name: "Nina Park",
    role: "General manager",
    value: "nina@meeandgreet.la",
  },
  "porta-via-canon": {
    kind: "email",
    name: "Marco Bellini",
    role: "Operations",
    value: "marco@portavia.com",
  },
  "schlap-muan-monrovia": {
    kind: "email",
    name: "Dara Chea",
    role: "Kitchen lead",
    value: "dara@schlapmuan.com",
  },
};

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function SnapshotChip({ children, tone = "gray" }: SnapshotChipProps) {
  const toneClass = {
    green: "border-emerald-200 bg-emerald-50 text-emerald-700",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    gray: "border-slate-200 bg-white text-slate-600",
  }[tone];

  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full border px-1.5 py-0.5 text-[9px] font-medium leading-none ${toneClass}`}
    >
      {children}
    </span>
  );
}

function DetailStat({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/70 px-2 py-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500" />
      <div className="min-w-0">
        <p className="text-[8px] font-semibold uppercase leading-none text-slate-500">
          {label}
        </p>
        <p className="mt-0.5 truncate text-[10px] font-semibold leading-tight text-slate-900">
          {value}
        </p>
      </div>
    </div>
  );
}

function EvidencePreview({
  icon: Icon,
  title,
  snippet,
  tone,
}: {
  icon: LucideIcon;
  title: string;
  snippet: string;
  tone: "green" | "amber";
}) {
  const toneClass =
    tone === "green"
      ? "border-l-emerald-500 bg-emerald-50/40"
      : "border-l-amber-500 bg-amber-50/40";

  const iconClass =
    tone === "green"
      ? "bg-emerald-100 text-emerald-700"
      : "bg-amber-100 text-amber-700";

  return (
    <div
      className={`min-w-0 rounded-md border border-l-4 border-slate-200 px-2 py-1 ${toneClass}`}
    >
      <div className="flex items-start gap-1.5">
        <span
          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-1 ring-inset ring-black/5 ${iconClass}`}
        >
          <Icon className="h-3 w-3" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold leading-tight text-slate-900">
            {title}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-600">
            {snippet}
          </p>
        </div>
      </div>
    </div>
  );
}

export function LeadCard({ inView, reducedMotion }: LeadCardProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeLead = showcaseLeads[activeIndex] ?? showcaseLeads[0];
  const primaryEvidence = activeLead.evidenceHighlights[0];

  const secondaryEvidence =
    activeLead.evidenceHighlights[1] ?? activeLead.evidenceHighlights[0];

  const peoplePhone =
    activeLead.mapPhone ??
    PEOPLE_PHONE_FALLBACKS[activeIndex % PEOPLE_PHONE_FALLBACKS.length];

  const peopleContacts: PersonContact[] = [
    {
      kind: "phone",
      name: activeLead.contactName,
      role: "Owner",
      value: peoplePhone,
    },
    SECONDARY_CONTACTS[activeLead.id] ?? {
      kind: "email",
      name: "Jordan Lee",
      role: "General manager",
      value: "jordan@openingteam.co",
    },
  ];

  const sourceLabel = SOURCE_HIGHLIGHTS[activeIndex % SOURCE_HIGHLIGHTS.length];

  useEffect(() => {
    if (!inView || reducedMotion) return;

    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % showcaseLeads.length);
    }, 8000);

    return () => window.clearInterval(id);
  }, [inView, reducedMotion]);

  return (
    <motion.g
      animate={{
        opacity: inView ? 1 : 0,
        y: inView || reducedMotion ? 0 : 18,
      }}
      initial={false}
      transition={{
        duration: reducedMotion ? 0.01 : 0.4,
        delay: reducedMotion ? 0 : 0.65,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      <foreignObject
        height={LEAD_CARD.height}
        width={LEAD_CARD.width}
        x={LEAD_CARD.x}
        y={LEAD_CARD.y}
      >
        <div className="h-full w-full overflow-hidden rounded-[24px] border border-slate-200 bg-white text-left shadow-[0_12px_30px_rgba(31,42,35,0.08)]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeLead.id}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              className="h-full"
              exit={{
                opacity: reducedMotion ? 1 : 0,
                y: reducedMotion ? 0 : -8,
                filter: reducedMotion ? "blur(0px)" : "blur(2px)",
              }}
              initial={{
                opacity: reducedMotion ? 1 : 0,
                y: reducedMotion ? 0 : 10,
                filter: reducedMotion ? "blur(0px)" : "blur(2px)",
              }}
              transition={{
                duration: reducedMotion ? 0.01 : 0.46,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
                        <Store className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[18px] font-semibold leading-tight text-slate-950">
                          {activeLead.restaurantName}
                        </p>
                        <p className="mt-0.5 flex min-w-0 items-center gap-1 truncate text-[10px] font-medium leading-tight text-slate-500">
                          <MapPin className="h-2.5 w-2.5 shrink-0" />
                          <span className="truncate">
                            {activeLead.address}, {activeLead.city}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  <SnapshotChip tone="green">
                    {activeLead.openingWindow}
                  </SnapshotChip>
                  <SnapshotChip tone="amber">
                    {`Source: ${sourceLabel}`}
                  </SnapshotChip>
                  {activeLead.sources.slice(0, 2).map((source) => (
                    <SnapshotChip key={source}>{source}</SnapshotChip>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 px-4 py-2">
                <div className="grid grid-cols-2 gap-2">
                  <DetailStat
                    icon={CalendarClock}
                    label="Opening"
                    value={activeLead.openingWindow}
                  />
                  <DetailStat
                    icon={FileText}
                    label="Source"
                    value={sourceLabel}
                  />
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-1.5">
                  <div className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold leading-tight text-slate-800">
                        AI overview
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-600">
                        {activeLead.overview}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <EvidencePreview
                    icon={FileText}
                    title={primaryEvidence.label}
                    snippet={primaryEvidence.snippet}
                    tone="green"
                  />
                  <EvidencePreview
                    icon={FileText}
                    title={secondaryEvidence.label}
                    snippet={secondaryEvidence.snippet}
                    tone="amber"
                  />
                </div>

                <div className="rounded-md border border-slate-200 bg-white px-2 py-1">
                  <p className="text-[8px] font-semibold uppercase leading-none text-slate-500">
                    People
                  </p>
                  <div className="mt-0.5 grid grid-cols-2 gap-1.5">
                    {peopleContacts.map((contact) => {
                      const Icon = contact.kind === "phone" ? Phone : Mail;

                      return (
                        <div
                          className="flex min-w-0 items-center gap-1.5 rounded-md bg-slate-50 px-1.5 py-0.5 ring-1 ring-inset ring-slate-200"
                          key={`${contact.name}-${contact.role}`}
                        >
                          <Avatar className="h-6 w-6 border-emerald-100 bg-emerald-50">
                            <AvatarFallback className="bg-[linear-gradient(145deg,#ecfdf5,#d1fae5)] text-[8px] font-semibold text-emerald-800">
                              {getInitials(contact.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-[9.5px] font-semibold leading-tight text-slate-800">
                              {contact.name}
                            </p>
                            <p className="mt-0.5 truncate text-[8px] font-medium leading-tight text-slate-500">
                              {contact.role}
                            </p>
                            <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[8px] font-semibold leading-none text-slate-600">
                              <Icon className="h-2.5 w-2.5 shrink-0 text-slate-500" />
                              <span className="truncate">{contact.value}</span>
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </foreignObject>
    </motion.g>
  );
}
