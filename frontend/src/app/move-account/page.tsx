"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { getSupabaseClient, GOOGLE_OAUTH_QUERY_PARAMS } from "@/lib/supabase-client";
import { buildAuthCallbackHref } from "@/lib/oauth-signup-policy";
import { getPublicAppUrl } from "@/lib/utils";
import { MIN_PASSWORD_LENGTH, passwordProblem } from "@/lib/password-reset";

const BROKEN_LINK = "This link is incomplete. Open it again from the email.";

function MoveAccountForm() {
  const router = useRouter();
  const params = useSearchParams();
  const userId = params.get("u") ?? "";
  const token = params.get("token") ?? "";
  const email = (params.get("email") ?? "").trim().toLowerCase();
  const complete = Boolean(userId && token && email);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(complete ? null : BROKEN_LINK);

  const moveEmail = async (withPassword: string | null): Promise<boolean> => {
    const res = await fetch("/api/account/move-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, token, email, ...(withPassword ? { password: withPassword } : {}) }),
    });

    if (res.ok) return true;
    const body: { error?: string } | null = await res.json().catch(() => null);
    setError(body?.error ?? "Couldn't move your account. Try again.");

    return false;
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password, confirm);

    if (problem) {
      setError(problem);

      return;
    }

    const supabase = getSupabaseClient();

    if (!supabase) return;
    setLoading(true);
    setError(null);

    if (!(await moveEmail(password))) {
      setLoading(false);

      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

    if (signInError) {
      setError(signInError.message);
      setLoading(false);

      return;
    }

    router.replace("/sign-in");
  };

  const handleGoogle = async () => {
    const supabase = getSupabaseClient();

    if (!supabase) return;
    setLoading(true);
    setError(null);

    if (!(await moveEmail(null))) {
      setLoading(false);

      return;
    }

    // The account now has this email, so Supabase links the Google identity
    // to it instead of creating a new user.
    const appUrl = getPublicAppUrl();

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        ...(appUrl ? { redirectTo: buildAuthCallbackHref(appUrl) } : {}),
        queryParams: { ...GOOGLE_OAUTH_QUERY_PARAMS, login_hint: email },
      },
    });

    if (oauthError) {
      setError(oauthError.message);
      setLoading(false);
    }
  };

  return (
    <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          Move your account
        </h1>
        {complete ? (
          <p className="break-words text-sm text-muted-foreground">
            Your OpeningSignal account, subscription and saved work will move to{" "}
            <span className="font-medium text-brand-ink">{email}</span>.
          </p>
        ) : null}
      </CardHeader>
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="grid gap-5">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {complete ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="w-full border-warm-border bg-white hover:bg-warm"
                onClick={handleGoogle}
                disabled={loading}
              >
                <Image src="/icons/google.webp" alt="" width={16} height={16} className="h-4 w-4 object-contain" />
                Continue with Google as {email}
              </Button>
              <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 bg-card px-2 text-muted-foreground">Or set a password</span>
              </div>
              <form onSubmit={handlePassword} className="grid gap-5">
                <div className="grid gap-2">
                  <Label htmlFor="move-password">Password</Label>
                  <Input
                    id="move-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LENGTH}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="bg-white"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="move-confirm">Confirm password</Label>
                  <Input
                    id="move-confirm"
                    type="password"
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LENGTH}
                    required
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    disabled={loading}
                    className="bg-white"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:ring-brand"
                  disabled={loading}
                >
                  {loading ? "Moving…" : "Move account and sign in"}
                </Button>
              </form>
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export default function MoveAccountPage() {
  return (
    <Suspense fallback={<AuthLoading label="Loading" />}>
      <AuthShell>
        <MoveAccountForm />
      </AuthShell>
    </Suspense>
  );
}
