/**
 * Rule checks on a projection. Thresholds come from content (simulator.json), never from code.
 * Values are compared at one decimal, as Eurostat and the Commission publish them.
 */
import type { DomainContext, Flag, Plan, Projection, Rule, SimulatorData, YearResult } from "./types";

const r1 = (x: number) => Math.round(x * 10) / 10;

function num(rule: Rule, key: string, fallback?: number): number {
  const v = rule.params[key];
  if (typeof v === "number") return v;
  if (typeof v === "string" && v !== "" && Number.isFinite(Number(v))) return Number(v);
  if (fallback != null) return fallback;
  throw new Error(`simulator rule ${rule.id}: missing numeric param "${key}"`);
}

function list(rule: Rule, key: string): string[] {
  const v = rule.params[key];
  return Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
}

function str(rule: Rule, key: string): string {
  const v = rule.params[key];
  return typeof v === "string" || typeof v === "number" ? String(v) : "";
}

function perYear(years: YearResult[], f: (y: YearResult) => number): Record<string, number> {
  return Object.fromEntries(years.map((y) => [y.year, f(y)]));
}

function flag(rule: Rule, partial: Partial<Flag>): Flag {
  return { rule, status: "ok", years: [], values: {}, detail: {}, ...partial };
}

/** Exempted defence spending per year under the escape clause (% GDP). */
export function escapeExemption(rules: Rule[], p: Projection): Record<string, number> {
  const out: Record<string, number> = {};
  const esc = rules.find((r) => r.check === "escape-clause-defence");
  for (const y of p.years) {
    if (!esc) {
      out[y.year] = 0;
      continue;
    }
    const from = str(esc, "from_year");
    const to = str(esc, "to_year");
    const active = (!from || y.year >= from) && (!to || y.year <= to);
    out[y.year] = active ? Math.min(Math.max(y.defence_delta_pc, 0), num(esc, "max_pc_gdp")) : 0;
  }
  return out;
}

export interface CheckContext {
  data: SimulatorData;
  projection: Projection;
  plan: Plan;
  /** COFOG L1 code -> base level and peer range (for realism checks). */
  domains?: Record<string, DomainContext>;
}

export function checkRule(rule: Rule, ctx: CheckContext): Flag {
  const { data, projection: p, plan } = ctx;
  const years = p.years;
  const policyYears = years.filter((y) => y.year >= data.first_policy_year);

  switch (rule.check) {
    case "deficit-max": {
      const t = num(rule, "threshold_pc_gdp");
      const values = perYear(years, (y) => y.balance_pc);
      const breach = years.filter((y) => r1(y.balance_pc) < -t).map((y) => y.year);
      const baseBreach = years.some((y) => r1(y.base_balance_pc) < -t);
      return flag(rule, { status: breach.length ? "breach" : "ok", years: breach, values, threshold: -t, baselineAlsoBreaches: baseBreach });
    }
    case "debt-max": {
      const t = num(rule, "threshold_pc_gdp");
      const values = perYear(years, (y) => y.debt_pc);
      const breach = years.filter((y) => r1(y.debt_pc) > t).map((y) => y.year);
      const baseBreach = years.some((y) => r1(y.base_debt_pc) > t);
      return flag(rule, { status: breach.length ? "breach" : "ok", years: breach, values, threshold: t, baselineAlsoBreaches: baseBreach });
    }
    case "debt-reduction": {
      const above = num(rule, "above_pc_gdp");
      const min = num(rule, "min_avg_reduction_pp");
      const values = perYear(years, (y) => y.debt_pc);
      const first = years[0];
      const last = years[years.length - 1];
      if (!first || !last || years.length < 2) return flag(rule, { status: "not-evaluated", values });
      if (r1(first.debt_pc) <= above) return flag(rule, { status: "ok", values, threshold: min, detail: { applies: "no" } });
      const n = years.length - 1;
      const avg = (first.debt_pc - last.debt_pc) / n;
      const baseAvg = (first.base_debt_pc - last.base_debt_pc) / n;
      return flag(rule, {
        status: r1(avg) < min ? "breach" : "ok",
        years: r1(avg) < min ? [last.year] : [],
        values,
        threshold: min,
        detail: { avg_reduction_pp: avg, base_avg_reduction_pp: baseAvg, from: first.year, to: last.year },
        baselineAlsoBreaches: r1(baseAvg) < min,
      });
    }
    case "net-expenditure": {
      const tol = num(rule, "tolerance_pc_gdp", 0);
      const exempt = escapeExemption(data.rules, p);
      const values: Record<string, number> = {};
      const breach: string[] = [];
      let cumulative = 0;
      let exemptTotal = 0;
      for (const y of policyYears) {
        const ex = exempt[y.year] ?? 0;
        const dev = y.added_pc + y.scrapped_pc + y.assumptions_pc + ex;
        values[y.year] = dev;
        cumulative += dev;
        exemptTotal += ex;
        if (r1(dev) < -tol) breach.push(y.year);
      }
      return flag(rule, {
        status: breach.length ? "breach" : "ok",
        years: breach,
        values,
        threshold: -tol,
        detail: { cumulative_pc_gdp: cumulative, exempted_pc_gdp_years: exemptTotal },
      });
    }
    case "balance-target": {
      const targets = rule.params.targets;
      if (!targets || typeof targets !== "object" || Array.isArray(targets)) return flag(rule, { status: "not-evaluated" });
      const exempt = escapeExemption(data.rules, p);
      const values: Record<string, number> = {};
      const breach: string[] = [];
      let baseBreach = false;
      for (const y of years) {
        const t = targets[y.year];
        if (t == null) continue;
        const ex = exempt[y.year] ?? 0;
        values[y.year] = y.balance_pc + ex;
        if (r1(y.balance_pc + ex) < t) breach.push(y.year);
        if (r1(y.base_balance_pc) < t) baseBreach = true;
      }
      return flag(rule, {
        status: breach.length ? "breach" : "ok",
        years: breach,
        values,
        detail: { exempted_pc_gdp: Object.values(exempt).reduce((a, b) => a + b, 0) },
        baselineAlsoBreaches: baseBreach,
        targets: { ...targets },
      });
    }
    case "escape-clause-defence": {
      const exempt = escapeExemption([rule], p);
      const used = Object.entries(exempt).filter(([, v]) => v > 0);
      return flag(rule, {
        status: used.length ? "info" : "ok",
        years: used.map(([y]) => y),
        values: exempt,
        threshold: num(rule, "max_pc_gdp"),
        detail: { max_pc_gdp: num(rule, "max_pc_gdp"), from: str(rule, "from_year"), to: str(rule, "to_year") },
      });
    }
    case "defence-min": {
      const t = num(rule, "threshold_pc_gdp");
      if (years.some((y) => y.defence_pc == null)) return flag(rule, { status: "not-evaluated", threshold: t });
      const values = perYear(years, (y) => y.defence_pc!);
      const target = str(rule, "target_year");
      if (target && target > data.end_year) {
        const lastDef = years[years.length - 1]?.defence_pc ?? 0;
        return flag(rule, { status: "info", values, threshold: t, detail: { target_year: target, gap_pc_gdp: t - lastDef } });
      }
      const from = target || str(rule, "from_year");
      const breach = years.filter((y) => y.year >= from && r1(y.defence_pc!) < t).map((y) => y.year);
      return flag(rule, { status: breach.length ? "breach" : "ok", years: breach, values, threshold: t });
    }
    case "peer-range": {
      const last = years[years.length - 1];
      if (!ctx.domains || !last) return flag(rule, { status: "not-evaluated" });
      const codes: NonNullable<Flag["codes"]> = {};
      for (const [code, d] of Object.entries(ctx.domains)) {
        const delta = p.items.reduce((s, i) => s + (i.spending_pc[code]?.[last.year] ?? 0), 0);
        if (delta === 0) continue;
        const value = d.base_pc_gdp + delta;
        if (r1(value) < d.peer_min || r1(value) > d.peer_max) codes[code] = { value, min: d.peer_min, max: d.peer_max };
      }
      const breach = Object.keys(codes).length > 0;
      return flag(rule, { status: breach ? "breach" : "ok", years: breach ? [last.year] : [], codes });
    }
    case "entitlement-cut": {
      const domains = list(rule, "domains");
      const codes: NonNullable<Flag["codes"]> = {};
      const last = years[years.length - 1];
      if (!last) return flag(rule, { status: "not-evaluated" });
      for (const i of p.items) {
        for (const d of domains) {
          const v = i.spending_pc[d]?.[last.year] ?? 0;
          if (v < 0) {
            const c = (codes[d] ??= { value: 0, items: [] });
            c.value += v;
            c.items!.push(i.id);
          }
        }
      }
      const breach = Object.keys(codes).length > 0;
      return flag(rule, { status: breach ? "breach" : "ok", years: breach ? [last.year] : [], codes, detail: { phase_in: plan.phaseIn } });
    }
    default:
      return flag(rule, { status: "not-evaluated" });
  }
}

export function checkRules(ctx: CheckContext): Flag[] {
  return [...ctx.data.rules].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((r) => checkRule(r, ctx));
}
