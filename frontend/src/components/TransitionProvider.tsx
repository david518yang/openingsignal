"use client";

import React, { createContext, useContext, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

interface TransitionContextValue {
  navigateWithTransition: (url: string) => void;
}

const TransitionContext = createContext<TransitionContextValue>({
  navigateWithTransition: () => {},
});

export function useTransition() {
  return useContext(TransitionContext);
}

const SAFETY_TIMEOUT = 3000;

export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const navigateWithTransition = useCallback(
    (url: string) => {
      // Respect prefers-reduced-motion
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        router.push(url);

        return;
      }

      setIsTransitioning(true);

      // After overlay fades in, fire navigation
      const navTimer = setTimeout(() => {
        router.push(url);
      }, 200);

      // Safety timeout: auto-dismiss overlay if navigation stalls
      timeoutRef.current = setTimeout(() => {
        setIsTransitioning(false);
      }, SAFETY_TIMEOUT);

      return () => {
        clearTimeout(navTimer);

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      };
    },
    [router]
  );

  // Dismiss overlay when the new page renders (detected by children changing)
  // The new page mount will trigger a re-render, and we dismiss after a brief delay
  // to let the new page paint before fading out
  React.useEffect(() => {
    if (isTransitioning) {
      const dismissTimer = setTimeout(() => {
        setIsTransitioning(false);

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      }, SAFETY_TIMEOUT);

      return () => clearTimeout(dismissTimer);
    }
  }, [isTransitioning]);

  return (
    <TransitionContext.Provider value={{ navigateWithTransition }}>
      {children}
      <AnimatePresence>
        {isTransitioning && (
          <motion.div
            key="transition-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[9999] bg-background"
            style={{ pointerEvents: "auto" }}
          />
        )}
      </AnimatePresence>
    </TransitionContext.Provider>
  );
}
