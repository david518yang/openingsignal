/**
 * Per-area lead counts for /coverage from visible `restaurants_prod` rows, so
 * the page stays true between coverage-data.ts regenerations. Same rule as
 * scripts/coverage-area-counts.mjs: a row counts in every area whose page ZIPs
 * hold its 5-digit ZIP, and is new when it became visible in the last 30 days.
 */

export interface VisibleLeadRow {
  zip_code: string | null;
  first_display_eligible_at: string | null;
}

export interface ZipLeadTotalRow {
  zip5: string | null;
  visible: number | string;
  new30: number | string;
}

export type AreaLeadCounts = Record<string, { visible: number; new30: number; asOf: string }>;

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function countLeadsByAreaFromZipTotals(
  areas: readonly { id: string; zipPoints: readonly { zip: string }[] }[],
  zipTotals: readonly ZipLeadTotalRow[],
  now: Date,
): AreaLeadCounts {
  const asOf = now.toISOString().slice(0, 10);
  const counts: AreaLeadCounts = {};
  const areaIdsByZip = new Map<string, string[]>();

  for (const area of areas) {
    counts[area.id] = { visible: 0, new30: 0, asOf };

    for (const { zip } of area.zipPoints) {
      const ids = areaIdsByZip.get(zip) ?? [];

      if (!ids.includes(area.id)) ids.push(area.id);
      areaIdsByZip.set(zip, ids);
    }
  }

  for (const row of zipTotals) {
    const zip = (row.zip5 ?? "").replace(/\D/g, "").slice(0, 5);

    if (zip.length !== 5) continue;
    const vis = Number(row.visible) || 0;
    const n30 = Number(row.new30) || 0;

    for (const id of areaIdsByZip.get(zip) ?? []) {
      counts[id].visible += vis;
      counts[id].new30 += n30;
    }
  }

  return counts;
}

export function countLeadsByArea(
  areas: readonly { id: string; zipPoints: readonly { zip: string }[] }[],
  rows: readonly VisibleLeadRow[],
  now: Date,
): AreaLeadCounts {
  const asOf = now.toISOString().slice(0, 10);
  const since = now.getTime() - THIRTY_DAYS_MS;
  const counts: AreaLeadCounts = {};
  const areaIdsByZip = new Map<string, string[]>();

  for (const area of areas) {
    counts[area.id] = { visible: 0, new30: 0, asOf };

    for (const { zip } of area.zipPoints) {
      const ids = areaIdsByZip.get(zip) ?? [];

      if (!ids.includes(area.id)) ids.push(area.id);
      areaIdsByZip.set(zip, ids);
    }
  }

  for (const row of rows) {
    const zip = (row.zip_code ?? "").replace(/\D/g, "").slice(0, 5);

    const isNew =
      row.first_display_eligible_at !== null &&
      Date.parse(row.first_display_eligible_at) > since;

    for (const id of areaIdsByZip.get(zip) ?? []) {
      counts[id].visible += 1;

      if (isNew) counts[id].new30 += 1;
    }
  }

  return counts;
}
