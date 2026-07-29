"use client";

import { Suspense } from "react";
import { SignUpForm } from "@/components/signup-form";
import { AuthLoading, AuthShell } from "@/components/auth-shell";

/** Static preview of the default signup landing from a referral email link. */
function SignUpPreviewContent() {
  return (
    <AuthShell>
      <div className="mb-4 rounded-surface border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-700">
        Referred by matt@openingsignal.com
      </div>
      <SignUpForm />
    </AuthShell>
  );
}

export default function SignUpPreviewPage() {
  return (
    <Suspense fallback={<AuthLoading />}>
      <SignUpPreviewContent />
    </Suspense>
  );
}
