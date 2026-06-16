"use client";

import { motion } from "framer-motion";
import { AI_AGENTS_CARD } from "./lines";

type AiAgentsCardProps = {
  inView: boolean;
  reducedMotion: boolean;
};

function AgentPill({
  href,
  label,
  textWidth,
  width,
  x,
  y,
}: {
  href: string;
  label: string;
  textWidth: number;
  width: number;
  x: number;
  y: number;
}) {
  const iconSize = 16;
  const gap = 6;
  const contentWidth = iconSize + gap + textWidth;
  const contentStartX = x + (width - contentWidth) / 2;

  return (
    <g>
      <rect
        fill="var(--ai-pill-bg)"
        height={28}
        rx={14}
        stroke="var(--ai-pill-border)"
        width={width}
        x={x}
        y={y}
      />
      <image
        height={iconSize}
        href={href}
        preserveAspectRatio="xMidYMid meet"
        width={iconSize}
        x={contentStartX}
        y={y + 6}
      />
      <text
        fill="var(--ai-pill-text)"
        fontFamily="var(--font-sans)"
        fontSize="10"
        fontWeight="700"
        x={contentStartX + iconSize + gap}
        y={y + 18}
      >
        {label}
      </text>
    </g>
  );
}

export function AiAgentsCard({ inView, reducedMotion }: AiAgentsCardProps) {
  const x = AI_AGENTS_CARD.x;
  const y = AI_AGENTS_CARD.y;

  return (
    <motion.g
      animate={{
        opacity: inView ? 1 : 0,
        y: inView || reducedMotion ? 0 : 10,
      }}
      initial={false}
      transition={{
        duration: reducedMotion ? 0.01 : 0.35,
        delay: reducedMotion ? 0 : 0.55,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      <rect
        fill="var(--ai-card-bg)"
        height={AI_AGENTS_CARD.height}
        rx={24}
        stroke="var(--ai-card-border)"
        strokeWidth={1.1}
        width={AI_AGENTS_CARD.width}
        x={x}
        y={y}
      />
      <text
        fill="var(--node-text)"
        fontFamily="var(--font-sans)"
        fontSize="13.2"
        fontWeight="700"
        letterSpacing="0"
        textAnchor="middle"
        x={x + AI_AGENTS_CARD.width / 2}
        y={y + 28}
      >
        AI Agent analysis
      </text>

      <AgentPill
        href="/icons/gemini.svg"
        label="Gemini"
        textWidth={33}
        width={68}
        x={x + 12}
        y={y + 42}
      />
      <AgentPill
        href="/icons/claude.svg"
        label="Claude"
        textWidth={31}
        width={68}
        x={x + 92}
        y={y + 42}
      />
    </motion.g>
  );
}
