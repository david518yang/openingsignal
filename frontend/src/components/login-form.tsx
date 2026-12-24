"use client";

import { rememberMigrationRecovery } from "@/lib/migration-flow";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import {
  getSupabaseClient,
  GOOGLE_OAUTH_QUERY_PARAMS,
} from "@/lib/supabase-client";
import { CALENDLY_DEMO_URL } from "@/lib/demo-links";
import {
  buildAuthCallbackHref,
  OAUTH_SIGNUP_BLOCKED_MESSAGE,
} from "@/lib/oauth-signup-policy";
import { readOAuthSignupUnlock, readReusableSignupUnlockFromClient } from "@/lib/signup-access";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getPublicAppUrl } from "@/lib/utils";
import { getCheckoutSuccessReturnPath, getPostAuthRedirect, ONBOARDING_PROFILE_SELECT } from "@/lib/onboarding-routing";
import { withTeamAccess } from "@/lib/plan-access";
import { linkCheckoutAndRedirect } from "@/lib/checkout-activation-client";

import Image from "next/image";
import Link from "next/link";

export function LoginForm({
  checkoutSessionId = null,
  checkoutActivation = false,
  migration = false,
  migrationConfirmation = false,
  migrationSource = false,
  currentEmail,
  redirectHandledByPage = false,
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  checkoutSessionId?: string | null;
  checkoutActivation?: boolean;
  migration?: boolean;
  migrationConfirmation?: boolean;
  migrationSource?: boolean;
  currentEmail?: string;
  /** The page listens for the new session and redirects, so this form must not. */
  redirectHandledByPage?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);

    if (params.get("error") === "oauth_signup_blocked") {
      setError(OAUTH_SIGNUP_BLOCKED_MESSAGE);
    }
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();

      if (!supabase) {
        throw new Error(
          "Supabase is not configured in this environment. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
        );
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      if (redirectHandledByPage) return;

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        if (checkoutActivation && checkoutSessionId) {
          await linkCheckoutAndRedirect(session, checkoutSessionId, router);
          router.refresh();

          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select(ONBOARDING_PROFILE_SELECT)
          .eq("user_id", session.user.id)
          .single();

        router.push(
          migrationSource ? "/migrate" : getCheckoutSuccessReturnPath(
            new URLSearchParams(window.location.search).get("next")
          ) ?? getPostAuthRedirect(await withTeamAccess(supabase, profile), {
            unlockReason: readReusableSignupUnlockFromClient(),
          })
        );
        router.refresh();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to sign in");
    } finally {
      setLoading(false);
    }
  };

  // /sign-in Google (this form) is existing-account sign-in only.
  // This page must not call rememberSignUpUnlock. A first-timer without a
  // leftover Matt demo / /migrate cookie is rejected by the auth.users
  // INSERT trigger and by POST /api/auth/oauth-guard (orphan profile +
  // signup_notification_state deleted so the mint cannot stick).
  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();

      if (!supabase) {
        throw new Error(
          "Supabase is not configured in this environment. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
        );
      }

      if (migrationSource) rememberMigrationRecovery();
      const appUrl = getPublicAppUrl();

      const redirectTo = appUrl
        ? buildAuthCallbackHref(appUrl, {
            checkout:
              checkoutActivation && checkoutSessionId ? "activate" : null,
            session_id:
              checkoutActivation && checkoutSessionId ? checkoutSessionId : null,
            unlock: readOAuthSignupUnlock(),
            next: migrationSource ? "/migrate" : getCheckoutSuccessReturnPath(
              new URLSearchParams(window.location.search).get("next")
            ),
          })
        : undefined;

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          ...(redirectTo ? { redirectTo } : {}),
          queryParams: GOOGLE_OAUTH_QUERY_PARAMS,
        },
      });

      if (error) throw error;
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to sign in with Google"
      );
      setLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-5", className)} {...props}>
      <Card className="border-warm-border bg-warm-raised shadow-raised">
        <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
            {migrationSource ? "Sign in with your old email" : migration ? "Sign in with your new email" : "Welcome back"}
          </h1>
          {migrationSource ? <p className="break-words text-sm text-muted-foreground">
            Signed in as {currentEmail}. Choose the account with your subscription.
          </p> : null}
        </CardHeader>
        <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
          <form onSubmit={handleEmailLogin}>
            <div className="grid gap-5">
              <div className="flex flex-col gap-4">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full border-warm-border bg-white hover:bg-warm"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                >
                  <Image
                    src="/icons/google.webp"
                    alt=""
                    width={16}
                    height={16}
                    className="h-4 w-4 object-contain"
                  />
                  Sign in with Google
                </Button>
              </div>
              <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 bg-card px-2 text-muted-foreground">
                  Or continue with
                </span>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-6">
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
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
                <div className="grid gap-2">
                  <div className="flex items-center">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/sign-in?reset=1"
                      className="ml-auto text-sm underline-offset-4 hover:underline"
                    >
                      Forgot your password?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                    className="bg-white"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-brand text-brand-foreground hover:bg-brand/90 focus-visible:ring-brand"
                  disabled={loading}
                >
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign in
                </Button>
              </div>
              {!migrationConfirmation && !migrationSource ? <div className="grid gap-3 text-center text-sm">
                {migration ? <><p className="text-muted-foreground">Switching to a new email?</p>
                <Button asChild variant="outline" className="min-h-11 w-full">
                  <a href="/migrate">Create a new login</a>
                </Button></> : null}
                {!migration ? <p className="text-muted-foreground">
                  New to OpeningSignal?{" "}
                  <a href={CALENDLY_DEMO_URL} target="_blank" rel="noopener noreferrer"
                    className="underline underline-offset-4">Book a demo</a>
                </p> : null}
              </div> : null}
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="text-balance text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-primary  ">
        By continuing, you agree to our <Link href="/terms">Terms of Service</Link>{" "}
        and <Link href="/privacy-policy">Privacy Policy</Link>.
      </div>
    </div>
  );
}
