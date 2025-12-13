"use client";

import { supabase } from "@/lib/supabase-client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import RestaurantLayout from "./RestaurantLayout";

export default function RestaurantMapGuard() {
  const router = useRouter();
  const [isAccessGranted, setIsAccessGranted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        // Get current session
        const { data: { session } } = await supabase.auth.getSession();

        if (!session) {
          router.push("/sign-in");
          setIsLoading(false);
          return;
        }

        setUserId(session.user.id);

        // Get user data from profiles table
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("tier")
          .eq("user_id", session.user.id)
          .single();

        if (error || !profile?.tier) {
          router.push("/paywall");
          setIsLoading(false);
          return;
        }

        setIsAccessGranted(true);
        setIsLoading(false);
      } catch (error) {
        console.error("Error checking access:", error);
        router.push("/paywall");
        setIsLoading(false);
      }
    };

    checkAccess();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!session) {
          router.push("/sign-in");
        }
      }
    );

    return () => {
      subscription?.unsubscribe();
    };
  }, [router]);

  // Subscribe to real-time updates on profiles
  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`profiles:${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "profiles",
          filter: `user_id=eq.${userId}`,
        },
        (payload: any) => {
          const tier = payload.new?.tier;
          if (tier) {
            setIsAccessGranted(true);
          } else {
            router.push("/paywall");
          }
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [userId, router]);

  if (isLoading) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  if (!isAccessGranted) {
    return <div className="flex h-screen items-center justify-center">Checking access...</div>;
  }

  return <RestaurantLayout />;
}
