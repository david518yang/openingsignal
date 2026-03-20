"use client"

import type { LucideIcon } from "lucide-react"

import { cn } from "@/lib/utils"

interface FilterChipProps {
  label: string
  active?: boolean
  icon?: LucideIcon
  count?: number
  onClick?: () => void
  className?: string
  title?: string
}

export function FilterChip({
  label,
  active = false,
  icon: Icon,
  count,
  onClick,
  className,
  title,
}: FilterChipProps) {
  return (
    <button
      type="button"
      role="button"
      aria-pressed={active}
      onClick={onClick}
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors",
        active
          ? "border-primary/30 bg-primary/10 text-primary"
          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
        className
      )}
    >
      {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : null}
      <span>{label}</span>
      {typeof count === "number" ? (
        <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-background/80 px-1 text-[10px] font-semibold">
          {count}
        </span>
      ) : null}
    </button>
  )
}
