"use client";

import { useState, useEffect } from "react";

export function useMobile() {
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  useEffect(() => {
    const checkDevice = () => {
      // Check if we're in browser environment
      if (typeof window === "undefined") {
        return;
      }

      const userAgent = navigator.userAgent;
      const width = window.innerWidth;

      // Debug logging
      console.log("Device Detection:", {
        userAgent,
        width,
        hasTouch: "ontouchstart" in window || navigator.maxTouchPoints > 0,
      });

      // Simple screen size based detection
      const isSmallScreen = width < 768; // md breakpoint
      const isMediumScreen = width >= 768 && width < 1024;

      // For now, just use screen size - much more reliable
      const mobile = isSmallScreen;
      const tablet = isMediumScreen;

      console.log("Detection Result:", {
        mobile,
        tablet,
        isSmallScreen,
        isMediumScreen,
        isMobileOrTablet: mobile || tablet,
      });

      setIsMobile(mobile);
      setIsTablet(tablet);
    };

    checkDevice();
    window.addEventListener("resize", checkDevice);
    window.addEventListener("orientationchange", checkDevice);

    return () => {
      window.removeEventListener("resize", checkDevice);
      window.removeEventListener("orientationchange", checkDevice);
    };
  }, []);

  return { isMobile, isTablet, isMobileOrTablet: isMobile || isTablet };
}
