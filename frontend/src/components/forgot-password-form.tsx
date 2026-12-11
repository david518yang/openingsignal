"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        const body: { error?: string } | null = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Couldn't send the email. Try again.");
      }

      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Couldn't send the email. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          Reset your password
        </h1>
        <p className="text-sm text-muted-foreground">
          We will email you a link to set a new password.
        </p>
      </CardHeader>
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        {sent ? (
          <div className="grid gap-5">
            <Alert>
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>
                If an account exists for {email}, a reset link is on its way. Check your spam folder too.
              </AlertDescription>
            </Alert>
            <Link href="/sign-in" className="text-center text-sm underline underline-offset-4">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-5">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <div className="grid gap-2">
              <Label htmlFor="reset-email">Email</Label>
              <Input
                id="reset-email"
                type="email"
                autoComplete="email"
                placeholder="m@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                className="bg-white"
              />
            </div>
            <Button
              type="submit"
              className="w-full bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:ring-brand"
              disabled={loading}
            >
              {loading ? "Sending…" : "Send reset link"}
            </Button>
            <Link href="/sign-in" className="text-center text-sm underline underline-offset-4">
              Back to sign in
            </Link>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
