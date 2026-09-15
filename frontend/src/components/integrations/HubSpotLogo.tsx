import React from "react";

/**
 * HubSpot "captain" mark (FM-OS-199). Preferred over the simple-icons sprocket
 * for Settings and the export button; the sprocket SVG/PNG remain in /assets.
 */
export function HubSpotLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/assets/hubspot-logo-captain.png"
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      decoding="async"
      className={`shrink-0 object-contain ${className}`}
    />
  );
}
