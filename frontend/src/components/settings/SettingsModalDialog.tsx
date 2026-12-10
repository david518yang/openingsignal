"use client";

import dynamic from "next/dynamic";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const SettingsPanel = dynamic(() => import("./SettingsPanel"), {
  loading: () => (
    <div
      aria-live="polite"
      className="flex h-[28rem] w-full max-w-2xl items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-600 shadow-sm"
      role="status"
    >
      Loading settings…
    </div>
  ),
});

export default function SettingsModalDialog({
  onClose,
}: {
  onClose: () => void;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[95] bg-slate-950/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className={cn(
            "fixed left-1/2 top-1/2 z-[96] w-[calc(100vw-1.5rem)] max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl -translate-x-1/2 -translate-y-1/2 outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95"
          )}
          onInteractOutside={onClose}
        >
          <Dialog.Title className="sr-only">Settings</Dialog.Title>
          <Dialog.Description className="sr-only">
            Manage your account and preferences
          </Dialog.Description>
          <Dialog.Close asChild>
            <button
              type="button"
              className="absolute right-4 top-4 z-10 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300"
              aria-label="Close settings"
            >
              <X className="h-4 w-4" />
            </button>
          </Dialog.Close>
          <SettingsPanel onClose={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
