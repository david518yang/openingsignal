"use client";

import { cn } from "@/lib/utils";
import { useInView, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useRef } from "react";

function format(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

/**
 * Counts up to `value` the first time it scrolls into view. Adapted from Magic
 * UI's number-ticker: the server sends the final number, its width is reserved,
 * screen readers get only the final number, and reduced motion skips the count.
 */
export function NumberTicker({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { damping: 60, stiffness: 140 });
  const inView = useInView(ref, { once: true });
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const node = ref.current;

    if (!node || reducedMotion) return;

    node.textContent = format(spring.get());

    return spring.on("change", (latest) => {
      node.textContent = format(latest);
    });
  }, [reducedMotion, spring]);

  useEffect(() => {
    if (inView) motionValue.set(value);
  }, [inView, motionValue, value]);

  return (
    <span className={cn("relative inline-block tabular-nums", className)}>
      <span className="text-transparent">{format(value)}</span>
      <span ref={ref} className="absolute inset-0" aria-hidden="true">
        {format(value)}
      </span>
    </span>
  );
}
