import type { NextConfig } from "next";

const basePath = process.env.BASE_PATH ?? "";

// Review mode (see lib/review.ts): the /unverified, /proposals/[id] and /actors/[id] pages are named page.review.tsx and only becomes
// a route when this extension is enabled, so production builds don't contain it at all.
const reviewMode = process.env.NEXT_PUBLIC_REVIEW_MODE === "1" || process.env.NODE_ENV !== "production";
console.log(`[openbudget] review mode: ${reviewMode ? "ON" : "off"} (NEXT_PUBLIC_REVIEW_MODE=${JSON.stringify(process.env.NEXT_PUBLIC_REVIEW_MODE ?? null)}, NODE_ENV=${process.env.NODE_ENV})`);

const config: NextConfig = {
  pageExtensions: ["tsx", "ts", ...(reviewMode ? ["review.tsx"] : [])],
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Two root layouts (route groups), so the 404 page is app/global-not-found.tsx.
  experimental: { globalNotFound: true },
};

export default config;
