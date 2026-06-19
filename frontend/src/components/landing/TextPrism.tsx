"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

// Index 0 is the LCP anchor: it's what paints first (SSR + first width
// measurement). Keep the widest phrase here so no later rotation ever paints a
// larger box than the first one — that pins LCP to the initial paint instead of
// letting a wider word rotate in ~1s later and reset it.
const leadExamples = [
  "Pre Open Restaurants",
  "Newly Opened Restaurants",
  "Grand Opening Soon",
  "Social Media Account Creation",
  "Press Coverage New Local Dining",
  "New Real Estate Developments",
  "New Mobile Food Facilities",
  "New Catering Operations",
  "Quick Service Restaurants",
  "Full Service Hospitality",
  "Location/Brand Expansion",
  "Franchise & Chain Opportunities",
  "New Retail Store"
];

const INTERVAL_MS = 3300;
const ROLL_MS = 280;
const LINE_HEIGHT_EM = 1.18;

function shuffleLeadExamples() {
  const next = [...leadExamples];

  // Shuffle indices 1..n only — index 0 stays the widest phrase so it remains
  // the first-painted (largest) word and keeps LCP pinned to the initial paint.
  for (let index = next.length - 1; index > 1; index -= 1) {
    const swapIndex = 1 + Math.floor(Math.random() * index);
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }

  return next;
}

type TextPrismProps = {
  align?: "center" | "left";
  className?: string;
  onActiveWidthChange?: (width: number) => void;
};

export default function TextPrism({
  align = "center",
  className = "",
  onActiveWidthChange,
}: TextPrismProps) {
  const [faces, setFaces] = useState(leadExamples);
  const [position, setPosition] = useState(0);
  const [shouldAnimate, setShouldAnimate] = useState(true);
  const [faceWidths, setFaceWidths] = useState<number[]>([]);
  const measureRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const faceCount = faces.length;
  const alignClass = align === "left" ? "text-left" : "text-center";
  const activeFaceIndex = position % faceCount;
  const activeWidth = faceWidths[activeFaceIndex];

  const measureFaces = useCallback(() => {
    const nextWidths = faces.map((_, index) => {
      const width = measureRefs.current[index]?.getBoundingClientRect().width;
      return width ? Math.ceil(width) : 0;
    });

    if (nextWidths.some(Boolean)) {
      setFaceWidths(nextWidths);
    }
  }, [faces]);

  useLayoutEffect(() => {
    measureFaces();
  }, [measureFaces]);

  useEffect(() => {
    setFaces(shuffleLeadExamples());
    setPosition(0);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setShouldAnimate(true);
      setPosition((prev) => prev + 1);
    }, INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const handleResize = () => measureFaces();
    window.addEventListener("resize", handleResize);
    document.fonts?.ready.then(measureFaces).catch(() => undefined);

    return () => window.removeEventListener("resize", handleResize);
  }, [measureFaces]);

  useEffect(() => {
    if (position !== faceCount) return;

    const id = window.setTimeout(() => {
      setShouldAnimate(false);
      setPosition(0);
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setShouldAnimate(true);
        });
      });
    }, ROLL_MS);

    return () => window.clearTimeout(id);
  }, [faceCount, position]);

  useEffect(() => {
    onActiveWidthChange?.(activeWidth || 0);
  }, [activeWidth, onActiveWidthChange]);

  return (
    <span
      aria-hidden="true"
      className={`relative inline-block h-[1.18em] overflow-hidden whitespace-nowrap align-baseline leading-[1.18] transition-[width] duration-300 ease-out ${alignClass} ${className}`}
      style={{
        width: activeWidth ? `${activeWidth}px` : undefined,
      }}
    >
      <span
        className="block will-change-transform"
        style={{
          transform: `translate3d(0, -${position * LINE_HEIGHT_EM}em, 0)`,
          transition: shouldAnimate
            ? `transform ${ROLL_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
            : "none",
        }}
      >
        {[...faces, faces[0]].map((text, index) => (
          <span
            className={`block h-[1.18em] overflow-hidden leading-[1.18] ${alignClass}`}
            key={`${text}-${index}`}
          >
            {text}
          </span>
        ))}
      </span>
      <span
        className="pointer-events-none fixed left-[-9999px] top-0 -z-10 whitespace-nowrap opacity-0"
        aria-hidden="true"
      >
        {faces.map((text, index) => (
          <span
            className="inline-block whitespace-nowrap leading-[1.18]"
            key={`measure-${text}`}
            ref={(node) => {
              measureRefs.current[index] = node;
            }}
          >
            {text}
          </span>
        ))}
      </span>
    </span>
  );
}
