import Link from "next/link";
import { ActorBadge } from "@/components/ui";
import { getFederalBudget, getFederalHistory, getFederalYears, getGovernments, getProposalsData, type Locale } from "@/lib/data";
import { historyVersions, histVersionSlug } from "@/lib/federalHistory";
import { pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";

/** Links to the budget versions of the older years (2017-2022), grouped by the government in office mid-year. */
export function FederalEarlier({ locale }: { locale: Locale }) {
  const hist = getFederalHistory();
  const versions = historyVersions(hist, getFederalYears()).filter((v) => getFederalBudget(v.year));
  if (!versions.length) return null;
  const t = serverT(locale);
  const { governments } = getGovernments();
  const actors = getProposalsData().actors;
  const years = [...new Set(versions.map((v) => v.year))].sort();
  const range = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0]);
  const groups = governments
    .map((g) => ({ g, vs: versions.filter((v) => g.start <= `${v.year}-07-01` && `${v.year}-07-01` <= g.end) }))
    .filter((x) => x.vs.length)
    .sort((a, b) => b.g.start.localeCompare(a.g.start));
  return (
    <section aria-labelledby="fed-earlier-h" className="space-y-3">
      <h2 id="fed-earlier-h" className="text-lg font-semibold">{t("federal.earlier_title", { range })}</h2>
      <p className="max-w-3xl text-sm text-muted">{t("federal.earlier_intro")}</p>
      <ul className="divide-y divide-line rounded border border-line bg-surface">
        {groups.map(({ g, vs }) => (
          <li key={g.id} className="space-y-2 px-3 py-3 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{pick(g.name, locale)}</span>
              {g.parties.map((id) => {
                const a = actors.find((x) => x.id === id);
                return <ActorBadge key={id} name={pick(a?.short ?? a?.name ?? id, locale)} color={a?.color} href={`/${locale}/actors/${id}/`} />;
              })}
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              {[...vs].reverse().map((v) => (
                <Link key={`${v.year}-${v.kind}`} href={`/${locale}/federal/versions/${histVersionSlug(v.year, v.kind)}/`}>
                  {t("federal.version_name", { year: v.year, kind: t(`federal.kind_${v.kind}`) })}
                </Link>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
