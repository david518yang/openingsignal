import Image from "next/image";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

interface AuthShellProps {
  children: ReactNode;
  className?: string;
}

export function AuthShell({ children, className }: AuthShellProps) {
  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-warm px-4 py-8 sm:px-6 sm:py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(16,185,129,0.16),transparent_42%)]"
      />
      <div className={cn("relative w-full max-w-md", className)}>
        <Link
          href="/"
          aria-label="OpeningSignal home"
          className="mx-auto mb-5 flex w-fit items-center gap-2.5 rounded-control text-brand-ink transition-opacity hover:opacity-75"
        >
          <Image
            src="/logos/openingsignal-mark.svg"
            alt=""
            width={36}
            height={36}
            priority
          />
          <span className="text-lg font-semibold tracking-[-0.02em]">
            OpeningSignal
          </span>
        </Link>
        <p className="mb-5 text-center text-sm text-brand-ink/65">
          Restaurant opening intelligence for sales teams
        </p>
        {children}
      </div>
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
