/** schema.org JSON-LD builders. No ClaimReview: the site makes no verdicts. */
import type { Locale } from "./data";
import { GITHUB_RAW_DATA, GITHUB_URL, absoluteUrl, localeUrl, siteUrl } from "./seo";

const EUROSTAT = { "@type": "Organization", name: "Eurostat", url: "https://ec.europa.eu/eurostat" };
const EUROSTAT_LICENCE = "https://eur-lex.europa.eu/eli/dec/2011/833/oj";

/** Other names people may search for; helps search engines and AI tools tell this site apart
 * from similarly named projects (e.g. OpenBudgets.brussels). */
const ALTERNATE_NAMES = ["openbudget-be", "OpenBudget België", "OpenBudget Belgique", "OpenBudget Belgien"];

export function organization() {
  return {
    "@type": "Organization",
    "@id": `${absoluteUrl()}#organization`,
    name: "openbudget.be",
    alternateName: ALTERNATE_NAMES,
    url: absoluteUrl(),
    logo: `${siteUrl()}/icon.svg`,
    sameAs: [GITHUB_URL],
  };
}

export function homeJsonLd(locale: Locale, description: string) {
  const org = organization();
  return {
    "@context": "https://schema.org",
    "@graph": [
      org,
      {
        "@type": "WebSite",
        "@id": `${absoluteUrl()}#website`,
        name: "openbudget.be",
        alternateName: ALTERNATE_NAMES,
        url: absoluteUrl(),
        inLanguage: ["nl", "fr", "de", "en"],
        description,
        license: "https://opensource.org/license/mit",
        publisher: { "@id": org["@id"] },
      },
      {
        "@type": "WebPage",
        "@id": `${localeUrl(locale)}#webpage`,
        url: localeUrl(locale),
        inLanguage: locale,
        isPartOf: { "@id": `${absoluteUrl()}#website` },
      },
    ],
  };
}

export interface DatasetInput {
  locale: Locale;
  path: string;
  name: string;
  description: string;
  /** e.g. "2005/2024" */
  temporalCoverage?: string;
  /** Files below data/generated in the repository, e.g. "expenditure/BE.json". */
  files: string[];
  dateModified?: string;
  keywords?: string[];
}

/** Dataset markup for Google Dataset Search. */
export function datasetJsonLd(d: DatasetInput) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: d.name,
    description: d.description,
    url: localeUrl(d.locale, d.path),
    inLanguage: d.locale,
    creator: EUROSTAT,
    publisher: { "@type": "Organization", name: "openbudget.be", url: absoluteUrl() },
    license: EUROSTAT_LICENCE,
    isAccessibleForFree: true,
    spatialCoverage: { "@type": "Place", name: "Belgium" },
    ...(d.temporalCoverage ? { temporalCoverage: d.temporalCoverage } : {}),
    ...(d.dateModified ? { dateModified: d.dateModified } : {}),
    ...(d.keywords ? { keywords: d.keywords } : {}),
    isBasedOn: "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table",
    distribution: d.files.map((f) => ({
      "@type": "DataDownload",
      encodingFormat: "application/json",
      contentUrl: `${GITHUB_RAW_DATA}/${f}`,
    })),
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}
