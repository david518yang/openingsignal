import { RestaurantTimeline } from "@/components/RestaurantTimeline";
import { TIMELINE_PREVIEW_LEADS } from "./leads";

export default function TimelinePreviewPage() {
  return (
    <main className="min-h-screen bg-slate-100 px-6 py-8 text-slate-950">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Lead detail · timeline
          </p>
          <h1 className="text-2xl font-semibold tracking-normal">
            Timeline event examples
          </h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Rendered at the detail-panel width (448px) through the shipping{" "}
            <code className="rounded bg-white px-1 py-0.5 font-mono text-xs">
              RestaurantTimeline
            </code>{" "}
            component. Payloads are the production shapes sampled from
            restaurant_evidence_prod.
          </p>
        </header>

        <section className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
          {TIMELINE_PREVIEW_LEADS.map((example) => (
            <article
              key={example.key}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              data-timeline-preview={example.key}
            >
              <div className="border-b border-slate-100 px-4 py-3">
                <p className="text-sm font-semibold text-slate-950">
                  {example.label}
                </p>
                <p className="mt-0.5 text-[12px] font-medium text-slate-700">
                  {example.restaurant.restaurant_name}
                </p>
                <p className="mt-1 text-[11px] leading-snug text-slate-500">
                  {example.note}
                </p>
              </div>
              <div className="px-4 py-4" style={{ maxWidth: 448 }}>
                <RestaurantTimeline restaurant={example.restaurant} />
              </div>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
