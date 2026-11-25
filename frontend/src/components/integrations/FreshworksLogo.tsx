import React from "react";

/** Freshworks mark, from the Freshworks CRM favicon. */
export function FreshworksLogo({ className = "" }: { className?: string }) {
  return (
    <img
      src="/assets/freshworks-logo.png"
      alt=""
      aria-hidden="true"
      width={24}
      height={24}
      decoding="async"
      className={`shrink-0 object-contain ${className}`}
    />
  );
}
