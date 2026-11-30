"use client";

import { useEffect, useRef } from "react";
import { toast } from "@/components/ui/sonner";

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
  const lastMessageRef = useRef<string | null>(null);
  const limitReached = lookupCount >= lookupLimit;

  useEffect(() => {
    if (!show) return;

    const message = !Number.isFinite(lookupLimit)
      ? `${lookupCount} phone lookups used`
      : limitReached
      ? "You've used all phone number credits"
      : `${lookupCount}/${lookupLimit} phone lookups used`;

    if (lastMessageRef.current === message) {
      onDismiss();

      return;
    }

    lastMessageRef.current = message;

    if (limitReached) {
      toast.error({
        title: "Lookup limit reached",
        description: message,
        duration: 0,
      });
    } else {
      toast({
        title: "Lookup usage updated",
        description: message,
      });
    }

    onDismiss();
  }, [show, limitReached, lookupCount, lookupLimit, onDismiss]);

  return null;
}
