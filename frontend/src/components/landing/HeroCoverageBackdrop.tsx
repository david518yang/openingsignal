type CoverageMarkerStatus = "newly_opened" | "opening_soon" | "in_planning";

type PercentagePosition = {
  left: `${number}%`;
  top: `${number}%`;
};

type CoverageMarker = {
  id: string;
  status: CoverageMarkerStatus;
  desktop: PercentagePosition;
  mobile: PercentagePosition;
  emphasized?: boolean;
};

type CoverageRoad = {
  id: string;
  path: string;
  prominence: "primary" | "secondary";
};

type HeroCoverageScene = {
  markers: readonly CoverageMarker[];
  roads: readonly CoverageRoad[];
};

const HERO_COVERAGE_SCENE = {
  markers: [
    {
      id: "ventura",
      status: "opening_soon",
      desktop: { left: "16%", top: "22%" },
      mobile: { left: "20%", top: "21%" },
    },
    {
      id: "santa-clarita",
      status: "newly_opened",
      desktop: { left: "29%", top: "20%" },
      mobile: { left: "35%", top: "25%" },
    },
    {
      id: "san-fernando",
      status: "in_planning",
      desktop: { left: "32%", top: "27%" },
      mobile: { left: "39%", top: "29%" },
    },
    {
      id: "pasadena",
      status: "opening_soon",
      desktop: { left: "39%", top: "31%" },
      mobile: { left: "48%", top: "33%" },
    },
    {
      id: "downtown-la",
      status: "newly_opened",
      desktop: { left: "35%", top: "36%" },
      mobile: { left: "42%", top: "36%" },
      emphasized: true,
    },
    {
      id: "santa-monica",
      status: "opening_soon",
      desktop: { left: "28%", top: "37%" },
      mobile: { left: "33%", top: "37%" },
    },
    {
      id: "south-bay",
      status: "in_planning",
      desktop: { left: "34%", top: "44%" },
      mobile: { left: "41%", top: "41%" },
    },
    {
      id: "long-beach",
      status: "newly_opened",
      desktop: { left: "40%", top: "47%" },
      mobile: { left: "48%", top: "43%" },
    },
    {
      id: "whittier",
      status: "opening_soon",
      desktop: { left: "42%", top: "39%" },
      mobile: { left: "51%", top: "38%" },
    },
    {
      id: "anaheim",
      status: "newly_opened",
      desktop: { left: "47%", top: "43%" },
      mobile: { left: "56%", top: "41%" },
    },
    {
      id: "fullerton",
      status: "in_planning",
      desktop: { left: "48%", top: "39%" },
      mobile: { left: "58%", top: "38%" },
    },
    {
      id: "garden-grove",
      status: "opening_soon",
      desktop: { left: "45%", top: "47%" },
      mobile: { left: "54%", top: "44%" },
    },
    {
      id: "santa-ana",
      status: "newly_opened",
      desktop: { left: "49%", top: "49%" },
      mobile: { left: "59%", top: "46%" },
    },
    {
      id: "irvine",
      status: "opening_soon",
      desktop: { left: "51%", top: "53%" },
      mobile: { left: "62%", top: "49%" },
    },
    {
      id: "costa-mesa",
      status: "in_planning",
      desktop: { left: "47%", top: "54%" },
      mobile: { left: "56%", top: "50%" },
    },
    {
      id: "newport-beach",
      status: "newly_opened",
      desktop: { left: "48%", top: "58%" },
      mobile: { left: "58%", top: "52%" },
    },
    {
      id: "laguna-beach",
      status: "opening_soon",
      desktop: { left: "52%", top: "60%" },
      mobile: { left: "63%", top: "54%" },
    },
    {
      id: "mission-viejo",
      status: "in_planning",
      desktop: { left: "55%", top: "58%" },
      mobile: { left: "67%", top: "53%" },
    },
    {
      id: "corona",
      status: "opening_soon",
      desktop: { left: "58%", top: "45%" },
      mobile: { left: "70%", top: "43%" },
    },
    {
      id: "riverside",
      status: "newly_opened",
      desktop: { left: "65%", top: "45%" },
      mobile: { left: "78%", top: "43%" },
    },
    {
      id: "ontario",
      status: "in_planning",
      desktop: { left: "58%", top: "36%" },
      mobile: { left: "70%", top: "35%" },
    },
    {
      id: "rancho-cucamonga",
      status: "opening_soon",
      desktop: { left: "60%", top: "32%" },
      mobile: { left: "72%", top: "32%" },
    },
    {
      id: "san-bernardino",
      status: "newly_opened",
      desktop: { left: "69%", top: "36%" },
      mobile: { left: "82%", top: "35%" },
    },
    {
      id: "redlands",
      status: "opening_soon",
      desktop: { left: "72%", top: "40%" },
      mobile: { left: "85%", top: "38%" },
    },
    {
      id: "temecula",
      status: "in_planning",
      desktop: { left: "64%", top: "60%" },
      mobile: { left: "77%", top: "55%" },
    },
    {
      id: "oceanside",
      status: "opening_soon",
      desktop: { left: "58%", top: "68%" },
      mobile: { left: "69%", top: "61%" },
    },
    {
      id: "carlsbad",
      status: "newly_opened",
      desktop: { left: "59%", top: "72%" },
      mobile: { left: "70%", top: "65%" },
    },
    {
      id: "escondido",
      status: "opening_soon",
      desktop: { left: "65%", top: "72%" },
      mobile: { left: "78%", top: "65%" },
    },
    {
      id: "encinitas",
      status: "in_planning",
      desktop: { left: "60%", top: "76%" },
      mobile: { left: "71%", top: "69%" },
    },
    {
      id: "la-jolla",
      status: "newly_opened",
      desktop: { left: "61%", top: "82%" },
      mobile: { left: "72%", top: "74%" },
    },
    {
      id: "north-park",
      status: "opening_soon",
      desktop: { left: "66%", top: "84%" },
      mobile: { left: "79%", top: "76%" },
    },
    {
      id: "downtown-san-diego",
      status: "newly_opened",
      desktop: { left: "65%", top: "89%" },
      mobile: { left: "77%", top: "81%" },
    },
    {
      id: "chula-vista",
      status: "in_planning",
      desktop: { left: "67%", top: "94%" },
      mobile: { left: "80%", top: "85%" },
    },
    {
      id: "victorville",
      status: "opening_soon",
      desktop: { left: "73%", top: "19%" },
      mobile: { left: "86%", top: "23%" },
    },
    {
      id: "palm-springs",
      status: "in_planning",
      desktop: { left: "85%", top: "52%" },
      mobile: { left: "90%", top: "49%" },
    },
    {
      id: "san-clemente",
      status: "newly_opened",
      desktop: { left: "55%", top: "64%" },
      mobile: { left: "66%", top: "58%" },
    },
  ],
  roads: [
    { id: "coast", path: "M8 0 C12 18 18 24 16 42 C15 58 28 68 32 100", prominence: "primary" },
    { id: "i5", path: "M34 0 C38 18 44 32 48 48 C51 64 57 80 61 100", prominence: "primary" },
    { id: "i15", path: "M72 0 C67 22 70 44 74 61 C78 78 80 89 82 100", prominence: "primary" },
    { id: "i10", path: "M0 35 C22 33 48 36 100 41", prominence: "primary" },
    { id: "sr91", path: "M22 48 C40 44 59 46 84 50", prominence: "secondary" },
    { id: "sr60", path: "M35 28 C54 25 73 29 96 32", prominence: "secondary" },
    { id: "i8", path: "M42 88 C58 83 76 85 100 89", prominence: "secondary" },
    { id: "i405", path: "M23 12 C27 31 31 49 40 70", prominence: "secondary" },
    { id: "sr55", path: "M47 37 C45 51 46 63 50 76", prominence: "secondary" },
    { id: "sr78", path: "M39 75 C54 73 66 75 78 78", prominence: "secondary" },
  ],
} satisfies HeroCoverageScene;

const MARKER_COLORS: Record<CoverageMarkerStatus, string> = {
  newly_opened: "#16a34a",
  opening_soon: "#d97706",
  in_planning: "#2563eb",
};

function CoverageMarkers({
  viewport,
}: {
  viewport: "desktop" | "mobile";
}) {
  return (
    <div className="absolute inset-0">
      {HERO_COVERAGE_SCENE.markers.map((marker) => {
        const position = marker[viewport];
        const color = MARKER_COLORS[marker.status];

        return (
          <span
            className="absolute -translate-x-1/2 -translate-y-1/2"
            key={marker.id}
            style={{ left: position.left, top: position.top }}
          >
            {marker.emphasized ? (
              <span
                className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white/20 shadow-[0_8px_22px_rgba(15,23,42,0.24)]"
                style={{ borderColor: color }}
              />
            ) : null}
            <span
              className={`relative block rounded-full border-2 border-[#fffdf8] shadow-[0_5px_12px_rgba(15,23,42,0.3)] ${
                marker.emphasized ? "h-4 w-4" : "h-3 w-3"
              }`}
              style={{ backgroundColor: color }}
            />
          </span>
        );
      })}
    </div>
  );
}

function CoverageMap() {
  return (
    <div className="absolute inset-0 bg-[linear-gradient(135deg,#eef3ed,#fbf7f0)]">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.13)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.13)_1px,transparent_1px)] bg-[size:76px_76px] sm:bg-[size:82px_82px]" />
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        {HERO_COVERAGE_SCENE.roads.map((road) => (
          <path
            d={road.path}
            fill="none"
            key={road.id}
            stroke={road.prominence === "primary" ? "#c4d0c4" : "#d4ddd2"}
            strokeLinecap="round"
            strokeWidth={road.prominence === "primary" ? 1.15 : 0.72}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="absolute left-[24%] top-[30%] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#718077]/70 sm:text-xs">
        Los Angeles
      </div>
      <div className="absolute left-[45%] top-[50%] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#718077]/70 sm:text-xs">
        Orange County
      </div>
      <div className="absolute bottom-[12%] left-[58%] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#718077]/70 sm:text-xs">
        San Diego
      </div>
    </div>
  );
}

export function HeroCoverageBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none"
    >
      <CoverageMap />
      <div className="sm:hidden">
        <CoverageMarkers viewport="mobile" />
      </div>
      <div className="hidden sm:block">
        <CoverageMarkers viewport="desktop" />
      </div>
    </div>
  );
}
