"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabaseClient } from "@/lib/supabase-client";

const GENERIC_TRANSFER_ERROR =
  "We couldn't find a matching account to transfer.";

export function MigrationTransferForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError(GENERIC_TRANSFER_ERROR);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        router.replace("/migrate");
        return;
      }

      const response = await fetch("/api/migrate/transfer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ email }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: unknown;
        redirect?: unknown;
      };

      if (!response.ok) {
        setError(
          response.status === 401 ? "Sign in to continue." : GENERIC_TRANSFER_ERROR
        );
        return;
      }

      const destination =
        typeof payload.redirect === "string" && payload.redirect.startsWith("/")
          ? payload.redirect
          : "/restaurantmap";
      router.replace(destination);
    } catch {
      setError(GENERIC_TRANSFER_ERROR);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          Transfer your subscription
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter the Toast Tab email you originally used.
        </p>
      </CardHeader>
      <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
        <form onSubmit={handleSubmit} autoComplete="off">
          <div className="grid gap-5">
            {error ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-2">
              <Label htmlFor="toast-tab-email">Toast Tab email</Label>
              <Input
                id="toast-tab-email"
                name="toast-tab-email"
                type="text"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                data-1p-ignore="true"
                data-lpignore="true"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={loading}
                className="bg-white"
                aria-invalid={Boolean(error)}
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:ring-brand"
              disabled={loading || email.trim().length === 0}
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Transfer
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
