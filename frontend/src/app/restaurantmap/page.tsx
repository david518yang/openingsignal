"use client";

import { Suspense } from "react";
import RestaurantMapGuard from "../../components/RestaurantMapGuard";

export default function RestaurantMapPage() {
  return (
    <main className="h-screen">
      <Suspense fallback={<div className="flex h-screen items-center justify-center">Loading...</div>}>
        <RestaurantMapGuard />
      </Suspense>
    </main>
  );
}
