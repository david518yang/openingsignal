"use client"

import * as React from "react"
import * as PopoverPrimitive from "@radix-ui/react-popover"
import { Check } from "lucide-react"

import { cn } from "@/lib/utils"

type MenuContextValue = {
  close: () => void
}

const MenuContext = React.createContext<MenuContextValue | null>(null)

type RadioGroupContextValue = {
  value?: string
  onValueChange?: (value: string) => void
}

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(null)

function DropdownMenu({
  children,
  open,
  onOpenChange,
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
  const isControlled = open !== undefined
  const resolvedOpen = isControlled ? open : uncontrolledOpen

  const handleOpenChange = (nextOpen: boolean) => {
    if (!isControlled) {
      setUncontrolledOpen(nextOpen)
    }

    onOpenChange?.(nextOpen)
  }

  return (
    <PopoverPrimitive.Root open={resolvedOpen} onOpenChange={handleOpenChange}>
      <MenuContext.Provider value={{ close: () => handleOpenChange(false) }}>
        {children}
      </MenuContext.Provider>
    </PopoverPrimitive.Root>
  )
}

const DropdownMenuTrigger = PopoverPrimitive.Trigger

const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof PopoverPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof PopoverPrimitive.Content>
>(({ className, align = "start", sideOffset = 6, ...props }, ref) => (
  <PopoverPrimitive.Portal>
    <PopoverPrimitive.Content
      ref={ref}
      align={align}
      sideOffset={sideOffset}
      className={cn(
        "z-50 min-w-[12rem] rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
))

DropdownMenuContent.displayName = "DropdownMenuContent"

interface DropdownMenuItemProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  inset?: boolean
  onSelect?: () => void
}

const DropdownMenuItem = React.forwardRef<HTMLButtonElement, DropdownMenuItemProps>(
  ({ className, inset, onClick, onSelect, ...props }, ref) => {
    const menu = React.useContext(MenuContext)

    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-left transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          inset && "pl-8",
          className
        )}
        onClick={(event) => {
          onClick?.(event)

          if (event.defaultPrevented) return
          onSelect?.()
          menu?.close()
        }}
        {...props}
      />
    )
  }
)

DropdownMenuItem.displayName = "DropdownMenuItem"

const DropdownMenuLabel = ({
  className,
  inset,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { inset?: boolean }) => (
  <div
    className={cn("px-2.5 py-2 text-xs font-semibold text-muted-foreground", inset && "pl-8", className)}
    {...props}
  />
)

const DropdownMenuSeparator = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("my-1 h-px bg-border", className)} {...props} />
)

function DropdownMenuRadioGroup({
  value,
  onValueChange,
  children,
}: {
  value?: string
  onValueChange?: (value: string) => void
  children: React.ReactNode
}) {
  return (
    <RadioGroupContext.Provider value={{ value, onValueChange }}>
      {children}
    </RadioGroupContext.Provider>
  )
}

interface DropdownMenuRadioItemProps extends Omit<DropdownMenuItemProps, "onSelect"> {
  value: string
}

const DropdownMenuRadioItem = React.forwardRef<
  HTMLButtonElement,
  DropdownMenuRadioItemProps
>(({ className, children, value, ...props }, ref) => {
  const radio = React.useContext(RadioGroupContext)
  const checked = radio?.value === value

  return (
    <DropdownMenuItem
      ref={ref}
      className={cn("justify-between", className)}
      onSelect={() => radio?.onValueChange?.(value)}
      {...props}
    >
      <span className="flex items-center gap-2">{children}</span>
      <Check className={cn("h-4 w-4 text-primary", !checked && "invisible")} />
    </DropdownMenuItem>
  )
})

DropdownMenuRadioItem.displayName = "DropdownMenuRadioItem"

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
}
