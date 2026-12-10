/**
 * Splits the monolithic 34 MB coverage GeoJSONs and 1.1 MB coverage-data.ts
 * into lightweight per-area GeoJSONs and per-state JSON payloads so /coverage
 * fetches only the active metro (~50-150 KB) instead of 34+ MB.
 *
 * Also simplifies numeric precision in public/icons/states/*.svg (rendered at
 * 28x28px) to trim redundant sub-pixel decimals.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { coverageAreas } from "../src/components/landing/coverage-data.ts";
import { areasForState, resolvedStateGroups } from "../src/app/coverage/coverage-groups.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, "..");
const publicDataDir = path.join(frontendRoot, "public", "data");
const outBase = path.join(publicDataDir, "coverage");
const outAreasDir = path.join(outBase, "areas");
const outCitiesDir = path.join(outBase, "cities");
const outStatesDir = path.join(outBase, "states");
const stateSvgsDir = path.join(frontendRoot, "public", "icons", "states");

fs.mkdirSync(outAreasDir, { recursive: true });

fs.mkdirSync(outCitiesDir, { recursive: true });

fs.mkdirSync(outStatesDir, { recursive: true });

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function sqSegDist(p, p1, p2) {
  let x = p1[0];
  let y = p1[1];
  let dx = p2[0] - x;
  let dy = p2[1] - y;

  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);

    if (t > 1) {
      x = p2[0];
      y = p2[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }

  dx = p[0] - x;
  dy = p[1] - y;

  return dx * dx + dy * dy;
}

function simplifyDP(points, sqTol) {
  const len = points.length;

  if (len <= 4) return points;
  const markers = new Uint8Array(len);
  markers[0] = 1;
  markers[len - 1] = 1;
  const stack = [[0, len - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxSqDist = 0;
    let index = 0;

    for (let i = first + 1; i < last; i++) {
      const sqDist = sqSegDist(points[i], points[first], points[last]);

      if (sqDist > maxSqDist) {
        index = i;
        maxSqDist = sqDist;
      }
    }

    if (maxSqDist > sqTol) {
      markers[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }

  const out = [];

  for (let i = 0; i < len; i++) {
    if (markers[i]) out.push(points[i]);
  }

  return out;
}

function simplifyRing(ring, tol) {
  if (!Array.isArray(ring) || ring.length < 4) {
    return ring.map((pt) => [round4(pt[0]), round4(pt[1])]);
  }

  const simplified = simplifyDP(ring, tol * tol);
  const rounded = simplified.map((pt) => [round4(pt[0]), round4(pt[1])]);

  // Ensure polygon rings stay closed with >= 4 vertices
  if (rounded.length < 4) {
    return ring.slice(0, 4).map((pt) => [round4(pt[0]), round4(pt[1])]);
  }

  const first = rounded[0];
  const last = rounded[rounded.length - 1];

  if (first[0] !== last[0] || first[1] !== last[1]) {
    rounded.push([first[0], first[1]]);
  }

  return rounded;
}

function simplifyGeometry(geom, tol) {
  if (!geom) return geom;

  if (geom.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: geom.coordinates.map((ring) => simplifyRing(ring, tol)),
    };
  }

  if (geom.type === "MultiPolygon") {
    return {
      type: "MultiPolygon",
      coordinates: geom.coordinates.map((poly) =>
        poly.map((ring) => simplifyRing(ring, tol)),
      ),
    };
  }

  return geom;
}

// 1. Split coverage-areas.geojson per area id
const areasGeo = JSON.parse(
  fs.readFileSync(path.join(publicDataDir, "coverage-areas.geojson"), "utf8"),
);

const areaById = new Map();

for (const feature of areasGeo.features || []) {
  const id = feature?.properties?.id;

  if (!id) continue;
  const list = areaById.get(id) ?? [];
  list.push({
    type: "Feature",
    properties: { id },
    geometry: simplifyGeometry(feature.geometry, 0.0005),
  });
  areaById.set(id, list);
}

let totalAreasBytes = 0;
let maxAreaBytes = 0;

for (const [id, features] of areaById.entries()) {
  const json = JSON.stringify({ type: "FeatureCollection", features });
  const fp = path.join(outAreasDir, `${id}.geojson`);
  fs.writeFileSync(fp, json);
  totalAreasBytes += Buffer.byteLength(json);
  maxAreaBytes = Math.max(maxAreaBytes, Buffer.byteLength(json));
}

// 2. Split city-areas.geojson per parentId (area id)
const citiesGeo = JSON.parse(
  fs.readFileSync(path.join(publicDataDir, "city-areas.geojson"), "utf8"),
);

const citiesByArea = new Map();

for (const feature of citiesGeo.features || []) {
  const parentId = feature?.properties?.parentId;
  const id = feature?.properties?.id;

  if (!parentId || !id) continue;
  const list = citiesByArea.get(parentId) ?? [];
  list.push({
    type: "Feature",
    properties: { id, parentId },
    geometry: simplifyGeometry(feature.geometry, 0.0005),
  });
  citiesByArea.set(parentId, list);
}

let totalCitiesBytes = 0;
let maxCityBytes = 0;

for (const [parentId, features] of citiesByArea.entries()) {
  const json = JSON.stringify({ type: "FeatureCollection", features });
  const fp = path.join(outCitiesDir, `${parentId}.geojson`);
  fs.writeFileSync(fp, json);
  totalCitiesBytes += Buffer.byteLength(json);
  maxCityBytes = Math.max(maxCityBytes, Buffer.byteLength(json));
}

// Ensure every area has a cities file (even if empty)
for (const area of coverageAreas) {
  const fp = path.join(outCitiesDir, `${area.id}.geojson`);

  if (!fs.existsSync(fp)) {
    fs.writeFileSync(fp, JSON.stringify({ type: "FeatureCollection", features: [] }));
  }
}

// 3. Emit per-state compact area JSON (strips unused zipPoints[].bbox)
const groups = resolvedStateGroups();
let totalStateJsonBytes = 0;
let maxStateJsonBytes = 0;

for (const group of groups) {
  const compactAreas = areasForState(group).map((area) => ({
    ...area,
    zipPoints: area.zipPoints.map((pt) => ({
      zip: pt.zip,
      lon: round4(pt.lon),
      lat: round4(pt.lat),
    })),
  }));

  const json = JSON.stringify(compactAreas);
  fs.writeFileSync(path.join(outStatesDir, `${group.id}.json`), json);
  totalStateJsonBytes += Buffer.byteLength(json);
  maxStateJsonBytes = Math.max(maxStateJsonBytes, Buffer.byteLength(json));
}

// 4. Simplify state outline SVGs (28x28px mask icons: round numbers to 1 decimal place & drop tiny redundant segments)
let svgBefore = 0;
let svgAfter = 0;

if (fs.existsSync(stateSvgsDir)) {
  for (const file of fs.readdirSync(stateSvgsDir)) {
    if (!file.endsWith(".svg")) continue;
    const fp = path.join(stateSvgsDir, file);
    const raw = fs.readFileSync(fp, "utf8");
    svgBefore += Buffer.byteLength(raw);

    // Round path coordinates to 1 decimal place and simplify path vertices within 0.6 SVG units (on a 64x64 or 100x100 viewBox for 28px icon)
    const optimized = raw
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/\s+/g, " ")
      .replace(/>\s+</g, "><")
      .replace(/d="([^"]+)"/g, (_match, d) => {
        // Parse M/L/Z subpaths if simple polygon path; otherwise just round numbers
        if (/^[MLZ0-9.,\s-]+$/i.test(d)) {
          const subpaths = d.trim().split(/(?=M)/i).filter(Boolean);

          const nextSubs = subpaths.map((sub) => {
            const closed = /Z\s*$/i.test(sub);
            const nums = sub.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
            const pts = [];

            for (let i = 0; i + 1 < nums.length; i += 2) {
              pts.push([nums[i], nums[i + 1]]);
            }

            if (pts.length <= 4) {
              return sub.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10));
            }

            const simp = simplifyDP(pts, 0.36); // 0.6 SVG unit tolerance
            const fmt = (v) => String(Math.round(v * 10) / 10);

            const body = simp
              .map((p, idx) => `${idx === 0 ? "M" : "L"}${fmt(p[0])} ${fmt(p[1])}`)
              .join("");

            return closed ? `${body}Z` : body;
          });

          return `d="${nextSubs.join("")}"`;
        }

        return `d="${d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(Number(n) * 10) / 10))}"`;
      })
      .trim();

    fs.writeFileSync(fp, optimized);
    svgAfter += Buffer.byteLength(optimized);
  }
}

console.log({
  areasCount: areaById.size,
  totalAreasKB: +(totalAreasBytes / 1024).toFixed(1),
  maxAreaKB: +(maxAreaBytes / 1024).toFixed(1),
  citiesCount: citiesByArea.size,
  totalCitiesKB: +(totalCitiesBytes / 1024).toFixed(1),
  maxCityKB: +(maxCityBytes / 1024).toFixed(1),
  statesCount: groups.length,
  totalStateJsonKB: +(totalStateJsonBytes / 1024).toFixed(1),
  maxStateJsonKB: +(maxStateJsonBytes / 1024).toFixed(1),
  svgBeforeKB: +(svgBefore / 1024).toFixed(1),
  svgAfterKB: +(svgAfter / 1024).toFixed(1),
});
