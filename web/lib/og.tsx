import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

/** Neutral 1200x630 card: site name + tagline, colours from globals.css. */
export function ogCard(tagline: string, sub: string) {
  const bar = (h: number, color: string) => <div style={{ width: 56, height: h, background: color, borderRadius: 8, display: "flex" }} />;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f6f6f3", padding: 72, color: "#171c26" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: 120 }}>
          {bar(60, "#1d4e89")}
          {bar(96, "#1d4e89")}
          {bar(120, "#b9c4d3")}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 92, fontWeight: 700, color: "#1d4e89", display: "flex" }}>openbudget-be</div>
          <div style={{ fontSize: 40, marginTop: 20, lineHeight: 1.3, display: "flex", maxWidth: 1000 }}>{tagline}</div>
        </div>
        <div style={{ fontSize: 28, color: "#475160", display: "flex" }}>{sub}</div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
