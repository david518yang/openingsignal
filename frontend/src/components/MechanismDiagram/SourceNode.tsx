"use client";

import { motion } from "framer-motion";
import type { SourceNodeSpec } from "./lines";

type SourceNodeProps = {
  delayOffset?: number;
  index: number;
  inView: boolean;
  node: SourceNodeSpec;
  reducedMotion: boolean;
};

const imageMap: Record<
  string,
  {
    href: string;
    renderWidth: number;
    renderHeight: number;
    frameSize: number;
    showBadge?: boolean;
    nudgeX?: number;
    nudgeY?: number;
  }
> = {
  "abc-badge": {
    href: "/icons/caabc.png",
    renderWidth: 20,
    renderHeight: 20,
    frameSize: 28,
  },
  "city-seal": {
    href: "/icons/city-of-los-angeles-seal.webp",
    renderWidth: 20,
    renderHeight: 20,
    frameSize: 28,
  },
  "county-seal": {
    href: "/icons/la-county-seal.svg",
    renderWidth: 20,
    renderHeight: 20,
    frameSize: 28,
  },
  "instagram-official": {
    href: "/icons/Instagram_icon.png",
    renderWidth: 22,
    renderHeight: 22,
    frameSize: 24,
    showBadge: false,
  },
  "public-health": {
    href: "/icons/la-county-public-health.png",
    renderWidth: 15,
    renderHeight: 15,
    frameSize: 28,
  },
  "yelp-official": {
    href: "/icons/yelp_icon.svg",
    renderWidth: 20,
    renderHeight: 20,
    frameSize: 28,
  },
};

const textBlockWidthMap: Record<string, number> = {
  "health-records": 62,
  "licenses-documents": 62,
  "online-listings": 62,
  "permits-plans": 62,
  "social-media": 60,
};

export function SourceNode({
  delayOffset = 0,
  index,
  inView,
  node,
  reducedMotion,
}: SourceNodeProps) {
  const [titleLineOne, ...titleRest] = node.title.split(" ");
  const titleLineTwo = titleRest.join(" ");
  const image = imageMap[node.icon];
  const frameSize = image?.frameSize ?? 28;
  const showBadge = image?.showBadge ?? true;
  const iconSlotWidth = frameSize;
  const textBlockWidth = textBlockWidthMap[node.id] ?? 64;
  const contentGap = 6;
  const contentWidth = iconSlotWidth + contentGap + textBlockWidth;
  const contentCenterX = node.x + node.width / 2;
  const contentCenterY = node.y + node.height / 2;
  const contentStartX = contentCenterX - contentWidth / 2;
  const iconFrameX = contentStartX;
  const iconFrameY = contentCenterY - frameSize / 2;
  const textCenterX =
    contentStartX + iconSlotWidth + contentGap + textBlockWidth / 2;
  const firstLineY = contentCenterY - 6;
  const secondLineY = contentCenterY + 6;

  return (
    <motion.g
      animate={{
        opacity: inView ? 1 : 0,
        y: inView || reducedMotion ? 0 : 10,
      }}
      aria-label={node.title}
      initial={false}
      style={{
        filter: "drop-shadow(0 12px 24px var(--node-shadow))",
      }}
      transition={{
        duration: reducedMotion ? 0.01 : 0.52,
        delay: reducedMotion ? 0 : delayOffset + index * 0.08,
        ease: [0.16, 1, 0.3, 1],
      }}
      >
      <rect
        fill="var(--node-bg)"
        height={node.height}
        rx={20}
        stroke="var(--source-border)"
        strokeWidth={1.05}
        width={node.width}
        x={node.x}
        y={node.y}
      />

      <g aria-hidden="true">
        {showBadge ? (
          <rect
            fill="var(--icon-badge-bg)"
            height={frameSize}
            rx={frameSize / 2}
            stroke="var(--icon-badge-border)"
            width={frameSize}
            x={iconFrameX}
            y={iconFrameY}
          />
        ) : null}

        {image ? (
          <image
            height={image.renderHeight}
            href={image.href}
            preserveAspectRatio="xMidYMid meet"
            width={image.renderWidth}
            x={
              iconFrameX +
              (frameSize - image.renderWidth) / 2 +
              (image.nudgeX ?? 0)
            }
            y={
              iconFrameY +
              (frameSize - image.renderHeight) / 2 +
              (image.nudgeY ?? 0)
            }
          />
        ) : null}

        <text
          fill="var(--node-text)"
          fontFamily="var(--font-sans)"
          fontSize="11.1"
          fontWeight="700"
          letterSpacing="0"
          textAnchor="middle"
          x={textCenterX}
          y={firstLineY}
          dominantBaseline="middle"
        >
          {titleLineOne}
        </text>
        {titleLineTwo ? (
          <text
            fill="var(--node-text)"
            fontFamily="var(--font-sans)"
            fontSize="11.1"
            fontWeight="700"
            letterSpacing="0"
            textAnchor="middle"
            x={textCenterX}
            y={secondLineY}
            dominantBaseline="middle"
          >
            {titleLineTwo}
          </text>
        ) : null}
      </g>
    </motion.g>
  );
}
