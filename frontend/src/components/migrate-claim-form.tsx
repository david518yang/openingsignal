"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSupabaseClient } from "@/lib/supabase-client";

const GENERIC_ERROR = "We couldn't find a matching account.";

export function MigrateClaimForm() {
  const router = useRouter();
  const [oldEmail, setOldEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        throw new Error(GENERIC_ERROR);
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        throw new Error(GENERIC_ERROR);
      }

      const response = await fetch("/api/migrate/claim", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: oldEmail }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        redirect?: unknown;
      };

      if (!response.ok) {
        throw new Error(GENERIC_ERROR);
      }

      const destination =
        typeof payload.redirect === "string" && payload.redirect.startsWith("/")
          ? payload.redirect
          : "/restaurantmap";
      router.replace(destination);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : GENERIC_ERROR);
      setLoading(false);
    }
  };

  return (
    <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
        <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
          Confirm your old account
        </h1>
        <p className="text-sm text-muted-foreground">
          Enter the Toast Tab email you originally signed up with.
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
              <Label htmlFor="old-toast-email">Old Toast Tab email</Label>
              <Input
                id="old-toast-email"
                name="old-toast-email"
                type="text"
                inputMode="email"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                data-1p-ignore="true"
                data-lpignore="true"
                placeholder="name@toasttab.com"
                required
                value={oldEmail}
                onChange={(event) => setOldEmail(event.target.value)}
                disabled={loading}
                className="bg-white"
                aria-invalid={Boolean(error)}
              />
            </div>

            <Button
              type="submit"
              className="w-full bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:ring-brand"
              disabled={loading}
            >
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Submit
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
