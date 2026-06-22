"use client";

import {
  Building2,
  ClipboardList,
  Database,
  FileText,
  Globe2,
  Landmark,
  MapPinned,
  Newspaper,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type { CoverageArea } from "./coverage-data";

const statusStyles = {
  Live: "border-[#b7d9c2] bg-[#eef8f0] text-[#24513a]",
  Expanding: "border-[#d6dce5] bg-[#f3f6f8] text-[#4e5965]",
};

function sourceIcon(source: string): LucideIcon {
  const text = source.toLowerCase();

  if (text.includes("health") || text.includes("deh") || text.includes("dph")) {
    return ClipboardList;
  }

  if (
    text.includes("planning") ||
    text.includes("building") ||
    text.includes("permit") ||
    text.includes("development") ||
    text.includes("dbi") ||
    text.includes("dob")
  ) {
    return Building2;
  }

  if (
    text.includes("abc") ||
    text.includes("liquor") ||
    text.includes("sos") ||
    text.includes("business") ||
    text.includes("filing") ||
    text.includes("clerk") ||
    text.includes("registry")
  ) {
    return Landmark;
  }

  if (text.includes("press") || text.includes("news")) {
    return Newspaper;
  }

  if (
    text.includes("web") ||
    text.includes("social") ||
    text.includes("real estate") ||
    text.includes("mall") ||
    text.includes("hiring")
  ) {
    return Globe2;
  }

  return FileText;
}

function Pill({
  children,
  Icon,
}: {
  children: string;
  Icon?: LucideIcon;
}) {
  const PillIcon = Icon;

  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#e2d9cc] bg-[#fbf8f2] px-2 py-1 text-[0.68rem] font-medium leading-none text-[#60675c]">
      {PillIcon ? (
        <PillIcon className="h-3 w-3 shrink-0 text-[#315748]" aria-hidden="true" />
      ) : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

function PillGroup({
  icon: Icon,
  items,
  title,
}: {
  icon: LucideIcon;
  items: string[];
  title: string;
}) {
  return (
    <div className="rounded-lg border border-[#eee7dd] bg-[#fbf8f2]/75 p-3">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-4 w-4 text-[#315748]" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[#17211c]">{title}</h3>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => (
          <Pill Icon={sourceIcon(item)} key={item}>
            {item}
          </Pill>
        ))}
      </div>
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function positionZip(area: CoverageArea, lon: number, lat: number) {
  const [minLon, minLat, maxLon, maxLat] = area.bbox;
  const width = maxLon - minLon || 1;
  const height = maxLat - minLat || 1;

  return {
    left: `${clamp(((lon - minLon) / width) * 100, 5, 95)}%`,
    top: `${clamp(((maxLat - lat) / height) * 100, 7, 93)}%`,
  };
}

function CoverageZipMap({
  activeTerritory,
  activeZips,
  area,
}: {
  activeTerritory: string | null;
  activeZips: Set<string>;
  area: CoverageArea;
}) {
  const labeledPoints = area.zipPoints
    .filter((point) => activeZips.has(point.zip))
    .slice(0, activeTerritory ? 26 : 14);
  const hiddenActiveCount = Math.max(0, activeZips.size - labeledPoints.length);

  return (
    <div className="relative min-h-[14rem] overflow-hidden rounded-xl border border-[#ded7ca] bg-[#eef3ed] p-3">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.14)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.14)_1px,transparent_1px)] bg-[size:32px_32px]" />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#315748]">
            {activeTerritory ?? "ZIP coverage"}
          </p>
          <p className="mt-1 text-[0.68rem] font-medium text-[#756f63]">
            {activeZips.size} ZCTAs · Census TIGERWeb
          </p>
        </div>
        <MapPinned className="h-4 w-4 text-[#315748]" aria-hidden="true" />
      </div>

      <div className="absolute inset-0 z-10">
        {area.zipPoints.map((point) => {
          const isActive = activeZips.has(point.zip);
          const isDimmed = activeTerritory !== null && !isActive;

          return (
            <span
              aria-hidden="true"
              className={`absolute h-1.5 w-1.5 rounded-full transition duration-150 ${
                isActive
                  ? "bg-[#24513a] shadow-[0_0_0_5px_rgba(36,81,58,0.13)]"
                  : isDimmed
                    ? "bg-[#c9d2c9]"
                    : "bg-[#8fb99f]"
              }`}
              key={point.zip}
              style={positionZip(area, point.lon, point.lat)}
            />
          );
        })}

        {labeledPoints.map((point) => (
          <span
            className="absolute rounded-md border border-[#24513a] bg-[#24513a] px-1.5 py-0.5 text-[0.58rem] font-semibold leading-none text-white shadow-[0_7px_16px_rgba(36,42,38,0.16)]"
            key={`label-${point.zip}`}
            style={positionZip(area, point.lon, point.lat)}
          >
            {point.zip}
          </span>
        ))}
      </div>

      {hiddenActiveCount > 0 ? (
        <span className="absolute bottom-3 right-3 z-20 rounded-md border border-[#d9d0c3] bg-[#fffdf8] px-2 py-1 text-[0.66rem] font-semibold text-[#60675c]">
          +{hiddenActiveCount} more
        </span>
      ) : null}
    </div>
  );
}

export default function CoverageAreaCard({ area }: { area: CoverageArea }) {
  const [hoverTerritory, setHoverTerritory] = useState<string | null>(null);
  const [selectedTerritory, setSelectedTerritory] = useState<string | null>(null);
  const activeTerritory = hoverTerritory ?? selectedTerritory;
  const activeZips = useMemo(() => {
    const match = area.territories.find(
      (territory) => territory.name === activeTerritory,
    );

    return new Set(match?.zips ?? area.zipPoints.map((point) => point.zip));
  }, [activeTerritory, area.territories, area.zipPoints]);

  return (
    <article className="rounded-xl border border-[#ded7ca] bg-[#fffdf8] p-4 shadow-[0_18px_52px_rgba(36,42,38,0.06)] sm:p-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(17rem,0.66fr)_minmax(0,1.34fr)]">
        <CoverageZipMap
          activeTerritory={activeTerritory}
          activeZips={activeZips}
          area={area}
        />

        <div className="grid gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-semibold tracking-normal text-[#17211c]">
                  {area.name}
                </h2>
                <span
                  className={`rounded-md border px-2 py-1 text-[0.68rem] font-semibold leading-none ${
                    statusStyles[area.status]
                  }`}
                >
                  {area.status}
                </span>
              </div>
              <p className="mt-2 text-sm font-medium text-[#756f63]">
                {area.market} · {area.coverage} · {area.refresh}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-lg border border-[#eee7dd] bg-[#fbf8f2] px-3 py-2">
              <Database className="h-4 w-4 text-[#315748]" aria-hidden="true" />
              <span className="text-sm font-semibold text-[#17211c]">
                {area.zipPoints.length} ZIPs
              </span>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center gap-2">
              <MapPinned className="h-4 w-4 text-[#315748]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#17211c]">
                Territory coverage
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {area.territories.map((territory) => (
                <button
                  className={`inline-flex min-w-0 items-center gap-1 rounded-md border px-2 py-1 text-[0.68rem] font-medium leading-none transition duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315748] ${
                    activeTerritory === territory.name
                      ? "border-[#315748] bg-[#315748] text-white"
                      : "border-[#e2d9cc] bg-[#fbf8f2] text-[#60675c] hover:border-[#9fcbb0] hover:bg-[#eef8f0] hover:text-[#24513a]"
                  }`}
                  key={territory.name}
                  aria-pressed={selectedTerritory === territory.name}
                  onBlur={() => setHoverTerritory(null)}
                  onClick={() =>
                    setSelectedTerritory((current) =>
                      current === territory.name ? null : territory.name,
                    )
                  }
                  onFocus={() => setHoverTerritory(territory.name)}
                  onMouseEnter={() => setHoverTerritory(territory.name)}
                  onMouseLeave={() => setHoverTerritory(null)}
                  type="button"
                >
                  <span className="truncate">{territory.name}</span>
                  <span className="text-[0.6rem] opacity-75">
                    {territory.zips.length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <PillGroup
              icon={Building2}
              items={area.departments}
              title="Departments"
            />
            <PillGroup
              icon={Globe2}
              items={area.dataSources}
              title="Data sources"
            />
          </div>
        </div>
      </div>
    </article>
  );
}
