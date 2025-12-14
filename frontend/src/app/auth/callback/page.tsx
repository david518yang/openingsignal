import { Suspense } from "react";
import AuthCallbackClient from "./AuthCallbackClient";

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="text-center space-y-2">
        <p className="text-lg font-semibold">Signing you in…</p>
        <p className="text-sm text-muted-foreground">Completing OAuth redirect.</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AuthCallbackClient />
    </Suspense>
  );
}



