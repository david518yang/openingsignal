"use client";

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
import { resolveEmailSignupContinuation } from "@/lib/email-signup-continuation";
import { buildAuthCallbackHref } from "@/lib/oauth-signup-policy";
import { readOAuthSignupUnlock, rememberSignUpUnlock } from "@/lib/signup-access";
import { readSurveyDraft } from "@/lib/survey-draft";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getPublicAppUrl } from "@/lib/utils";
import { initMixpanel, identifyUser, trackEvent, setOnceUserProps } from "@/lib/mixpanel";
import { useTrackOnMount } from "@/hooks/useTrackEvent";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";

import Image from "next/image";
import Link from "next/link";

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function SignUpForm({
  className,
  variant = "default",
  ...props
}: React.ComponentPropsWithoutRef<"div"> & {
  variant?: "default" | "migration" | "demo";
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const isMigration = variant === "migration";
  const allowGoogle = variant === "migration" || variant === "demo";
  const nextHref = isMigration ? "/migrate" : variant === "demo" ? "/pricing" : "/onboarding/survey";

  // Prefill the email a visitor already gave us in the pre-signup survey.
  useEffect(() => {
    if (isMigration) return;
    const draftEmail = readSurveyDraft()?.email;

    if (draftEmail) {
      setEmail((current) => current || draftEmail);
    }
  }, [isMigration]);
  const onboardingHref = nextHref;

  useTrackOnMount("Signup Form Viewed");

  // Gated Google: /sign-up (demo variant) or /migrate. Public /sign-up
  // (variant default) does not show Google and must not grant an unlock.
  const oauthUnlock = () => {
    if (variant === "migration" || variant === "demo") {
      rememberSignUpUnlock(variant);

      return variant;
    }

    return readOAuthSignupUnlock();
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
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

      const appUrl = getPublicAppUrl();
      const unlock = oauthUnlock();

      const emailRedirectTo = appUrl
        ? buildAuthCallbackHref(appUrl, { unlock })
        : undefined;

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
        },
      });

      const continuation = resolveEmailSignupContinuation({
        error,
        data,
        allowExistingPasswordSignIn: isMigration,
      });

      let session = data?.session ?? null;

      if (continuation.action === "fail") {
        throw continuation.error instanceof Error
          ? continuation.error
          : error ?? new Error("Failed to sign up");
      }

      if (continuation.action === "sign-in-existing") {
        const signedIn = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (signedIn.error || !signedIn.data.session) {
          throw signedIn.error ?? new Error("Failed to sign in");
        }

        session = signedIn.data.session;
      }

      // If auto-confirm is enabled, we may already have a session.
      // Persist signup access before continuing to pricing or onboarding.
      if (session) {
        await initializeUserProfile(
          session.user.id,
          session.user.email,
          session.access_token
        );

        initMixpanel();
        identifyUser(session.user.id, {
          $email: session.user.email,
        });
        setOnceUserProps({
          signup_date: new Date().toISOString(),
        });
        await trackEvent("Sign Up", {
          method: "email",
          email: session.user.email,
        });

        if (isMigration) {
          // Same-route router.push is a no-op on /migrate, so force a remount
          // into the transfer step. Auth state on that page also listens.
          window.location.replace("/migrate");

          return;
        }

        router.push(onboardingHref);

        return;
      }

      // Otherwise, email confirmation is required.
      if (isMigration) {
        setConfirmationSent(true);

        return;
      }

      alert("Check your email for the confirmation link!");
      router.push("/sign-in");
    } catch (err: unknown) {
      const errorMessage = getErrorMessage(err, "Failed to sign up");
      setError(errorMessage);
      trackEvent("Signup Failed", {
        method: "email",
        error_type: errorMessage || "unknown",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    setLoading(true);
    setError(null);

    try {
      const supabase = getSupabaseClient();

      if (!supabase) {
        throw new Error(
          "Supabase is not configured in this environment. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
        );
      }

      const appUrl = getPublicAppUrl();
      const unlock = oauthUnlock();

      const redirectTo = appUrl
        ? buildAuthCallbackHref(appUrl, { unlock })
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
        err instanceof Error ? err.message : "Failed to sign up with Google"
      );
      setLoading(false);
    }
  };

  if (isMigration && confirmationSent) {
    return <Card className="border-warm-border bg-warm-raised shadow-raised">
      <CardHeader className="space-y-1 text-center">
        <h1 className="text-xl font-semibold text-brand-ink">Check your new email</h1>
        <p className="text-sm text-muted-foreground">Open the link to continue.</p>
      </CardHeader>
      <CardContent><Button type="button" variant="outline" className="min-h-11 w-full"
        onClick={() => setConfirmationSent(false)}>Use a different email</Button></CardContent>
    </Card>;
  }

  const subtitle = allowGoogle
    ? "Create an account with email or Google."
    : "Use the email from your invite. Google cannot create a new account.";

  return (
    <div className={cn("flex flex-col gap-5", className)} {...props}>
      <Card className="border-warm-border bg-warm-raised shadow-raised">
        <CardHeader className="space-y-1 px-5 pb-4 pt-5 text-center sm:px-6 sm:pt-6">
          <h1 className="text-xl font-semibold tracking-[-0.015em] text-brand-ink">
            {isMigration ? "Create your new account" : "Create an account"}
          </h1>
          {isMigration ? null : (
            <p className="text-sm text-muted-foreground">{subtitle}</p>
          )}
        </CardHeader>
        <CardContent className="px-5 pb-5 sm:px-6 sm:pb-6">
          <form onSubmit={handleEmailSignUp}>
            <div className="grid gap-5">
              {allowGoogle ? (
                <>
                  <div className="flex flex-col gap-4">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full border-warm-border bg-white hover:bg-warm"
                      onClick={handleGoogleSignUp}
                      disabled={loading}
                    >
                      <Image
                        src="/icons/google.webp"
                        alt=""
                        width={16}
                        height={16}
                        className="h-4 w-4 object-contain"
                      />
                      Sign up with Google
                    </Button>
                  </div>
                  <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                    <span className="relative z-10 bg-card px-2 text-muted-foreground">
                      {isMigration ? "or" : "Or continue with"}
                    </span>
                  </div>
                </>
              ) : null}

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="grid gap-6">
                <div className="grid gap-2">
                  <Label htmlFor="email">{isMigration ? "New email" : "Email"}</Label>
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
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="new-password"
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
                  {isMigration ? "Create account" : "Sign up"}
                </Button>
              </div>
              <div className="text-center text-sm">
                {isMigration ? "Already created your new login?" : "Already have an account?"}{" "}
                <Link href={isMigration ? "/sign-in?migrate=1" : "/sign-in"} className="underline underline-offset-4">
                  Sign in
                </Link>
                {isMigration ? null : (
                  <>
                    {" · "}
                    <a
                      href={CALENDLY_DEMO_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-4"
                    >
                      Book a demo
                    </a>
                  </>
                )}
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="text-balance text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-primary  ">
        By continuing, you agree to our <Link href="/privacy-policy">Terms of Service</Link>{" "}
        and <Link href="/privacy-policy">Privacy Policy</Link>.
      </div>
    </div>
  );
}
