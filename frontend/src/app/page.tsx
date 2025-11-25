"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useInitializeUserProfile } from "@/hooks/useInitializeUserProfile";

export default function LandingPage() {
  const router = useRouter();
  const { user, isLoaded } = useUser();

  // Initialize user profile in Supabase on first load
  useInitializeUserProfile();

  // Show a minimal loading state while Clerk is loading
  if (!isLoaded) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <div className="flex items-center gap-2">
          <div className="h-2 w-2 bg-primary rounded-full animate-pulse"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Signed in state
  if (user) {
    return (
      <div className="ml-20 flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <div className="text-center max-w-2xl space-y-8">
          <div>
            <h2 className="text-4xl font-bold">Welcome back! 👋</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              What would you like to do today?
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 pt-6">
            <button
              onClick={() => router.push("/restaurantmap")}
              className="rounded-lg bg-primary px-6 py-4 font-semibold text-primary-foreground hover:bg-primary/90 transition text-left space-y-1 cursor-pointer"
            >
              <div className="text-3xl">🗺️</div>
              <div>View Restaurant Map</div>
              <div className="text-sm font-normal text-primary-foreground/80">
                Explore opportunities on interactive map
              </div>
            </button>
            <button
              onClick={() => router.push("/territory/search")}
              className="rounded-lg border border-border px-6 py-4 font-semibold hover:bg-secondary transition text-left space-y-1 cursor-pointer"
            >
              <div className="text-3xl">🔍</div>
              <div>Territory Search</div>
              <div className="text-sm font-normal text-muted-foreground">
                Find new restaurant openings
              </div>
            </button>
          </div>

          <div className="border-t border-border pt-8 mt-8">
            <p className="text-muted-foreground mb-4">Subscription Status</p>
            <div className="inline-block rounded-lg border border-border bg-secondary/50 px-4 py-2">
              <p className="text-sm">
                Plan: <span className="font-semibold">Check Settings</span>
              </p>
            </div>
            <button
              onClick={() => router.push("/settings")}
              className="mt-4 block text-primary hover:underline text-sm cursor-pointer"
            >
              Manage Subscription →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed out state (default for unauthenticated users)
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="max-w-2xl space-y-12 text-center">
        {/* Hero Section */}
        <div className="space-y-6">
          <h1 className="text-6xl font-bold tracking-tight">
            Find Restaurant Opportunities
          </h1>
          <p className="text-xl text-muted-foreground">
            Discover upcoming restaurant openings in Los Angeles and unlock POS sales opportunities.
          </p>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-4">
          <p className="text-lg font-medium">Get started today</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              onClick={() => router.push("/sign-up")}
              className="rounded-lg bg-primary px-8 py-4 font-semibold text-primary-foreground hover:bg-primary/90 transition cursor-pointer"
            >
              Sign Up Free
            </button>
            <button
              onClick={() => router.push("/sign-in")}
              className="rounded-lg border border-primary bg-transparent px-8 py-4 font-semibold text-primary hover:bg-primary/10 transition cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>

        {/* Features */}
        <div className="grid gap-8 pt-8 sm:grid-cols-3">
          <div className="space-y-2">
            <div className="text-4xl">📊</div>
            <h3 className="font-semibold">Real-time Data</h3>
            <p className="text-sm text-muted-foreground">
              Access live opening information
            </p>
          </div>
          <div className="space-y-2">
            <div className="text-4xl">🗺️</div>
            <h3 className="font-semibold">Interactive Maps</h3>
            <p className="text-sm text-muted-foreground">
              Visualize opportunities by location
            </p>
          </div>
          <div className="space-y-2">
            <div className="text-4xl">🎯</div>
            <h3 className="font-semibold">Territory Tools</h3>
            <p className="text-sm text-muted-foreground">
              Batch process and analyze areas
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
