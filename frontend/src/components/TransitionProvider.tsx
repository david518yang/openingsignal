"use client";

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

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
  const pathname = usePathname();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

      if (navTimerRef.current) clearTimeout(navTimerRef.current);

      if (timeoutRef.current) clearTimeout(timeoutRef.current);

      setIsTransitioning(true);

      // After overlay fades in, fire navigation
      navTimerRef.current = setTimeout(() => {
        router.push(url);
      }, 200);

      // Safety timeout: auto-dismiss overlay if navigation stalls
      timeoutRef.current = setTimeout(() => {
        setIsTransitioning(false);
      }, SAFETY_TIMEOUT);
    },
    [router]
  );

  // Dismiss overlay promptly when the route finishes changing
  useEffect(() => {
    if (!isTransitioning) return;
    setIsTransitioning(false);

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <TransitionContext.Provider value={{ navigateWithTransition }}>
      {children}
      <div
        aria-hidden={!isTransitioning}
        className={`fixed inset-0 z-[9999] bg-background transition-opacity duration-200 ${
          isTransitioning ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      />
    </TransitionContext.Provider>
  );
}
