"use client";

import { motion } from "framer-motion";
import { Radar } from "lucide-react";
import { RESOLVER_NODE } from "./lines";

type ResolverNodeProps = {
  inView: boolean;
  reducedMotion: boolean;
};

export function ResolverNode({ inView, reducedMotion }: ResolverNodeProps) {
  const iconCx = RESOLVER_NODE.x + 48;
  const iconCy = RESOLVER_NODE.y + RESOLVER_NODE.height / 2;

  return (
    <motion.g
      animate={{
        opacity: inView ? 1 : 0,
        scale: inView || reducedMotion ? 1 : 0.96,
      }}
      initial={false}
      style={{
        filter: "drop-shadow(0 18px 42px var(--resolver-shadow))",
        transformBox: "fill-box",
        transformOrigin: "center",
      }}
      transition={{
        duration: reducedMotion ? 0.01 : 0.55,
        delay: reducedMotion ? 0 : 0.92,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      <rect
        fill="var(--resolver-bg)"
        height={RESOLVER_NODE.height}
        rx={28}
        stroke="var(--resolver-border)"
        strokeWidth={1.2}
        width={RESOLVER_NODE.width}
        x={RESOLVER_NODE.x}
        y={RESOLVER_NODE.y}
      />

      <circle
        cx={iconCx}
        cy={iconCy}
        fill="var(--resolver-icon-bg)"
        r={20}
        stroke="var(--resolver-icon-border)"
        strokeWidth={1}
      />
      <Radar
        color="var(--resolver-icon-stroke)"
        height={24}
        strokeWidth={2.15}
        width={24}
        x={iconCx - 12}
        y={iconCy - 12}
      />

      <text
        fill="var(--resolver-text)"
        fontFamily="var(--font-sans)"
        fontSize="21"
        fontWeight="700"
        letterSpacing="0"
        x={RESOLVER_NODE.x + 78}
        y={RESOLVER_NODE.y + 49}
      >
        OpeningSignal
      </text>
    </motion.g>
  );
}
