const STATIC_MAP_BASE_URL =
  "https://api.mapbox.com/styles/v1/mapbox/streets-v11/static";

export function HeroMapPoster() {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  if (!token) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 select-none"
      >
        <div className="absolute inset-0 bg-[linear-gradient(135deg,#eef3ed,#fbf7f0)]">
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(120,134,124,0.13)_1px,transparent_1px),linear-gradient(180deg,rgba(120,134,124,0.13)_1px,transparent_1px)] bg-[size:76px_76px] sm:bg-[size:82px_82px]" />
        </div>
      </div>
    );
  }

  const encodedToken = encodeURIComponent(token);
  const desktopPosterUrl = `${STATIC_MAP_BASE_URL}/-118.4099,34.0224,9.1,0,55/960x540?access_token=${encodedToken}`;
  const mobilePosterUrl = `${STATIC_MAP_BASE_URL}/-118.4099,34.0224,8.8,0,55/480x800?access_token=${encodedToken}`;

  return (
    <picture
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 block select-none"
    >
      <source media="(max-width: 639px)" srcSet={mobilePosterUrl} />
      <img
        alt=""
        className="block h-full w-full object-cover"
        decoding="async"
        draggable={false}
        fetchPriority="high"
        loading="eager"
        src={desktopPosterUrl}
      />
    </picture>
  );
}
