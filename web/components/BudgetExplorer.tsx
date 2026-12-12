"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import type { Cell, CellTree, FlagTree, Unit } from "@/lib/data";
import { extent, isProvisional, label, metric, shareOf, type ExplorerData, type ExplorerKind, type ExplorerNode, type ExplorerSeries } from "@/lib/budget";
import { formatEurBn, formatPct } from "@/lib/format";
import { useI18n } from "./I18nProvider";
import { Track, type PeerMark } from "./Track";
import { TrendChart, type Series } from "./TrendChart";
import { ViewTabs } from "./ViewTabs";
import { DataTable, SelectField, Segmented } from "./ui";
import { Provisional, SourceNote, TableToggle } from "./uiClient";

type View = "expenditure" | "revenue" | "balance";
type TreeNode = ExplorerNode;
const KIND: Record<View, ExplorerKind> = { expenditure: "exp", revenue: "rev", balance: "fiscal" };

const cache = new Map<ExplorerKind, Promise<ExplorerSeries>>();
/** Fetch (once) the complete static dataset behind the embedded slice. */
function loadFull(kind: ExplorerKind): Promise<ExplorerSeries> {
  let p = cache.get(kind);
  if (!p) {
    p = fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/explorer-data/${kind}.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<ExplorerSeries>;
    });
    p.catch(() => cache.delete(kind));
    cache.set(kind, p);
  }
  return p;
}
const BALANCE_ITEMS = ["B9", "GD", "D41PAY"];

export function BudgetExplorer({ data }: { data: ExplorerData }) {
  const { t, locale } = useI18n();
  const [view, setView] = useState<View>("expenditure");
  const [year, setYear] = useState(data.defaultYear);
  const [unit, setUnit] = useState<Unit>("pc_tot");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [full, setFull] = useState<Partial<Record<ExplorerKind, ExplorerSeries>>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const latest = useRef(0);

  // The embedded slice covers the default year; other years and the balance view need the complete dataset.
  const needsFull = (v: View, y: string) => v === "balance" || y !== data.defaultYear;
  const warm = (v: View) => {
    loadFull(KIND[v]).then((d) => setFull((f) => (f[KIND[v]] ? f : { ...f, [KIND[v]]: d }))).catch(() => {});
  };
  // Each view only offers the years it has data for (COFOG expenditure ends earlier than revenue/fiscal).
  const yearsFor = (v: View) => (data.yearsByView?.[v]?.length ? data.yearsByView[v] : data.years);
  const change = (patch: { view?: View; year?: string; unit?: Unit }) => {
    const nv = patch.view ?? view;
    const avail = yearsFor(nv);
    const wanted = patch.year ?? year;
    const ny = avail.includes(wanted) ? wanted : (avail[avail.length - 1] ?? wanted);
    if (ny !== year) patch = { ...patch, year: ny };
    const apply = () => {
      if (patch.view !== undefined) setView(patch.view);
      if (patch.year !== undefined) setYear(patch.year);
      if (patch.unit !== undefined) setUnit(patch.unit);
      setStatus("idle");
    };
    const kind = KIND[nv];
    if (!needsFull(nv, ny) || full[kind]) return apply();
    const id = ++latest.current;
    setStatus("loading");
    loadFull(kind)
      .then((d) => {
        if (id !== latest.current) return;
        setFull((f) => ({ ...f, [kind]: d }));
        apply();
      })
      .catch(() => id === latest.current && setStatus("error"));
  };
  const src = { exp: full.exp ?? data.exp, rev: full.rev ?? data.rev, fiscal: full.fiscal ?? data.fiscal };

  const effSector = "S13";
  const effUnit: Unit = view === "balance" ? "pc_gdp" : unit; // the balance view only has % of GDP
  const relative = effUnit !== "mio_eur";
  const geoLabel = (g: string) => label(data.labels.geo, g, locale);
  // The table compares Belgium with the EU-27 only; the peer countries are on the domain pages.
  const refs = ["EU27_2020"].filter((p) => data.geos.includes(p));

  const nodes: TreeNode[] = useMemo(() => {
    if (view === "expenditure") return src.exp.BE?.nodes ?? [];
    if (view === "revenue") return src.rev.BE?.nodes ?? [];
    return [{ code: "BALANCE", parent: null }, ...BALANCE_ITEMS.map((c) => ({ code: c, parent: "BALANCE" }))];
  }, [view, src.exp.BE?.nodes, src.rev.BE?.nodes]);
  const children = (code: string) => nodes.filter((n) => n.parent === code);
  const roots = nodes.filter((n) => n.parent === null);

  const treeFor = (geo: string): CellTree | undefined =>
    view === "expenditure" ? src.exp[geo]?.values : view === "revenue" ? src.rev[geo]?.values : src.fiscal[geo]?.values;
  const flagsFor = (geo: string): FlagTree | undefined =>
    view === "expenditure" ? src.exp[geo]?.flags : view === "revenue" ? src.rev[geo]?.flags : src.fiscal[geo]?.flags;
  const rootCode = view === "revenue" ? "TR" : "TOTAL";

  // The root row (total expenditure / total revenue) is always 100% of itself, so it keeps % of GDP.
  const rowUnit = (code: string): Unit => (view !== "balance" && code === rootCode && effUnit === "pc_tot" ? "pc_gdp" : effUnit);
  const value = (geo: string, code: string, sec = effSector, y = year): number | null => {
    const cell: Cell | undefined = treeFor(geo)?.[sec]?.[code]?.[y];
    const u = rowUnit(code);
    if (view === "revenue" && u === "pc_tot") return shareOf(cell, treeFor(geo)?.[sec]?.[rootCode]?.[y]);
    return metric(cell, u);
  };
  const amount = (geo: string, code: string): number | null => metric(treeFor(geo)?.[effSector]?.[code]?.[year], "mio_eur");
  const fmt = (v: number | null) => (effUnit === "mio_eur" ? formatEurBn(v, locale) : formatPct(v, locale));
  const nodeLabel = (code: string) => {
    if (view === "expenditure") return code === "TOTAL" ? t("explorer.total_exp") : label(data.labels.cofog, code, locale);
    if (view === "revenue") return label(data.labels.revenue, code, locale);
    return label(data.labels.na_item, code, locale);
  };

  // visible rows with depth
  const rows: { code: string; depth: number; expandable: boolean }[] = [];
  // Largest first (Belgian amount in euro, so the order is the same in every unit); balance keeps its fixed order.
  const bySize = (list: TreeNode[]) =>
    view === "balance"
      ? list
      : [...list].sort((a, b) => {
          const x = amount("BE", a.code);
          const y = amount("BE", b.code);
          if (x === null || y === null) return x === y ? a.code.localeCompare(b.code) : x === null ? 1 : -1;
          return y - x || a.code.localeCompare(b.code);
        });
  const walk = (list: TreeNode[], depth: number) => {
    for (const n of bySize(list)) {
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
      if (relative) for (const p of refs) vals.push(value(p, r.code));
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
      <ViewTabs
        label={t("explorer.views")}
        value={view}
        onChange={(v) => change({ view: v })}
        onWarm={warm}
        options={(["expenditure", "revenue", "balance"] as View[]).map((v) => ({ value: v, label: t(`explorer.view_${v}`) }))}
      />

      <div className="grid gap-4 rounded border border-line bg-surface p-4 sm:grid-cols-2" onPointerEnter={() => warm(view)} onFocus={() => warm(view)}>
        <SelectField label={t("explorer.year")} value={year} onChange={(y) => change({ year: y })} options={[...yearsFor(view)].reverse().map((y) => ({ value: y, label: y }))} />
        <Segmented label={t("explorer.unit")} value={effUnit} onChange={(u) => change({ unit: u })} options={unitOptions.filter((o) => view !== "balance" || o.value === "pc_gdp")} />
      </div>
      <p role="status" className="text-sm text-muted empty:hidden">
        {status === "loading" ? t("explorer.loading") : status === "error" ? t("explorer.load_error") : ""}
      </p>

      {!relative && <p className="text-sm text-muted">{t("explorer.peers_relative_only")}</p>}

      <section aria-labelledby="explorer-h">
        <h2 id="explorer-h" className="text-lg font-semibold">
          {t(`explorer.view_${view}`)} – {year}
        </h2>
        <p className="mb-3 text-sm text-muted">{t(`explorer.hint_${view}`)}</p>
        {view !== "balance" && effUnit === "pc_gdp" && (
          <p className="mb-3 text-sm text-muted">{t("explorer.gdp_sum_note", { total: fmt(value("BE", rootCode)) })}</p>
        )}
        <ul className="divide-y divide-line rounded border border-line bg-surface">
          {rowsVisible.map((r) => {
            const be = value("BE", r.code);
            const peerMarks: PeerMark[] = relative
              ? refs.map((p) => ({ geo: p, label: geoLabel(p), value: value(p, r.code), text: fmt(value(p, r.code)) }))
              : [];
            const eu = value("EU27_2020", r.code);
            const prov = isProvisional(flagsFor("BE"), effSector, r.code, year);
            const isRoot = r.depth === 0 && view !== "balance";
            // In "% of total" mode the root row is the 100 % base: show its amount, with % of GDP as context.
            const shareRoot = isRoot && rowUnit(r.code) !== effUnit;
            const href = view === "expenditure" && r.code !== "TOTAL" ? `/${locale}/budget/${r.code}/` : undefined;
            return (
              <li key={r.code} className={`px-3 py-2 ${isRoot ? "bg-surface2" : ""}`} style={{ paddingLeft: `${0.75 + Math.max(r.depth - 1, 0) * 1.25}rem` }}>
                <div className="flex items-start gap-3">
                <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,11rem)] md:items-center">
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
                  {shareRoot ? (
                    <div className="tnum text-sm md:text-right">
                      <span className="font-semibold">
                        {t("explorer.be_short")} {formatPct(100, locale, 0)} = {formatEurBn(amount("BE", r.code), locale)}
                      </span>
                      {prov && <Provisional />}
                      <span className="block text-xs text-muted">{t("explorer.gdp_value", { value: fmt(be) })}</span>
                      {data.geos.includes("EU27_2020") && (
                        <span className="block text-xs text-muted">
                          {geoLabel("EU27_2020")}: {t("explorer.gdp_value", { value: fmt(eu) })}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="tnum text-sm md:text-right">
                      <span className="font-semibold">{t("explorer.be_short")} {fmt(be)}</span>
                      {prov && <Provisional />}
                      {relative && data.geos.includes("EU27_2020") && (
                        <span className="block text-xs text-muted">{geoLabel("EU27_2020")}: {fmt(eu)}</span>
                      )}
                    </div>
                  )}
                </div>
                {view === "expenditure" && (
                  <Link
                    href={`/${locale}/budget/${r.code}/history/`}
                    aria-label={t("history.button_aria", { domain: nodeLabel(r.code) })}
                    className="shrink-0 rounded border border-line px-1.5 py-0.5 text-xs font-normal text-muted no-underline hover:bg-surface2 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    {t("history.button")}
                  </Link>
                )}
                </div>
              </li>
            );
          })}
        </ul>
        {relative && (
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-6 rounded-sm bg-accent" /> {geoLabel("BE")}</span>
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-1 bg-ink" /> {geoLabel("EU27_2020")}</span>
          </p>
        )}
        <SourceNote sources={[sourceFor]} year={year} provisional={anyProvisional} />

        <TableToggle>
          <DataTable
            caption={`${t(`explorer.view_${view}`)} – ${year}`}
            head={[t("table.item"), ...(relative ? data.geos : ["BE"]).map(geoLabel)]}
            rows={allCodes.map((c) => [rowUnit(c) !== effUnit ? `${nodeLabel(c)} (${t("unit.pc_gdp")})` : nodeLabel(c), ...(relative ? data.geos : ["BE"]).map((g) => fmt(value(g, c)))])}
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
