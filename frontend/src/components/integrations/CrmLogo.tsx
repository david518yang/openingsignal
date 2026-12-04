import React from "react";
import { FreshworksLogo } from "./FreshworksLogo";
import { HubSpotLogo } from "./HubSpotLogo";
import { SalesforceLogo } from "./SalesforceLogo";
import { TwentyLogo } from "./TwentyLogo";
import type { CrmProvider } from "@/lib/crm-api";

export function CrmLogo({
  provider,
  className = "",
}: {
  provider: CrmProvider | null;
  className?: string;
}) {
  if (provider === "hubspot")
    return <HubSpotLogo className={className || "h-5 w-5"} />;

  if (provider === "freshsales")
    return <FreshworksLogo className={className || "h-5 w-5"} />;

  if (provider === "twenty")
    return <TwentyLogo className={className || "h-5 w-5"} />;

  if (provider === "salesforce")
    return <SalesforceLogo className={className || "h-auto w-5"} />;

  return (
    <span
      aria-hidden="true"
      className={`inline-block h-5 w-5 rounded-sm border border-slate-200 bg-slate-100 ${className}`}
    />
  );
}
