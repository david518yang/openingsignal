"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, MapPin, ArrowRight } from "lucide-react";

interface RestaurantSlideInProps {
  isVisible: boolean;
  restaurantCount: number;
  onDismiss: () => void;
  onViewMap: () => void;
  isJobComplete?: boolean;
}

export function RestaurantSlideIn({
  isVisible,
  restaurantCount,
  onDismiss,
  onViewMap,
  isJobComplete = false,
}: RestaurantSlideInProps) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ x: "100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30,
          }}
          className="fixed right-4 top-1/2 -translate-y-1/2 z-50 w-72 bg-card border border-primary/30 rounded-xl shadow-xl overflow-hidden"
        >
          {/* Header with dismiss button */}
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {isJobComplete ? "Complete" : "Live"}
              </span>
            </div>
            <button
              onClick={onDismiss}
              className="p-1 rounded-md hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="px-4 pb-4">
            <h3 className="text-lg font-syne font-bold text-foreground mb-1">
              Ready to explore
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              <span className="font-semibold text-foreground">
                {restaurantCount}
              </span>{" "}
              restaurant{restaurantCount !== 1 ? "s" : ""} found
              {!isJobComplete && " so far"}
            </p>

            {/* CTA Button */}
            <button
              onClick={onViewMap}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-3 px-4 rounded-lg transition-all duration-200 flex items-center justify-center gap-2 group"
            >
              <MapPin className="w-4 h-4" />
              <span>View on Map</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>

            {!isJobComplete && (
              <p className="text-xs text-muted-foreground text-center mt-2">
                Updates will continue in background
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
