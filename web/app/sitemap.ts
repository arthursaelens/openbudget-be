import type { MetadataRoute } from "next";
import { getActorIds, getCofogCodes, getMeta, getProposalsData } from "@/lib/data";
import { LOCALES } from "@/lib/format";
import { actorPagesPublished, proposalVisible, reviewMode } from "@/lib/review";
import { absoluteUrl, languageAlternates, localeUrl } from "@/lib/seo";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const generated = new Date(getMeta().generated_at);
  const pd = getProposalsData();
  const entries: MetadataRoute.Sitemap = [
    { url: absoluteUrl(), lastModified: generated, alternates: { languages: languageAlternates("") } },
  ];
  const add = (path: string, lastModified: Date, priority: number) => {
    for (const l of LOCALES) {
      entries.push({ url: localeUrl(l, path), lastModified, priority, alternates: { languages: languageAlternates(path) } });
    }
  };
  const safe = (iso: string | undefined) => {
    const d = iso ? new Date(iso) : generated;
    return Number.isNaN(d.getTime()) ? generated : d;
  };

  add("", generated, 1);
  add("budget/", generated, 0.9);
  add("proposals/", generated, 0.9);
  if (reviewMode()) add("unverified/", generated, 0.4);
  add("methodology/", generated, 0.5);
  for (const code of getCofogCodes()) add(`budget/${code}/`, generated, 0.7);
  for (const code of ["TOTAL", ...getCofogCodes()]) add(`budget/${code}/history/`, generated, 0.5);
  for (const p of pd.proposals.filter(proposalVisible)) add(`proposals/${p.id}/`, safe(p.last_reviewed ?? p.date), 0.6);
  if (actorPagesPublished()) for (const id of getActorIds()) add(`actors/${id}/`, generated, 0.5);
  return entries;
}
