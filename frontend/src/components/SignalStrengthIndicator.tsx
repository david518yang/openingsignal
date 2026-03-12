"use client";

import { SignalStrength, getSignalStrengthColor } from "@/lib/signal-strength";
import { cn } from "@/lib/utils";

interface SignalStrengthIndicatorProps {
  strength: SignalStrength;
  score?: number;
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function SignalStrengthIndicator({
  strength,
  score,
  showLabel = true,
  size = "sm",
  className,
}: SignalStrengthIndicatorProps) {
  const colors = getSignalStrengthColor(strength);

  const dotSizes = {
    sm: "w-2 h-2",
    md: "w-2.5 h-2.5",
    lg: "w-3 h-3",
  };

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  const labelMap: Record<SignalStrength, string> = {
    detected: "Detected",
    emerging: "Emerging",
    developing: "Developing",
    imminent: "Imminent",
    ready: "Ready to Open",
  };

  const label = labelMap[strength];

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full",
        colors.bg,
        className
      )}
    >
      <span className={cn("rounded-full flex-shrink-0", dotSizes[size], colors.dot)} />
      {showLabel && (
        <span className={cn("font-medium", textSizes[size], colors.text)}>
          {label}
        </span>
      )}
    </div>
  );
}
