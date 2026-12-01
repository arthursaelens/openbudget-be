/**
 * Multi-year budget projection. Pure functions, no I/O.
 *
 * Model (all assumptions are shown in the UI and in docs/METHODOLOGY.md):
 * - Baseline = the government's own trajectory (balance, debt, GDP per year).
 * - A measure's amount (mio EUR in its horizon year) is converted to % of that year's GDP and
 *   phased in linearly from first_policy_year to the horizon year (or applied in full).
 * - Scrapping an in-baseline measure reverses its effect.
 * - The user's own assumptions apply from first_policy_year as a constant share of GDP.
 * - Extra debt carries interest at the baseline implicit interest rate (snowball).
 * - No macroeconomic feedback (static).
 */

import type {
  ProposalLike,
  ItemEffect,
  Plan,
  Projection,
  SimulatorData,
  TrajectoryYear,
  YearResult,
} from "./types";

/** Trajectory year; throws on a gap (the pipeline guarantees consecutive years). */
export function yr(data: SimulatorData, year: string): TrajectoryYear {
  const v = data.baseline.years[year];
  if (!v) throw new Error(`simulator: baseline has no year ${year}`);
  return v;
}

export function yearsOf(data: SimulatorData): string[] {
  return Object.keys(data.baseline.years)
    .filter((y) => y >= data.start_year && y <= data.end_year)
    .sort();
}

/** Default estimate: independent first, then the latest horizon; only estimates with an amount. */
type Est = ProposalLike["estimates"][number];

export function defaultEstimateIndex(p: Pick<ProposalLike, "estimates">): number | null {
  let best: { e: Est; i: number } | null = null;
  p.estimates.forEach((e, i) => {
    if (e.amount_mio_eur == null) return;
    if (
      best == null ||
      (e.independent && !best.e.independent) ||
      (e.independent === best.e.independent && (e.horizon_year ?? "") > (best.e.horizon_year ?? ""))
    ) {
      best = { e, i };
    }
  });
  return (best as { i: number } | null)?.i ?? null;
}

function usableEstimate(p: ProposalLike, index: number | undefined): { e: Est; i: number } | null {
  const chosen = index != null ? p.estimates[index] : undefined;
  if (index != null && chosen && chosen.amount_mio_eur != null) return { e: chosen, i: index };
  const d = defaultEstimateIndex(p);
  const e = d == null ? undefined : p.estimates[d];
  return d == null || !e ? null : { e, i: d };
}

/** GDP of a year; outside the trajectory, the nearest available year. */
function gdpOf(years: Record<string, TrajectoryYear>, year: string): number {
  const exact = years[year];
  if (exact) return exact.gdp_mio_eur;
  const keys = Object.keys(years).sort();
  const nearest = year < (keys[0] ?? "") ? keys[0] : keys[keys.length - 1];
  const v = nearest ? years[nearest] : undefined;
  if (!v) throw new Error("simulator: empty baseline");
  return v.gdp_mio_eur;
}

/** Share of the full effect reached in `year` (0..1). */
export function phaseShare(year: string, firstPolicyYear: string, horizon: string | null | undefined, mode: Plan["phaseIn"]): number {
  const y = Number(year);
  const p0 = Number(firstPolicyYear);
  if (y < p0) return 0;
  if (mode === "immediate" || !horizon) return 1;
  const h = Number(horizon);
  if (!Number.isFinite(h) || h <= p0) return 1;
  return Math.min(1, (y - p0 + 1) / (h - p0 + 1));
}

const SPENDING = new Set(["spending-increase", "spending-decrease"]);

function proposalEffect(
  data: SimulatorData,
  years: string[],
  p: ProposalLike,
  est: { e: Est; i: number },
  kind: "added" | "scrapped",
  mode: Plan["phaseIn"],
): ItemEffect {
  const sign = kind === "scrapped" ? -1 : 1;
  const horizon = est.e.horizon_year ?? null;
  const fullPc = (est.e.amount_mio_eur! / gdpOf(data.baseline.years, horizon ?? data.end_year)) * 100;
  const mio: Record<string, number> = {};
  const pc: Record<string, number> = {};
  const spending_pc: Record<string, Record<string, number>> = {};
  const domains = SPENDING.has(p.direction ?? "") ? [...new Set(p.cofog.map((c) => c.slice(0, 4)))] : [];
  for (const y of years) {
    const share = phaseShare(y, data.first_policy_year, horizon, mode);
    const v = sign * share * fullPc;
    pc[y] = v;
    mio[y] = (v / 100) * yr(data, y).gdp_mio_eur;
    for (const d of domains) {
      // Spending change = minus the balance effect, split evenly over the domains.
      (spending_pc[d] ??= {})[y] = -v / domains.length;
    }
  }
  return { kind, id: p.id, mio, pc, spending_pc, estimateIndex: est.i, horizon };
}

function assumptionEffect(data: SimulatorData, years: string[], key: string, amountMio: number): ItemEffect {
  const isSpending = key.startsWith("GF");
  const balanceMio = isSpending ? -amountMio : amountMio;
  const fullPc = (balanceMio / yr(data, data.first_policy_year).gdp_mio_eur) * 100;
  const mio: Record<string, number> = {};
  const pc: Record<string, number> = {};
  const spending_pc: Record<string, Record<string, number>> = {};
  for (const y of years) {
    const v = y >= data.first_policy_year ? fullPc : 0;
    pc[y] = v;
    mio[y] = (v / 100) * yr(data, y).gdp_mio_eur;
    if (isSpending) (spending_pc[key.slice(0, 4)] ??= {})[y] = -v;
  }
  return { kind: "assumption", id: key, mio, pc, spending_pc };
}

function implicitRate(data: SimulatorData, year: string, prevYear: string | null): number {
  const b = data.baseline;
  const cur = yr(data, year);
  const prev = prevYear ? yr(data, prevYear) : null;
  if (cur.interest_pc_gdp != null && prev && prev.debt_pc_gdp > 0) {
    // interest_t / debt_{t-1}, both in mio EUR
    return (cur.interest_pc_gdp * cur.gdp_mio_eur) / (prev.debt_pc_gdp * prev.gdp_mio_eur);
  }
  return b.implicit_interest_rate ?? 0;
}

export function project(data: SimulatorData, proposals: ProposalLike[], plan: Plan): Projection {
  const years = yearsOf(data);
  const byId = new Map(proposals.map((p) => [p.id, p]));
  const inBaseline = new Set(data.baseline.includes_proposals);
  const items: ItemEffect[] = [];
  const unquantified: string[] = [];
  const ignored: string[] = [];

  for (const [id, idx] of Object.entries(plan.add)) {
    const p = byId.get(id);
    if (!p || inBaseline.has(id)) {
      ignored.push(id);
      continue;
    }
    const est = usableEstimate(p, idx);
    if (!est) {
      unquantified.push(id);
      continue;
    }
    items.push(proposalEffect(data, years, p, est, "added", plan.phaseIn));
  }
  for (const id of plan.scrap) {
    const p = byId.get(id);
    if (!p || !inBaseline.has(id)) {
      ignored.push(id);
      continue;
    }
    const est = usableEstimate(p, undefined);
    if (!est) {
      unquantified.push(id);
      continue;
    }
    items.push(proposalEffect(data, years, p, est, "scrapped", plan.phaseIn));
  }
  for (const [key, amount] of Object.entries(plan.assumptions)) {
    if (!amount) continue;
    items.push(assumptionEffect(data, years, key, amount));
  }

  const out: YearResult[] = [];
  let extraDebt = 0;
  let prev: string | null = null;
  for (const y of years) {
    const b = yr(data, y);
    const sum = (kind: ItemEffect["kind"]) => items.filter((i) => i.kind === kind).reduce((s, i) => s + (i.pc[y] ?? 0), 0);
    const added = sum("added");
    const scrapped = sum("scrapped");
    const assumptions = sum("assumption");
    const primaryMio = ((added + scrapped + assumptions) / 100) * b.gdp_mio_eur;
    const interestMio = -implicitRate(data, y, prev) * extraDebt;
    const deltaMio = primaryMio + interestMio;
    extraDebt -= deltaMio;
    const defenceDelta = items.reduce((s, i) => s + (i.spending_pc.GF02?.[y] ?? 0), 0);
    out.push({
      year: y,
      gdp_mio_eur: b.gdp_mio_eur,
      base_balance_pc: b.balance_pc_gdp,
      base_debt_pc: b.debt_pc_gdp,
      balance_pc: b.balance_pc_gdp + (deltaMio / b.gdp_mio_eur) * 100,
      debt_pc: b.debt_pc_gdp + (extraDebt / b.gdp_mio_eur) * 100,
      added_pc: added,
      scrapped_pc: scrapped,
      assumptions_pc: assumptions,
      interest_pc: (interestMio / b.gdp_mio_eur) * 100,
      delta_balance_mio: deltaMio,
      extra_debt_mio: extraDebt,
      defence_delta_pc: defenceDelta,
      defence_pc: b.defence_pc_gdp == null ? null : b.defence_pc_gdp + defenceDelta,
    });
    prev = y;
  }
  return { years: out, items, unquantified, ignored };
}

/** True when the plan changes nothing. */
export function isEmptyPlan(plan: Plan): boolean {
  return (
    Object.keys(plan.add).length === 0 &&
    plan.scrap.length === 0 &&
    Object.values(plan.assumptions).every((v) => !v)
  );
}
