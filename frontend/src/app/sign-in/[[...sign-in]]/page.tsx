"use client";

import { supabase } from "@/lib/supabase-client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/login-form";

export default function SignInPage() {
  const router = useRouter();

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes")
          .eq("user_id", session.user.id)
          .single();

        if (profile?.tier) {
          if (!profile.zipcodes || profile.zipcodes.length === 0) {
            router.push("/territory/onboarding");
          } else {
            router.push("/restaurantmap");
          }
        } else {
          router.push("/paywall");
        }
      }
    };

    checkSession();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("tier, zipcodes")
          .eq("user_id", session.user.id)
          .single();

        if (profile?.tier) {
          if (!profile.zipcodes || profile.zipcodes.length === 0) {
            router.push("/territory/onboarding");
          } else {
            router.push("/restaurantmap");
          }
        } else {
          router.push("/paywall");
        }
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [router]);

  return (
    <div className="flex min-h-screen w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <LoginForm />
      </div>
    </div>
  );
}
