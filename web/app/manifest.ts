import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "openbudget-be",
    short_name: "openbudget",
    description: "Belgian public finances and political proposals, with sources.",
    start_url: `${base}/`,
    display: "browser",
    background_color: "#f6f6f3",
    theme_color: "#1d4e89",
    icons: [
      { src: `${base}/icon.svg`, sizes: "any", type: "image/svg+xml" },
      { src: `${base}/apple-icon.png`, sizes: "180x180", type: "image/png" },
    ],
  };
}
