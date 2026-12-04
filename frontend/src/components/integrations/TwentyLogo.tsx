import React from "react";

/** Neutral placeholder mark for Twenty: a dark rounded square with "20". */
export function TwentyLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      data-crm-logo="twenty"
      className={`shrink-0 ${className}`}
    >
      <rect width="24" height="24" rx="6" fill="#1f2937" />
      <text
        x="12"
        y="16.25"
        textAnchor="middle"
        fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
        fontSize="11"
        fontWeight="700"
        fill="#ffffff"
      >
        20
      </text>
    </svg>
  );
}
