import Image from "next/image";
import { ArrowRight, FileSpreadsheet } from "lucide-react";
import { CrmLogo } from "@/components/integrations/CrmLogo";
import type { CrmProvider } from "@/lib/crm-api";

const AGENTS = [
  { name: "Claude", src: "/logos/claude.png" },
  { name: "OpenAI", src: "/logos/openai.png" },
  { name: "Grok", src: "/logos/grok.png" },
] as const;

const CRMS: readonly {
  provider: CrmProvider;
  name: string;
  nudge: "" | "-translate-x-1";
}[] = [
  { provider: "salesforce", name: "Salesforce", nudge: "" },
  // The HubSpot sprocket sits right of center in its box; pull it toward Salesforce.
  { provider: "hubspot", name: "HubSpot", nudge: "-translate-x-1" },
  { provider: "twenty", name: "Twenty", nudge: "" },
  { provider: "freshsales", name: "Freshsales", nudge: "" },
];

/** OpeningSignal radar mark without its circle badge (same paths as /logos/openingsignal-mark.svg). */
function RadarMark({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <path d="M19.07 4.93A10 10 0 0 0 6.99 3.34" />
      <path d="M4 6h.01" />
      <path d="M2.29 9.62A10 10 0 1 0 21.31 8.35" />
      <path d="M16.24 7.76A6 6 0 1 0 8.23 16.67" />
      <path d="M12 18h.01" />
      <path d="M17.99 11.66A6 6 0 0 1 15.77 16.67" />
      <circle cx="12" cy="12" r="2" />
      <path d="m13.41 10.59 5.66-5.66" />
    </svg>
  );
}

/**
 * `layer` sets stacking: a higher layer sits on top of its right-hand neighbor.
 * The drop shadow in the page color cuts a thin edge around each logo, so the
 * overlap reads without a background fill.
 */
function Logo({
  name,
  layer,
  children,
}: {
  name: string;
  layer: number;
  children: React.ReactNode;
}) {
  return (
    <span
      title={name}
      style={{ zIndex: layer }}
      className="relative inline-flex h-7 w-7 items-center justify-center [filter:drop-shadow(2px_0_0_#f6f1e9)]"
    >
      {children}
      <span className="sr-only">{name}</span>
    </span>
  );
}

function Stack({
  label,
  overlap,
  children,
}: {
  label: string;
  overlap: "-space-x-1" | "-space-x-2.5";
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className={`flex h-10 items-center ${overlap}`}>{children}</div>
      <p className="text-xs text-[#6f685d]">{label}</p>
    </div>
  );
}

function Arrow() {
  return (
    <div className="flex h-10 items-center">
      <ArrowRight
        className="h-4 w-4 rotate-90 text-[#b9b09f] sm:rotate-0"
        aria-hidden="true"
      />
    </div>
  );
}

/** One-line picture of the data path: agent → OpeningSignal MCP → CRM or CSV. */
export default function McpFlow() {
  return (
    <figure
      aria-label="Your agent connects to the OpeningSignal MCP server, which writes to your CRM or a CSV file."
      className="flex flex-col items-center gap-4 py-2 sm:flex-row sm:items-start sm:justify-evenly sm:gap-3"
    >
      <Stack label="Your agent" overlap="-space-x-1">
        {AGENTS.map((agent, index) => (
          <Logo
            key={agent.name}
            name={agent.name}
            layer={AGENTS.length - index}
          >
            <Image
              src={agent.src}
              alt=""
              width={24}
              height={24}
              className="h-6 w-6 object-contain"
            />
          </Logo>
        ))}
      </Stack>

      <Arrow />

      <div className="flex flex-col items-center gap-2">
        <div className="flex h-10 items-center gap-2">
          <RadarMark className="h-6 w-6 shrink-0 text-[#17211c]" />
          <Image
            src="/logos/mcp.png"
            alt="Model Context Protocol"
            title="Model Context Protocol"
            width={24}
            height={24}
            className="h-6 w-6 object-contain"
          />
        </div>
        <div className="flex flex-col items-center leading-tight">
          <span className="text-sm font-semibold text-[#17211c]">
            OpeningSignal
          </span>
          <span className="text-xs text-[#6f685d]">MCP server</span>
        </div>
      </div>

      <Arrow />

      <Stack label="CRM/CSV" overlap="-space-x-2.5">
        {CRMS.map((crm, index) => (
          <Logo
            key={crm.provider}
            name={crm.name}
            layer={CRMS.length + 1 - index}
          >
            <CrmLogo
              provider={crm.provider}
              className={`h-6 w-6 object-contain ${crm.nudge}`}
            />
          </Logo>
        ))}
        <Logo name="CSV" layer={0}>
          <FileSpreadsheet
            className="h-6 w-6 text-[#315748]"
            aria-hidden="true"
          />
        </Logo>
      </Stack>
    </figure>
  );
}
