import { useState, useEffect, useRef, useCallback } from 'react';

interface UseElapsedTimeReturn {
  elapsedMs: number;
  elapsedFormatted: string;
  start: () => void;
  startFrom: (isoTimestamp: string) => void;
  stop: () => void;
  reset: () => void;
  isRunning: boolean;
}

export function useElapsedTime(): UseElapsedTimeReturn {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const startTimeRef = useRef<number | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const start = useCallback(() => {
    // Use ref check instead of isRunning state to keep callback identity stable
    if (intervalRef.current) return;

    startTimeRef.current = Date.now();
    setIsRunning(true);

    intervalRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedMs(Date.now() - startTimeRef.current);
      }
    }, 1000);
  }, []);

  // Start timer from a specific ISO timestamp (for resuming jobs)
  const startFrom = useCallback((isoTimestamp: string) => {
    // Stop any existing timer
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    const startTime = new Date(isoTimestamp).getTime();
    startTimeRef.current = startTime;
    setElapsedMs(Date.now() - startTime);
    setIsRunning(true);

    intervalRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedMs(Date.now() - startTimeRef.current);
      }
    }, 1000);
  }, []);

  const stop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    setIsRunning(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setElapsedMs(0);
    startTimeRef.current = null;
  }, [stop]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return {
    elapsedMs,
    elapsedFormatted: formatTime(elapsedMs),
    start,
    startFrom,
    stop,
    reset,
    isRunning,
  };
}
