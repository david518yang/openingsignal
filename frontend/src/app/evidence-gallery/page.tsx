import { notFound } from "next/navigation";
import type { Restaurant } from "@/lib/api";
import { EvidenceFeed } from "@/components/detail-panel/EvidenceFeed";
import { RestaurantTimeline } from "@/components/RestaurantTimeline";
import data from "./examples.json";

type Example = {
  key: string;
  label: string;
  group: string;
  dbSource: string;
  rowId: string;
  restaurantId: string;
  restaurantName: string;
  collectedAt: string | null;
  restaurant: Restaurant;
};

const GROUP_LABELS: Record<string, string> = {
  regulatory: "Regulatory Permits",
  planning: "Planning & Entitlements",
  "business-records": "Business Records",
  "web-listings": "Web & Listings",
  "social-media": "Social Media",
  "press-media": "Press & Media",
  operations: "Operations",
  "audit-analysis": "Audit & Analysis",
};

const GROUP_ORDER = [
  "regulatory",
  "planning",
  "business-records",
  "web-listings",
  "social-media",
  "press-media",
  "operations",
  "audit-analysis",
];

function formatGeneratedAt(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

export default function EvidenceGalleryPage({
  searchParams,
}: {
  searchParams?: { group?: string };
}) {
  // Real lead evidence and agency seals stay behind the paid map, like the
  // other preview pages.
  if (process.env.NODE_ENV === "production") notFound();
  const selectedGroup = searchParams?.group;
  // The JSON snapshot contains nullable fields (e.g. business_entity_name)
  // that don't structurally match the Restaurant type's `string | undefined`.
  // The runtime renderer handles null fine, so cast through `unknown`.
  const allExamples = data.examples as unknown as Example[];

  const examples = allExamples.filter(
    (example) => !selectedGroup || example.group === selectedGroup
  );

  const groups = GROUP_ORDER.filter((group) =>
    allExamples.some((example) => example.group === group)
  );

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-8 text-slate-950">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                restaurant_evidence_prod preview
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-normal text-slate-950">
                Evidence Card Examples
              </h1>
            </div>
            <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500">
              {examples.length} examples · generated {formatGeneratedAt(data.generatedAt)}
            </div>
          </div>

          <nav className="flex flex-wrap gap-2">
            <a
              href="/evidence-gallery"
              className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                selectedGroup
                  ? "border-slate-200 bg-white text-slate-600"
                  : "border-slate-900 bg-slate-950 text-white"
              }`}
            >
              All
            </a>
            {groups.map((group) => (
              <a
                key={group}
                href={`/evidence-gallery?group=${group}`}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                  selectedGroup === group
                    ? "border-slate-900 bg-slate-950 text-white"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {GROUP_LABELS[group] ?? group}
              </a>
            ))}
          </nav>
        </header>

        <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {examples.map((example) => (
            <article
              key={example.key}
              className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"
              data-source-card={example.key}
            >
              <div className="border-b border-slate-100 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight text-slate-950">
                      {example.label}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-slate-500">
                      {example.restaurantName}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                    {example.dbSource}
                  </span>
                </div>
              </div>

              <div className="space-y-4 py-3">
                <div className="px-3 md:px-4">
                  <RestaurantTimeline restaurant={example.restaurant} />
                </div>
                <EvidenceFeed restaurant={example.restaurant} />
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
