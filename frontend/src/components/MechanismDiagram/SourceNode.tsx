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
  "california-sos": {
    href: "/icons/california-sos-seal.png",
    renderWidth: 24,
    renderHeight: 24,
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
    href: "/icons/Instagram_icon.webp",
    renderWidth: 21,
    renderHeight: 21,
    frameSize: 24,
    showBadge: false,
  },
  "facebook-official": {
    href: "/icons/facebook-official.svg",
    renderWidth: 22,
    renderHeight: 22,
    frameSize: 24,
  },
  "google-maps": {
    href: "/icons/google-maps.png",
    renderWidth: 21,
    renderHeight: 21,
    frameSize: 24,
  },
  "google-official": {
    href: "/icons/google-official.svg",
    renderWidth: 20,
    renderHeight: 20,
    frameSize: 24,
  },
  "public-health": {
    href: "/icons/la-county-public-health.png",
    renderWidth: 15,
    renderHeight: 15,
    frameSize: 28,
  },
  "san-bernardino-dph": {
    href: "/icons/san-bernardino-dph.svg",
    renderWidth: 24,
    renderHeight: 24,
    frameSize: 28,
  },
  "san-diego-pds": {
    href: "/icons/san-diego-pds.png",
    renderWidth: 23,
    renderHeight: 25,
    frameSize: 28,
  },
  "tiktok-official": {
    href: "/icons/tiktok-official.svg",
    renderWidth: 25,
    renderHeight: 25,
    frameSize: 24,
  },
  "yelp-official": {
    href: "/icons/yelp_icon.svg",
    renderWidth: 19,
    renderHeight: 19,
    frameSize: 28,
  },
};

const STACK_FRAME_SIZE = 28;
const STACK_OVERLAP = 21;
const STACK_PAIR_OVERLAP = 17;
const CARD_PADDING_X = 12;
const ICON_TEXT_GAP = 10;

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

  const stackIcons = node.iconStack
    ?.map((icon) => ({ icon, image: imageMap[icon] }))
    .filter(({ image }) => Boolean(image));

  const hasIconStack = Boolean(stackIcons?.length);
  const frameSize = hasIconStack ? STACK_FRAME_SIZE : image?.frameSize ?? 28;
  const showBadge = image?.showBadge ?? true;
  const stackCount = stackIcons?.length ?? 0;
  const stackOverlap = stackCount === 2 ? STACK_PAIR_OVERLAP : STACK_OVERLAP;

  const stackGroupWidth =
    STACK_FRAME_SIZE + stackOverlap * Math.max(stackCount - 1, 0);

  const iconSlotWidth = hasIconStack ? stackGroupWidth : frameSize;
  const contentCenterX = node.x + node.width / 2;
  const bodyCenterY = node.y + node.height / 2 - 7;
  const iconFrameX = node.x + CARD_PADDING_X;
  const iconFrameY = bodyCenterY - frameSize / 2;
  const stackStartX = iconFrameX + (iconSlotWidth - stackGroupWidth) / 2;

  const availableTextWidth =
    node.width - CARD_PADDING_X * 2 - iconSlotWidth - ICON_TEXT_GAP;

  const textBlockWidth = availableTextWidth;
  const textStartX = iconFrameX + iconSlotWidth + ICON_TEXT_GAP;
  const textCenterX = textStartX + textBlockWidth / 2;
  const firstLineY = titleLineTwo ? bodyCenterY - 8 : bodyCenterY;
  const secondLineY = bodyCenterY + 8;
  const subtitleY = bodyCenterY + 22;

  return (
    <motion.g
      animate={{
        opacity: inView ? 1 : 0,
        y: inView || reducedMotion ? 0 : 10,
      }}
      initial={false}
      style={{
        filter: "drop-shadow(0 12px 24px var(--node-shadow))",
      }}
      transition={{
        duration: reducedMotion ? 0.01 : 0.35,
        delay: reducedMotion ? 0 : delayOffset + index * 0.05,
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
        {hasIconStack && stackIcons ? (
          <>
            {stackIcons.map(({ icon, image: stackImage }, stackIndex) => {
              const centerX =
                stackStartX + STACK_FRAME_SIZE / 2 + stackIndex * stackOverlap;

              const centerY = iconFrameY + STACK_FRAME_SIZE / 2;

              return stackImage ? (
                <g key={icon}>
                  <circle
                    cx={centerX}
                    cy={centerY}
                    fill="#fff"
                    r={STACK_FRAME_SIZE / 2}
                    stroke="var(--icon-badge-border)"
                    strokeWidth={1.1}
                  />
                  <image
                    height={stackImage.renderHeight}
                    href={inView ? stackImage.href : undefined}
                    preserveAspectRatio="xMidYMid meet"
                    width={stackImage.renderWidth}
                    x={centerX - stackImage.renderWidth / 2}
                    y={centerY - stackImage.renderHeight / 2}
                  />
                </g>
              ) : null;
            })}
          </>
        ) : showBadge ? (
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

        {!hasIconStack && image ? (
          <image
            height={image.renderHeight}
            href={inView ? image.href : undefined}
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
          fontSize="13"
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
            fontSize="13"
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
        <text
          fill="#697367"
          fontFamily="var(--font-sans)"
          fontSize="7.25"
          fontWeight="600"
          letterSpacing="0"
          textAnchor="middle"
          x={contentCenterX}
          y={subtitleY}
          dominantBaseline="middle"
        >
          {node.subtitle}
        </text>
      </g>
    </motion.g>
  );
}
