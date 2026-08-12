"use client";

import { motion } from "framer-motion";
import { AI_AGENTS_CARD } from "./lines";

type AiAgentsCardProps = {
  inView: boolean;
  reducedMotion: boolean;
};

function BrainCircuitIcon({
  size,
  x,
  y,
}: {
  size: number;
  x: number;
  y: number;
}) {
  return (
    <g
      fill="none"
      stroke="var(--ai-pill-text)"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      transform={`translate(${x} ${y}) scale(${size / 24})`}
    >
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M9 13a4.5 4.5 0 0 0 3-4" />
      <path d="M6.003 5.125A3 3 0 0 0 6.401 6.5" />
      <path d="M3.477 10.896a4 4 0 0 1 .585-.396" />
      <path d="M6 18a4 4 0 0 1-1.967-.516" />
      <path d="M12 13h4" />
      <path d="M12 18h6a2 2 0 0 1 2 2v1" />
      <path d="M12 8h8" />
      <path d="M16 8V5a2 2 0 0 1 2-2" />
      <circle cx={16} cy={13} r={0.5} />
      <circle cx={18} cy={3} r={0.5} />
      <circle cx={20} cy={21} r={0.5} />
      <circle cx={20} cy={8} r={0.5} />
    </g>
  );
}

export function AiAgentsCard({ inView, reducedMotion }: AiAgentsCardProps) {
  const x = AI_AGENTS_CARD.x;
  const y = AI_AGENTS_CARD.y;
  const iconSize = 22;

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
        rx={22}
        stroke="var(--ai-card-border)"
        strokeWidth={1.1}
        width={AI_AGENTS_CARD.width}
        x={x}
        y={y}
      />
      <BrainCircuitIcon
        size={iconSize}
        x={x + (AI_AGENTS_CARD.width - iconSize) / 2}
        y={y + 13}
      />
      <text
        fill="var(--node-text)"
        fontFamily="var(--font-sans)"
        fontSize="13.2"
        fontWeight="700"
        letterSpacing="0"
        textAnchor="middle"
        x={x + AI_AGENTS_CARD.width / 2}
        y={y + 51}
      >
        AI Agent analysis
      </text>
    </motion.g>
  );
}
