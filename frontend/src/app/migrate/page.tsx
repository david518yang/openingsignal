"use client";

import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { SignUpForm } from "@/components/signup-form";
import { LoginForm } from "@/components/login-form";
import { MigrationTransferForm } from "@/components/migration-transfer-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { getSupabaseClient } from "@/lib/supabase-client";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import {
  hasPaidAccess,
  ONBOARDING_PROFILE_SELECT,
} from "@/lib/onboarding-routing";
import {
  captureSignUpUnlockFromWindow,
  rememberSignUpUnlock,
} from "@/lib/signup-access";

function MigrateContent() {
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  useLayoutEffect(() => {
    const incoming = new URLSearchParams(window.location.hash.slice(1)).get("transfer");
    if (incoming && /^[a-f0-9]{64}$/.test(incoming)) {
      // Keep email verification secrets out of URLs, analytics, and referrers.
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
      try { sessionStorage.setItem("os_migration_token", incoming); } catch { /* current page still works */ }
      setVerificationToken(incoming);
    } else {
      try { setVerificationToken(sessionStorage.getItem("os_migration_token")); } catch { /* no stored link */ }
    }
  }, []);
  const [signedInEmail, setSignedInEmail] = useState("");
  const [mode, setMode] = useState<"loading" | "signup" | "signin" | "transfer" | "switch">("loading");

  useEffect(() => {
    let active = true;

    const load = async () => {
      // Establish migration before any session check or profile initialization.
      captureSignUpUnlockFromWindow();
      rememberSignUpUnlock("migration");
      const supabase = getSupabaseClient();
      if (!supabase) {
        if (active) setMode(verificationToken ? "signin" : "signup");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (active) setMode(verificationToken ? "signin" : "signup");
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

      if (verificationToken) {
        setMode("transfer");
        return;
      }
      if (hasPaidAccess(profile)) {
        setSignedInEmail(session.user.email ?? "");
        setMode("switch");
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
  }, [verificationToken]);

  if (mode === "loading") {
    return <AuthLoading label="Getting your account ready" />;
  }

  if (mode === "switch") {
    return <AuthShell><Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 text-center">
        <h1 className="text-xl font-semibold text-brand-ink">Use your new email</h1>
        <p className="break-all text-sm text-muted-foreground">Signed in as {signedInEmail}</p>
      </CardHeader>
      <CardContent><Button className="min-h-11 w-full" onClick={async () => {
        await getSupabaseClient()?.auth.signOut({ scope: "local" });
        setMode("signup");
      }}>Create a new login</Button></CardContent>
    </Card></AuthShell>;
  }

  if (mode === "signup") {
    return (
      <AuthShell>
        <SignUpForm variant="migration" />
      </AuthShell>
    );
  }

  if (mode === "signin") {
    return <AuthShell><LoginForm migration migrationConfirmation /></AuthShell>;
  }

  return (
    <AuthShell>
      <MigrationTransferForm verificationToken={verificationToken} />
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
