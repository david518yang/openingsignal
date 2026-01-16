"use client";

import { useState, useRef } from "react";
import {
  PipelineStage,
  PIPELINE_STAGES,
  getPipelineStageConfig,
} from "@/types/pipeline";
import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";

interface PipelineStageBadgeProps {
  stage: PipelineStage | undefined | null;
  onChange?: (stage: PipelineStage) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function PipelineStageBadge({
  stage,
  onChange,
  disabled = false,
  size = "sm",
  className,
}: PipelineStageBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const config = getPipelineStageConfig(stage);

  const sizes = {
    sm: { badge: "px-2 py-0.5 text-xs", dropdown: "text-xs" },
    md: { badge: "px-2.5 py-1 text-sm", dropdown: "text-sm" },
    lg: { badge: "px-3 py-1.5 text-base", dropdown: "text-base" },
  };

  const handleSelect = (e: React.MouseEvent, newStage: PipelineStage) => {
    e.stopPropagation();
    onChange?.(newStage);
    setIsOpen(false);
  };

  const handleMouseEnter = () => {
    if (disabled || !onChange) return;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (disabled || !onChange) return;
    // Small delay before closing to allow moving to dropdown
    timeoutRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  };

  const isEditable = !disabled && onChange;

  return (
    <div
      className={cn("relative inline-block", className)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex items-center gap-1 rounded-md font-medium transition-all border-2 shadow-sm",
          sizes[size].badge,
          config.bgColor,
          config.color,
          config.borderColor,
          isEditable && "cursor-pointer hover:shadow-md",
          !isEditable && "cursor-default"
        )}
      >
        {config.label}
        {isEditable && <ChevronDown className="w-3 h-3 opacity-60" />}
      </div>

      {isOpen && isEditable && (
        <div
          className={cn(
            "absolute right-0 z-50 mt-1 min-w-[140px] rounded-lg border bg-white shadow-lg py-1",
            sizes[size].dropdown
          )}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          {PIPELINE_STAGES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={(e) => handleSelect(e, s.value)}
              className={cn(
                "w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 hover:bg-gray-50 transition-colors",
                s.value === stage && "bg-gray-50"
              )}
            >
              <span className={cn("flex items-center gap-2", s.color)}>
                <span
                  className={cn("w-2 h-2 rounded-full", s.bgColor, "ring-1", s.borderColor)}
                />
                {s.label}
              </span>
              {s.value === stage && (
                <Check className="w-3.5 h-3.5 text-gray-500" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
