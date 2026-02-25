"use client";

import { Phone } from "lucide-react";

interface LookupUsageBannerProps {
  lookupCount: number;
  lookupLimit: number;
}

export function LookupUsageBanner({
  lookupCount,
  lookupLimit,
}: LookupUsageBannerProps) {
  const limitReached = lookupCount >= lookupLimit;

  return (
    <div
      className={`flex items-center gap-2 border-b px-4 py-2 text-sm font-medium ${
        limitReached
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-blue-200 bg-blue-50 text-blue-700"
      }`}
    >
      <Phone className="h-4 w-4 flex-shrink-0" />
      {limitReached
        ? "You've used all phone number credits"
        : `${lookupCount}/${lookupLimit} phone lookups used`}
    </div>
  );
}
