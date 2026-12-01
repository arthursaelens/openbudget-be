/**
 * Data contract for data/generated/simulator.json and the simulator engine's inputs/outputs.
 * See docs/ARCHITECTURE.md ("Simulator") and the tracking issue #47.
 *
 * Sign convention (same as proposals): a positive amount improves the budget balance.
 */
import type { Estimate, L10n, Proposal } from "../data";

/** What the engine needs from a proposal (the page sends a slimmed-down copy to the client). */
export type ProposalLike = Pick<Proposal, "id" | "proposers" | "cofog" | "direction"> & {
  estimates: Pick<Estimate, "estimator" | "independent" | "amount_mio_eur" | "horizon_year" | "basis">[];
};

export type RuleLevel = "eu-law" | "eu-exception" | "political-commitment" | "realism";

export type RuleCheck =
  | "deficit-max" // params: threshold_pc_gdp
  | "debt-max" // params: threshold_pc_gdp
  | "debt-reduction" // params: above_pc_gdp, min_avg_reduction_pp
  | "net-expenditure" // params: tolerance_pc_gdp (deviation vs the baseline trajectory)
  | "balance-target" // params: targets {year: balance % GDP}; escape-clause exemption applies
  | "escape-clause-defence" // params: max_pc_gdp, from_year, to_year (used by net-expenditure)
  | "defence-min" // params: threshold_pc_gdp, target_year?
  | "peer-range" // params: none (uses domain peer ranges)
  | "entitlement-cut"; // params: domains (COFOG codes)

export interface TrajectoryYear {
  balance_pc_gdp: number;
  debt_pc_gdp: number;
  gdp_mio_eur: number;
  interest_pc_gdp?: number | null;
  /** Defence spending, NATO definition, % GDP. */
  defence_pc_gdp?: number | null;
}

export interface Trajectory {
  id: string;
  label: L10n;
  publisher: string;
  /** Source id in SimulatorData.sources. */
  source: string;
  published?: string;
  /** What the figures cover, e.g. "General government (S13), ESA 2010". */
  scope?: L10n;
  years: Record<string, TrajectoryYear>;
}

/** Provenance of baseline figures; `derived` = calculated or assumed by openbudget. */
export interface BaselineNote {
  field: keyof TrajectoryYear;
  years: string[];
  source?: string;
  derived?: boolean;
  text: L10n;
}

/** Other published trajectories, shown as comparison lines only. */
export interface Comparison extends Omit<Trajectory, "years"> {
  years: Record<string, { balance_pc_gdp: number; debt_pc_gdp?: number | null }>;
}

export interface Baseline extends Trajectory {
  /** Proposal ids whose effect is already included in the baseline (can be scrapped). */
  includes_proposals: string[];
  /** Fallback implicit interest rate (fraction, e.g. 0.025) when interest_pc_gdp is missing. */
  implicit_interest_rate?: number | null;
  /** Source id for defence_pc_gdp when it comes from a different publisher (e.g. NATO). */
  defence_source?: string | null;
  notes?: BaselineNote[];
}

export type RuleParam = number | string | string[] | Record<string, number>;

export interface Rule {
  id: string;
  /** Display order. */
  order?: number;
  level: RuleLevel;
  check: RuleCheck;
  params: Record<string, RuleParam>;
  title: L10n;
  explanation: L10n;
  consequence: L10n;
  legal_basis: L10n;
  sources: string[];
}

export interface SimSource {
  id: string;
  title: string;
  url: string;
  publisher: string;
  date?: string;
}

export interface SimulatorData {
  fixture?: boolean;
  generated_at?: string;
  /** First year of the trajectory (already under way; no policy changes). */
  start_year: string;
  /** First year in which measures can take effect. */
  first_policy_year: string;
  end_year: string;
  baseline: Baseline;
  comparisons?: Comparison[];
  rules: Rule[];
  sources: SimSource[];
}

// ------------------------------------------------------------------ user plan

export type PhaseIn = "linear" | "immediate";

export interface Plan {
  /** Added proposals: proposal id -> index into its estimates array. */
  add: Record<string, number>;
  /** In-baseline proposals the user scraps (their effect is reversed). */
  scrap: string[];
  /**
   * The user's own assumptions, in mio EUR per year (at full effect, constant share of GDP
   * from first_policy_year on). Keys: COFOG L1 codes ("GF07": + = more spending) or revenue
   * codes ("D5": + = more revenue).
   */
  assumptions: Record<string, number>;
  phaseIn: PhaseIn;
}

export const EMPTY_PLAN: Plan = { add: {}, scrap: [], assumptions: {}, phaseIn: "linear" };

/** Per-domain context for realism checks (COFOG L1, % GDP, latest data year). */
export interface DomainContext {
  base_pc_gdp: number;
  peer_min: number;
  peer_max: number;
  year: string;
}

// ------------------------------------------------------------------ outputs

export type ItemKind = "added" | "scrapped" | "assumption";

export interface ItemEffect {
  kind: ItemKind;
  /** Proposal id, or assumption key. */
  id: string;
  /** Balance effect per year, mio EUR (+ improves the balance). */
  mio: Record<string, number>;
  /** Balance effect per year, % GDP. */
  pc: Record<string, number>;
  /** Spending change per COFOG L1 code per year in % GDP (+ = more spending), if attributable. */
  spending_pc: Record<string, Record<string, number>>;
  /** Estimate used (for proposals). */
  estimateIndex?: number;
  horizon?: string | null;
}

export interface YearResult {
  year: string;
  gdp_mio_eur: number;
  base_balance_pc: number;
  base_debt_pc: number;
  balance_pc: number;
  debt_pc: number;
  /** Change in the primary balance vs baseline (% GDP), split by origin. */
  added_pc: number;
  scrapped_pc: number;
  assumptions_pc: number;
  /** Extra interest on the extra debt (% GDP, negative = worse). */
  interest_pc: number;
  delta_balance_mio: number;
  extra_debt_mio: number;
  /** Defence spending change vs baseline (% GDP, + = more spending). */
  defence_delta_pc: number;
  defence_pc: number | null;
}

export interface Projection {
  years: YearResult[];
  items: ItemEffect[];
  /** Selected proposals that have no usable amount (shown, not counted). */
  unquantified: string[];
  /** Plan entries referring to unknown proposals (e.g. stale URLs). */
  ignored: string[];
}

export type FlagStatus = "ok" | "breach" | "not-evaluated" | "info";

export interface Flag {
  rule: Rule;
  status: FlagStatus;
  /** Years in which the rule is breached. */
  years: string[];
  /** Value checked per year (e.g. balance % GDP). */
  values: Record<string, number>;
  threshold?: number;
  /** Extra numbers for the explanation (e.g. avg reduction, exempted amount). */
  detail: Record<string, number | string>;
  /** The baseline itself breaches the rule in (some of) the same years. */
  baselineAlsoBreaches?: boolean;
  /** Target per year (balance-target). */
  targets?: Record<string, number>;
  /** Per-code results for domain-level checks (peer-range, entitlement-cut). */
  codes?: Record<string, { value: number; min?: number; max?: number; items?: string[] }>;
}

export interface PartyOverlap {
  actor: string;
  authored: { total: number; inPlan: string[]; notInPlan: string[] };
  supported: { total: number; inPlan: string[]; scrapped: string[] };
}
