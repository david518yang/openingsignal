import React from "react";

/** Twenty mark: the white "20" on a dark rounded square. */
export function TwentyLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/assets/twenty-logo.png"
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      decoding="async"
      data-crm-logo="twenty"
      className={`shrink-0 rounded-[22%] object-contain ${className}`}
    />
  );
}
