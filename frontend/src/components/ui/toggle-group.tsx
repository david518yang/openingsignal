"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

type ToggleType = "single" | "multiple"

type ToggleGroupContextValue = {
  type: ToggleType
  value: string | string[] | undefined
  onValueChange?: (value: string | string[]) => void
}

const ToggleGroupContext = React.createContext<ToggleGroupContextValue | null>(null)

interface ToggleGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  type?: ToggleType
  value?: string | string[]
  onValueChange?: (value: string | string[]) => void
}

function ToggleGroup({
  className,
  type = "single",
  value,
  onValueChange,
  ...props
}: ToggleGroupProps) {
  return (
    <ToggleGroupContext.Provider value={{ type, value, onValueChange }}>
      <div className={cn("flex flex-wrap gap-2", className)} {...props} />
    </ToggleGroupContext.Provider>
  )
}

interface ToggleGroupItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string
}

const ToggleGroupItem = React.forwardRef<HTMLButtonElement, ToggleGroupItemProps>(
  ({ className, value, onClick, ...props }, ref) => {
    const context = React.useContext(ToggleGroupContext)

    const active = Array.isArray(context?.value)
      ? context?.value.includes(value)
      : context?.value === value

    return (
      <button
        ref={ref}
        type="button"
        data-state={active ? "on" : "off"}
        onClick={(event) => {
          onClick?.(event)

          if (event.defaultPrevented || !context?.onValueChange) return

          if (context.type === "multiple") {
            const current = Array.isArray(context.value) ? context.value : []

            const next = active
              ? current.filter((item) => item !== value)
              : [...current, value]

            context.onValueChange(next)

            return
          }

          context.onValueChange(value)
        }}
        className={cn(
          "inline-flex items-center justify-center rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 data-[state=on]:border-primary/40 data-[state=on]:bg-primary/10 data-[state=on]:text-primary",
          className
        )}
        {...props}
      />
    )
  }
)

ToggleGroupItem.displayName = "ToggleGroupItem"

export { ToggleGroup, ToggleGroupItem }
