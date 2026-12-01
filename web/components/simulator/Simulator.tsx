"use client";
/**
 * Budget simulator (issue #50): the visitor's counter-proposal to the federal government,
 * 2025–2029. All maths lives in lib/simulator (pure, tested); this file only renders.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "@/components/I18nProvider";
import { ActorBadge, Badge, Callout, DataTable, Segmented } from "@/components/ui";
import { formatEurBn, formatNumber, formatPct, formatSignedAmount, pick } from "@/lib/format";
import {
  checkRules,
  decodePlan,
  defaultEstimateIndex,
  EMPTY_PLAN,
  encodePlan,
  isEmptyPlan,
  partyOverlap,
  project,
  type DomainContext,
  type Flag,
  type Plan,
  type ProposalLike,
  type RuleLevel,
  type SimulatorData,
} from "@/lib/simulator";

const SimChart = dynamic(() => import("./SimChart"), { ssr: false, loading: () => <div className="h-72" /> });

export interface SimProposal extends ProposalLike {
  title: string;
  government_level: string;
  type: string;
  status: string;
  revenue_codes: string[];
  estimates: (ProposalLike["estimates"][number] & { note?: string })[];
}
export interface SimActor {
  id: string;
  type: string;
  name: string;
  color?: string;
}

interface Props {
  data: SimulatorData;
  proposals: SimProposal[];
  actors: SimActor[];
  domains: Record<string, DomainContext>;
  domainYear: string | null;
  cofogLabels: Record<string, string>;
  revenueLabels: Record<string, string>;
}

const LEVELS: RuleLevel[] = ["eu-law", "eu-exception", "political-commitment", "realism"];
const STEP_MIO = 500;

export function Simulator({ data, proposals, actors, domains, domainYear, cofogLabels, revenueLabels }: Props) {
  const { t, locale } = useI18n();
  const [plan, setPlan] = useState<Plan>(EMPTY_PLAN);
  const [loaded, setLoaded] = useState(false);

  // Plan state lives in the URL so a plan can be shared as a link.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlan(decodePlan(window.location.search));
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    const q = isEmptyPlan(plan) && plan.phaseIn === "linear" ? "" : `?${encodePlan(plan)}`;
    window.history.replaceState(null, "", `${window.location.pathname}${q}`);
  }, [plan, loaded]);

  const projection = useMemo(() => project(data, proposals, plan), [data, proposals, plan]);
  const flags = useMemo(() => checkRules({ data, projection, plan, domains }), [data, projection, plan, domains]);
  const actorMap = useMemo(() => new Map(actors.map((a) => [a.id, a])), [actors]);
  const sourceMap = useMemo(() => new Map(data.sources.map((s) => [s.id, s])), [data.sources]);
  const inBaseline = useMemo(() => new Set(data.baseline.includes_proposals), [data.baseline.includes_proposals]);

  const last = projection.years[projection.years.length - 1];
  const years = projection.years.map((y) => y.year);
  const changed = !isEmptyPlan(plan);

  const update = (f: (p: Plan) => Plan) => setPlan((p) => f(p));
  const toggleScrap = (id: string) =>
    update((p) => ({ ...p, scrap: p.scrap.includes(id) ? p.scrap.filter((x) => x !== id) : [...p.scrap, id] }));
  const toggleAdd = (id: string, idx: number) =>
    update((p) => {
      const add = { ...p.add };
      if (id in add) delete add[id];
      else add[id] = idx;
      return { ...p, add };
    });
  const setEstimate = (id: string, idx: number) => update((p) => ({ ...p, add: { ...p.add, [id]: idx } }));
  const setAssumption = (key: string, mio: number) =>
    update((p) => {
      const assumptions = { ...p.assumptions };
      if (mio === 0) delete assumptions[key];
      else assumptions[key] = mio;
      return { ...p, assumptions };
    });

  const breaches = (lvl: RuleLevel) => flags.filter((f) => f.rule.level === lvl && f.status === "breach").length;

  if (!last) return null;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{t("sim.title")}</h1>
        <p className="max-w-3xl text-muted">{t("sim.intro", { from: data.first_policy_year, to: data.end_year })}</p>
        <p className="text-sm">
          <span className="font-semibold">{t("sim.baseline_label")}:</span> {pick(data.baseline.label, locale)} ·{" "}
          {pick(data.baseline.scope, locale)}
          {data.fixture && <Badge tone="warn">{t("sim.fixture")}</Badge>}
        </p>
      </header>

      {/* Headline numbers */}
      <section aria-labelledby="sim-summary" className="grid gap-3 sm:grid-cols-3">
        <h2 id="sim-summary" className="sr-only">
          {t("sim.summary")}
        </h2>
        <Stat
          label={t("sim.balance_in", { year: last.year })}
          value={formatPct(last.balance_pc, locale)}
          sub={t("sim.vs_baseline", { value: formatPct(last.base_balance_pc, locale) })}
          delta={last.balance_pc - last.base_balance_pc}
        />
        <Stat
          label={t("sim.debt_in", { year: last.year })}
          value={formatPct(last.debt_pc, locale)}
          sub={t("sim.vs_baseline", { value: formatPct(last.base_debt_pc, locale) })}
          delta={-(last.debt_pc - last.base_debt_pc)}
        />
        <div className="rounded border border-line bg-surface p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t("sim.rules_summary")}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {(["eu-law", "political-commitment", "realism"] as RuleLevel[]).map((l) => (
              <li key={l} className="flex justify-between gap-2">
                <span>{t(`sim.level.${l}`)}</span>
                <span className="tnum font-semibold">{t("sim.n_not_met", { n: breaches(l) })}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* ------------------------------------------------ controls */}
        <div className="space-y-8">
          <section aria-labelledby="sim-gov" className="space-y-3">
            <h2 id="sim-gov" className="text-lg font-semibold">
              {t("sim.gov_title")}
            </h2>
            <p className="text-sm text-muted">{t("sim.gov_intro")}</p>
            <ul className="space-y-2">
              {proposals
                .filter((p) => inBaseline.has(p.id))
                .map((p) => (
                  <MeasureRow
                    key={p.id}
                    p={p}
                    actorMap={actorMap}
                    active={!plan.scrap.includes(p.id)}
                    estimateIndex={defaultEstimateIndex(p)}
                    onToggle={() => toggleScrap(p.id)}
                    toggleLabel={plan.scrap.includes(p.id) ? t("sim.scrapped") : t("sim.kept")}
                    mode="scrap"
                  />
                ))}
            </ul>
          </section>

          <AddMeasures
            proposals={proposals.filter((p) => !inBaseline.has(p.id))}
            actorMap={actorMap}
            cofogLabels={cofogLabels}
            plan={plan}
            onToggle={toggleAdd}
            onEstimate={setEstimate}
          />

          <section aria-labelledby="sim-own" className="space-y-3">
            <h2 id="sim-own" className="text-lg font-semibold">
              {t("sim.own_title")}
            </h2>
            <Callout tone="warn" title={t("sim.own_badge")}>
              {t("sim.own_intro", { year: data.first_policy_year })}
            </Callout>
            <h3 className="text-sm font-semibold">{t("sim.own_spending")}</h3>
            <ul className="space-y-1">
              {Object.keys(domains).map((code) => {
                const d = domains[code]!;
                return (
                  <AssumptionRow
                    key={code}
                    label={cofogLabels[code] ?? code}
                    hint={t("sim.peer_hint", {
                      be: formatPct(d.base_pc_gdp, locale),
                      min: formatPct(d.peer_min, locale),
                      max: formatPct(d.peer_max, locale),
                      year: d.year,
                    })}
                    value={plan.assumptions[code] ?? 0}
                    onChange={(v) => setAssumption(code, v)}
                    kind="spending"
                  />
                );
              })}
            </ul>
            <h3 className="text-sm font-semibold">{t("sim.own_revenue")}</h3>
            <ul className="space-y-1">
              {Object.entries(revenueLabels).map(([code, label]) => (
                <AssumptionRow key={code} label={label} value={plan.assumptions[code] ?? 0} onChange={(v) => setAssumption(code, v)} kind="revenue" />
              ))}
            </ul>
            {domainYear && <p className="text-xs text-muted">{t("sim.peer_source", { year: domainYear })}</p>}
          </section>

          <section className="space-y-3">
            <Segmented
              label={t("sim.phase_label")}
              value={plan.phaseIn}
              onChange={(v) => update((p) => ({ ...p, phaseIn: v }))}
              options={[
                { value: "linear", label: t("sim.phase_linear") },
                { value: "immediate", label: t("sim.phase_immediate") },
              ]}
            />
            <p className="text-xs text-muted">{t("sim.phase_note", { from: data.first_policy_year })}</p>
            <div className="flex flex-wrap gap-2">
              <ShareButton />
              <button type="button" className="rounded border border-line px-3 py-1.5 text-sm hover:bg-surface2 disabled:opacity-50" disabled={!changed && plan.phaseIn === "linear"} onClick={() => setPlan(EMPTY_PLAN)}>
                {t("sim.reset")}
              </button>
            </div>
          </section>
        </div>

        {/* ------------------------------------------------ results */}
        <div className="space-y-8 lg:sticky lg:top-4 lg:self-start">
          <ResultsChart data={data} projection={projection} />
          <YearTable projection={projection} />
          {projection.unquantified.length > 0 && <Callout tone="info">{t("sim.unquantified", { n: projection.unquantified.length })}</Callout>}
          <section aria-labelledby="sim-rules" className="space-y-4">
            <h2 id="sim-rules" className="text-lg font-semibold">
              {t("sim.rules_title")}
            </h2>
            <p className="text-sm text-muted">{t("sim.rules_intro")}</p>
            {LEVELS.map((lvl) => {
              const fs = flags.filter((f) => f.rule.level === lvl);
              if (fs.length === 0) return null;
              return (
                <div key={lvl} className="space-y-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{t(`sim.level.${lvl}`)}</h3>
                  <p className="text-xs text-muted">{t(`sim.level_note.${lvl}`)}</p>
                  {fs.map((f) => (
                    <FlagCard key={f.rule.id} f={f} years={years} cofogLabels={cofogLabels} titles={new Map(proposals.map((p) => [p.id, p.title]))} sourceMap={sourceMap} />
                  ))}
                </div>
              );
            })}
          </section>
          <PartyView plan={plan} data={data} proposals={proposals} actors={actors} />
          <Assumptions data={data} sourceMap={sourceMap} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- pieces

function signedPp(v: number, locale: "nl" | "fr" | "en"): string {
  const r = Math.round(v * 10) / 10;
  return (r > 0 ? "+" : r < 0 ? "−" : "") + formatNumber(Math.abs(r), locale);
}

function Stat({ label, value, sub, delta }: { label: string; value: string; sub: string; delta: number }) {
  const { t, locale } = useI18n();
  const d = Math.round(delta * 10) / 10;
  return (
    <div className="rounded border border-line bg-surface p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tnum">{value}</p>
      <p className="text-sm text-muted">
        {sub}
        {d !== 0 && (
          <>
            {" · "}
            <span className="font-semibold text-ink">{t(d > 0 ? "sim.better_by" : "sim.worse_by", { pp: formatNumber(Math.abs(d), locale) })}</span>
          </>
        )}
      </p>
    </div>
  );
}

function EstimateLine({ p, idx, actorMap, sign = 1 }: { p: SimProposal; idx: number | null; actorMap: Map<string, SimActor>; sign?: 1 | -1 }) {
  const { t, locale } = useI18n();
  const e = idx == null ? undefined : p.estimates[idx];
  if (!e || e.amount_mio_eur == null) return <span className="text-xs text-muted">{t("sim.no_figure")}</span>;
  return (
    <span className="text-xs text-muted">
      <span className="tnum font-semibold text-ink">{formatSignedAmount(sign * e.amount_mio_eur, locale)}</span> {t("sim.per_year_in", { year: e.horizon_year ?? "?" })} ·{" "}
      {actorMap.get(e.estimator)?.name ?? e.estimator}
      {e.independent ? ` · ${t("sim.independent")}` : ` · ${t("sim.not_independent")}`}
      {e.basis && e.basis !== "unknown" ? ` · ${t(`sim.basis.${e.basis}`)}` : ""}
    </span>
  );
}

function MeasureRow({
  p,
  actorMap,
  active,
  estimateIndex,
  onToggle,
  toggleLabel,
  mode,
  children,
}: {
  p: SimProposal;
  actorMap: Map<string, SimActor>;
  active: boolean;
  estimateIndex: number | null;
  onToggle: () => void;
  toggleLabel: string;
  mode: "scrap" | "add";
  children?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const e = estimateIndex == null ? undefined : p.estimates[estimateIndex];
  const authors = p.proposers.filter((x) => x.role !== "supporter");
  return (
    <li className={`rounded border p-3 ${mode === "add" && active ? "border-accent bg-surface" : "border-line bg-surface"} ${mode === "scrap" && !active ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-3">
        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
          <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]" checked={active} onChange={onToggle} />
          <span className="min-w-0">
            <span className={`block text-sm font-medium ${mode === "scrap" && !active ? "line-through" : ""}`}>{p.title}</span>
            <span className="mt-1 flex flex-wrap gap-1">
              {authors.map((x) => {
                const a = actorMap.get(x.actor);
                return <ActorBadge key={x.actor} name={a?.name ?? x.actor} color={a?.color} />;
              })}
            </span>
          </span>
        </label>
        <span className="shrink-0 text-xs font-semibold text-muted">{toggleLabel}</span>
      </div>
      <div className="mt-1 pl-6">
        <EstimateLine p={p} idx={estimateIndex} actorMap={actorMap} sign={mode === "scrap" && !active ? -1 : 1} />
        {mode === "scrap" && !active && <p className="text-xs text-muted">{t("sim.scrap_effect")}</p>}
        {e?.note && <p className="mt-1 text-xs text-muted">{e.note}</p>}
        {children}
        <p className="mt-1 text-xs">
          <Link prefetch={false} href={`/${locale}/proposals/${p.id}/`}>
            {t("sim.details")}
          </Link>
        </p>
      </div>
    </li>
  );
}

function AddMeasures({
  proposals,
  actorMap,
  cofogLabels,
  plan,
  onToggle,
  onEstimate,
}: {
  proposals: SimProposal[];
  actorMap: Map<string, SimActor>;
  cofogLabels: Record<string, string>;
  plan: Plan;
  onToggle: (id: string, idx: number) => void;
  onEstimate: (id: string, idx: number) => void;
}) {
  const { t, locale } = useI18n();
  const [party, setParty] = useState("");
  const [domain, setDomain] = useState("");
  const parties = useMemo(() => {
    const ids = new Set(proposals.flatMap((p) => p.proposers.filter((x) => x.role !== "supporter").map((x) => x.actor)));
    return [...ids].map((id) => actorMap.get(id) ?? { id, name: id, type: "" }).sort((a, b) => a.name.localeCompare(b.name, locale));
  }, [proposals, actorMap, locale]);
  const list = proposals.filter(
    (p) => (!party || p.proposers.some((x) => x.actor === party)) && (!domain || p.cofog.some((c) => c.startsWith(domain))),
  );
  const nAdded = Object.keys(plan.add).length;
  return (
    <section aria-labelledby="sim-add" className="space-y-3">
      <h2 id="sim-add" className="text-lg font-semibold">
        {t("sim.add_title")}
      </h2>
      <p className="text-sm text-muted">{t("sim.add_intro")}</p>
      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{t("sim.filter_party")}</span>
          <select className="rounded border border-line bg-surface px-2 py-1" value={party} onChange={(e) => setParty(e.target.value)}>
            <option value="">{t("sim.all")}</option>
            {parties.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">{t("sim.filter_domain")}</span>
          <select className="rounded border border-line bg-surface px-2 py-1" value={domain} onChange={(e) => setDomain(e.target.value)}>
            <option value="">{t("sim.all")}</option>
            {Object.entries(cofogLabels).map(([c, l]) => (
              <option key={c} value={c}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-xs text-muted" aria-live="polite">
        {t("sim.add_count", { shown: list.length, total: proposals.length, added: nAdded })}
      </p>
      <ul className="max-h-[36rem] space-y-2 overflow-y-auto pr-1">
        {list.map((p) => {
          const active = p.id in plan.add;
          const def = defaultEstimateIndex(p);
          const idx = active ? (plan.add[p.id] ?? def) : def;
          const quantified = p.estimates.map((e, i) => ({ e, i })).filter((x) => x.e.amount_mio_eur != null);
          return (
            <MeasureRow
              key={p.id}
              p={p}
              actorMap={actorMap}
              active={active}
              estimateIndex={idx}
              onToggle={() => onToggle(p.id, def ?? 0)}
              toggleLabel={active ? t("sim.added") : ""}
              mode="add"
            >
              {active && quantified.length > 1 && (
                <label className="mt-1 block text-xs">
                  {t("sim.choose_estimate")}{" "}
                  <select className="rounded border border-line bg-surface px-1 py-0.5" value={idx ?? 0} onChange={(e) => onEstimate(p.id, Number(e.target.value))}>
                    {quantified.map(({ e, i }) => (
                      <option key={i} value={i}>
                        {formatSignedAmount(e.amount_mio_eur, locale)} · {actorMap.get(e.estimator)?.name ?? e.estimator} · {e.horizon_year}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </MeasureRow>
          );
        })}
      </ul>
    </section>
  );
}

function AssumptionRow({ label, hint, value, onChange, kind }: { label: string; hint?: string; value: number; onChange: (mio: number) => void; kind: "spending" | "revenue" }) {
  const { t, locale } = useI18n();
  const id = `own-${label.replace(/\W+/g, "-")}`;
  return (
    <li className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded px-2 py-1.5 ${value !== 0 ? "sim-own" : ""}`}>
      <span className="min-w-0 flex-1 text-sm">
        <label htmlFor={id}>{label}</label>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className="flex items-center gap-1">
        <button type="button" aria-label={t("sim.decrease", { label })} className="h-7 w-7 rounded border border-line hover:bg-surface2" onClick={() => onChange(value - STEP_MIO)}>
          −
        </button>
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={0.5}
          className="w-20 rounded border border-line bg-surface px-1 py-0.5 text-right text-sm tnum"
          value={value === 0 ? "" : formatNumber(value / 1000, "en", 1)}
          placeholder="0"
          onChange={(e) => {
            const n = Number(e.target.value.replace(",", "."));
            if (Number.isFinite(n)) onChange(Math.round(n * 1000));
          }}
        />
        <button type="button" aria-label={t("sim.increase", { label })} className="h-7 w-7 rounded border border-line hover:bg-surface2" onClick={() => onChange(value + STEP_MIO)}>
          +
        </button>
        <span className="w-28 text-xs text-muted">{t(kind === "spending" ? "sim.unit_spending" : "sim.unit_revenue")}</span>
      </span>
      {value !== 0 && (
        <span className="w-full text-xs">
          <Badge tone="warn">{t("sim.own_badge")}</Badge>{" "}
          {t(kind === "spending" ? (value > 0 ? "sim.own_more_spending" : "sim.own_less_spending") : value > 0 ? "sim.own_more_revenue" : "sim.own_less_revenue", {
            amount: formatEurBn(Math.abs(value), locale),
          })}
        </span>
      )}
    </li>
  );
}

function ShareButton() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="rounded border border-line bg-accent px-3 py-1.5 text-sm text-accentfg hover:opacity-90"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt(t("sim.share"), window.location.href);
        }
      }}
    >
      <span aria-live="polite">{copied ? t("sim.copied") : t("sim.share")}</span>
    </button>
  );
}

function ResultsChart({ data, projection }: { data: SimulatorData; projection: ReturnType<typeof project> }) {
  const { t, locale } = useI18n();
  const [view, setView] = useState<"balance" | "debt">("balance");
  const [cmp, setCmp] = useState(false);
  return (
    <section aria-labelledby="sim-chart" className="space-y-3">
      <h2 id="sim-chart" className="text-lg font-semibold">
        {t("sim.chart_title", { from: data.start_year, to: data.end_year })}
      </h2>
      <div className="flex flex-wrap items-end gap-4">
        <Segmented
          label={t("sim.show")}
          value={view}
          onChange={setView}
          options={[
            { value: "balance", label: t("sim.balance") },
            { value: "debt", label: t("sim.debt") },
          ]}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={cmp} onChange={(e) => setCmp(e.target.checked)} className="accent-[var(--accent)]" />
          {t("sim.show_comparisons")}
        </label>
      </div>
      <SimChart
        view={view}
        years={projection.years}
        comparisons={cmp ? (data.comparisons ?? []).map((c) => ({ id: c.id, label: pick(c.label, locale), years: c.years })) : []}
        labels={{ plan: t("sim.your_plan"), base: t("sim.baseline_short"), ref: view === "balance" ? t("sim.ref_deficit") : t("sim.ref_debt") }}
        format={(v) => formatPct(v, locale)}
      />
      <p className="text-xs text-muted">{t("sim.chart_note")}</p>
    </section>
  );
}

function YearTable({ projection }: { projection: ReturnType<typeof project> }) {
  const { t, locale } = useI18n();
  const f = (v: number) => formatPct(v, locale);
  const signed = (v: number) => (Math.abs(v) < 0.005 ? "–" : (v > 0 ? "+" : "−") + formatNumber(Math.abs(v), locale, 2));
  return (
    <details className="rounded border border-line bg-surface p-3">
      <summary className="cursor-pointer text-sm font-semibold">{t("sim.table_title")}</summary>
      <div className="mt-2">
        <DataTable
          caption={t("sim.table_title")}
          head={[t("sim.col_year"), t("sim.baseline_short"), t("sim.col_measures"), t("sim.col_scrapped"), t("sim.col_own"), t("sim.col_interest"), t("sim.your_plan"), t("sim.debt")]}
          rows={projection.years.map((y) => [y.year, f(y.base_balance_pc), signed(y.added_pc), signed(y.scrapped_pc), signed(y.assumptions_pc), signed(y.interest_pc), f(y.balance_pc), f(y.debt_pc)])}
        />
        <p className="mt-2 text-xs text-muted">{t("sim.table_note")}</p>
      </div>
    </details>
  );
}

function FlagCard({
  f,
  years,
  cofogLabels,
  titles,
  sourceMap,
}: {
  f: Flag;
  years: string[];
  cofogLabels: Record<string, string>;
  titles: Map<string, string>;
  sourceMap: Map<string, SimulatorData["sources"][number]>;
}) {
  const { t, locale } = useI18n();
  const status = f.status;
  const tone =
    status === "breach" ? "border-warnline bg-warnbg text-warnink" : status === "ok" ? "border-line bg-surface" : "border-line bg-surface2";
  const icon = status === "breach" ? "✕" : status === "ok" ? "✓" : status === "info" ? "i" : "–";
  const statusKey =
    f.rule.level === "eu-exception" ? (status === "info" ? "used" : "unused") : f.rule.level === "realism" && status === "breach" ? "check" : status;
  const statusText = t(`sim.status.${statusKey}`);
  const lastYear = years[years.length - 1] ?? "";
  const pct = (v: number | undefined) => formatPct(v ?? null, locale);

  let line: string | null = null;
  switch (f.rule.check) {
    case "deficit-max":
    case "debt-max":
      line =
        status === "breach"
          ? t("sim.flag.years", { years: f.years.join(", ") }) + " · " + t("sim.flag.in_year", { year: lastYear, value: pct(f.values[lastYear]) })
          : t("sim.flag.all_years");
      break;
    case "debt-reduction":
      line =
        f.detail.applies === "no"
          ? t("sim.flag.not_applicable")
          : t("sim.flag.avg_change", {
              value: signedPp(-Number(f.detail.avg_reduction_pp ?? 0), locale),
              min: formatNumber(-(f.threshold ?? 0), locale),
              from: String(f.detail.from ?? ""),
              to: String(f.detail.to ?? ""),
            });
      break;
    case "balance-target":
      line = Object.entries(f.targets ?? {})
        .map(([y, target]) => t("sim.flag.target", { year: y, value: pct(f.values[y]), target: pct(target) }))
        .join(" · ");
      if (Number(f.detail.exempted_pc_gdp ?? 0) > 0) line += " · " + t("sim.flag.exempt_incl");
      break;
    case "escape-clause-defence":
      line =
        status === "info"
          ? t("sim.flag.exempted", { years: f.years.join(", ") })
          : t("sim.flag.escape_unused", { max: pct(f.threshold), from: String(f.detail.from), to: String(f.detail.to) });
      break;
    case "defence-min":
      line =
        status === "not-evaluated"
          ? t("sim.flag.no_defence_data")
          : status === "info"
            ? t("sim.flag.defence_gap", { year: lastYear, value: pct(f.values[lastYear]), target: pct(f.threshold), target_year: String(f.detail.target_year) })
            : t("sim.flag.in_year", { year: lastYear, value: pct(f.values[lastYear]) }) + (f.years.length ? " · " + t("sim.flag.years", { years: f.years.join(", ") }) : "");
      break;
    case "peer-range":
      line =
        f.codes && Object.keys(f.codes).length
          ? Object.entries(f.codes)
              .map(([c, v]) => t("sim.flag.peer", { domain: cofogLabels[c] ?? c, value: pct(v.value), min: pct(v.min), max: pct(v.max) }))
              .join(" · ")
          : t("sim.flag.peer_ok");
      break;
    case "entitlement-cut":
      line =
        f.codes && Object.keys(f.codes).length
          ? Object.entries(f.codes)
              .map(([c, v]) =>
                t("sim.flag.entitlement", {
                  domain: cofogLabels[c] ?? c,
                  items: (v.items ?? []).map((id) => titles.get(id) ?? t("sim.own_badge")).join(", "),
                }),
              )
              .join(" · ")
          : t("sim.flag.entitlement_ok");
      break;
  }

  return (
    <article className={`rounded border-l-4 border p-3 ${tone}`}>
      <div className="flex items-start gap-2">
        <span aria-hidden className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-semibold">
            {pick(f.rule.title, locale)} <span className="font-normal">· {statusText}</span>
          </h4>
          {line && <p className="text-sm tnum">{line}</p>}
          {f.baselineAlsoBreaches && <p className="mt-1 text-xs">{t("sim.flag.baseline_also")}</p>}
          <details className="mt-1 text-sm">
            <summary className="cursor-pointer text-xs font-semibold">{t("sim.flag.more")}</summary>
            <div className="mt-2 space-y-2">
              <p>{pick(f.rule.explanation, locale)}</p>
              <p>
                <span className="font-semibold">{t("sim.flag.consequence")}:</span> {pick(f.rule.consequence, locale)}
              </p>
              <p className="text-xs">
                <span className="font-semibold">{t("sim.flag.legal_basis")}:</span> {pick(f.rule.legal_basis, locale)}
              </p>
              {f.rule.sources.length > 0 && (
                <p className="text-xs">
                  <span className="font-semibold">{t("source.label")}:</span>{" "}
                  {f.rule.sources.map((id, i) => {
                    const s = sourceMap.get(id);
                    return (
                      <span key={id}>
                        {i > 0 && "; "}
                        {s ? (
                          <a href={s.url} rel="noreferrer">
                            {s.title}
                          </a>
                        ) : (
                          id
                        )}
                      </span>
                    );
                  })}
                </p>
              )}
            </div>
          </details>
        </div>
      </div>
    </article>
  );
}

function PartyView({ plan, data, proposals, actors }: { plan: Plan; data: SimulatorData; proposals: SimProposal[]; actors: SimActor[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const titles = useMemo(() => new Map(proposals.map((p) => [p.id, p.title])), [proposals]);
  const overlap = useMemo(
    () => (open ? partyOverlap(plan, data.baseline.includes_proposals, proposals, actors, (a) => a.name) : []),
    [open, plan, data.baseline.includes_proposals, proposals, actors],
  );
  const byId = new Map(actors.map((a) => [a.id, a]));
  return (
    <section aria-labelledby="sim-parties" className="space-y-3">
      <h2 id="sim-parties" className="text-lg font-semibold">
        {t("sim.parties_title")}
      </h2>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="rounded border border-line px-3 py-1.5 text-sm hover:bg-surface2">
        {open ? t("sim.parties_hide") : t("sim.parties_show")}
      </button>
      {open && (
        <div className="space-y-3">
          <Callout tone="info" title={t("sim.parties_caveat_title")}>
            {t("sim.parties_caveat")}
          </Callout>
          <ul className="divide-y divide-line rounded border border-line bg-surface">
            {overlap.map((o) => {
              const a = byId.get(o.actor);
              return (
                <li key={o.actor} className="space-y-1 p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <ActorBadge name={a?.name ?? o.actor} color={a?.color} />
                    {o.authored.total > 0 && <span className="tnum">{t("sim.parties_authored", { k: o.authored.inPlan.length, n: o.authored.total })}</span>}
                  </div>
                  {o.authored.inPlan.length > 0 && <p className="text-xs text-muted">{o.authored.inPlan.map((id) => titles.get(id)).join(" · ")}</p>}
                  {o.supported.total > 0 && (
                    <p className="text-xs">
                      {t("sim.parties_supported", { k: o.supported.inPlan.length, n: o.supported.total })}
                      {o.supported.scrapped.length > 0 && <> {t("sim.parties_scrapped", { items: o.supported.scrapped.map((id) => titles.get(id)).join(", ") })}</>}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function Assumptions({ data, sourceMap }: { data: SimulatorData; sourceMap: Map<string, SimulatorData["sources"][number]> }) {
  const { t, locale } = useI18n();
  const rate = data.baseline.implicit_interest_rate;
  return (
    <details className="rounded border border-line bg-surface p-3 text-sm">
      <summary className="cursor-pointer font-semibold">{t("sim.method_title")}</summary>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>{t("sim.method_baseline")}</li>
        <li>{t("sim.method_phase", { from: data.first_policy_year })}</li>
        <li>{t("sim.method_interest", { rate: rate != null ? formatPct(rate * 100, locale, 2) : "–" })}</li>
        <li>{t("sim.method_static")}</li>
        <li>{t("sim.method_levels")}</li>
      </ul>
      <h3 className="mt-3 font-semibold">{t("sim.method_sources")}</h3>
      <ul className="mt-1 space-y-1 text-xs">
        {(data.baseline.notes ?? []).map((n, i) => {
          const s = n.source ? sourceMap.get(n.source) : undefined;
          return (
            <li key={i}>
              <span className="font-semibold">
                {t(`sim.field.${n.field}`)} {n.years.join(", ")}
              </span>
              {n.derived && (
                <>
                  {" "}
                  <Badge tone="warn">{t("sim.derived")}</Badge>
                </>
              )}
              : {pick(n.text, locale)}{" "}
              {s && (
                <a href={s.url} rel="noreferrer">
                  {s.publisher}
                </a>
              )}
            </li>
          );
        })}
        {(data.comparisons ?? []).map((c) => {
          const s = sourceMap.get(c.source);
          return (
            <li key={c.id}>
              <span className="font-semibold">{pick(c.label, locale)}</span>:{" "}
              {s ? (
                <a href={s.url} rel="noreferrer">
                  {s.title}
                </a>
              ) : (
                c.source
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
