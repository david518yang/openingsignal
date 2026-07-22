import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface AuthShellProps {
  children: ReactNode;
  className?: string;
}

export function AuthShell({ children, className }: AuthShellProps) {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-warm px-4 py-8 sm:px-6 sm:py-10">
      <div className={cn("w-full max-w-md", className)}>{children}</div>
    </main>
  );
}

export function AuthLoading({ label = "Checking your account" }: { label?: string }) {
  return (
    <AuthShell>
      <div
        role="status"
        className="flex items-center justify-center gap-2 rounded-surface border border-warm-border bg-warm-raised px-5 py-6 text-sm font-medium text-brand-ink shadow-surface"
      >
        <Loader2 className="h-4 w-4 animate-spin text-brand" aria-hidden="true" />
        <span>{label}</span>
      </div>
    </AuthShell>
  );
}
