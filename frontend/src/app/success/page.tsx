"use client";

import { useRouter } from "next/navigation";
import React from "react";

export default function SuccessPage() {
  const router = useRouter();

  React.useEffect(() => {
    // Redirect to the proper checkout success page
    router.replace("/checkout/success");
  }, [router]);

  return (
    <div className="flex justify-center items-center min-h-screen">
      <div className="text-center space-y-4">
        <p className="text-muted-foreground">Redirecting...</p>
        <div className="flex items-center justify-center gap-2">
          <div className="h-2 w-2 bg-primary rounded-full animate-pulse"></div>
          <div className="h-2 w-2 bg-primary rounded-full animate-pulse" style={{ animationDelay: "0.2s" }}></div>
          <div className="h-2 w-2 bg-primary rounded-full animate-pulse" style={{ animationDelay: "0.4s" }}></div>
        </div>
      </div>
    </div>
  );
}
