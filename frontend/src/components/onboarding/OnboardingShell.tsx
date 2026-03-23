"use client";

import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import type { ReactNode } from "react";

export type OnboardingStep = "team" | "territory";

const ONBOARDING_STEPS: Array<{
  key: OnboardingStep;
  label: string;
}> = [
  { key: "territory", label: "Setup territory" },
  { key: "team", label: "Invite team" },
];

interface OnboardingShellProps {
  currentStep: OnboardingStep;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export default function OnboardingShell({
  currentStep,
  title,
  subtitle,
  children,
}: OnboardingShellProps) {
  const currentIndex = ONBOARDING_STEPS.findIndex(
    (step) => step.key === currentStep
  );

  return (
    <div className="w-full bg-background">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <Link
              href="/"
              className="text-xl font-bold tracking-tight text-foreground transition-opacity hover:opacity-80 sm:text-2xl"
            >
              OpeningSignal
            </Link>
            <h1 className="mt-2 text-lg font-semibold text-foreground sm:text-2xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
        </div>

        <nav aria-label="Onboarding progress" className="mb-5">
          <ol className="flex items-center justify-between">
            {ONBOARDING_STEPS.map((step, index) => {
              const isDone = index < currentIndex;
              const isActive = index === currentIndex;

              return (
                <li key={step.key} className="flex items-center min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border ${
                        isDone || isActive
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40 text-muted-foreground"
                      }`}
                      aria-hidden="true"
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </span>
                    <span
                      className={`text-xs font-medium ${
                        isActive
                          ? "text-foreground"
                          : isDone
                            ? "text-muted-foreground"
                            : "text-muted-foreground/80"
                      }`}
                    >
                      {step.label}
                      {isDone && <span className="sr-only"> (completed)</span>}
                      {isActive && <span className="sr-only"> (current step)</span>}
                    </span>
                  </div>
                  {index < ONBOARDING_STEPS.length - 1 && (
                    <div
                      className={`mx-2 h-px flex-1 ${
                        isDone ? "bg-primary" : "bg-muted-foreground/30"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
      {children}
    </div>
  );
}
