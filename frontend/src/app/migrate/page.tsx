"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { getSupabaseClient } from "@/lib/supabase-client";
import {
  getPostAuthRedirectResult,
  isAccountMigrationProfile,
  ONBOARDING_PROFILE_SELECT,
} from "@/lib/onboarding-routing";
import {
  captureSignUpUnlockFromWindow,
  readSignUpUnlock,
  rememberSignUpUnlock,
} from "@/lib/signup-access";

function MigrateContent() {
  const router = useRouter();
  const [mode, setMode] = useState<"loading" | "signup" | "holding">("loading");

  useEffect(() => {
    let active = true;

    const load = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        rememberSignUpUnlock("migration");
        captureSignUpUnlockFromWindow();
        if (active) setMode("signup");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        rememberSignUpUnlock("migration");
        captureSignUpUnlockFromWindow();
        if (active) setMode("signup");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select(ONBOARDING_PROFILE_SELECT)
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!active) return;

      const pendingTransfer =
        isAccountMigrationProfile(profile) || readSignUpUnlock() === "migration";

      if (pendingTransfer) {
        const destination = getPostAuthRedirectResult(profile, {
          unlockReason: "migration",
        }).destination;
        if (destination !== "/poteto-mode") {
          router.replace(destination);
          return;
        }
        setMode("holding");
        return;
      }

      const destination = getPostAuthRedirectResult(profile).destination;
      if (destination !== "/poteto-mode") {
        router.replace(destination);
        return;
      }
      setMode("holding");
    };

    void load();

    return () => {
      active = false;
    };
  }, [router]);

  if (mode === "loading") {
    return <AuthLoading label="Getting your account ready" />;
  }

  if (mode === "signup") {
    return (
      <AuthShell>
        <SignUpForm variant="migration" />
      </AuthShell>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9] px-4 py-12 text-[#17211c]">
      <main className="w-full max-w-xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7b806f]">
          Account transfer
        </p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-normal text-[#17211c] sm:text-5xl">
          You&apos;re in
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-7 text-[#60675c]">
          We&apos;ll transfer your paid subscription to this account shortly.
          You don&apos;t need to finish onboarding or start a new trial.
        </p>
      </main>
    </div>
  );
}

export default function MigratePage() {
  return (
    <Suspense fallback={<AuthLoading label="Getting your account ready" />}>
      <MigrateContent />
    </Suspense>
  );
}
