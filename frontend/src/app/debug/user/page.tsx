"use client";

import { getSupabaseClient } from "@/lib/supabase-client";
import { useEffect, useState } from "react";

export default function DebugUserPage() {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [refreshCount, setRefreshCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const supabase = getSupabaseClient();
        if (!supabase) return;

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (session) {
          setUser(session.user);
          console.log("User ID from auth:", session.user.id);

          // Load user profile
          const { data: prof, error: err } = await supabase
            .from("profiles")
            .select("*")
            .eq("user_id", session.user.id)
            .single();

          if (err) {
            console.error("Query error:", err);
            setError(`Error loading profile: ${err.message}`);
          } else {
            console.log("Profile loaded:", prof);
            setProfile(prof);
          }
        }
      } catch (error) {
        console.error("Error loading user data:", error);
        setError(`Exception: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        setIsLoaded(true);
      }
    };

    loadUserData();
  }, [refreshCount]);

  if (!isLoaded) {
    return <div className="p-8">Loading...</div>;
  }

  if (!user) {
    return <div className="p-8">Not authenticated</div>;
  }

  return (
    <div className="ml-20 min-h-screen px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <h1 className="text-3xl font-bold">User Debug Info</h1>

        {error && (
          <div className="rounded-lg border border-red-500 bg-red-500/10 p-4">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">User Email</h2>
          <p className="font-mono text-sm">{user.email}</p>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">User ID</h2>
          <p className="font-mono text-sm">{user.id}</p>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">User Profile</h2>
          <pre className="overflow-auto rounded bg-black p-4 text-sm text-green-400">
            {JSON.stringify(profile, null, 2)}
          </pre>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Full User Object</h2>
          <pre className="overflow-auto rounded bg-black p-4 text-sm text-green-400">
            {JSON.stringify(user, null, 2)}
          </pre>
        </div>

        <button
          onClick={() => {
            setRefreshCount(refreshCount + 1);
          }}
          className="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Refresh User Data ({refreshCount})
        </button>
      </div>
    </div>
  );
}
