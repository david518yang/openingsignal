/**
 * Downloads the small street maps the metro picker shows, one pair per metro,
 * into public/metro-maps/. Run once after metros change; the PNGs are
 * committed, so visitors never call Mapbox.
 *
 *   MAPBOX_TOKEN=... node scripts/generate-metro-maps.mjs
 *
 * Each map is centered on the metro's main city (scripts/metro-map-centers.json)
 * so the city name sits in the middle. "sm" is the suggestion-row map, "lg"
 * the picked-metro map. Both are @2x.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const token = process.env.MAPBOX_TOKEN;

if (!token) throw new Error("Set MAPBOX_TOKEN");

const centers = JSON.parse(readFileSync(join(root, "scripts/metro-map-centers.json"), "utf8"));
const outDir = join(root, "public/metro-maps");

// Each map is drawn at twice its display size and one zoom level higher, at
// 1x density: the same area at retina sharpness, with labels half as big, so
// the city name fits a small thumbnail.
const SIZES = [
  { key: "sm", width: 192, height: 112, zoom: 9.1 },
  { key: "lg", width: 240, height: 144, zoom: 9.4 },
];

mkdirSync(outDir, { recursive: true });

for (const [id, place] of Object.entries(centers)) {
  const geo = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(place)}.json?types=place&limit=1&access_token=${token}`,
  );

  if (!geo.ok) throw new Error(`${id}: geocode ${geo.status}`);

  const [lon, lat] = (await geo.json()).features[0].center;

  for (const size of SIZES) {
    const url = `https://api.mapbox.com/styles/v1/mapbox/light-v11/static/${lon},${lat},${size.zoom}/${size.width}x${size.height}?attribution=false&logo=false&access_token=${token}`;
    const response = await fetch(url);

    if (!response.ok) throw new Error(`${id}: static map ${response.status}`);

    writeFileSync(join(outDir, `${id}-${size.key}.png`), Buffer.from(await response.arrayBuffer()));
  }

  console.log(`${id}: ${place} (${lon.toFixed(3)}, ${lat.toFixed(3)})`);
}
