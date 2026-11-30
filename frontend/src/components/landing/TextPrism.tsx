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
  const [faceWidths, setFaceWidths] = useState<number[]>([]);
  // One ref on the wrapper, read positionally at measure time. Per-node refs
  // into an index-keyed array go stale when the shuffle reorders the list:
  // React detaches the old ref (writing null) after attaching the new one at
  // the same slot, leaving a hole. A hole measures 0, which silently drops the
  // widest phrase out of the max and under-scales the headline until it clips.
  const measureWrapRef = useRef<HTMLSpanElement | null>(null);
  const faceCount = faces.length;
  const alignClass = align === "left" ? "text-left" : "text-center";
  const activeFaceIndex = position % faceCount;
  const activeWidth = faceWidths[activeFaceIndex];

  const measureFaces = useCallback(() => {
    const wrap = measureWrapRef.current;

    if (!wrap) return;

    // offsetWidth, not getBoundingClientRect: these nodes sit inside the
    // element the caller applies a scale transform to, so rect widths come
    // back already scaled — and that scale is derived from these very
    // measurements, so the two feed each other and drift.
    const nextWidths = faces.map((_, index) => {
      const node = wrap.children[index] as HTMLElement | undefined;

      return node ? node.offsetWidth : 0;
    });

    // every, not some: committing a partial pass is what lets a single missed
    // node poison the max.
    if (nextWidths.every(Boolean)) {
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

  const maxFaceWidth = faceWidths.length ? Math.max(...faceWidths) : 0;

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
        {faces.map((text) => (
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
