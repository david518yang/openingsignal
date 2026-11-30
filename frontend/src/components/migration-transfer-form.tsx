"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { clearMigrationSource, clearMigrationSendReceipt, sendMigrationLink } from "@/lib/migration-flow";
import { getSupabaseClient } from "@/lib/supabase-client";

export function MigrationTransferForm({ verificationToken, sourceEmail, destinationEmail }: {
  verificationToken?: string | null;
  sourceEmail?: string;
  destinationEmail?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState(sourceEmail ?? "");
  const [loading, setLoading] = useState(Boolean(verificationToken || sourceEmail));
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startedToken = useRef<string | null>(null);

  const submit = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      const session = (await supabase?.auth.getSession())?.data.session;

      if (!session) { setError("Sign in with your new email.");

 return; }

      if (!verificationToken) {
        if (destinationEmail && session.user.email?.toLowerCase() !== destinationEmail.toLowerCase()) {
          setError("Sign in with your new email.");

          return;
        }

        await sendMigrationLink(sourceEmail ?? email, session.user.id, session.access_token);
        setSent(true);

        return;
      }

      const response = await fetch("/api/migrate/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ token: verificationToken }),
      });

      const payload = await response.json().catch(() => ({})) as { error?: unknown; success?: unknown };

      if (!response.ok) {
        setError(typeof payload.error === "string" ? payload.error : "Couldn't continue. Try again.");

        return;
      }

      if (payload.success !== true) {
        setError("Couldn't finish the switch. Try again.");

        return;
      }

      try { sessionStorage.removeItem("os_migration_token"); } catch { /* transfer is complete */ }

      clearMigrationSource();
      router.replace("/restaurantmap");
    } catch (error) { setError(error instanceof Error ? error.message : "Couldn't continue. Try again."); }
    finally { setLoading(false); }
  }, [email, sourceEmail, destinationEmail, router, verificationToken]);

  useEffect(() => {
    const action = verificationToken ?? (sourceEmail ? `send:${sourceEmail}:${destinationEmail}` : null);

    if (!action || startedToken.current === action) return;
    startedToken.current = action;
    void submit();
  }, [verificationToken, sourceEmail, destinationEmail, submit]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void submit();
  };

  const switchAccount = async () => {
    await getSupabaseClient()?.auth.signOut({ scope: "local" });
    window.location.replace("/migrate");
  };

  if (verificationToken) {
    return <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          {error ? "Couldn't finish the switch" : "Switching your account…"}
        </h1>
      </CardHeader>
      <CardContent className="grid gap-4 px-5 pb-5 sm:px-6 sm:pb-6">
        {error ? <>
          <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
          <Button type="button" disabled={loading} onClick={() => void submit()} className="min-h-11 w-full">Try again</Button>
          <button type="button" disabled={loading} onClick={switchAccount}
            className="min-h-11 text-sm underline underline-offset-4">Sign in with your new email</button>
          <button type="button" disabled={loading} onClick={() => {
            try { sessionStorage.removeItem("os_migration_token"); } catch { /* navigate without the link */ }

            clearMigrationSendReceipt();
            window.location.replace("/migrate");
          }} className="min-h-11 text-sm text-muted-foreground underline underline-offset-4">Send a new link</button>
        </> : <div role="status" className="flex justify-center py-2">
          <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden="true" />
          <span className="sr-only">Opening your map</span>
        </div>}
      </CardContent>
    </Card>;
  }

  if (sourceEmail) {
    return <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-2 text-center">
        <h1 className="text-xl font-semibold text-brand-ink">
          {sent ? "Confirmation email sent" : error ? "Couldn't send the email" : "Sending confirmation…"}
        </h1>
        <p className="break-all text-sm text-muted-foreground">{sourceEmail} → {destinationEmail}</p>
      </CardHeader>
      <CardContent className="grid gap-3 text-center">
        {sent ? <p className="text-sm text-muted-foreground">Open the link sent to {sourceEmail} to switch your subscription.</p>
          : error ? <>
            <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
            <Button disabled={loading} onClick={() => void submit()}>Try again</Button>
          </> : <div role="status" className="flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-brand" /><span className="sr-only">Sending confirmation email</span></div>}
      </CardContent>
    </Card>;
  }

  return (
    <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          {sent ? "Check your old email" : "Link your old account"}
        </h1>
        {sent ? <p className="text-sm text-muted-foreground">Open the link to finish.</p> : null}
      </CardHeader>
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        {sent ? (
          <Button type="button" variant="outline" className="min-h-11 w-full" onClick={() => setSent(false)}>
            Use a different email
          </Button>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-5">
            {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
            <div className="grid gap-2">
              <Label htmlFor="old-email">Old email</Label>
              <Input id="old-email" type="email" autoComplete="off" autoCapitalize="none"
                required value={email} onChange={(event) => setEmail(event.target.value)}
                disabled={loading} className="min-h-11 bg-white" aria-invalid={Boolean(error)} />
            </div>
            <Button type="submit" className="min-h-11 w-full bg-brand text-brand-foreground hover:bg-brand/90"
              disabled={loading || !email.trim()}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Send verification link
            </Button>
            <button type="button" onClick={switchAccount} disabled={loading}
              className="min-h-11 text-sm text-muted-foreground underline underline-offset-4">
              Use a different new account
            </button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
