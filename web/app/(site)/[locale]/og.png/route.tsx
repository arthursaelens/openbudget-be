import { isLocale, LOCALES } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { ogCard } from "@/lib/og";

// Static 1200x630 Open Graph card per locale at a stable URL: /{locale}/og.png
export const dynamic = "force-static";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

const SUB = {
  nl: "Bronnen: Eurostat · Federaal Planbureau · Rekenhof",
  fr: "Sources : Eurostat · Bureau fédéral du Plan · Cour des comptes",
  de: "Quellen: Eurostat · Föderales Planbüro · Rechnungshof",
  en: "Sources: Eurostat · Federal Planning Bureau · Court of Audit",
} as const;

export async function GET(_req: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) return new Response("Not found", { status: 404 });
  return ogCard(serverT(locale)("seo.home_title"), SUB[locale]);
}
