"use client";

import { useUser, useClerk } from "@clerk/nextjs";
import { useState } from "react";

export default function TestPage() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    setLoading(true);
    try {
      await signOut(() => {
        window.location.href = "/";
      });
    } catch (error) {
      console.error("Logout error:", error);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-8 bg-background">
      <div className="max-w-2xl space-y-8">
        <h1 className="text-3xl font-bold">🧪 Debug Page</h1>

        {/* Auth Status */}
        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Authentication Status</h2>

          {!isLoaded && <p className="text-muted-foreground">Loading auth status...</p>}

          {isLoaded && (
            <div className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Logged In</p>
                <p className="font-semibold text-lg">
                  {user ? "✅ YES" : "❌ NO"}
                </p>
              </div>

              {user && (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-semibold">{user.primaryEmailAddress?.emailAddress}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">User ID</p>
                    <p className="font-mono text-sm break-all">{user.id}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Paid Status</p>
                    <p className="font-semibold text-lg">
                      {user.publicMetadata?.paid === true ? "✅ PAID" : "❌ NOT PAID"}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Navigation</h2>
          <div className="space-y-2">
            {user && (
              <button
                onClick={handleLogout}
                disabled={loading}
                className="w-full rounded-lg bg-red-600 px-4 py-3 font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Signing out..." : "🚪 Sign Out"}
              </button>
            )}

            <a
              href="/sign-in"
              className="block w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white text-center hover:bg-blue-700"
            >
              🔐 Go to Sign In
            </a>

            <a
              href="/sign-up"
              className="block w-full rounded-lg bg-green-600 px-4 py-3 font-semibold text-white text-center hover:bg-green-700"
            >
              ✨ Go to Sign Up
            </a>

            <a
              href="/"
              className="block w-full rounded-lg bg-purple-600 px-4 py-3 font-semibold text-white text-center hover:bg-purple-700"
            >
              🏠 Go to Landing Page
            </a>
          </div>
        </div>

        {/* Raw Data */}
        {isLoaded && user && (
          <div className="rounded-lg border border-border bg-secondary/50 p-6">
            <h2 className="mb-4 text-xl font-semibold">User Data (JSON)</h2>
            <pre className="overflow-auto rounded bg-black p-4 text-xs text-green-400 max-h-96">
              {JSON.stringify(user, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
