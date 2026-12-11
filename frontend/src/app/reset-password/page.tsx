"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLoading, AuthShell } from "@/components/auth-shell";
import { getSupabaseClient } from "@/lib/supabase-client";
import { MIN_PASSWORD_LENGTH, passwordProblem } from "@/lib/password-reset";

const EXPIRED_MESSAGE = "This reset link has expired or was already used. Request a new one.";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tokenHash = searchParams.get("token_hash");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(tokenHash ? null : EXPIRED_MESSAGE);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password, confirm);

    if (problem) {
      setError(problem);

      return;
    }

    const supabase = getSupabaseClient();

    if (!supabase || !tokenHash) {
      setError(EXPIRED_MESSAGE);

      return;
    }

    setLoading(true);
    setError(null);

    // Verify on submit, not on load, so link scanners cannot use up the token.
    const { error: verifyError } = await supabase.auth.verifyOtp({
      type: "recovery",
      token_hash: tokenHash,
    });

    if (verifyError) {
      setError(EXPIRED_MESSAGE);
      setLoading(false);

      return;
    }

    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message);
      setLoading(false);

      return;
    }

    // /sign-in sees the new session and routes to the right page.
    router.replace("/sign-in");
  };

  const expired = error === EXPIRED_MESSAGE;

  return (
    <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          Set a new password
        </h1>
      </CardHeader>
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        <form onSubmit={handleSubmit} className="grid gap-5">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {expired ? (
            <Link
              href="/sign-in?reset=1"
              className="text-center text-sm underline underline-offset-4"
            >
              Request a new reset link
            </Link>
          ) : (
            <>
              <div className="grid gap-2">
                <Label htmlFor="new-password">New password</Label>
                <Input
                  id="new-password"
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
                <Label htmlFor="confirm-password">Confirm new password</Label>
                <Input
                  id="confirm-password"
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
                {loading ? "Saving…" : "Save password and sign in"}
              </Button>
            </>
          )}
        </form>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthLoading label="Loading" />}>
      <AuthShell>
        <ResetPasswordForm />
      </AuthShell>
    </Suspense>
  );
}
