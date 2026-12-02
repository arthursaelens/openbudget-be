import type { Locale } from "./data";

export const LOCALES: Locale[] = ["nl", "fr", "de", "en"];
export const DEFAULT_LOCALE: Locale = "nl";
export const INTL_LOCALE: Record<Locale, string> = { nl: "nl-BE", fr: "fr-BE", de: "de-BE", en: "en-GB" };

export function isLocale(x: string): x is Locale {
  return (LOCALES as string[]).includes(x);
}

export function formatNumber(v: number | null | undefined, locale: Locale, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(v);
}

/** Percentage given as a plain number (8.0 -> "8,0 %"). */
export function formatPct(v: number | null | undefined, locale: Locale, digits = 1): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  const n = formatNumber(v, locale, digits);
  return locale === "en" ? `${n}%` : `${n} %`;
}

const BN: Record<Locale, (n: string) => string> = {
  nl: (n) => `${n} mld. €`,
  fr: (n) => `${n} Md €`,
  de: (n) => `${n} Mrd. €`,
  en: (n) => `€${n} bn`,
};
const MIO: Record<Locale, (n: string) => string> = {
  nl: (n) => `${n} mln. €`,
  fr: (n) => `${n} M €`,
  de: (n) => `${n} Mio. €`,
  en: (n) => `€${n} m`,
};

/** Millions of euro -> billions, 1 decimal by default. */
export function formatEurBn(mio: number | null | undefined, locale: Locale, digits = 1): string {
  if (mio === null || mio === undefined || Number.isNaN(mio)) return "–";
  return BN[locale](formatNumber(mio / 1000, locale, digits));
}
export function formatEurMio(mio: number | null | undefined, locale: Locale): string {
  if (mio === null || mio === undefined || Number.isNaN(mio)) return "–";
  return MIO[locale](formatNumber(mio, locale, 0));
}
/** Billions when |amount| >= 1 bn, otherwise millions. Always signed with an explicit +/−. */
export function formatSignedAmount(mio: number | null | undefined, locale: Locale): string {
  if (mio === null || mio === undefined || Number.isNaN(mio)) return "–";
  const sign = mio > 0 ? "+" : mio < 0 ? "−" : "";
  const abs = Math.abs(mio);
  return sign + (abs >= 1000 ? formatEurBn(abs, locale) : formatEurMio(abs, locale));
}

export function formatDate(iso: string | undefined | null, locale: Locale): string {
  if (!iso) return "–";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { dateStyle: "long", timeZone: "UTC" }).format(d);
}

/** Pick a localised string, falling back to other languages. */
export function pick(text: string | Partial<Record<Locale, string>> | null | undefined, locale: Locale): string {
  if (!text) return "";
  if (typeof text === "string") return text;
  // German falls back to French first (the German-speaking community lies within Wallonia).
  if (locale === "de") return text.de ?? text.fr ?? text.en ?? text.nl ?? "";
  return text[locale] ?? text.en ?? text.nl ?? text.fr ?? "";
}
