import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Simulator, type SimActor, type SimProposal } from "@/components/simulator/Simulator";
import { Callout } from "@/components/ui";
import { getExpenditure, getLabels, getProposalsData, getSimulator } from "@/lib/data";
import { isLocale, pick } from "@/lib/format";
import { serverT } from "@/lib/i18n";
import { actorName } from "@/lib/proposals";
import { pageMetadata } from "@/lib/seo";
import type { DomainContext } from "@/lib/simulator/types";

const PEERS = ["NL", "DK", "AT", "DE", "SE"];
/** Revenue categories offered for own assumptions (Eurostat ESA codes). */
const REVENUE_KEYS = ["D51A", "D51B", "D211", "D214A", "D61", "D91"];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = serverT(locale);
  return pageMetadata({ locale, path: "simulator/", title: t("seo.simulator_title"), description: t("seo.simulator_desc") });
}

/** COFOG L1 base level for BE and the peer range, in the latest year all of them have. */
function domainContext(): { domains: Record<string, DomainContext>; year: string | null } {
  const be = getExpenditure("BE");
  if (!be) return { domains: {}, year: null };
  const peers = PEERS.map((g) => getExpenditure(g)).filter((x) => x != null);
  const l1 = be.nodes.filter((n) => n.level === 1).map((n) => n.code);
  const years = Object.keys(be.values.S13?.GF01 ?? {}).sort().reverse();
  const year = years.find((y) => peers.every((p) => p.values.S13?.GF01?.[y]?.pc_gdp != null)) ?? null;
  const domains: Record<string, DomainContext> = {};
  if (!year) return { domains, year };
  for (const code of l1) {
    const base = be.values.S13?.[code]?.[year]?.pc_gdp;
    const vals = peers.map((p) => p.values.S13?.[code]?.[year]?.pc_gdp).filter((v): v is number => v != null);
    if (base == null || vals.length === 0) continue;
    domains[code] = { base_pc_gdp: base, peer_min: Math.min(...vals), peer_max: Math.max(...vals), year };
  }
  return { domains, year };
}

export default async function SimulatorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = serverT(locale);
  const sim = getSimulator();
  if (!sim) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">{t("sim.title")}</h1>
        <Callout>{t("sim.no_data")}</Callout>
      </div>
    );
  }
  const pd = getProposalsData();
  const labels = getLabels();
  const { domains, year: domainYear } = domainContext();
  const usedActors = new Set(pd.proposals.flatMap((p) => p.proposers.map((x) => x.actor).concat(p.estimates.map((e) => e.estimator))));
  const actors: SimActor[] = pd.actors
    .filter((a) => usedActors.has(a.id))
    .map((a) => ({ id: a.id, type: a.type, name: actorName(a, a.id, locale, true), color: a.color }));
  // Keep the client payload small: only what the simulator shows or computes with.
  const proposals: SimProposal[] = pd.proposals.map((p) => ({
    id: p.id,
    title: pick(p.title, locale),
    proposers: p.proposers,
    government_level: p.government_level,
    type: p.type,
    status: p.status,
    cofog: p.cofog,
    revenue_codes: p.revenue_codes,
    direction: p.direction,
    estimates: p.estimates.map((e) => ({
      estimator: e.estimator,
      independent: e.independent,
      amount_mio_eur: e.amount_mio_eur,
      horizon_year: e.horizon_year,
      basis: e.basis,
      note: pick(e.note, locale) || undefined,
    })),
  }));
  const cofogLabels = Object.fromEntries(Object.keys(domains).map((c) => [c, pick(labels.cofog[c], locale)]));
  const revenueLabels = Object.fromEntries(REVENUE_KEYS.map((c) => [c, pick(labels.revenue[c], locale) || c]));

  return (
    <Simulator
      data={sim}
      proposals={proposals}
      actors={actors}
      domains={domains}
      domainYear={domainYear}
      cofogLabels={cofogLabels}
      revenueLabels={revenueLabels}
    />
  );
}
