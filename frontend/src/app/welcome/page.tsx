"use client";

import React, { Suspense } from "react";
import { useRouter } from "next/navigation";
import { getPostAuthRedirectResult, ONBOARDING_PROFILE_SELECT } from "@/lib/onboarding-routing";
import { withTeamAccess } from "@/lib/plan-access";
import { getSupabaseClient } from "@/lib/supabase-client";

function WelcomeContent() {
  const router = useRouter();
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    let active = true;

    async function checkAccess() {
      const supabase = getSupabaseClient();

      if (!supabase) {
        router.replace("/sign-in");

        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/sign-in?next=/welcome");

        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select(ONBOARDING_PROFILE_SELECT)
        .eq("user_id", session.user.id)
        .single();

      const routingProfile = await withTeamAccess(supabase, profile);

      if (!active) return;

      const destination = getPostAuthRedirectResult(routingProfile).destination;

      if (destination !== "/welcome") {
        router.replace(destination);

        return;
      }

      setReady(true);
    }

    checkAccess();

    return () => {
      active = false;
    };
  }, [router]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f1e9] px-4 py-12 text-[#17211c]">
      <main className="w-full max-w-xl text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7b806f]">
          Newsletter in progress
        </p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-normal text-[#17211c] sm:text-5xl">
          You&apos;re all set
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-7 text-[#60675c]">
          We&apos;ll get back to you with your first newsletter and access to
          RestaurantMap in the next few days.
        </p>
      </main>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          Loading...
        </div>
      }
    >
      <WelcomeContent />
    </Suspense>
  );
}
