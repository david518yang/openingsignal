"use client";

import { useEffect, useRef, useCallback } from "react";
import { trackEvent } from "@/lib/mixpanel";

/**
 * Fires a trackEvent once on mount, guarded by useRef to prevent
 * React 18 StrictMode double-fire.
 */
export function useTrackOnMount(
  eventName: string,
  props?: Record<string, unknown>
) {
  const hasFired = useRef(false);
  useEffect(() => {
    if (hasFired.current) return;
    hasFired.current = true;
    trackEvent(eventName, props);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Returns a debounced trackEvent function.
 * Useful for search input tracking where you don't want to fire on every keystroke.
 */
export function useDebouncedTrack(delayMs = 500) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const debouncedTrack = useCallback(
    (eventName: string, props?: Record<string, unknown>) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        trackEvent(eventName, props);
      }, delayMs);
    },
    [delayMs]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return debouncedTrack;
}
