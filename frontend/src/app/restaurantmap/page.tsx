"use client";

import { Suspense } from "react";
import RestaurantMapGuard, { MapSkeleton } from "../../components/RestaurantMapGuard";
import { TooltipProvider } from "../../components/ui/tooltip";

export default function RestaurantMapPage() {
  return (
    <TooltipProvider delayDuration={300}>
      <main className="h-screen">
        <Suspense fallback={<MapSkeleton />}>
          <RestaurantMapGuard />
        </Suspense>
      </main>
    </TooltipProvider>
  );
}
