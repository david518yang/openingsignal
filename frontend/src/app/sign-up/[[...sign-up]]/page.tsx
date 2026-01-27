"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SignUpForm } from "@/components/signup-form";

export default function SignUpPage() {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkSession = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setIsChecking(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes")
          .eq("user_id", session.user.id)
          .single();

        if (profile?.tier === "pro") {
          if (!profile.zipcodes || profile.zipcodes.length === 0) {
            router.replace("/territory/onboarding");
          } else {
            router.replace("/restaurantmap");
          }
        } else {
          router.replace("/pricing");
        }
        // Don't set isChecking to false - keep showing loading while redirecting
      } else {
        setIsChecking(false);
      }
    };

    checkSession();

    // Listen for auth changes
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setIsChecking(true);
        supabase
          .from("profiles")
          .select("tier, zipcodes")
          .eq("user_id", session.user.id)
          .single()
          .then(({ data: profile }) => {
            if (profile?.tier === "pro") {
              if (!profile.zipcodes || profile.zipcodes.length === 0) {
                router.replace("/territory/onboarding");
              } else {
                router.replace("/restaurantmap");
              }
            } else {
              router.replace("/pricing");
            }
          });
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [router]);

  if (isChecking) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <SignUpForm />
      </div>
    </div>
  );
}
