"use client";

import { Suspense } from "react";
import RestaurantMapGuard, { MapSkeleton } from "../../components/RestaurantMapGuard";

export default function RestaurantMapPage() {
  return (
    <main className="h-screen">
      <Suspense fallback={<MapSkeleton />}>
        <RestaurantMapGuard />
      </Suspense>
    </main>
  );
}
