import React from "react";

/** Official HubSpot orange sprocket, bundled at /assets/hubspot-logo.svg. */
export function HubSpotLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/assets/hubspot-logo.svg"
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      className={`shrink-0 ${className}`}
    />
  );
}
