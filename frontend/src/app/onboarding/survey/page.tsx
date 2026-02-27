"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function SurveyRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/onboarding/territory");
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
        <p className="mt-3 text-sm text-muted-foreground">
          Redirecting to the new onboarding flow...
        </p>
      </div>
    </div>
  );
}
