"use client";

import { useState, useEffect, useMemo, useRef } from "react";

export function useMobile() {
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const checkDevice = () => {
      // Check if we're in browser environment
      if (typeof window === "undefined") {
        return;
      }

      const width = window.innerWidth;

      // Simple screen size based detection
      const isSmallScreen = width < 768; // md breakpoint
      const isMediumScreen = width >= 768 && width < 1024;

      // For now, just use screen size - much more reliable
      const mobile = isSmallScreen;
      const tablet = isMediumScreen;

      setIsMobile(mobile);
      setIsTablet(tablet);
    };

    // Initial check
    checkDevice();

    // Debounced resize handler to avoid excessive recalculations
    const handleResize = () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }

      debounceTimeoutRef.current = setTimeout(() => {
        checkDevice();
      }, 150); // 150ms debounce
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", checkDevice);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", checkDevice);

      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  return useMemo(
    () => ({ isMobile, isTablet, isMobileOrTablet: isMobile || isTablet }),
    [isMobile, isTablet]
  );
}
