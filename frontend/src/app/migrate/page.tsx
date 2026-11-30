"use client";

import { Suspense, useEffect, useLayoutEffect, useState } from "react";
import { readMigrationSource, rememberMigrationSource, type MigrationSource } from "@/lib/migration-flow";
import { resolveMigrationMode } from "@/lib/migration-routing";
import { SignUpForm } from "@/components/signup-form";
import { LoginForm } from "@/components/login-form";
import { MigrationTransferForm } from "@/components/migration-transfer-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { getSupabaseClient } from "@/lib/supabase-client";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";
import {
  ONBOARDING_PROFILE_SELECT,
} from "@/lib/onboarding-routing";
import {
  captureSignUpUnlockFromWindow,
  rememberSignUpUnlock,
} from "@/lib/signup-access";

function MigrateContent() {
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  useLayoutEffect(() => {
    const captureLink = () => {
      const incoming = new URLSearchParams(window.location.hash.slice(1)).get("transfer");

      if (incoming && /^[a-f0-9]{64}$/.test(incoming)) {
        // Email links can target an already-open /migrate tab without remounting it.
        window.history.replaceState(null, "", window.location.pathname + window.location.search);

        try { sessionStorage.setItem("os_migration_token", incoming); } catch { /* current page still works */ }

        setMode("loading");
        setVerificationToken(incoming);
        setReloadCount(count => count + 1);
      } else {
        try { setVerificationToken(sessionStorage.getItem("os_migration_token")); } catch { /* no stored link */ }
      }
    };

    captureLink();
    window.addEventListener("hashchange", captureLink);

    return () => window.removeEventListener("hashchange", captureLink);
  }, []);
  const [completedSwitch, setCompletedSwitch] = useState<{ sourceEmail: string; destinationEmail: string; destinationAvailable: boolean } | null>(null);
  const [source, setSource] = useState<MigrationSource | null>(null);
  const [signedInId, setSignedInId] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadCount, setReloadCount] = useState(0);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState("");
  const [mode, setMode] = useState<"loading" | "signup" | "signin" | "transfer" | "switch" | "blocked" | "recover" | "completed">("loading");

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (active) setLoadError(null);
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

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select(`${ONBOARDING_PROFILE_SELECT}, is_internal`)
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!active) return;

      if (profileError || !profile) {
        setLoadError("Couldn't load your account. Try again.");

        return;
      }

      setSignedInEmail(session.user.email ?? "");
      setSignedInId(session.user.id);
      const remembered = readMigrationSource();
      setSource(remembered?.userId !== session.user.id ? remembered : null);
      const nextMode = resolveMigrationMode(session.user.id, profile, remembered, verificationToken);

      if (nextMode === "recover") {
        const response = await fetch("/api/migrate/status", {
          headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store",
        });

        const status = await response.json() as {
          completed?: boolean; sourceEmail?: string; destinationEmail?: string; destinationAvailable?: boolean;
        };

        if (!response.ok) throw new Error("Couldn't load your account switch.");

        if (!active) return;

        if (status.completed && status.sourceEmail && status.destinationEmail) {
          setCompletedSwitch({ sourceEmail: status.sourceEmail, destinationEmail: status.destinationEmail, destinationAvailable: status.destinationAvailable === true });
          setMode("completed");

          return;
        }
      }

      setMode(nextMode);
    };

    const safelyLoad = () => {
      void load().catch(() => {
        if (active) setLoadError("Couldn't load your account. Try again.");
      });
    };

    safelyLoad();

    const supabase = getSupabaseClient();

    const subscription = supabase
      ? supabase.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_IN" && session) {
            if (active) setMode("loading");
            safelyLoad();
          }
        }).data.subscription
      : null;

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [verificationToken, reloadCount]);

  if (loadError) {
    return <AuthShell><Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader><p role="alert" className="text-center text-sm">{loadError}</p></CardHeader>
      <CardContent><Button className="w-full" onClick={() => setReloadCount(count => count + 1)}>Try again</Button></CardContent>
    </Card></AuthShell>;
  }

  if (mode === "completed" && completedSwitch) {
    return <AuthShell><Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-2 text-center">
        <h1 className="text-xl font-semibold text-brand-ink">Your account was already switched</h1>
        <p className="break-all text-sm text-muted-foreground">{completedSwitch.sourceEmail} → {completedSwitch.destinationEmail}</p>
      </CardHeader>
      <CardContent className="grid gap-3 text-center">
        {completedSwitch.destinationAvailable ? <>
          <p className="text-sm text-muted-foreground">Sign in with your new email to open your map.</p>
          {switchError ? <p role="alert" className="text-sm text-destructive">{switchError}</p> : null}
          <Button disabled={switching} onClick={async () => {
            setSwitching(true);
            setSwitchError(null);

            try {
              const supabase = getSupabaseClient();

              if (!supabase) throw new Error("Couldn't continue. Try again.");
              const { error } = await supabase.auth.signOut({ scope: "local" });

              if (error) throw error;
              window.location.replace("/sign-in");
            } catch { setSwitchError("Couldn't continue. Try again."); }
            finally { setSwitching(false); }
          }}>Sign in with your new email</Button>
        </> : <p className="text-sm text-muted-foreground">The new login is unavailable. Contact your OpeningSignal representative to restore access.</p>}
      </CardContent>
    </Card></AuthShell>;
  }

  if (mode === "recover") {
    return <AuthShell><LoginForm migration migrationSource currentEmail={signedInEmail} /></AuthShell>;
  }

  if (mode === "loading") {
    return <AuthLoading label="Getting your account ready" />;
  }

  if (mode === "blocked") {
    return <AuthShell><Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-2 text-center">
        <h1 className="text-xl font-semibold text-brand-ink">This account needs a manual switch</h1>
        <p className="break-all text-sm text-muted-foreground">{signedInEmail}</p>
        <p className="text-sm text-muted-foreground">Contact your OpeningSignal representative to continue.</p>
      </CardHeader>
    </Card></AuthShell>;
  }

  if (mode === "switch") {
    return <AuthShell><Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 text-center">
        <h1 className="text-xl font-semibold text-brand-ink">Use your new email</h1>
        <p className="break-all text-sm text-muted-foreground">Signed in as {signedInEmail}</p>
      </CardHeader>
      <CardContent className="grid gap-3">
        {switchError ? <p role="alert" className="text-sm text-destructive">{switchError}</p> : null}
        <Button className="min-h-11 w-full" disabled={switching} onClick={async () => {
          setSwitching(true);
          setSwitchError(null);

          try {
            const supabase = getSupabaseClient();

            if (!supabase) throw new Error("Couldn't continue. Try again.");
            // Remember only the address; never carry the old account's session.
            rememberMigrationSource(signedInId, signedInEmail);
            const { error } = await supabase.auth.signOut({ scope: "local" });

            if (error) throw error;
            setMode("signup");
          } catch (error) {
            setSwitchError(error instanceof Error ? error.message : "Couldn't continue. Try again.");
          } finally { setSwitching(false); }
        }}>{switching ? "Continuing…" : "Create a new login"}</Button>
      </CardContent>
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
      <MigrationTransferForm verificationToken={verificationToken} sourceEmail={source?.email} destinationEmail={signedInEmail} />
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
