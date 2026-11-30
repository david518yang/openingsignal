"use client";

import { useRef, useEffect, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

function AnimatedCounter({
  target,
  suffix = "",
  prefix = "",
  duration = 1.5,
  delay = 0,
}: {
  target: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  delay?: number;
}) {
  const [count, setCount] = useState(0);
  const [hasAnimated, setHasAnimated] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isInView || hasAnimated) return;

    if (prefersReducedMotion) {
      setCount(target);
      setHasAnimated(true);

      return;
    }

    const startTime = Date.now();
    const endTime = startTime + duration * 1000;
    const startDelay = delay * 1000;

    const timer = setTimeout(() => {
      const animate = () => {
        const now = Date.now();
        const elapsed = now - startTime - startDelay;
        const progress = Math.min(elapsed / (duration * 1000), 1);

        // Easing function (ease-out)
        const eased = 1 - Math.pow(1 - progress, 3);
        const currentCount = Math.floor(eased * target);

        setCount(currentCount);

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          setCount(target);
          setHasAnimated(true);
        }
      };

      requestAnimationFrame(animate);
    }, startDelay);

    return () => clearTimeout(timer);
  }, [isInView, target, duration, delay, hasAnimated, prefersReducedMotion]);

  return (
    <span ref={ref}>
      {prefix}
      {count}
      {suffix}
    </span>
  );
}

export default function StatsSection() {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const prefersReducedMotion = useReducedMotion();

  const stats = [
    { value: 6000, suffix: "+", label: "New restaurants found" },
    { value: 4, suffix: "x", label: "Faster discovery" },
    { value: 85, suffix: "%", label: "First contact rate" },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.15,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, scale: prefersReducedMotion ? 1 : 0.8 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: {
        duration: prefersReducedMotion ? 0 : 0.5,
        ease: [0.25, 0.46, 0.45, 0.94] as const,
      },
    },
  };

  return (
    <section ref={ref} className="py-8 sm:py-12 px-4 sm:px-8 border-y border-slate-300/50">
      <div className="max-w-4xl mx-auto">
        <motion.div
          className="flex items-center justify-center gap-6 sm:gap-8 md:gap-16"
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          variants={containerVariants}
        >
          {stats.map((stat, index) => (
            <motion.div key={index} className="text-center" variants={itemVariants}>
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono">
                <AnimatedCounter
                  target={stat.value}
                  suffix={stat.suffix}
                  duration={1.5}
                  delay={index * 0.15}
                />
              </div>
              <div className="text-slate-500 text-xs sm:text-sm mt-1">
                {stat.label}
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
