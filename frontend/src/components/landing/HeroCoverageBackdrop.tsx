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

type StaticMapImage = {
  center: readonly [longitude: number, latitude: number];
  height: number;
  width: number;
  zoom: number;
};

type HeroCoverageScene = {
  desktop: StaticMapImage;
  mobile: StaticMapImage;
  markers: readonly CoverageMarker[];
  styleId: "streets-v11";
};

const HERO_COVERAGE_SCENE = {
  desktop: {
    center: [-117.72, 33.62],
    height: 720,
    width: 1280,
    zoom: 7.35,
  },
  mobile: {
    center: [-117.75, 33.58],
    height: 1200,
    width: 720,
    zoom: 7.35,
  },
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
  styleId: "streets-v11",
} satisfies HeroCoverageScene;

const MARKER_COLORS: Record<CoverageMarkerStatus, string> = {
  newly_opened: "#16a34a",
  opening_soon: "#d97706",
  in_planning: "#2563eb",
};

function buildStaticImageUrl(image: StaticMapImage, token: string) {
  const [longitude, latitude] = image.center;
  const camera = `${longitude},${latitude},${image.zoom},0,0`;

  return `https://api.mapbox.com/styles/v1/mapbox/${HERO_COVERAGE_SCENE.styleId}/static/${camera}/${image.width}x${image.height}?access_token=${encodeURIComponent(token)}`;
}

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

function CoverageFallback() {
  return (
    <div className="absolute inset-0 bg-[linear-gradient(135deg,#eef3ed,#fbf7f0)]">
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.13)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.13)_1px,transparent_1px)] bg-[size:76px_76px] sm:bg-[size:82px_82px]" />
    </div>
  );
}

export function HeroCoverageBackdrop() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  if (!token) {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <CoverageFallback />
      </div>
    );
  }

  const desktopUrl = buildStaticImageUrl(HERO_COVERAGE_SCENE.desktop, token);
  const mobileUrl = buildStaticImageUrl(HERO_COVERAGE_SCENE.mobile, token);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none"
    >
      <picture className="block h-full w-full">
        <source media="(max-width: 639px)" srcSet={mobileUrl} />
        <img
          alt=""
          className="block h-full w-full object-cover"
          decoding="async"
          draggable="false"
          fetchPriority="high"
          height={HERO_COVERAGE_SCENE.desktop.height}
          loading="eager"
          src={desktopUrl}
          width={HERO_COVERAGE_SCENE.desktop.width}
        />
      </picture>
      <div className="sm:hidden">
        <CoverageMarkers viewport="mobile" />
      </div>
      <div className="hidden sm:block">
        <CoverageMarkers viewport="desktop" />
      </div>
    </div>
  );
}
