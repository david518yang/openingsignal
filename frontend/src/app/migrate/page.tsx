"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";
import { MigrationTransferForm } from "@/components/migration-transfer-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { getSupabaseClient } from "@/lib/supabase-client";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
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
  const [mode, setMode] = useState<"loading" | "signup" | "transfer">("loading");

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

      if (active) setMode("loading");

      await initializeUserProfile(
        session.user.id,
        session.user.email,
        session.access_token
      );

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
        if (destination !== "/migrate") {
          router.replace(destination);
          return;
        }
        setMode("transfer");
        return;
      }

      const destination = getPostAuthRedirectResult(profile).destination;
      if (destination !== "/migrate") {
        router.replace(destination);
        return;
      }
      setMode("transfer");
    };

    void load();

    const supabase = getSupabaseClient();
    const subscription = supabase
      ? supabase.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_IN" && session) {
            if (active) setMode("loading");
            void load();
          }
        }).data.subscription
      : null;

    return () => {
      active = false;
      subscription?.unsubscribe();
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
    <AuthShell>
      <MigrationTransferForm />
    </AuthShell>
  );
}

export default function MigratePage() {
  return (
    <Suspense fallback={<AuthLoading label="Getting your account ready" />}>
      <MigrateContent />
    </Suspense>
  );
}
