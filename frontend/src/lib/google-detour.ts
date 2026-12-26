/**
 * A Google search page or redirect is no source: it is not about the lead, or it dies and hides where it goes.
 * `mergeEvidenceRows` takes these links out of every evidence row, whatever its source. A Google Maps place stays,
 * also as a "share" link or as a search that names the place id.
 */
type LinkRow = Record<string, unknown>;

const DETOUR =
  /^https?:\/\/(?:(?:[a-z0-9-]+\.)*(?:share\.google|goo\.gl|g\.co|vertexaisearch\.cloud\.google\.com)\/|(?:www\.|m\.)?google\.[a-z.]+\/(?:search|url|maps\/search)(?![a-z0-9_]))/i;

const MAPS_PLACE =
  /^https?:\/\/(?:maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(?:www\.|m\.)?google\.[a-z.]+\/maps\/search\b[^#]*[?&]query_place_id=[^&#])/i;

const LINK_FIELDS = ["article_url", "source_url", "url", "link", "website"] as const;
const LINK_LISTS = ["articles", "sources", "signals", "results", "links", "items", "source_urls"] as const;

const isDetour = (value: unknown) =>
  typeof value === "string" && DETOUR.test(value.trim()) && !MAPS_PLACE.test(value.trim());

const isRow = (value: unknown): value is LinkRow => typeof value === "object" && value !== null && !Array.isArray(value);

/** The entry without its detours; null when it was only a detour. An entry that also has the real address keeps it. */
function cleanEntry(entry: unknown): unknown {
  if (isDetour(entry)) return null;

  if (!isRow(entry)) return entry;
  const clean = withoutDetourFields(entry);

  return clean === entry || LINK_FIELDS.some((key) => clean[key]) ? clean : null;
}

function withoutDetourFields(row: LinkRow): LinkRow {
  const bad = LINK_FIELDS.filter((key) => isDetour(row[key]));

  if (bad.length === 0) return row;
  const clean = { ...row };

  for (const key of bad) clean[key] = undefined;

  return clean;
}

/** The payload without Google detours. The same object when there is none. */
export function withoutGoogleDetours(payload: unknown): unknown {
  if (Array.isArray(payload)) return payload.map(withoutGoogleDetours);

  if (!isRow(payload)) return payload;

  const lists = LINK_LISTS.flatMap((key) => {
    const list = payload[key];

    if (!Array.isArray(list)) return [];
    const kept = list.map(cleanEntry).filter((entry) => entry !== null);
    const same = kept.length === list.length && kept.every((entry, index) => entry === list[index]);

    // No empty list: a reader that asks `results ?? sources` must reach the sources.
    return same ? [] : [[key, kept.length > 0 ? kept : undefined] as const];
  });

  const clean = withoutDetourFields(payload);

  return lists.length === 0 ? clean : { ...clean, ...Object.fromEntries(lists) };
}
