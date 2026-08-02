"use client";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase-client";
import { readSurveyDraft } from "@/lib/survey-draft";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getPublicAppUrl } from "@/lib/utils";
import { initMixpanel, identifyUser, trackEvent, setOnceUserProps } from "@/lib/mixpanel";
import { useTrackOnMount } from "@/hooks/useTrackEvent";
import { initializeUserProfile } from "@/hooks/useInitializeUserProfile";

import Image from "next/image";

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function SignUpForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prefill the email a visitor already gave us in the pre-signup survey.
  useEffect(() => {
    const draftEmail = readSurveyDraft()?.email;
    if (draftEmail) {
      setEmail((current) => current || draftEmail);
    }
  }, []);
  const intent = searchParams.get("intent") || "trial";
  const plan = searchParams.get("plan") || "pro";
  const checkoutParams = new URLSearchParams({ intent, plan });
  const billingCycle = searchParams.get("billingCycle");
  const seats = searchParams.get("seats");

  if (billingCycle === "annual") {
    checkoutParams.set("billingCycle", billingCycle);
  }

  if (seats) {
    checkoutParams.set("seats", seats);
  }

  const checkoutQuery = checkoutParams.toString();
  const onboardingHref = `/onboarding/survey?${checkoutQuery}`;

  useTrackOnMount("Signup Form Viewed");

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
      const emailRedirectTo = appUrl
        ? `${appUrl}/auth/callback?${checkoutQuery}`
        : undefined;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
        },
      });

      if (error) {
        throw error;
      }

      // If auto-confirm is enabled, we may already have a session.
      // Create profile and collect pre-checkout context before Stripe.
      if (data?.session) {
        await initializeUserProfile(
          data.session.user.id,
          data.session.user.email,
          data.session.access_token
        );

        initMixpanel();
        identifyUser(data.session.user.id, {
          $email: data.session.user.email,
        });
        setOnceUserProps({
          signup_date: new Date().toISOString(),
        });
        await trackEvent("Sign Up", {
          method: "email",
          email: data.session.user.email,
        });

        router.push(onboardingHref);
        return;
      }

      // Otherwise, email confirmation is required.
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

      const appUrl = getPublicAppUrl();
      const redirectTo = appUrl
        ? `${appUrl}/auth/callback?${checkoutQuery}`
        : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          ...(redirectTo ? { redirectTo } : {}),
        },
      });
      if (error) throw error;
    } catch (err: unknown) {
      const errorMessage = getErrorMessage(
        err,
        "Failed to sign in with Google"
      );
      setError(errorMessage);
      trackEvent("Signup Failed", {
        method: "google",
        error_type: errorMessage || "unknown",
      });
      setLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Create an account</CardTitle>
          <CardDescription>
            Enter your email below to create your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEmailSignUp}>
            <div className="grid gap-6">
              <div className="flex flex-col gap-4">
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                >
                  <Image
                    src="/icons/google.webp"
                    alt="Google"
                    width={16}
                    height={16}
                    className="mr-2 h-4 w-4 object-contain"
                  />
                  Sign up with Google
                </Button>
              </div>
              <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 bg-white px-2 text-muted-foreground">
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
                    type="email"
                    placeholder="m@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={loading}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign Up
                </Button>
              </div>
              <div className="text-center text-sm">
                Already have an account?{" "}
                <a href="/sign-in" className="underline underline-offset-4">
                  Sign in
                </a>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="text-balance text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-primary  ">
        By clicking continue, you agree to our <a href="#">Terms of Service</a>{" "}
        and <a href="/privacy-policy">Privacy Policy</a>.
      </div>
    </div>
  );
}
