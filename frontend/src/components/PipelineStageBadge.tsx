"use client";

import { useState } from "react";
import {
  PipelineStage,
  PIPELINE_STAGES,
  getPipelineStageConfig,
} from "@/types/pipeline";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface PipelineStageBadgeProps {
  stage: PipelineStage | undefined | null;
  onChange?: (stage: PipelineStage) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
  controlClassName?: string;
}

export function PipelineStageBadge({
  stage,
  onChange,
  disabled = false,
  size = "sm",
  className,
  controlClassName,
}: PipelineStageBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const config = getPipelineStageConfig(stage);

  const sizes = {
    sm: { badge: "px-2 py-0.5 text-xs", dropdown: "text-xs" },
    md: { badge: "px-2.5 py-1 text-sm", dropdown: "text-sm" },
    lg: { badge: "px-3 py-1.5 text-base", dropdown: "text-base" },
  };

  const handleSelect = (newStage: PipelineStage) => {
    onChange?.(newStage);
    setIsOpen(false);
  };

  const isEditable = !disabled && onChange;

  const badgeClassName = cn(
    "inline-flex items-center gap-1 rounded-md border-2 font-medium shadow-sm transition-all",
    sizes[size].badge,
    config.bgColor,
    config.color,
    config.borderColor,
    controlClassName
  );

  if (!isEditable) {
    return (
      <div className={cn("relative inline-block", className)}>
        <div className={cn(badgeClassName, "cursor-default")}>{config.label}</div>
      </div>
    );
  }

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <div className={cn("relative inline-block", className)}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(event) => event.stopPropagation()}
            className={cn(badgeClassName, "cursor-pointer hover:shadow-md")}
          >
            {config.label}
            <ChevronDown className="w-3 h-3 opacity-60" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className={cn("min-w-[160px] z-[100]", sizes[size].dropdown)}
        >
          <DropdownMenuRadioGroup
            value={stage ?? undefined}
            onValueChange={(value) => handleSelect(value as PipelineStage)}
          >
            {PIPELINE_STAGES.map((item) => (
              <DropdownMenuRadioItem key={item.value} value={item.value}>
                <span className={cn("flex items-center gap-2", item.color)}>
                  <span
                    className={cn("h-2 w-2 rounded-full ring-1", item.bgColor, item.borderColor)}
                  />
                  {item.label}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </div>
    </DropdownMenu>
  );
}
