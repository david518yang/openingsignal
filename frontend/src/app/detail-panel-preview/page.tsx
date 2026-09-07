"use client";

/**
 * Dev-only preview of the lead detail panel. Not linked from the app and
 * returns 404 in production — exists so panel states can be reviewed against
 * live data shapes without an authed session, the way /design-preview does for
 * the lead card and /evidence-gallery does for evidence cards.
 *
 * Fixtures are real prod leads, regenerated with
 * `node scripts/build-detail-panel-fixtures.mjs`.
 */

import { notFound } from "next/navigation";
import { useMemo } from "react";
import type { Restaurant } from "@/lib/api";
import { collectAllPeople } from "@/components/detail-panel/helpers";
import { DetailPanelHeader } from "@/components/detail-panel/DetailPanelHeader";
import { AiAnalysisSection } from "@/components/detail-panel/AiAnalysisSection";
import { DetailPanelContacts } from "@/components/detail-panel/DetailPanelContacts";
import { DetailPanelInstagram } from "@/components/detail-panel/DetailPanelInstagram";
import { EvidenceFeed } from "@/components/detail-panel/EvidenceFeed";
import { LeadPhotoHero } from "@/components/detail-panel/LeadPhotoHero";
import { RestaurantTimeline } from "@/components/RestaurantTimeline";
import fixtureData from "./fixtures.json";

interface Fixture {
  key: string;
  label: string;
  note: string;
  restaurant: Restaurant;
  evidenceSourceCount: number;
  photoCount: number;
}

const fixtures = (fixtureData.fixtures ?? []) as unknown as Fixture[];

function PanelPreview({ fixture }: { fixture: Fixture }) {
  const restaurant = fixture.restaurant;
  const allPeople = useMemo(() => collectAllPeople(restaurant), [restaurant]);
  const hasPhotoHero = Boolean(
    restaurant.photos?.some((photo) => photo?.public_url)
  );

  return (
    <section className="flex-shrink-0" style={{ width: 448 }}>
      <header className="mb-3">
        <h2 className="text-sm font-semibold text-gray-900">
          {restaurant.restaurant_name}
        </h2>
        <p className="mt-0.5 text-xs text-gray-500">{fixture.label}</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-gray-400">
          {fixture.evidenceSourceCount} evidence sources · {fixture.photoCount}{" "}
          photos · {allPeople.length} people
        </p>
      </header>

      {/* Mirrors the SheetContent shell in RestaurantDetailPanel so spacing and
          width match what ships, without pulling in the modal behaviour. */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl">
        <LeadPhotoHero photos={restaurant.photos} />
        <DetailPanelHeader
          restaurant={restaurant}
          isSaved={false}
          isSavePending={false}
          isHydrating={false}
          hydrationError={null}
          hasPhotoHero={hasPhotoHero}
        />
        <div className="space-y-3 pb-3">
          <AiAnalysisSection restaurant={restaurant} />
          <DetailPanelContacts
            restaurant={restaurant}
            allPeople={allPeople}
            userContactEnrichments={new Map()}
            contactEnrichmentTier="pro"
          />
          <DetailPanelInstagram restaurant={restaurant} />
          <div className="px-3.5 md:px-5">
            <RestaurantTimeline restaurant={restaurant} />
          </div>
          <EvidenceFeed restaurant={restaurant} />
        </div>
      </div>
    </section>
  );
}

export default function DetailPanelPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="min-h-screen bg-gray-50 px-8 py-10">
      <div className="mb-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-gray-400">
          Dev preview
        </p>
        <h1 className="mt-2 text-xl font-semibold text-gray-900">
          Lead detail panel
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-gray-600">
          Real prod leads rendered through the shipping panel components at the
          desktop width the sheet uses (448px). Regenerate fixtures with{" "}
          <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs">
            node scripts/build-detail-panel-fixtures.mjs
          </code>
          .
        </p>
      </div>

      <div className="flex items-start gap-10 overflow-x-auto pb-8">
        {fixtures.map((fixture) => (
          <PanelPreview key={fixture.key} fixture={fixture} />
        ))}
      </div>
    </main>
  );
}
