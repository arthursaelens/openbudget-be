"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Cell, CellTree, FlagTree, LabelGroup, SourceInfo, Unit } from "@/lib/data";
import { extent, isProvisional, label, metric, PEERS, SECTORS, shareOf } from "@/lib/budget";
import { formatEurBn, formatPct } from "@/lib/format";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { TrendChart, type Series } from "./TrendChart";
import { Callout, DataTable, Provisional, SelectField, Segmented, SourceNote, TableToggle } from "./ui";

export interface ExplorerData {
  years: string[];
  defaultYear: string;
  labels: { cofog: LabelGroup; sector: LabelGroup; revenue: LabelGroup; na_item: LabelGroup; geo: LabelGroup };
  geos: string[];
  exp: Record<string, { nodes: { code: string; parent: string | null }[]; values: CellTree; flags?: FlagTree } | null>;
  rev: Record<string, { items: { code: string; parent: string | null }[]; values: CellTree; flags?: FlagTree } | null>;
  fiscal: Record<string, { values: CellTree; flags?: FlagTree } | null>;
  sources: { exp?: SourceInfo; rev?: SourceInfo; fiscal?: SourceInfo };
}

type View = "expenditure" | "revenue" | "balance";
interface TreeNode {
  code: string;
  parent: string | null;
}
const BALANCE_ITEMS = ["B9", "GD", "D41PAY"];

export function BudgetExplorer({ data }: { data: ExplorerData }) {
  const { t, locale } = useI18n();
  const [view, setView] = useState<View>("expenditure");
  const [year, setYear] = useState(data.defaultYear);
  const [unit, setUnit] = useState<Unit>("pc_gdp");
  const [sector, setSector] = useState("S13");
  const [open, setOpen] = useState<Set<string>>(new Set());

  const effSector = view === "balance" ? "S13" : sector;
  const effUnit: Unit = view === "balance" && unit === "pc_tot" ? "pc_gdp" : unit;
  const relative = effUnit !== "mio_eur";
  const geoLabel = (g: string) => label(data.labels.geo, g, locale);
  const peers = PEERS.filter((p) => data.geos.includes(p));

  const nodes: TreeNode[] = useMemo(() => {
    if (view === "expenditure") return data.exp.BE?.nodes ?? [];
    if (view === "revenue") return data.rev.BE?.items ?? [];
    return [{ code: "BALANCE", parent: null }, ...BALANCE_ITEMS.map((c) => ({ code: c, parent: "BALANCE" }))];
  }, [view, data]);
  const children = (code: string) => nodes.filter((n) => n.parent === code);
  const roots = nodes.filter((n) => n.parent === null);

  const treeFor = (geo: string): CellTree | undefined =>
    view === "expenditure" ? data.exp[geo]?.values : view === "revenue" ? data.rev[geo]?.values : data.fiscal[geo]?.values;
  const flagsFor = (geo: string): FlagTree | undefined =>
    view === "expenditure" ? data.exp[geo]?.flags : view === "revenue" ? data.rev[geo]?.flags : data.fiscal[geo]?.flags;
  const rootCode = view === "revenue" ? "TR" : "TOTAL";

  const value = (geo: string, code: string, sec = effSector, y = year): number | null => {
    const cell: Cell | undefined = treeFor(geo)?.[sec]?.[code]?.[y];
    if (view === "revenue" && effUnit === "pc_tot") return shareOf(cell, treeFor(geo)?.[sec]?.[rootCode]?.[y]);
    return metric(cell, effUnit);
  };
  const fmt = (v: number | null) => (effUnit === "mio_eur" ? formatEurBn(v, locale) : formatPct(v, locale));
  const nodeLabel = (code: string) => {
    if (view === "expenditure") return code === "TOTAL" ? t("explorer.total_exp") : label(data.labels.cofog, code, locale);
    if (view === "revenue") return label(data.labels.revenue, code, locale);
    return label(data.labels.na_item, code, locale);
  };

  // visible rows with depth
  const rows: { code: string; depth: number; expandable: boolean }[] = [];
  const walk = (list: TreeNode[], depth: number) => {
    for (const n of list) {
      const kids = children(n.code);
      rows.push({ code: n.code, depth, expandable: kids.length > 0 && depth > 0 });
      if (open.has(n.code) || depth === 0) walk(kids, depth + 1);
    }
  };
  walk(roots, 0);
  const rowsVisible = view === "balance" ? rows.filter((r) => r.depth > 0) : rows;

  const domainFor = (depth: number): [number, number] => {
    const vals: (number | null)[] = [];
    for (const r of rowsVisible.filter((x) => x.depth === depth)) {
      vals.push(value("BE", r.code));
      if (relative) for (const p of peers) vals.push(value(p, r.code));
    }
    return extent(vals);
  };
  const domains = new Map<number, [number, number]>();
  for (const r of rowsVisible) if (!domains.has(r.depth)) domains.set(r.depth, domainFor(r.depth));

  const toggle = (code: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });

  const sectorsAvailable = SECTORS.filter((s) => (treeFor("BE") ?? {})[s]);
  const sourceFor = view === "expenditure" ? data.sources.exp : view === "revenue" ? data.sources.rev : data.sources.fiscal;
  const anyProvisional = rowsVisible.some((r) => isProvisional(flagsFor("BE"), effSector, r.code, year));

  const unitOptions: { value: Unit; label: string }[] = [
    { value: "pc_gdp", label: t("unit.pc_gdp") },
    { value: "mio_eur", label: t("unit.eur_bn") },
    { value: "pc_tot", label: view === "revenue" ? t("unit.pc_tot_rev") : t("unit.pc_tot") },
  ];

  const allCodes = (() => {
    const out: string[] = [];
    const rec = (n: TreeNode) => {
      out.push(n.code);
      children(n.code).forEach(rec);
    };
    roots.forEach(rec);
    return view === "balance" ? out.filter((c) => c !== "BALANCE") : out;
  })();

  const trendYears = data.years;
  const trendSeries = (code: string): Series[] =>
    data.geos.map((g) => ({
      id: g,
      label: geoLabel(g),
      points: Object.fromEntries(trendYears.map((y) => [y, value(g, code, "S13", y)])),
    }));

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label={t("explorer.views")} className="flex flex-wrap gap-2">
        {(["expenditure", "revenue", "balance"] as View[]).map((v) => (
          <button
            key={v}
            role="tab"
            aria-selected={view === v}
            type="button"
            onClick={() => setView(v)}
            className={`rounded border px-4 py-2 text-sm font-semibold ${view === v ? "border-accent bg-accent text-accentfg" : "border-line bg-surface hover:bg-surface2"}`}
          >
            {t(`explorer.view_${v}`)}
          </button>
        ))}
      </div>

      <div className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <SelectField label={t("explorer.year")} value={year} onChange={setYear} options={[...data.years].reverse().map((y) => ({ value: y, label: y }))} />
        <Segmented label={t("explorer.unit")} value={effUnit} onChange={setUnit} options={unitOptions.filter((o) => !(view === "balance" && o.value === "pc_tot"))} />
        <SelectField
          label={t("explorer.level")}
          value={effSector}
          onChange={setSector}
          disabled={view === "balance"}
          options={(sectorsAvailable.length ? sectorsAvailable : ["S13"]).map((s) => ({ value: s, label: `${s === "S13" ? "" : s + " – "}${label(data.labels.sector, s, locale)}` }))}
        />
      </div>
      {view === "balance" && unit === "pc_tot" && <p className="text-sm text-muted">{t("explorer.balance_no_pctot")}</p>}

      {effSector !== "S13" && view !== "balance" && (
        <Callout title={t("explorer.not_additive_title")}>
          {t("explorer.not_additive")} {t("explorer.peers_s13_only")}
        </Callout>
      )}
      {!relative && <p className="text-sm text-muted">{t("explorer.peers_relative_only")}</p>}

      <section aria-labelledby="explorer-h">
        <h2 id="explorer-h" className="text-lg font-semibold">
          {t(`explorer.view_${view}`)} – {year}
        </h2>
        <p className="mb-3 text-sm text-muted">{t(`explorer.hint_${view}`)}</p>
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          {rowsVisible.map((r) => {
            const be = value("BE", r.code);
            const peerMarks: PeerMark[] = relative
              ? peers.map((p) => ({ geo: p, label: geoLabel(p), value: value(p, r.code), text: fmt(value(p, r.code)) }))
              : [];
            const eu = value("EU27_2020", r.code);
            const prov = isProvisional(flagsFor("BE"), effSector, r.code, year);
            const isRoot = r.depth === 0 && view !== "balance";
            const href = view === "expenditure" && r.code !== "TOTAL" ? `/${locale}/budget/${r.code}/` : undefined;
            return (
              <li key={r.code} className={`px-3 py-2 ${isRoot ? "bg-surface2" : ""}`} style={{ paddingLeft: `${0.75 + Math.max(r.depth - 1, 0) * 1.25}rem` }}>
                <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
                  <div className="flex items-start gap-2 text-sm">
                    {r.expandable ? (
                      <button
                        type="button"
                        onClick={() => toggle(r.code)}
                        aria-expanded={open.has(r.code)}
                        aria-label={`${open.has(r.code) ? t("explorer.collapse") : t("explorer.expand")}: ${nodeLabel(r.code)}`}
                        className="mt-0.5 h-5 w-5 shrink-0 rounded border border-line text-xs leading-none hover:bg-surface2"
                      >
                        {open.has(r.code) ? "−" : "+"}
                      </button>
                    ) : (
                      <span className="w-5 shrink-0" />
                    )}
                    <span className={isRoot ? "font-semibold" : ""}>
                      {href ? <Link href={href}>{nodeLabel(r.code)}</Link> : nodeLabel(r.code)}
                      {view === "expenditure" && r.code !== "TOTAL" && <span className="ml-1 text-xs text-muted">{r.code}</span>}
                    </span>
                  </div>
                  <Track value={be} peers={peerMarks} domain={domains.get(r.depth) ?? [0, 1]} />
                  <div className="tnum text-sm md:text-right">
                    <span className="font-semibold">{t("explorer.be_short")} {fmt(be)}</span>
                    {prov && <Provisional />}
                    {relative && data.geos.includes("EU27_2020") && (
                      <span className="block text-xs text-muted">{geoLabel("EU27_2020")}: {fmt(eu)}</span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {relative && (
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-6 rounded-sm bg-accent" /> {geoLabel("BE")}</span>
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-full border border-surface bg-peer" /> {t("explorer.legend_peers")}</span>
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-1 bg-ink" /> {geoLabel("EU27_2020")}</span>
          </p>
        )}
        <SourceNote sources={[sourceFor]} year={year} provisional={anyProvisional} />

        <TableToggle>
          <DataTable
            caption={`${t(`explorer.view_${view}`)} – ${year}`}
            head={[t("table.item"), ...(relative ? data.geos : ["BE"]).map(geoLabel)]}
            rows={allCodes.map((c) => [nodeLabel(c), ...(relative ? data.geos : ["BE"]).map((g) => fmt(value(g, c)))])}
          />
        </TableToggle>
      </section>

      {view === "balance" && (
        <section aria-labelledby="bal-trend" className="space-y-6">
          <h2 id="bal-trend" className="text-lg font-semibold">{t("explorer.trend")}</h2>
          {["B9", "GD"].map((c) => (
            <TrendChart key={c} title={nodeLabel(c)} yLabel={effUnit === "mio_eur" ? t("unit.eur_bn") : t("unit.pc_gdp")} years={trendYears} series={trendSeries(c)} format={fmt} />
          ))}
          <SourceNote sources={[data.sources.fiscal]} year={`${trendYears[0]}–${trendYears[trendYears.length - 1]}`} />
        </section>
      )}
    </div>
  );
}
