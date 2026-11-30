/**
 * Regenerate src/app/detail-panel-preview/retail-fixtures.json from real
 * retail_leads_prod leads.
 *
 * Unlike the food builder, this runs the shipping hydrate path
 * (hydrateRestaurantsByIds with isRetail), so each fixture is the exact
 * payload /api/restaurants/[id]?vertical=retail returns. Leads are picked so
 * every retail source family has one card: ABC off-sale, permits, state
 * licence rolls (NY OCM, CA BBC, CA DCC, TX TDLR, TX sales tax, NY DOS),
 * mall directories, job posts, press, and a permit-only thin lead.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SECRET_KEY=... \
 *     node --conditions=react-server --import tsx --import ./test/register.mjs \
 *       scripts/build-retail-panel-fixtures.mts
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { hydrateRestaurantsByIds } from "@/lib/restaurant-evidence-server";

const OUT = path.resolve(
  import.meta.dirname,
  "..",
  "src/app/detail-panel-preview/retail-fixtures.json"
);

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;

const key =
  process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY are required");
  process.exit(1);
}

const sb = createClient(url, key);

// Picked 2026-11-18 from display-eligible retail_leads_prod rows.
const LEADS: Array<{ id: string; label: string; note: string }> = [
  { id: "289f5dd4-5e3b-48f1-995b-2e919ef9a034", label: "Grocery — ABC off-sale + SOS + Maps + press", note: "Rich pre-open store: every evidence family at once." },
  { id: "3e98135a-5b88-40a5-85a7-99e8265081fa", label: "Cannabis store — DCC licence + permit + planning", note: "Permit, city cannabis list and a DCC licence; no contacts." },
  { id: "3a7da799-5d7f-44b6-8189-cf2b6e078684", label: "Cannabis — NY OCM dispensary licence", note: "State cannabis licence roll (in process)." },
  { id: "5e94641e-c840-479d-bfe3-639bd60b8dc8", label: "Cannabis — CA DCC storefront retailer", note: "California cannabis storefront licence." },
  { id: "84cde6d7-ad3e-4f0e-9fb2-2c052f8ddb6d", label: "Salon — TX sales-tax permit roll", note: "Texas comptroller sales-tax permit." },
  { id: "d088478c-aa59-4b89-8a12-c37ba8b6ebcb", label: "Nail salon — TX TDLR TABS build-out", note: "Accessibility (TABS) project registration." },
  { id: "578ff180-064c-4d6d-a644-23c21e25d333", label: "Salon — CA Barbering & Cosmetology licence", note: "New establishment licence, thin lead." },
  { id: "0c9a548b-215d-468e-b88a-05641f116457", label: "Salon — NY DOS appearance-enhancement licence", note: "Newly operational, state licence." },
  { id: "ae0b9ebf-8b06-4c1e-b33a-30b0cf784e2b", label: "Electronics — mall tenant directory (coming soon)", note: "Irvine Company centre directory." },
  { id: "f664b1fc-b168-422a-a69c-9385dec0e1c7", label: "Grocery — job posts + tenant directory", note: "Newly operational with hiring evidence." },
  { id: "ab8a7b12-c655-495c-b736-d8aaf36943f9", label: "Pharmacy — LA City business tax only", note: "One government record, nothing else." },
  { id: "6960eb68-1f83-4cb0-a20a-858e7949a1d8", label: "Clothier — Harris County permit only", note: "Thinnest shape: one permit row." },
  { id: "b1a216f0-76b2-4ea4-ac6b-141feb2d0b58", label: "Fuel + convenience — EPIC-LA planning", note: "Gas-station store from LA County planning." },
  { id: "7059b6ac-4c43-4785-9dc1-4f20261ed708", label: "Boutique — retail permit + Instagram", note: "Huntington Beach Accela retail permit." },
  { id: "132fe1a1-3482-4cdb-8376-895315266183", label: "Fitness — Maps coming-soon listing", note: "Serper retail places + press." },
  { id: "80c1e72c-24fa-4d21-82c7-17cd85b0d814", label: "Apparel — press feed + CRE + zoning + health", note: "Many official-record families on one store." },
];

type Fixture = {
  key: string;
  label: string;
  note: string;
  restaurant: Record<string, unknown>;
  evidenceSourceCount: number;
  photoCount: number;
};

const previous = existsSync(OUT)
  ? new Map<string, Fixture>(
      ((JSON.parse(readFileSync(OUT, "utf8")).fixtures ?? []) as Fixture[]).map(
        (fixture) => [String(fixture.restaurant?.id), fixture]
      )
    )
  : new Map<string, Fixture>();

const hydrated = await hydrateRestaurantsByIds({
  supabase: sb,
  ids: LEADS.map((lead) => lead.id),
  isRetail: true,
});

const byId = new Map(hydrated.map((row) => [String(row.id), row]));

const fixtures: Fixture[] = [];

for (const lead of LEADS) {
  const row = byId.get(lead.id);

  if (!row) {
    const kept = previous.get(lead.id);

    if (!kept) throw new Error(`${lead.id}: not display-eligible in retail_leads_prod`);
    console.warn(`  ${lead.id} left prod; keeping the committed fixture`);
    fixtures.push(kept);
    continue;
  }

  const evidence = (row.evidence ?? {}) as Record<string, unknown>;
  fixtures.push({
    key: lead.id.slice(0, 8),
    label: lead.label,
    note: lead.note,
    restaurant: { ...row, pipeline_stage: "new" },
    evidenceSourceCount: Object.keys(evidence).length,
    photoCount: (row.photos ?? []).length,
  });
}

writeFileSync(
  OUT,
  `${JSON.stringify(
    { generatedAt: new Date().toISOString(), table: "retail_leads_prod", fixtures },
    null,
    2
  )}\n`
);

console.log(`Wrote ${fixtures.length} retail fixtures to ${OUT}`);

for (const fixture of fixtures) {
  console.log(
    `  ${String(fixture.restaurant.restaurant_name)} — ${fixture.evidenceSourceCount} sources, ${fixture.photoCount} photos`
  );
}
