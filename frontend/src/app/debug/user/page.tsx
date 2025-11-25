"use client";

import { useUser } from "@clerk/nextjs";
import { useEffect, useState } from "react";

export default function DebugUserPage() {
  const { user, isLoaded } = useUser();
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (isLoaded && user) {
      user.reload();
    }
  }, [isLoaded, user]);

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

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">User Email</h2>
          <p className="font-mono text-sm">{user.primaryEmailAddress?.emailAddress}</p>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">User ID</h2>
          <p className="font-mono text-sm">{user.id}</p>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Public Metadata</h2>
          <pre className="overflow-auto rounded bg-black p-4 text-sm text-green-400">
            {JSON.stringify(user.publicMetadata, null, 2)}
          </pre>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Unsafe Metadata</h2>
          <pre className="overflow-auto rounded bg-black p-4 text-sm text-green-400">
            {JSON.stringify(user.unsafeMetadata, null, 2)}
          </pre>
        </div>

        <div className="rounded-lg border border-border bg-secondary/50 p-6">
          <h2 className="mb-4 text-xl font-semibold">Full User Object</h2>
          <pre className="overflow-auto rounded bg-black p-4 text-sm text-green-400">
            {JSON.stringify(user, null, 2)}
          </pre>
        </div>

        <button
          onClick={async () => {
            await user.reload();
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
