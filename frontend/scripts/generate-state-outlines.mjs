/**
 * State outline icons for /coverage state tabs (public/icons/states).
 *
 *   node scripts/generate-state-outlines.mjs 25 11 24 ...   (state FIPS)
 *
 * Fetches the generalized Census TIGERweb state boundary, projects it with a
 * cos(latitude) x-scale, drops islands under 1% of the largest ring, and
 * writes a black-fill SVG used as a CSS mask (same format as outline-la.svg).
 */
import fs from "node:fs/promises";
import path from "node:path";

const STATE_ENDPOINT =
  "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/0/query";

const ABBR = {
  "04": "az", "11": "dc", "20": "ks", "24": "md", "25": "ma", "26": "mi", "29": "mo",
  "32": "nv", "35": "nm", "37": "nc", "42": "pa", "49": "ut", "51": "va",
  "41": "or", "45": "sc", "55": "wi", "27": "mn", "34": "nj",
  "44": "ri", "09": "ct", "33": "nh", "50": "vt", "23": "me", "40": "ok", "19": "ia",
  "31": "ne", "10": "de", "01": "al", "54": "wv", "16": "id", "30": "mt", "56": "wy",
};

const SIZE = 200;
const PAD = 12;

function ringArea(ring) {
  let sum = 0;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    sum += (ring[j][0] - ring[i][0]) * (ring[j][1] + ring[i][1]);

  return Math.abs(sum / 2);
}

async function outline(fips) {
  const params = new URLSearchParams({
    f: "json", where: `STATE='${fips}'`, outFields: "NAME", returnGeometry: "true",
    outSR: "4326", maxAllowableOffset: "0.01",
  });

  const response = await fetch(`${STATE_ENDPOINT}?${params}`);

  if (!response.ok) throw new Error(`${fips}: HTTP ${response.status}`);
  const feature = (await response.json()).features?.[0];

  if (!feature) throw new Error(`${fips}: no state boundary`);
  const rings = feature.geometry.rings;
  const largest = Math.max(...rings.map(ringArea));
  const kept = rings.filter((ring) => ringArea(ring) >= largest * 0.01);
  const lats = kept.flat().map(([, lat]) => lat);
  const scaleX = Math.cos((((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI) / 180);
  const projected = kept.map((ring) => ring.map(([lon, lat]) => [lon * scaleX, -lat]));
  const xs = projected.flat().map(([x]) => x);
  const ys = projected.flat().map(([, y]) => y);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const scale = SIZE / Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY);
  const width = (Math.max(...xs) - minX) * scale + PAD * 2;
  const height = (Math.max(...ys) - minY) * scale + PAD * 2;

  const d = projected
    .map((ring) =>
      ring
        .map(([x, y], index) =>
          `${index ? "L" : "M"}${((x - minX) * scale + PAD).toFixed(2)} ${((y - minY) * scale + PAD).toFixed(2)}`,
        )
        .join("") + "Z",
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width.toFixed(2)} ${height.toFixed(2)}" fill="black">\n  <path fill-rule="evenodd" d="${d}"/>\n</svg>\n`;
}

for (const fips of process.argv.slice(2)) {
  const abbr = ABBR[fips];

  if (!abbr) throw new Error(`Add ${fips} to ABBR first`);
  const file = path.join("public/icons/states", `outline-${abbr}.svg`);
  await fs.writeFile(file, await outline(fips));
  console.log(`wrote ${file}`);
}
