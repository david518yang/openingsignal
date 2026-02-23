"use client";

import { useEffect, useState } from "react";
import { Phone, X } from "lucide-react";

interface LookupUsageToastProps {
  lookupCount: number;
  lookupLimit: number;
  show: boolean;
  onDismiss: () => void;
}

export function LookupUsageToast({
  lookupCount,
  lookupLimit,
  show,
  onDismiss,
}: LookupUsageToastProps) {
  const [visible, setVisible] = useState(false);
  const limitReached = lookupCount >= lookupLimit;

  useEffect(() => {
    if (show) {
      // Trigger slide-in
      requestAnimationFrame(() => setVisible(true));

      // Auto-dismiss after 4s unless limit reached
      if (!limitReached) {
        const timer = setTimeout(() => {
          setVisible(false);
          setTimeout(onDismiss, 300);
        }, 4000);
        return () => clearTimeout(timer);
      }
    } else {
      setVisible(false);
    }
  }, [show, limitReached, onDismiss]);

  if (!show) return null;

  return (
    <div
      className={`fixed top-4 right-4 z-[100] flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg transition-all duration-300 ${
        visible ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
      } ${
        limitReached
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-blue-200 bg-white text-blue-700"
      }`}
    >
      <Phone className="h-4 w-4 flex-shrink-0" />
      <span>
        {limitReached
          ? "You've used all phone number credits"
          : `${lookupCount}/${lookupLimit} phone lookups used`}
      </span>
      <button
        onClick={() => {
          setVisible(false);
          setTimeout(onDismiss, 300);
        }}
        className="ml-1 rounded p-0.5 hover:bg-black/5"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
