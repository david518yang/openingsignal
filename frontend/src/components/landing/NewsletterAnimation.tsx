"use client";

import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  Clock,
  FileText,
  Globe,
  Hammer,
  Instagram,
  MailCheck,
  MapPin,
  MessageCircle,
  Newspaper,
  Users,
} from "lucide-react";
import Image from "next/image";
import type { ComponentType } from "react";

type EvidenceItem = {
  brand?: "instagram" | "yelp";
  date: string;
  detail: string;
  Icon?: ComponentType<{ className?: string }> | LucideIcon;
  iconSrc?: string;
  label: string;
  meta?: string;
  source: string;
};

type NewsletterLead = {
  address: string;
  evidence: EvidenceItem[];
  id: string;
  name: string;
  timing: string;
  update: string;
};

const newsletterLeads: NewsletterLead[] = [
  {
    address: "11800 Santa Monica Blvd, Los Angeles, CA 90025",
    evidence: [
      {
        date: "Apr 16",
        detail: "New entity and storefront address now match the operator.",
        Icon: FileText,
        label: "Business registration",
        meta: "owner resolved",
        source: "CA Secretary of State",
      },
      {
        brand: "instagram",
        date: "Apr 23",
        detail:
          "Posts preview nigiri sets, chirashi bowls, and friends-and-family tasting trays at the Westside storefront.",
        Icon: Instagram,
        label: "Official Instagram Account",
        meta: "12k",
        source: "@kozo.la",
      },
      {
        date: "Apr 26",
        detail: "Neighborhood food account reshared the storefront build-out.",
        Icon: Users,
        label: "Community post",
        meta: "@lafoodwatch",
        source: "Influencer",
      },
    ],
    id: "kozo-westside",
    name: "Kozo",
    timing: "Opening prep",
    update: "New lead",
  },
  {
    address: "7101 Santa Monica Blvd, West Hollywood, CA 90046",
    evidence: [
      {
        date: "Apr 18",
        detail: "Tenant-improvement permit refreshed with restaurant scope.",
        Icon: Hammer,
        label: "Build-out movement",
        meta: "updated 2d ago",
        source: "Building Permit",
      },
      {
        date: "Apr 24",
        detail:
          "Hiring for full-time GM and shift lead as the opening team ramps up.",
        Icon: Globe,
        label: "Hiring detected",
        source: "Culinary Agents",
      },
      {
        date: "Apr 27",
        detail: "Street photo shows branded window wrap and hiring QR.",
        Icon: MessageCircle,
        label: "Storefront post",
        meta: "@wehoeats",
        source: "Community",
      },
    ],
    id: "prime-pizza-weho",
    name: "Prime Pizza",
    timing: "Final build-out",
    update: "New lead",
  },
  {
    address: "8436 W 3rd St, Los Angeles, CA 90048",
    evidence: [
      {
        date: "Apr 17",
        detail:
          "Type 47 application filed for On-Sale General - Eating Place at the same W 3rd St address.",
        Icon: BadgeCheck,
        label: "Applied for alcohol license",
        source: "ABC",
      },
      {
        date: "Apr 22",
        detail:
          "Carla Cafe is preparing a Beverly Grove location on West 3rd Street, with filings and early address activity pointing to a pre-opening build-out.",
        Icon: Newspaper,
        label: "Carla Cafe heads to Beverly Grove",
        meta: "opening report",
        source: "What Now LA",
      },
      {
        brand: "yelp",
        date: "Apr 26",
        detail:
          "Yelp page is live at the full W 3rd St address before customer reviews.",
        iconSrc: "/icons/yelp_icon.svg",
        label: "Listing created",
        meta: "no reviews yet",
        source: "Yelp",
      },
    ],
    id: "carla-cafe",
    name: "Carla Cafe",
    timing: "Pre-opening",
    update: "Evidence added",
  },
  {
    address: "1541 N Cahuenga Blvd, Los Angeles, CA 90028",
    evidence: [
      {
        date: "Apr 15",
        detail: "Dining press included the project in a spring openings roundup.",
        Icon: Newspaper,
        label: "Media roundup",
        meta: "restaurant press",
        source: "Article",
      },
      {
        date: "Apr 21",
        detail: "Chef repost and comment thread point to active launch prep.",
        Icon: Instagram,
        label: "@brokenspanish",
        meta: "46.8k followers",
        source: "Instagram",
      },
      {
        date: "Apr 25",
        detail: "Back-of-house roles posted with opening-team language.",
        Icon: Users,
        label: "Hiring signal",
        meta: "chef + line cooks",
        source: "Jobs",
      },
    ],
    id: "broken-spanish-comedor",
    name: "Broken Spanish Comedor",
    timing: "Hiring signal",
    update: "Development found",
  },
];

function evidenceBadgeClass(item: EvidenceItem) {
  if (item.brand === "instagram") {
    return "bg-[linear-gradient(135deg,#f58529,#dd2a7b,#8134af)] text-white";
  }

  if (item.brand === "yelp") {
    return "bg-[#fff7f7] text-[#bb1f24] ring-1 ring-inset ring-[#efb9bb]";
  }

  switch (item.source) {
    case "ABC":
      return "bg-[#e8f0fb] text-[#2e547a]";
    case "Building Permit":
      return "bg-[#fff2c6] text-[#7a5513]";
    case "CA Secretary of State":
      return "bg-[#e6f3eb] text-[#2f654e]";
    case "Community":
    case "Influencer":
      return "bg-[#eef0ff] text-[#4a4f83]";
    case "Culinary Agents":
      return "bg-[#eef1f5] text-[#3f5364]";
    case "Website":
      return "bg-[#eef1ed] text-[#4f5d52]";
    case "What Now LA":
      return "bg-[#e9eef4] text-[#3e5368]";
    default:
      return "bg-[#ecece7] text-[#535b51]";
  }
}

function updatePillClass(update: string) {
  if (update === "New lead") {
    return "border-[#b8dfc8] bg-[#e3f6e9] text-[#246545]";
  }

  if (update === "Evidence added") {
    return "border-[#bdd6ee] bg-[#e7f2fb] text-[#2d587d]";
  }

  return "border-[#d7d5cf] bg-[#ecebe6] text-[#5c625a]";
}

function EvidenceLine({ item }: { item: EvidenceItem }) {
  const isInstagram = item.brand === "instagram";
  const isYelp = item.brand === "yelp";
  const sourceClass = evidenceBadgeClass(item);
  const Icon = item.Icon;

  return (
    <div className="flex min-w-0 flex-col rounded-[0.68rem] bg-white/75 px-2 py-1.5 ring-1 ring-inset ring-black/[0.06]">
      <div className="flex min-w-0 items-start justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-1">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[8.5px] font-semibold leading-none ${
              isInstagram ? "shrink-0" : "min-w-0"
            } ${sourceClass}`}
          >
            {item.iconSrc ? (
              <Image
                alt=""
                aria-hidden="true"
                className="h-3 w-3 shrink-0"
                height={12}
                src={item.iconSrc}
                width={12}
              />
            ) : Icon ? (
              <Icon className="h-3 w-3 shrink-0" />
            ) : null}
            <span className={isInstagram ? "whitespace-nowrap" : "truncate"}>
              {item.source}
            </span>
          </span>
          {isInstagram && item.meta ? (
            <span className="shrink-0 whitespace-nowrap text-[8.5px] font-semibold leading-none text-[#8a867c]">
              {item.meta}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 rounded-full bg-[#eeeeea] px-1.5 py-0.5 text-[8.5px] font-semibold leading-none text-[#6e7169]">
          {item.date}
        </span>
      </div>
      <span className="mt-1 flex min-w-0 items-baseline gap-1">
        <span
          className={`truncate text-[10.5px] font-semibold leading-tight ${
            isYelp ? "text-[#4a1717]" : "text-[#26332a]"
          }`}
        >
          {item.label}
        </span>
        {!isInstagram && item.meta ? (
          <span className="min-w-0 truncate text-[8.5px] font-semibold leading-none text-[#8a867c]">
            {item.meta}
          </span>
        ) : null}
      </span>
      <span
        className={`mt-0.5 line-clamp-2 text-[9.5px] leading-snug ${
          isYelp ? "text-[#7c4a4a]" : "text-[#667267]"
        }`}
      >
        {item.detail}
      </span>
    </div>
  );
}

export default function NewsletterAnimation() {
  return (
    <div className="w-full max-w-[42rem] overflow-hidden rounded-[1.2rem] border border-[#ded7ca] bg-[#fffdf8] shadow-[0_18px_46px_rgba(36,42,38,0.07)]">
      <div className="border-b border-[#e8e1d5] bg-[#fbf8f2] px-4 py-3">
        <div className="flex flex-col gap-2">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#d9e0d4] bg-[#edf3ea] px-3 py-1 text-xs font-semibold text-[#315748]">
              <MailCheck className="h-3.5 w-3.5" />
              Weekly territory brief
            </div>
            <p className="mt-2 text-base font-semibold text-[#1d271f]">
              Recently updated leads
            </p>
            <p className="mt-0.5 max-w-md text-xs leading-relaxed text-[#70786d]">
              Three accounts with fresh evidence grouped by source.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-2 p-3 sm:p-4">
        {newsletterLeads.slice(0, 3).map((lead) => (
          <article
            className="relative overflow-hidden rounded-[0.9rem] border border-[#dedbd3] bg-[#f6f5f1] px-3 py-2.5 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset]"
            key={lead.id}
          >
            <div className="flex min-w-0 items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold leading-tight text-[#1f2c24]">
                  {lead.name}
                </p>
                <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[#687167]">
                  <span className="inline-flex min-w-0 items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span className="truncate">{lead.address}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 shrink-0" />
                    {lead.timing}
                  </span>
                </div>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none ${updatePillClass(
                  lead.update
                )}`}
              >
                {lead.update}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {lead.evidence.map((item) => (
                <EvidenceLine
                  item={item}
                  key={`${lead.id}-${item.source}-${item.label}`}
                />
              ))}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
