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
  "New Restaurant Openings",
  "Pre Open Restaurants",
  "Chain Expansions",
  "Mobile Food Facilities",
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
  /**
   * Reports the widest phrase in the rotation, not the active one, so callers
   * can size once for the worst case. Sizing to the active phrase means the
   * headline rescales on every rotation and clips whenever a wider phrase
   * rolls in ahead of the width transition catching up.
   */
  onMaxFaceWidthChange?: (width: number) => void;
};

export default function TextPrism({
  align = "center",
  className = "",
  onMaxFaceWidthChange,
}: TextPrismProps) {
  const [faces, setFaces] = useState(leadExamples);
  const [position, setPosition] = useState(0);
  const [shouldAnimate, setShouldAnimate] = useState(true);
  const [widthByText, setWidthByText] = useState<Record<string, number>>({});
  const measureWrapRef = useRef<HTMLSpanElement | null>(null);
  const faceCount = faces.length;
  const alignClass = align === "left" ? "text-left" : "text-center";
  const activeFaceIndex = position % faceCount;
  const activeWidth = widthByText[faces[activeFaceIndex]];

  // Measure the canonical `leadExamples` order once; shuffling indices 1..n
  // never re-measures or triggers a second synchronous layout reflow.
  const measureFaces = useCallback(() => {
    const wrap = measureWrapRef.current;

    if (!wrap) return;

    const nextMap: Record<string, number> = {};
    let allMeasured = true;
    leadExamples.forEach((text, index) => {
      const node = wrap.children[index] as HTMLElement | undefined;
      const w = node ? node.offsetWidth : 0;

      if (!w) allMeasured = false;
      nextMap[text] = w;
    });

    if (allMeasured) {
      setWidthByText(nextMap);
    }
  }, []);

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

  const measuredValues = Object.values(widthByText);
  const maxFaceWidth = measuredValues.length ? Math.max(...measuredValues) : 0;

  useEffect(() => {
    onMaxFaceWidthChange?.(maxFaceWidth);
  }, [maxFaceWidth, onMaxFaceWidthChange]);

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
        ref={measureWrapRef}
      >
        {leadExamples.map((text) => (
          <span
            className="inline-block whitespace-nowrap leading-[1.18]"
            key={`measure-${text}`}
          >
            {text}
          </span>
        ))}
      </span>
    </span>
  );
}
