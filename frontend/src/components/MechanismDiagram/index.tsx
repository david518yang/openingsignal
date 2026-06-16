"use client";

import Image from "next/image";
import { motion, useInView, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Brain,
  CalendarClock,
  ClipboardCheck,
  MapPin,
  Radar,
  Search,
  Sparkles,
} from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import { showcaseLeads } from "@/components/landing/showcaseLeads";
import { AiAgentsCard } from "./AiAgentsCard";
import { LeadCard } from "./LeadCard";
import { ResolverNode } from "./ResolverNode";
import { SourceNode } from "./SourceNode";
import {
  SHARED_LINES,
  SOURCE_LINES,
  SOURCE_NODES,
  VIEW_BOX,
} from "./lines";
import styles from "./tokens.module.css";

type MechanismDiagramProps = {
  className?: string;
};

const SOURCE_ICON_MAP: Record<string, { src: string; size: number }> = {
  "abc-badge": { src: "/icons/caabc.png", size: 20 },
  "california-sos": { src: "/icons/california-sos-seal.png", size: 22 },
  "city-seal": { src: "/icons/city-of-los-angeles-seal.webp", size: 20 },
  "county-seal": { src: "/icons/la-county-seal.svg", size: 20 },
  "facebook-official": { src: "/icons/facebook-official.svg", size: 22 },
  "google-maps": { src: "/icons/google-maps.png", size: 17 },
  "google-official": { src: "/icons/google-official.svg", size: 22 },
  "instagram-official": { src: "/icons/Instagram_icon.png", size: 16 },
  "public-health": { src: "/icons/la-county-public-health.png", size: 16 },
  "san-bernardino-dph": { src: "/icons/san-bernardino-dph.svg", size: 22 },
  "san-diego-pds": { src: "/icons/san-diego-pds.png", size: 22 },
  "tiktok-official": { src: "/icons/tiktok-official.svg", size: 24 },
  "yelp-official": { src: "/icons/yelp_icon.svg", size: 20 },
};

function CompactSourceIcons({ node }: { node: (typeof SOURCE_NODES)[number] }) {
  const iconKeys = node.iconStack?.length ? node.iconStack : [node.icon];
  const icons = iconKeys
    .map((iconKey) => ({ iconKey, icon: SOURCE_ICON_MAP[iconKey] }))
    .filter(({ icon }) => Boolean(icon));
  const stacked = icons.length > 1;
  const iconFrameSize = stacked ? 34 : 32;
  const iconOverlap = icons.length === 2 ? 16 : 18;
  const iconGroupWidth = iconFrameSize + iconOverlap * Math.max(icons.length - 1, 0);
  const iconGroupOffset = stacked ? (80 - iconGroupWidth) / 2 : 4;

  return (
    <span
      className={cn(
        "relative flex h-10 shrink-0 items-center",
        stacked ? "w-[5rem]" : "w-10"
      )}
    >
      {icons.map(({ iconKey, icon }, iconIndex) => {
        return icon ? (
          <span
            className="absolute flex h-8 w-8 items-center justify-center rounded-full border border-[#d9ded5] bg-white shadow-sm"
            key={iconKey}
            style={{
              height: iconFrameSize,
              left: stacked ? iconGroupOffset + iconIndex * iconOverlap : 4,
              width: iconFrameSize,
              zIndex: iconIndex + 1,
            }}
          >
            <Image
              alt=""
              aria-hidden="true"
              className="h-auto w-auto"
              height={icon.size}
              src={icon.src}
              width={icon.size}
            />
          </span>
        ) : null;
      })}
    </span>
  );
}

function CompactMechanismDiagram({
  inView,
  reducedMotion,
}: {
  inView: boolean;
  reducedMotion: boolean;
}) {
  const compactLead = showcaseLeads[0];
  const compactSourceNodes = SOURCE_NODES.slice(0, 4).map((node, index) => {
    const labels = [
      ["Permits", "Planning"],
      ["Health", "Inspections"],
      ["Licenses", "ABC + SOS"],
      ["Web", "Search + maps"],
    ] as const;

    return {
      ...node,
      shortSubtitle: labels[index]?.[1] ?? node.subtitle,
      shortTitle: labels[index]?.[0] ?? node.title,
    };
  });

  return (
    <div className="relative lg:hidden">
      <motion.div
        animate={{ opacity: inView ? 1 : 0, y: inView || reducedMotion ? 0 : 14 }}
        className="rounded-[1.6rem] border p-4"
        initial={false}
        style={{
          background: "var(--node-bg)",
          borderColor: "var(--source-border)",
          boxShadow: "0 14px 32px var(--node-shadow)",
        }}
        transition={{
          duration: reducedMotion ? 0.01 : 0.3,
          delay: reducedMotion ? 0 : 0.05,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <div className="flex items-center justify-between gap-2">
          {[
            { label: "Signals", Icon: Radar },
            { label: "Analyze", Icon: Brain },
            { label: "Lead", Icon: ClipboardCheck },
          ].map((step, index) => (
            <div className="flex min-w-0 flex-1 items-center" key={step.label}>
              <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
                <span
                  className="flex h-10 w-10 items-center justify-center rounded-full border bg-white/85"
                  style={{
                    borderColor: "var(--resolver-icon-border)",
                    color: "var(--resolver-icon-stroke)",
                  }}
                >
                  <step.Icon className="h-5 w-5" strokeWidth={2.1} />
                </span>
                <span className="text-[11px] font-semibold leading-none text-[#243026]">
                  {step.label}
                </span>
              </div>
              {index < 2 ? (
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-[#9c9385]"
                  aria-hidden="true"
                />
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {compactSourceNodes.map((node) => (
            <div
              className="flex min-w-0 flex-col items-center justify-center gap-1.5 rounded-[1.05rem] border border-[#e1ded4] bg-[#fffdf8]/72 px-2.5 py-2.5 text-center"
              key={node.id}
            >
              <CompactSourceIcons node={node} />
              <p className="text-[11px] font-semibold leading-none text-[#243026]">
                {node.shortTitle}
              </p>
              <p className="text-[9px] leading-none text-[#6c746a]">
                {node.shortSubtitle}
              </p>
            </div>
          ))}
        </div>
      </motion.div>

      <motion.div
        animate={{ opacity: inView ? 1 : 0, scale: inView || reducedMotion ? 1 : 0.95 }}
        className="mx-auto my-3 flex h-10 w-10 items-center justify-center rounded-full border bg-white/80"
        initial={false}
        style={{
          borderColor: "var(--source-border)",
          boxShadow: "0 10px 24px var(--node-shadow)",
        }}
        transition={{
          duration: reducedMotion ? 0.01 : 0.25,
          delay: reducedMotion ? 0 : 0.15,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <ArrowDown className="h-4 w-4 text-[#2b5a49]" />
      </motion.div>

      <motion.div
        animate={{ opacity: inView ? 1 : 0, y: inView || reducedMotion ? 0 : 12 }}
        className="rounded-[1.6rem] border p-4 sm:p-5"
        initial={false}
        style={{
          background: "var(--resolver-bg)",
          borderColor: "var(--resolver-border)",
          boxShadow: "0 18px 42px var(--resolver-shadow)",
        }}
        transition={{
          duration: reducedMotion ? 0.01 : 0.35,
          delay: reducedMotion ? 0 : 0.22,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <div className="flex items-start gap-3">
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border bg-white/90"
            style={{
              borderColor: "var(--resolver-icon-border)",
              background: "var(--resolver-icon-bg)",
            }}
          >
            <Radar className="h-6 w-6 text-[#1a1f1b]" strokeWidth={2.15} />
          </span>
          <div className="min-w-0">
            <p
              className="text-sm font-semibold sm:text-[15px]"
              style={{ color: "var(--resolver-text)" }}
            >
              OpeningSignal
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#626b62]">
              Cross-checks filings, inspections, licensing, and web signals
              into one lead with timing, confidence, and the clearest sales
              angle.
            </p>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ opacity: inView ? 1 : 0, y: inView || reducedMotion ? 0 : 12 }}
        className="mt-3 grid gap-3 sm:grid-cols-2"
        initial={false}
        transition={{
          duration: reducedMotion ? 0.01 : 0.35,
          delay: reducedMotion ? 0 : 0.3,
          ease: [0.16, 1, 0.3, 1],
        }}
      >
        <div
          className="rounded-[1.45rem] border p-4"
          style={{
            background: "var(--ai-card-bg)",
            borderColor: "var(--ai-card-border)",
          }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#2f3f34]" />
            <p className="text-sm font-semibold text-[#243026]">
              AI agent analysis
            </p>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[#667267]">
            AI summarizes the evidence, flags weak matches, and turns noisy
            source data into a short outreach-ready brief.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              { icon: "/icons/gemini.svg", label: "Gemini" },
              { icon: "/icons/claude.svg", label: "Claude" },
            ].map((agent) => (
              <span
                key={agent.label}
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold text-[#2f3f34]"
                style={{
                  background: "var(--ai-pill-bg)",
                  borderColor: "var(--ai-pill-border)",
                }}
              >
                <Image
                  alt=""
                  aria-hidden="true"
                  height={16}
                  src={agent.icon}
                  width={16}
                />
                {agent.label}
              </span>
            ))}
          </div>
        </div>

        <div
          className="rounded-[1.45rem] border p-4"
          style={{
            background: "var(--card-bg)",
            borderColor: "var(--card-border)",
          }}
        >
          <div className="flex items-center gap-2">
            <BadgeCheck className="h-4 w-4 text-[#2b5a49]" />
            <p className="text-sm font-semibold text-[#1f2c24]">
              High-quality lead output
            </p>
          </div>
          <div className="mt-3 space-y-2.5 text-[12px] leading-relaxed text-[#243228]">
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5f7667]" />
              <span>
                {compactLead.address}, {compactLead.city}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5f7667]" />
              <span>AI overview: {compactLead.cardLine1}</span>
            </div>
            <div className="flex items-start gap-2">
              <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5f7667]" />
              <span>
                Opening estimate: {compactLead.openingWindow},{" "}
                {compactLead.signalStrength.toLowerCase()}
              </span>
            </div>
            <div className="rounded-xl bg-[rgba(43,90,73,0.08)] px-3 py-2 text-[#2b5a49]">
              {compactLead.salesAngle}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function MechanismDiagram({
  className,
}: MechanismDiagramProps = {}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-100px" });
  const reducedMotion = useReducedMotion();

  return (
    <div
      className={cn(
        styles.diagram,
        "relative mx-auto w-full max-w-[900px] overflow-visible px-0 py-0",
        className
      )}
      ref={ref}
    >
      <CompactMechanismDiagram
        inView={inView}
        reducedMotion={Boolean(reducedMotion)}
      />

      <svg
        aria-label="OpeningSignal data flow diagram showing source signals converging into a sales-ready restaurant lead"
        className="relative hidden h-auto w-full overflow-visible lg:block"
        role="img"
        viewBox={VIEW_BOX}
      >
        {SOURCE_LINES.map((line) => {
          return (
            <motion.path
              animate={{
                opacity: inView ? 0.62 : 0,
              }}
              d={line.path}
              fill="none"
              initial={false}
              key={line.id}
              stroke="var(--line-stroke)"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.35}
              transition={{
                duration: reducedMotion ? 0.01 : 0.18,
                delay: reducedMotion ? 0 : 0.15,
                ease: "easeOut",
              }}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}

        {SHARED_LINES.map((line, index) => (
          <motion.path
            animate={{
              opacity: inView ? 0.66 : 0,
            }}
            d={line.path}
            fill="none"
            initial={false}
            key={line.id}
            stroke="var(--line-stroke)"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.35}
            transition={{
              duration: reducedMotion ? 0.01 : 0.35,
              delay: reducedMotion
                ? 0
                : line.id === "resolver-drop"
                  ? 0.15
                  : 0.35 + index * 0.05,
              ease: [0.16, 1, 0.3, 1],
            }}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {SOURCE_NODES.map((node, index) => (
          <SourceNode
            index={index}
            inView={inView}
            key={node.id}
            node={node}
            reducedMotion={Boolean(reducedMotion)}
          />
        ))}

        <ResolverNode inView={inView} reducedMotion={Boolean(reducedMotion)} />
        <AiAgentsCard inView={inView} reducedMotion={Boolean(reducedMotion)} />

        <LeadCard inView={inView} reducedMotion={Boolean(reducedMotion)} />
      </svg>
    </div>
  );
}
