/**
 * Federal budget vs realised spending per department (BOSA). Pure helpers, safe for client and server.
 * Federal state only, cash basis (liquidation credits): never combine with Eurostat/ESA figures.
 */
import type { Locale } from "./data";
import { pctChange } from "./history";

type Amounts = {
  initial_cl_keur: number;
  adjusted_cl_keur: number;
  realised_cl_keur: number;
};
interface Unmatched {
  budget_only_adjusted_cl_keur: number;
  budget_only_initial_cl_keur: number;
  realised_only_cl_keur: number;
}
interface SourceRef {
  publisher: string;
  url: string;
  file: string;
  /** page that lists the file (when url is the file itself) */
  page?: string;
  retrieved?: string | null;
  reference_date?: string | null;
}
interface MatchRate {
  budget_abs_share_matched: number | null;
  realised_abs_share_matched: number | null;
}

/** Raw JSON as written by pipeline/openbudget/bosa.py (amounts in thousands of euro). */
export interface FederalRaw {
  year: number;
  generated_at: string;
  sources: { initial: SourceRef | null; adjusted: SourceRef | null; realised: SourceRef | null };
  match: { initial?: MatchRate; adjusted?: MatchRate };
  unmatched_lines: { code: string; section: string; match: "budget_only" | "realised_only"; label: { nl: string; fr: string } }[] &
    Partial<Amounts>[];
  sections: (Amounts & {
    code: string;
    label: { nl: string; fr: string; de?: string; en: string };
    /** null = counted; "repayment" / "securities" = section 51 parts left out of the totals */
    excluded: "repayment" | "securities" | null;
    unmatched: Unmatched;
    /** what the counted public-debt row is made of (section 51 only) */
    components?: (Amounts & { kind: "interest" | "other"; label: { nl: string; fr: string; de?: string; en?: string } })[];
    programmes: (Amounts & {
      code: string;
      label: { nl: string; fr: string };
      division_label: { nl: string; fr: string } | null;
      main_allocation?: { nl: string; fr: string };
      unmatched: Unmatched;
    })[];
  })[];
}

export interface Fig {
  /** million euro, liquidation credits / realised liquidations */
  initial: number;
  adjusted: number;
  realised: number;
  /** provisional credits for the whole year (2019, 2020: no budget voted); 0 otherwise */
  provisional?: number;
  /** true when the source does not give this actual (e.g. debt row in general-account years): show "–" */
  realisedUnknown?: boolean;
  /** upper bound of the actual when it is only known as a range (general-account years: debt row); `realised` is then the lower bound */
  realisedHigh?: number;
  /** million euro on lines without a partner in the other file (kept in the figures above) */
  budgetOnly: number;
  realisedOnly: number;
}
export interface FedProgramme extends Fig {
  code: string;
  label: { nl: string; fr: string; de?: string; en?: string };
  division: { nl: string; fr: string } | null;
  /** label of the programme's largest basic allocation */
  main: { nl: string; fr: string } | null;
}
export interface FedSection extends Fig {
  code: string;
  label: { nl: string; fr: string; de?: string; en?: string };
  excluded: "repayment" | "securities" | null;
  components?: { kind: "interest" | "other"; label: { nl: string; fr: string; de?: string; en?: string }; initial: number; adjusted: number; realised: number }[];
  programmes: FedProgramme[];
}
export interface FedUnmatchedLine {
  code: string;
  section: string;
  kind: "budget_only" | "realised_only";
  label: { nl: string; fr: string };
  initial: number;
  adjusted: number;
  realised: number;
}
export interface FedYear {
  year: number;
  generatedAt: string;
  /** "line": actual per basic allocation (BOSA); "section": actual per department only (general account); "none": no actual yet */
  realisedLevel?: "line" | "section" | "none";
  sources: FederalRaw["sources"] & { provisional?: SourceRef | null };
  match: FederalRaw["match"];
  sections: FedSection[];
  unmatchedLines: FedUnmatchedLine[];
}

const mio = (keur: number | undefined) => (keur ?? 0) / 1000;

function fig(a: Amounts, u: Unmatched): Fig {
  return {
    initial: mio(a.initial_cl_keur),
    adjusted: mio(a.adjusted_cl_keur),
    realised: mio(a.realised_cl_keur),
    budgetOnly: mio(u.budget_only_adjusted_cl_keur || u.budget_only_initial_cl_keur),
    realisedOnly: mio(u.realised_only_cl_keur),
  };
}

/** Compact view for the page: sections and programmes only (allocations stay in the JSON). */
export function toView(raw: FederalRaw): FedYear {
  return {
    year: raw.year,
    generatedAt: raw.generated_at,
    sources: raw.sources,
    match: raw.match,
    sections: raw.sections.map((s) => ({
      code: s.code,
      label: s.label,
      excluded: s.excluded,
      components: s.components?.map((c) => ({ kind: c.kind, label: c.label, initial: mio(c.initial_cl_keur), adjusted: mio(c.adjusted_cl_keur), realised: mio(c.realised_cl_keur) })),
      ...fig(s, s.unmatched),
      programmes: s.programmes.map((p) => ({
        code: p.code,
        label: p.label,
        division: p.division_label,
        main: p.main_allocation ?? null,
        ...fig(p, p.unmatched),
      })),
    })),
    unmatchedLines: (raw.unmatched_lines as unknown as Record<string, unknown>[]).map((u) => ({
      code: u.code as string,
      section: u.section as string,
      kind: u.match as "budget_only" | "realised_only",
      label: u.label as { nl: string; fr: string },
      initial: mio(u.initial_cl_keur as number),
      adjusted: mio(u.adjusted_cl_keur as number),
      realised: mio(u.realised_cl_keur as number),
    })),
  };
}

/** Labels exist in NL and FR only (the sources have no English or German): EN and DE fall back to FR, then NL. */
export function fedLabel(l: { nl?: string; fr?: string; de?: string; en?: string }, locale: Locale): string {
  if (locale === "en") return l.en ?? l.fr ?? l.nl ?? "";
  if (locale === "de") return l.de ?? l.fr ?? l.nl ?? "";
  return (locale === "nl" ? (l.nl ?? l.fr) : (l.fr ?? l.nl)) ?? "";
}
export const labelIsFallback = (l: { en?: string; de?: string }, locale: Locale) =>
  (locale === "en" && !l.en) || (locale === "de" && !l.de);

export type SortKey = "name" | "initial" | "adjusted" | "realised" | "vsAdjusted" | "vsInitial";
export type SortDir = "asc" | "desc";

type Cmp = { initial: number; adjusted: number; realised: number };
/** Realised spending relative to a budget, in %. Null when the budget is not positive. */
export const realisedVs = (r: Cmp, base: "adjusted" | "initial"): number | null => (r[base] > 0 ? pctChange(r.realised, r[base]) : null);

export function sortRows<T extends Cmp & { code: string }>(rows: T[], key: SortKey, dir: SortDir, nameOf: (r: T) => string, locale: string): T[] {
  const sign = dir === "asc" ? 1 : -1;
  const val = (r: T): number | null =>
    key === "vsAdjusted" ? realisedVs(r, "adjusted") : key === "vsInitial" ? realisedVs(r, "initial") : key === "name" ? null : r[key];
  return [...rows].sort((a, b) => {
    if (key === "name") return sign * nameOf(a).localeCompare(nameOf(b), locale);
    const x = val(a);
    const y = val(b);
    if (x === null && y === null) return a.code.localeCompare(b.code);
    if (x === null) return 1; // missing values always last
    if (y === null) return -1;
    return x === y ? a.code.localeCompare(b.code) : sign * (x - y);
  });
}

/** Totals of the counted sections (section 51 repayments and purchases of securities are left out). */
export function sumSections(sections: FedSection[]): Fig {
  const used = sections.filter((s) => !s.excluded);
  const add = (k: "initial" | "adjusted" | "realised" | "provisional" | "budgetOnly" | "realisedOnly") => used.reduce((a, s) => a + (s[k] ?? 0), 0);
  const ranged = used.some((s) => s.realisedHigh !== undefined);
  return {
    initial: add("initial"), adjusted: add("adjusted"), realised: add("realised"), provisional: add("provisional"),
    budgetOnly: add("budgetOnly"), realisedOnly: add("realisedOnly"),
    // a range as soon as one counted row is one (lower bounds add up to the lower bound of the total)
    realisedHigh: ranged ? used.reduce((a, s) => a + (s.realisedHigh ?? s.realised), 0) : undefined,
    // the total is unknown as soon as one counted row is
    realisedUnknown: used.some((s) => s.realisedUnknown) || undefined,
  };
}

/** Deviation of actual spending from the adjusted budget that earns an explanation ("i"): above this share and amount. */
export const DEVIATION_PCT = 10;
export const DEVIATION_MIN_MIO = 5;

/** Actual vs adjusted budget when it deviates noticeably, else null. Negative = below budget. */
export function notableDeviation(f: { adjusted: number; realised: number }): number | null {
  const d = f.adjusted > 0 ? pctChange(f.realised, f.adjusted) : null;
  return d !== null && Math.abs(d) > DEVIATION_PCT && Math.abs(f.realised - f.adjusted) >= DEVIATION_MIN_MIO ? d : null;
}

/** Programmes that contribute most to the gap between actual and adjusted budget (computed, no interpretation). */
export function topContributors(programmes: FedProgramme[], n = 3): { programme: FedProgramme; diff: number }[] {
  return programmes
    .map((programme) => ({ programme, diff: programme.realised - programme.adjusted }))
    .filter((c) => Math.abs(c.diff) >= 0.5)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, n);
}

/** Amounts of the sections that are left out of the totals, per kind. */
export function excludedAmounts(sections: FedSection[]): Record<"repayment" | "securities", Fig> {
  const zero = (): Fig => ({ initial: 0, adjusted: 0, realised: 0, provisional: 0, budgetOnly: 0, realisedOnly: 0 });
  const out = { repayment: zero(), securities: zero() };
  for (const s of sections) {
    if (!s.excluded) continue;
    for (const k of ["initial", "adjusted", "realised", "provisional"] as const) out[s.excluded][k] = (out[s.excluded][k] ?? 0) + (s[k] ?? 0);
    if (s.realisedUnknown) out[s.excluded].realisedUnknown = true;
  }
  return out;
}

export type Version = "initial" | "adjusted" | "provisional";
export const versionSlug = (year: number, v: Version) => `${year}-${v}`;
export function parseVersionSlug(slug: string): { year: number; version: "initial" | "adjusted" } | null {
  const m = /^(\d{4})-(initial|adjusted)$/.exec(slug);
  return m ? { year: Number(m[1]), version: m[2] as "initial" | "adjusted" } : null;
}
/** Amount of a budget version on a row (provisional credits are 0 when absent). */
export const budgetOf = (f: Fig, v: Version): number => (v === "provisional" ? (f.provisional ?? 0) : f[v]);

export interface SectionPoint extends Fig {
  year: number;
}
/** One department over the available years (ascending). */
export function sectionSeries(years: FedYear[], code: string): { label: FedSection["label"]; excluded: FedSection["excluded"]; points: SectionPoint[] } | null {
  const pts: SectionPoint[] = [];
  let first: FedSection | undefined;
  for (const y of years) {
    const s = y.sections.find((x) => x.code === code);
    if (!s) continue;
    first ??= s;
    pts.push({ year: y.year, initial: s.initial, adjusted: s.adjusted, realised: s.realised, budgetOnly: s.budgetOnly, realisedOnly: s.realisedOnly });
  }
  return first ? { label: first.label, excluded: first.excluded, points: pts } : null;
}

/** A government with the budget versions (year + kind) of its time that have data; strings are already localised. */
export interface FedGov {
  id: string;
  name: string;
  start: string;
  end?: string;
  parties: { id: string; label: string; color?: string }[];
  /** caretaker (lopende zaken) from this date */
  caretakerFrom?: string;
  versions: FedGovVersion[];
}
/** A bill behind a budget version, with the government that tabled it (localised). */
export interface FedLawRef {
  dossier: string;
  title: string;
  url: string;
  submitted: string;
  vote?: string;
  govName: string;
  caretaker: boolean;
}
/** A budget version under a government; kind "nobudget" is a year without an approved budget (status + source only). */
export interface FedGovVersion {
  year: number;
  kind: Version | "nobudget";
  laws: FedLawRef[];
  /** provisional-twelfths laws that carried the year before this budget was tabled */
  context: FedLawRef[];
  note?: string;
  /** has revenue data but no expenditure data: offered on the Revenue and Balance tabs only */
  revenueOnly?: boolean;
  status?: string;
  since?: string;
}

/** The programme whose own year-on-year change is most of a department's increase in actual spending, if there is one.
 * A programme missing last year counts as coming from zero (programme codes can change between years). */
export function dominantIncrease(section: FedSection, prev: FedSection | undefined): { programme: FedProgramme; prevRealised: number; increase: number; share: number } | null {
  if (!prev) return null;
  const increase = section.realised - prev.realised;
  if (increase < 1000) return null;
  const prevBy = new Map(prev.programmes.map((p) => [p.code, p.realised]));
  const ranked = section.programmes
    .map((programme) => ({ programme, prevRealised: prevBy.get(programme.code) ?? 0 }))
    .map((c) => ({ ...c, change: c.programme.realised - c.prevRealised }))
    .sort((x, y) => y.change - x.change);
  const top = ranked[0];
  if (!top || top.change / increase < 0.5) return null;
  return { programme: top.programme, prevRealised: top.prevRealised, increase, share: top.change / increase };
}
