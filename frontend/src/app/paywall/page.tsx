"use client";

import Link from "next/link";
import UpgradeButton from "@/components/UpgradeButton";
import { getSupabaseClient } from "@/lib/supabase-client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Check, Lock } from "lucide-react";

export default function PaywallPage() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          setIsSignedIn(false);
          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();
        setIsSignedIn(!!session);
      } catch (error) {
        console.error("Error checking auth:", error);
      } finally {
        setIsLoaded(true);
      }
    };

    checkAuth();

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setIsSignedIn(!!session);
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border bg-muted">
              <Lock className="h-5 w-5 text-muted-foreground" />
            </div>
            <CardTitle className="text-2xl">Sign in required</CardTitle>
            <CardDescription>
              Sign in to continue and view premium features.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/sign-in">
                Sign in <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
          <CardFooter className="justify-center">
            <Link
              href="/"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Back to home
            </Link>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border bg-muted">
            <Lock className="h-5 w-5 text-muted-foreground" />
          </div>
          <CardTitle className="text-2xl">
            Territory Search and Restaurant Map are premium features
          </CardTitle>
          <CardDescription>
            Upgrade to unlock the full workflow for finding and qualifying new
            restaurant openings.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="rounded-lg border bg-muted/30 p-4 text-left">
            <div className="text-sm font-medium">What you’ll get</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 text-primary" />
                <span>Deep dive for your territory / zip codes</span>
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 text-primary" />
                <span>Listings of high confidence new leads</span>
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 text-primary" />
                <span>Interactive restaurant map</span>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <UpgradeButton
              priceId={process.env.NEXT_PUBLIC_STRIPE_PRICE_ID}
              className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
              onError={(error) => console.error("Upgrade failed:", error)}
              onSuccess={(sessionId) =>
                console.log("Checkout started:", sessionId)
              }
            />
          </div>
        </CardContent>

        <CardFooter className="justify-center gap-4">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Back to home
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
