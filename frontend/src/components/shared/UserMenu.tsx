"use client"

import type { LucideIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

interface UserMenuItem {
  label: string
  icon?: LucideIcon
  onSelect: () => void | Promise<void>
}

interface UserMenuProps {
  email?: string | null
  avatarUrl?: string | null
  items: UserMenuItem[]
  className?: string
  avatarClassName?: string
}

export function UserMenu({
  email,
  avatarUrl,
  items,
  className,
  avatarClassName,
}: UserMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center justify-center rounded-full border border-border bg-background shadow-lg transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className
          )}
          title="Account"
        >
          <Avatar className={cn("h-full w-full border-0", avatarClassName)}>
            {avatarUrl ? (
              <AvatarImage
                src={avatarUrl}
                alt="User avatar"
                referrerPolicy="no-referrer"
              />
            ) : null}
            <AvatarFallback>
              {(email?.[0] || "U").toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="w-48">
        {email ? <DropdownMenuLabel className="truncate">{email}</DropdownMenuLabel> : null}
        {email ? <DropdownMenuSeparator /> : null}
        {items.map((item) => {
          const Icon = item.icon

          return (
            <DropdownMenuItem key={item.label} onSelect={() => void item.onSelect()}>
              {Icon ? <Icon className="h-4 w-4" /> : null}
              {item.label}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
