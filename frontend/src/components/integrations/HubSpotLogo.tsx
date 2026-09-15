import React from "react";

/** Official HubSpot orange sprocket. PNG 256px for the export button; SVG remains in /assets. */
export function HubSpotLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/assets/hubspot-logo.png"
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      className={`shrink-0 ${className}`}
    />
  );
}
