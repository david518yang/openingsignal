"use client";

import { useUser } from "@clerk/nextjs";
import { useState } from "react";

export default function AdminPaidPage() {
  const { user, isLoaded } = useUser();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  if (!isLoaded) {
    return <div className="p-8">Loading...</div>;
  }

  if (!user) {
    return <div className="p-8">Not authenticated</div>;
  }

  const isPaid = user.publicMetadata?.paid === true;

  const togglePaidStatus = async () => {
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/admin/toggle-paid", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId: user.id,
          paid: !isPaid,
        }),
      });

      if (response.ok) {
        setMessage(
          `Successfully ${!isPaid ? "enabled" : "disabled"} paid access. Reloading...`
        );
        // Reload user data multiple times to ensure sync
        await user.reload();
        // Wait a bit and reload again
        setTimeout(async () => {
          await user.reload();
        }, 500);
      } else {
        const error = await response.json();
        setMessage(`Error: ${error.error}`);
      }
    } catch (error) {
      setMessage(`Error: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ml-20 min-h-screen px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold">Paid Status Manager</h1>

        <div className="mt-8 rounded-lg border border-border bg-secondary/50 p-6">
          <div className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Current User</p>
              <p className="text-lg font-semibold">{user.primaryEmailAddress?.emailAddress}</p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">User ID</p>
              <p className="font-mono text-sm">{user.id}</p>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">Paid Status</p>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${
                    isPaid
                      ? "bg-green-500/20 text-green-700"
                      : "bg-red-500/20 text-red-700"
                  }`}
                >
                  {isPaid ? "✓ Paid" : "✗ Not Paid"}
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={togglePaidStatus}
            disabled={loading}
            className={`mt-6 rounded-lg px-6 py-3 font-semibold text-white ${
              isPaid
                ? "bg-red-600 hover:bg-red-700 disabled:bg-red-600/50"
                : "bg-green-600 hover:bg-green-700 disabled:bg-green-600/50"
            }`}
          >
            {loading
              ? "Processing..."
              : isPaid
                ? "Disable Paid Access"
                : "Enable Paid Access"}
          </button>

          {message && (
            <div
              className={`mt-4 rounded-lg p-4 ${
                message.startsWith("Error")
                  ? "bg-red-500/20 text-red-700"
                  : "bg-green-500/20 text-green-700"
              }`}
            >
              {message}
            </div>
          )}
        </div>

        <div className="mt-8 rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Instructions</h2>
          <ol className="space-y-2 text-sm text-muted-foreground">
            <li>1. Click the button above to toggle your paid status</li>
            <li>2. You'll see a confirmation message</li>
            <li>3. Try accessing /restaurantmap to see the difference</li>
            <li>4. If paid: you'll see the restaurant map</li>
            <li>5. If not paid: you'll be redirected to /paywall</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
