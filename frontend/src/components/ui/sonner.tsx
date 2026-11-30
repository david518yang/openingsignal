"use client"

import * as React from "react"
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type ToastVariant = "default" | "success" | "destructive"

type ToastRecord = {
  id: string
  title?: string
  description?: string
  variant?: ToastVariant
  duration?: number
  actionLabel?: string
  onAction?: () => void
}

type ToastInput = string | Omit<ToastRecord, "id">

let memoryState: ToastRecord[] = []
const listeners = new Set<(state: ToastRecord[]) => void>()

function emit(state: ToastRecord[]) {
  memoryState = state
  listeners.forEach((listener) => listener(memoryState))
}

function makeToast(input: ToastInput, variant: ToastVariant = "default") {
  const next =
    typeof input === "string"
      ? { description: input, variant }
      : { variant, ...input }

  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

  const record: ToastRecord = {
    id,
    duration: 4000,
    ...next,
  }

  emit([record, ...memoryState].slice(0, 4))

  if (record.duration && record.duration > 0) {
    window.setTimeout(() => {
      emit(memoryState.filter((toast) => toast.id !== id))
    }, record.duration)
  }

  return id
}

type ToastFn = ((input: ToastInput) => string) & {
  success: (input: ToastInput) => string
  error: (input: ToastInput) => string
  dismiss: (id?: string) => void
}

const toast = ((input: ToastInput) => makeToast(input)) as ToastFn

toast.success = (input: ToastInput) => makeToast(input, "success")

toast.error = (input: ToastInput) => makeToast(input, "destructive")

toast.dismiss = (id?: string) => {
  emit(id ? memoryState.filter((toast) => toast.id !== id) : [])
}

function Toaster() {
  const [toasts, setToasts] = React.useState<ToastRecord[]>(memoryState)

  React.useEffect(() => {
    listeners.add(setToasts)

    return () => {
      listeners.delete(setToasts)
    }
  }, [])

  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-3 top-3 z-[120] flex max-w-sm flex-col gap-2 sm:left-auto sm:right-4 sm:top-4 sm:w-full"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            "pointer-events-auto rounded-surface border bg-background p-4 shadow-overlay backdrop-blur",
            item.variant === "success" && "border-[hsl(var(--success))]/30 bg-[hsl(var(--success))]/10 text-[hsl(var(--success))]",
            item.variant === "destructive" && "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <div className="flex items-start gap-3">
            <div
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                item.variant === "success" && "bg-[hsl(var(--success))]/15",
                item.variant === "destructive" && "bg-destructive/15",
                !item.variant || item.variant === "default" ? "bg-muted text-muted-foreground" : ""
              )}
            >
              {item.variant === "success" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : item.variant === "destructive" ? (
                <AlertCircle className="h-4 w-4" />
              ) : (
                <Info className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              {item.title ? (
                <p className="text-sm font-semibold">{item.title}</p>
              ) : null}
              {item.description ? (
                <p className={cn("text-sm", item.title ? "mt-1 text-current/80" : "text-current")}>
                  {item.description}
                </p>
              ) : null}
              {item.actionLabel ? (
                <button
                  type="button"
                  className="mt-2 text-sm font-semibold text-current underline-offset-4 transition hover:underline"
                  onClick={() => {
                    toast.dismiss(item.id)
                    item.onAction?.()
                  }}
                >
                  {item.actionLabel}
                </button>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 rounded-full"
              aria-label="Dismiss notification"
              onClick={() => toast.dismiss(item.id)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}

export { Toaster, toast }
