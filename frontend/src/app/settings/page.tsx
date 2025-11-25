"use client";

import { useUser } from "@clerk/nextjs";
import Link from "next/link";

export default function SettingsPage() {
  const { user, isLoaded } = useUser();

  if (!isLoaded) {
    return <div className="ml-20 p-8">Loading...</div>;
  }

  return (
    <div className="ml-20 min-h-screen px-4 py-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-3xl font-bold">Settings</h1>

        <div className="mt-8 space-y-6">
          {/* Account Settings */}
          <div className="rounded-lg border border-border bg-secondary/50 p-6">
            <h2 className="mb-4 text-xl font-semibold">Account Settings</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{user?.primaryEmailAddress?.emailAddress}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">User ID</p>
                <p className="font-mono text-sm">{user?.id}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Subscription Status</p>
                <p className="font-medium">
                  {user?.publicMetadata?.paid ? "✓ Paid" : "Free"}
                </p>
              </div>
            </div>
          </div>

          {/* Billing */}
          <div className="rounded-lg border border-border bg-secondary/50 p-6">
            <h2 className="mb-4 text-xl font-semibold">Billing & Subscription</h2>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Plan Status</p>
                <p className={`font-medium ${user?.publicMetadata?.paid ? 'text-green-500' : 'text-yellow-500'}`}>
                  {user?.publicMetadata?.paid ? '✓ Pro (Paid)' : 'Free Plan'}
                </p>
              </div>
              <div className="flex gap-2 pt-2">
                {!user?.publicMetadata?.paid && (
                  <Link
                    href="/paywall"
                    className="flex-1 rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary/90 text-center"
                  >
                    Upgrade to Pro
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="rounded-lg border border-border bg-secondary/50 p-6">
            <h2 className="mb-4 text-xl font-semibold">Quick Links</h2>
            <div className="space-y-2">
              <Link
                href="/"
                className="block rounded-lg px-4 py-2 hover:bg-secondary"
              >
                → Home
              </Link>
              <Link
                href="/restaurantmap"
                className="block rounded-lg px-4 py-2 hover:bg-secondary"
              >
                → Restaurant Map
              </Link>
              <Link
                href="/territory/search"
                className="block rounded-lg px-4 py-2 hover:bg-secondary"
              >
                → Territory Search
              </Link>
              <Link
                href="/debug/user"
                className="block rounded-lg px-4 py-2 hover:bg-secondary"
              >
                → Debug User Info
              </Link>
              {(user?.publicMetadata as any)?.paid && (
                <Link
                  href="/admin/paid"
                  className="block rounded-lg px-4 py-2 hover:bg-secondary"
                >
                  → Paid Status Manager
                </Link>
              )}
            </div>
          </div>

          {/* Help */}
          <div className="rounded-lg border border-border bg-secondary/50 p-6">
            <h2 className="mb-4 text-xl font-semibold">Help & Support</h2>
            <p className="text-sm text-muted-foreground">
              For support, please contact us at support@openingsignal.com
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
