"use client";

import * as Sentry from "@sentry/nextjs";
import { useState } from "react";

export default function SentryExamplePage() {
  const [hasSentError, setHasSentError] = useState(false);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8">
      <h1 className="text-2xl font-bold mb-4">Sentry Example Page</h1>
      <p className="text-gray-600 mb-6 text-center max-w-md">
        Click the button below to throw a test error and verify Sentry is working.
      </p>
      <button
        onClick={async () => {
          await Sentry.startSpan({ name: "Example Span", op: "test" }, async () => {
            const res = await fetch("/api/sentry-example-api");
            if (!res.ok) setHasSentError(true);
          });
          throw new Error("Sentry Frontend Test Error");
        }}
        className="px-6 py-3 bg-purple-600 text-white rounded-lg font-semibold hover:bg-purple-700"
      >
        Throw Test Error
      </button>
      {hasSentError && (
        <p className="mt-4 text-green-600 font-medium">Error sent to Sentry!</p>
      )}
    </div>
  );
}
