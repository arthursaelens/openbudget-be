/**
 * SEO helpers: absolute URLs, canonical/hreflang alternates, OpenGraph/Twitter metadata.
 * Pure functions (no data loading); safe to import from pages, layouts and sitemap/robots.
 */
import type { Metadata } from "next";
import type { Locale } from "./data";
import { DEFAULT_LOCALE, LOCALES } from "./format";
import { serverT } from "./i18n";

export const GITHUB_URL = "https://github.com/arthursaelens/openbudget-be";
export const GITHUB_RAW_DATA = "https://raw.githubusercontent.com/arthursaelens/openbudget-be/main/data/generated";

export const OG_LOCALE: Record<Locale, string> = { nl: "nl_BE", fr: "fr_BE", de: "de_BE", en: "en_GB" };
export const MAX_TITLE = 60;
export const MAX_DESCRIPTION = 160;

const DEV_FALLBACK = "http://localhost:3000";

/** Public production domain. NEXT_PUBLIC_SITE_URL overrides it (e.g. for a staging domain). */
export const PRODUCTION_URL = "https://openbudget.be";

/** Site origin without trailing slash and without base path. */
export function siteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  // `next build` sets NODE_ENV=production; `next dev` and vitest do not.
  return process.env.NODE_ENV === "production" ? PRODUCTION_URL : DEV_FALLBACK;
}

/** Normalised BASE_PATH ("" or "/prefix"). */
export function basePath(): string {
  const b = (process.env.BASE_PATH ?? process.env.NEXT_PUBLIC_BASE_PATH ?? "").trim().replace(/\/+$/, "");
  return b && !b.startsWith("/") ? `/${b}` : b;
}

/** Site URL including the base path, no trailing slash. */
export function siteUrl(): string {
  return `${siteOrigin()}${basePath()}`;
}

/** Absolute URL for a path below the site root. Pages get a trailing slash (trailingSlash: true). */
export function absoluteUrl(path = ""): string {
  const p = path.replace(/^\/+/, "");
  if (!p) return `${siteUrl()}/`;
  const last = p.split("/").pop() ?? "";
  return `${siteUrl()}/${p}${p.endsWith("/") || last.includes(".") ? "" : "/"}`;
}

/** Absolute URL of a localised page; `path` is the part after /{locale}/ ("" = locale home). */
export function localeUrl(locale: Locale, path = ""): string {
  return absoluteUrl(`${locale}/${path.replace(/^\/+/, "")}`);
}

/** hreflang map for a page that exists in every locale, plus x-default -> the default (Dutch) version (#94). */
export function languageAlternates(path = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const l of LOCALES) out[l] = localeUrl(l, path);
  out["x-default"] = localeUrl(DEFAULT_LOCALE, path);
  return out;
}

/** Truncate at a word boundary so the result is at most `max` characters. */
export function truncate(text: string, max: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  const base = (sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[\s,;:(–-]+$/, "");
  return `${base}…`;
}

/** Title with the brand suffix ("%s – openbudget.be") if it still fits in MAX_TITLE, else without it. */
export function fitTitle(title: string, locale: Locale): Metadata["title"] {
  const name = serverT(locale)("site.name");
  const t = truncate(title, MAX_TITLE);
  return `${t} – ${name}`.length <= MAX_TITLE ? t : { absolute: t };
}

export interface PageMetadataInput {
  locale: Locale;
  /** Path after /{locale}/, e.g. "", "budget/", "budget/GF07/". */
  path: string;
  title: string;
  description: string;
  /** Do not append the brand suffix. */
  noSuffix?: boolean;
}

export function pageMetadata({ locale, path, title, description, noSuffix }: PageMetadataInput): Metadata {
  const t = serverT(locale);
  const url = localeUrl(locale, path);
  const image = localeUrl(locale, "og.png");
  const desc = truncate(description, MAX_DESCRIPTION);
  const fitted = fitTitle(title, locale);
  const ogTitle = typeof fitted === "string" ? fitted : (fitted as { absolute: string }).absolute;
  return {
    title: noSuffix ? { absolute: truncate(title, MAX_TITLE) } : fitted,
    description: desc,
    alternates: { canonical: url, languages: languageAlternates(path) },
    // Static card per locale: app/(site)/[locale]/og.png/route.tsx
    openGraph: {
      type: "website",
      siteName: t("site.name"),
      title: ogTitle,
      description: desc,
      url,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images: [{ url: image, width: 1200, height: 630, alt: t("site.name") }],
    },
    twitter: { card: "summary_large_image", title: ogTitle, description: desc, images: [image] },
  };
}

/**
 * Metadata for the root `/`. Amplify 301-redirects `/` to `/nl/`; this page is only the static
 * fallback (instant meta refresh), so it is canonical to `/nl/` (#19, #94).
 */
export function rootMetadata(title: string, description: string): Metadata {
  const url = localeUrl(DEFAULT_LOCALE);
  return {
    metadataBase: new URL(siteOrigin()),
    title: { absolute: title },
    description,
    alternates: { canonical: url, languages: languageAlternates("") },
    openGraph: {
      type: "website",
      siteName: "openbudget.be",
      title,
      description,
      url,
      locale: OG_LOCALE[DEFAULT_LOCALE],
      alternateLocale: LOCALES.filter((l) => l !== DEFAULT_LOCALE).map((l) => OG_LOCALE[l]),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
