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
import { useEffect, useMemo, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Restaurant } from "@/lib/api";
import { collectAllPeople } from "@/components/detail-panel/helpers";
import { DetailPanelHeader } from "@/components/detail-panel/DetailPanelHeader";
import { AiAnalysisSection } from "@/components/detail-panel/AiAnalysisSection";
import { DetailPanelContacts } from "@/components/detail-panel/DetailPanelContacts";
import { EvidenceFeed } from "@/components/detail-panel/EvidenceFeed";
import { LeadPhotoHero } from "@/components/detail-panel/LeadPhotoHero";
import { RestaurantTimeline } from "@/components/RestaurantTimeline";
import fixtureData from "./fixtures.json";
import retailFixtureData from "./retail-fixtures.json";
import chistaLead from "../../../test/fixtures/chista-owner-source.json";
import locoLemonLead from "../../../test/fixtures/loco-lemon-brand-owner.json";

interface Fixture {
  key: string;
  label: string;
  note: string;
  restaurant: Restaurant;
  evidenceSourceCount: number;
  photoCount: number;
}

const fixtures = (fixtureData.fixtures ?? []) as unknown as Fixture[];

/** Real retail_leads_prod payloads from the shipping hydrate path. */
const retailFixtures = (retailFixtureData.fixtures ?? []) as unknown as Fixture[];

/** Reviewed brand founder/owner (The Loco Lemon): shown as the owner, no hedges. */
const LOCO_BRAND_OWNER_FIXTURE: Fixture = {
  key: "loco-brand-owner",
  label: "Reviewed brand owner — The Loco Lemon",
  note: "Owner identified with the site it came from; no Unverified or scope caveats.",
  evidenceSourceCount: 0,
  photoCount: 0,
  restaurant: locoLemonLead as unknown as Restaurant,
};

/** Press-sourced team (Chistā, Austin): six people cited from one article. */
const CHISTA_PRESS_TEAM_FIXTURE: Fixture = {
  key: "chista-press-team",
  label: "Press-sourced team — six roles from one article",
  note: "Each person card should cite the article once, not per role.",
  evidenceSourceCount: 0,
  photoCount: 0,
  restaurant: chistaLead as unknown as Restaurant,
};

/** Motivating case for press-row rendering (Kaen Teppan and Sushi). */
const KAEN_PRESS_FIXTURE: Fixture = {
  key: "kaen-press-coverage",
  label: "Press coverage — Kaen-shaped articles[]",
  note: "Restaurant-name titles + liquor JSON must not render as press rows.",
  evidenceSourceCount: 1,
  photoCount: 0,
  restaurant: {
    id: "kaen-press-preview",
    restaurant_name: "Kaen Teppan and Sushi",
    address: "18005 Industrial Circle Unit B, Longmont, CO 80501",
    city: "Longmont",
    state: "CO",
    zip_code: "80501",
    operational_status: "pre_open",
    restaurant_type: "Restaurant",
    evidence: {
      press_coverage: {
        articles: [
          {
            url: "https://bizwest.com/2026/01/15/kaen-teppan-and-sushi-longmont/",
            title: "Kaen Teppan and Sushi",
            article_title: "Kaen Teppan and Sushi to open in Longmont",
            outlet: "BizWest",
            summary:
              "Teppan restaurant replacing Old Chicago at 18005 Industrial Circle.",
            published_date: "2026-01-15",
          },
          {
            url: "https://www.timescall.com/2026/02/01/longmont-teppan/",
            title: "Kaen Teppan and Sushi",
            takeaway:
              "Liquor license 03-264008 issued to Table 18005 LLC ahead of opening.",
            published_date: "2026-02-01",
          },
          {
            url: "https://data.colorado.gov/resource/8q3a-xyz1.json",
            title: "Kaen Teppan and Sushi",
            note: "Liquor license JSON dump",
          },
        ],
      },
    },
  },
};

function PanelPreview({ fixture }: { fixture: Fixture }) {
  const restaurant = fixture.restaurant;
  const allPeople = useMemo(() => collectAllPeople(restaurant), [restaurant]);

  const hasPhotoHero = Boolean(
    restaurant.photos?.some((photo) => photo?.public_url)
  );

  return (
    <section className="w-full max-w-md flex-shrink-0">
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
          <div className="px-3.5 md:px-5">
            <RestaurantTimeline restaurant={restaurant} />
          </div>
          <EvidenceFeed restaurant={restaurant} />
        </div>
      </div>
    </section>
  );
}

type PreviewSet = "food" | "retail";

export default function DetailPanelPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  // `?set=retail` opens the retail set; the capture script uses it.
  const [set, setSet] = useState<PreviewSet>("food");
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("set") === "retail") {
      setSet("retail");
    }
  }, []);

  const shown =
    set === "retail"
      ? retailFixtures
      : [LOCO_BRAND_OWNER_FIXTURE, CHISTA_PRESS_TEAM_FIXTURE, KAEN_PRESS_FIXTURE, ...fixtures];

  return (
    <TooltipProvider delayDuration={300}>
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
          . Retail fixtures:{" "}
          <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs">
            scripts/build-retail-panel-fixtures.mts
          </code>
          .
        </p>
        <div className="mt-4 inline-flex rounded-lg border border-gray-200 bg-white p-0.5 text-xs font-medium">
          {(["food", "retail"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSet(option)}
              className={`rounded-md px-3 py-1 capitalize ${
                set === option ? "bg-gray-900 text-white" : "text-gray-600"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-10 pb-8">
        {shown.map((fixture) => (
          <PanelPreview key={fixture.key} fixture={fixture} />
        ))}
      </div>
    </main>
    </TooltipProvider>
  );
}
