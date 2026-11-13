import { ImageResponse } from "next/og";
import { getIndustry, INDUSTRIES } from "@/lib/industries";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "OpeningSignal industry page";

export function generateStaticParams() {
  return INDUSTRIES.map((industry) => ({ slug: industry.slug }));
}

export default function OpenGraphImage({ params }: { params: { slug: string } }) {
  const industry = getIndustry(params.slug);
  const title = industry?.h1 ?? "New restaurant leads for sales teams";
  const timing = industry ? `${industry.window.label}: ${industry.window.timing}` : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "#f6f1e9",
          color: "#17211c",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700 }}>OpeningSignal</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 28, color: "#065f46", marginBottom: 20 }}>{timing}</div>
          <div style={{ display: "flex", fontSize: 66, fontWeight: 700, lineHeight: 1.08, maxWidth: 1000 }}>{title}</div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: "#4e584f" }}>
          Pre-opening restaurant leads from permits, filings and liquor licenses
        </div>
      </div>
    ),
    size,
  );
}
