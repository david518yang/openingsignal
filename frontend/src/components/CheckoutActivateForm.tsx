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
import {
  getSupabaseClient,
  GOOGLE_OAUTH_QUERY_PARAMS,
} from "@/lib/supabase-client";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getPublicAppUrl } from "@/lib/utils";
import {
  initMixpanel,
  identifyUser,
  trackEvent,
  setOnceUserProps,
} from "@/lib/mixpanel";
import { linkCheckoutAndRedirect } from "@/lib/checkout-activation-client";
import Image from "next/image";

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

type CheckoutActivateFormProps = {
  sessionId: string;
  checkoutEmail: string;
  tier: string;
};

export function CheckoutActivateForm({
  sessionId,
  checkoutEmail,
  tier,
  className,
  ...props
}: CheckoutActivateFormProps & React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState(checkoutEmail);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (checkoutEmail) {
      setEmail(checkoutEmail);
    }
  }, [checkoutEmail]);

  const authCallbackParams = new URLSearchParams({
    session_id: sessionId,
    checkout: "activate",
    plan: tier,
  });

  const authCallbackQuery = authCallbackParams.toString();

  const finishActivation = async (
    userId: string,
    userEmail: string | undefined,
    accessToken: string
  ) => {
    const linkResult = await linkCheckoutAndRedirect(
      { user: { id: userId, email: userEmail }, access_token: accessToken },
      sessionId,
      router
    );

    trackEvent("Checkout Activated", {
      session_id: sessionId,
      tier: linkResult.tier ?? tier,
    });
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

      const emailRedirectTo = appUrl
        ? `${appUrl}/auth/callback?${authCallbackQuery}`
        : undefined;

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          ...(emailRedirectTo ? { emailRedirectTo } : {}),
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (data?.session) {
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
          checkout_session_id: sessionId,
          plan: tier,
        });

        await finishActivation(
          data.session.user.id,
          data.session.user.email,
          data.session.access_token
        );

        return;
      }

      setError(
        "Check your email for the confirmation link, then return here to finish activation."
      );
    } catch (err: unknown) {
      const errorMessage = getErrorMessage(err, "Failed to create account");
      setError(errorMessage);
      trackEvent("Checkout Activate Failed", {
        session_id: sessionId,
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
        ? `${appUrl}/auth/callback?${authCallbackQuery}`
        : undefined;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          ...(redirectTo ? { redirectTo } : {}),
          queryParams: GOOGLE_OAUTH_QUERY_PARAMS,
        },
      });

      if (oauthError) throw oauthError;
    } catch (err: unknown) {
      const errorMessage = getErrorMessage(
        err,
        "Failed to sign in with Google"
      );

      setError(errorMessage);
      trackEvent("Checkout Activate Failed", {
        session_id: sessionId,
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
          <CardTitle className="text-xl">Activate your account</CardTitle>
          <CardDescription>
            Use the email from checkout{checkoutEmail ? `: ${checkoutEmail}` : ""}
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
                  Continue with Google
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Google works only if this email already has an Opening Signal account.
                </p>
              </div>
              <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 bg-white px-2 text-muted-foreground">
                  Or continue with email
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
                    disabled={loading || Boolean(checkoutEmail)}
                    readOnly={Boolean(checkoutEmail)}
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
                  Create account and activate
                </Button>
              </div>
              <div className="text-center text-sm">
                Already have an account?{" "}
                <a
                  href={`/sign-in?session_id=${encodeURIComponent(sessionId)}&checkout=activate`}
                  className="underline underline-offset-4"
                >
                  Sign in
                </a>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
