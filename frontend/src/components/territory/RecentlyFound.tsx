"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface RecentRestaurant {
  name: string;
  timestamp: string;
  status?: "researching" | "found";
}

interface RecentlyFoundProps {
  restaurants: RecentRestaurant[];
}

export function RecentlyFound({ restaurants }: RecentlyFoundProps) {
  const [displayed, setDisplayed] = useState<RecentRestaurant[]>([]);
  const queueRef = useRef<RecentRestaurant[]>([]);
  const processedCountRef = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // When new restaurants arrive, queue the ones we haven't processed yet
  useEffect(() => {
    const newItems = restaurants.slice(processedCountRef.current);

    if (newItems.length > 0) {
      queueRef.current.push(...newItems);
      processedCountRef.current = restaurants.length;
    }
  }, [restaurants]);

  // Process queue: drain 1 item per second
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      if (queueRef.current.length > 0) {
        const next = queueRef.current.shift()!;
        setDisplayed((prev) => [...prev, next].slice(-30));
      }
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const recentItems = displayed.slice(-20).reverse();

  return (
    <div className="overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/30 bg-muted/30 flex-shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">Recent Restaurants</span>
          {recentItems.length > 0 && (
            <span className="text-[10px] text-muted-foreground">{recentItems.length} recent</span>
          )}
        </div>
      </div>

      {/* List */}
      <div className="p-2 flex-1 overflow-y-auto min-h-0">
        {recentItems.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground/50 text-xs">
            Waiting for discoveries...
          </div>
        ) : (
          <div className="space-y-0.5">
            <AnimatePresence mode="popLayout">
              {recentItems.map((restaurant) => {
                const isResearching = restaurant.status === "researching";

                return (
                  <motion.div
                    key={`${restaurant.name}-${restaurant.timestamp}`}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded text-sm"
                  >
                    {/* Status dot */}
                    <span
                      className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                        isResearching ? "bg-yellow-500" : "bg-emerald-500"
                      }`}
                    />
                    <span className="flex-1 truncate text-foreground/80 text-xs">
                      {restaurant.name}
                    </span>
                    <span className={`text-[9px] whitespace-nowrap ${
                      isResearching ? "text-yellow-600 dark:text-yellow-400" : "text-emerald-600 dark:text-emerald-400"
                    }`}>
                      {isResearching ? "Researching" : "Found"}
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
