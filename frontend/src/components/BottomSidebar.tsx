"use client";

import { Settings, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { User } from "@supabase/supabase-js";

function isPublicPath(pathname: string | null): boolean {
  if (!pathname) return true;

  return (
    pathname === "/" ||
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname === "/migrate" || pathname.startsWith("/migrate/") ||
    pathname.startsWith("/auth/callback") ||
    pathname === "/pricing" ||
    pathname === "/coverage" ||
    pathname === "/mcp" || pathname.startsWith("/mcp/") ||
    pathname === "/demo" || pathname.startsWith("/demo/") ||
    pathname === "/faq" ||
    pathname === "/privacy-policy" ||
    pathname === "/terms" ||
    pathname === "/welcome" ||
    pathname === "/guides" || pathname.startsWith("/guides/") ||
    pathname === "/compare" || pathname.startsWith("/compare/") ||
    pathname === "/industry" || pathname.startsWith("/industry/") ||
    pathname.startsWith("/evidence-gallery") ||
    pathname.startsWith("/restaurantmap") ||
    pathname.startsWith("/status") ||
    pathname.startsWith("/onboarding") ||
    pathname.startsWith("/referrals")
  );
}

export default function BottomSidebar() {
  const [user, setUser] = useState<User | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const handleOpenSettings = () => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set("settings", "1");
    const nextQuery = nextParams.toString();
    router.push(nextQuery ? `${pathname}?${nextQuery}` : pathname, {
      scroll: false,
    });
  };

  useEffect(() => {
    if (isPublicPath(pathname)) {
      setIsLoaded(true);

      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    void import("@/lib/supabase-client").then(({ getSupabaseClient }) => {
      if (cancelled) return;
      const supabase = getSupabaseClient();

      if (!supabase) {
        setIsLoaded(true);

        return;
      }

      const checkAuth = async () => {
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (!cancelled) setUser(session?.user || null);
        } catch (error) {
          console.error("Error checking auth:", error);
        } finally {
          if (!cancelled) setIsLoaded(true);
        }
      };

      void checkAuth();

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!cancelled) setUser(session?.user || null);
      });

      unsubscribe = () => subscription?.unsubscribe();
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [pathname]);

  const handleSignOut = async () => {
    const { getSupabaseClient } = await import("@/lib/supabase-client");
    const supabase = getSupabaseClient();

    if (!supabase) return;
    localStorage.removeItem("os_ref");
    await supabase.auth.signOut();
  };

  // Don't show sidebar on landing page, marketing pages, sign-in, sign-up, onboarding
  const isPublicPage = isPublicPath(pathname);

  // Only show sidebar if user is signed in AND not on a public page
  if (!isLoaded || !user || isPublicPage) {
    return null;
  }

  return (
    <div className="fixed bottom-0 left-0 top-0 w-20 border-r border-border bg-background flex flex-col items-center justify-between py-8 z-50">
      {/* Empty space at top */}
      <div></div>

      {/* Settings and Logout Button at bottom */}
      <div className="flex flex-col items-center gap-6">
        <button
          onClick={handleOpenSettings}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-border hover:bg-secondary transition-colors"
          aria-label="Settings"
        >
          <Settings className="h-5 w-5" />
        </button>

        <button
          onClick={handleSignOut}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-border hover:bg-secondary transition-colors"
          aria-label="Sign out"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
