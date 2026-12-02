/**
 * Build-time data loader. Reads data/generated/*.json (or web/fixtures/ when the real
 * data is not there yet). Only import this module from server code (pages, layouts).
 */
import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import type { HomeCounter } from "./home";
import type { FederalRaw } from "./federal";
import type { RevenueRaw } from "./federalRevenue";
import type { BalanceRaw } from "./federalBalance";
import type { FederalBudgetRaw, FederalHistoryRaw } from "./federalHistory";

export type Locale = "nl" | "fr" | "de" | "en";
export type L10n = Partial<Record<Locale, string>>;
export type Unit = "pc_gdp" | "mio_eur" | "pc_tot";

export interface SourceInfo {
  id: string;
  name: string;
  url: string;
  updated?: string;
  licence?: string;
}
export interface Meta {
  fixture?: boolean;
  generated_at: string;
  latest_year: string;
  latest_year_by_geo?: Record<string, string>;
  geos: string[];
  sources: SourceInfo[];
}
export type LabelGroup = Record<string, L10n>;
export interface Labels {
  cofog: LabelGroup;
  sector: LabelGroup;
  revenue: LabelGroup;
  na_item: LabelGroup;
  geo: LabelGroup;
  [k: string]: LabelGroup;
}

export interface Cell {
  mio_eur: number | null;
  pc_gdp: number | null;
  pc_tot?: number | null;
}
/** sector -> code -> year -> value */
export type CellTree = Record<string, Record<string, Record<string, Cell>>>;
export interface CofogNode {
  code: string;
  parent: string | null;
  level: number;
}
export type FlagTree = Record<string, Record<string, Record<string, string>>>;
export interface Expenditure {
  geo: string;
  source: string;
  nodes: CofogNode[];
  values: CellTree;
  by_nature?: Record<string, Record<string, Record<string, Record<string, number | null>>>>;
  /** sector -> code -> year -> flag ("p" = provisional) */
  flags?: FlagTree;
}
export interface Revenue {
  geo: string;
  source: string;
  items: { code: string; parent: string | null }[];
  values: CellTree;
  flags?: FlagTree;
}
export interface Fiscal {
  geo: string;
  source: string;
  values: CellTree;
  flags?: FlagTree;
}
export interface Subsectors {
  source: string;
  entities: { id: string; sector: string; label: L10n }[];
  values: Record<string, Record<string, Record<string, number | null>>>;
}

export type Direction =
  | "revenue-increase"
  | "revenue-decrease"
  | "spending-increase"
  | "spending-decrease"
  | "mixed";
export type Status =
  | "proposed"
  | "in-government-agreement"
  | "tabled"
  | "adopted"
  | "implemented"
  | "rejected"
  | "withdrawn";
export interface Estimate {
  estimator: string;
  independent: boolean;
  amount_mio_eur: number | null;
  horizon_year?: string | null;
  basis?: "static" | "dynamic" | "unknown" | null;
  confidence?: "high" | "medium" | "low" | null;
  source?: string | null;
  note?: L10n | null;
}
export interface ProposalSource {
  id: string;
  title: string;
  url: string;
  publisher?: string;
  date?: string;
  accessed?: string;
}
export interface Proposal {
  id: string;
  title: L10n;
  summary: L10n;
  proposers: { actor: string; role: string }[];
  government_level: string;
  type: string;
  date?: string;
  status: Status | string;
  cofog: string[];
  revenue_codes: string[];
  direction?: Direction | string;
  estimates: Estimate[];
  sources: ProposalSource[];
  claims?: { by: string; text: L10n; source?: string }[];
  last_reviewed?: string;
  review_notes?: { check: string; text: L10n }[];
}
export interface Actor {
  id: string;
  type: string;
  name: string | L10n;
  short?: string | L10n;
  language_community?: string;
  color?: string;
  website?: string;
  members_of?: string[];
}
export type VerifyStatus = "pass" | "manual" | "fail" | string;
export interface VerifyCheck {
  id: string;
  status: VerifyStatus;
  message: string;
  estimate?: number;
}
export interface VerificationEntry {
  /** "pass" | "needs-manual-check" | "fail" */
  status: string;
  checks: VerifyCheck[];
}
export type Verification = Record<string, VerificationEntry>;
export interface ProposalsData {
  proposals: Proposal[];
  actors: Actor[];
  index: { by_cofog: Record<string, string[]>; by_actor: Record<string, string[]> };
}

// ---------------------------------------------------------------- locations

export function dataLocation(): { dir: string; fixture: boolean } {
  const root = process.cwd();
  const override = process.env.OPENBUDGET_DATA_DIR;
  const real = override ?? path.resolve(root, "..", "data", "generated");
  const forceFixtures = process.env.OPENBUDGET_FORCE_FIXTURES === "1";
  if (!forceFixtures && fs.existsSync(path.join(real, "meta.json"))) {
    return { dir: real, fixture: false };
  }
  return { dir: path.resolve(root, "fixtures"), fixture: true };
}

const cache = new Map<string, unknown>();

function readJson<T>(rel: string, optional: true): T | null;
function readJson<T>(rel: string, optional?: false): T;
function readJson<T>(rel: string, optional = false): T | null {
  const { dir } = dataLocation();
  const file = path.join(dir, rel);
  if (cache.has(file)) return cache.get(file) as T | null;
  let value: T | null = null;
  if (fs.existsSync(file)) {
    value = JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } else if (!optional) {
    throw new Error(`openbudget: required data file missing: ${file}`);
  }
  cache.set(file, value);
  return value;
}

export function isFixtureData(): boolean {
  return dataLocation().fixture;
}

export function getMeta(): Meta {
  const m = readJson<Meta>("meta.json");
  return { ...m, fixture: m.fixture ?? dataLocation().fixture };
}
export function getLabels(): Labels {
  const raw = readJson<Partial<Labels>>("labels.json");
  return { cofog: {}, sector: {}, revenue: {}, na_item: {}, geo: {}, ...raw } as Labels;
}
export function getExpenditure(geo: string): Expenditure | null {
  return readJson<Expenditure>(`expenditure/${geo}.json`, true);
}
export function getRevenue(geo: string): Revenue | null {
  return readJson<Revenue>(`revenue/${geo}.json`, true);
}
export function getFiscal(geo: string): Fiscal | null {
  return readJson<Fiscal>(`fiscal/${geo}.json`, true);
}
/** Verification results keyed by proposal id ({} when the file is absent). */
export function getVerification(): Verification {
  return readJson<Verification>("verification.json", true) ?? {};
}
/** Federal budget per department (BOSA workbook), or null when no file for that year is committed. */
export function getFederal(year: number): FederalRaw | null {
  return readJson<FederalRaw>(`federal/expenditure-${year}.json`, true);
}
/** Budget years with federal data (committed under data/generated/federal/), ascending. */
export function getFederalYears(): number[] {
  const { dir } = dataLocation();
  const d = path.join(dir, "federal");
  if (!fs.existsSync(d)) return [];
  return fs
    .readdirSync(d)
    .map((f) => /^expenditure-(\d{4})\.json$/.exec(f)?.[1])
    .filter((y): y is string => !!y)
    .map(Number)
    .sort((a, b) => a - b);
}
/** Federal history per department 2017+ (federal/history.json), or null when not committed. */
export function getFederalHistory(): FederalHistoryRaw | null {
  return readJson<FederalHistoryRaw>("federal/history.json", true);
}
/** Older federal budget per basic allocation (federal/budget-<year>.json, 2017-2022), or null. */
export function getFederalBudget(year: number): FederalBudgetRaw | null {
  return readJson<FederalBudgetRaw>(`federal/budget-${year}.json`, true);
}
export interface Government {
  id: string;
  name: L10n;
  start: string;
  /** absent for the government in office */
  end?: string;
  resignation?: string;
  /** from this date the government was in caretaker mode */
  caretaker_from?: string;
  prime_minister: string;
  prime_minister_party?: string;
  parties: string[];
  source: { title: string; url: string; accessed?: string };
}
export interface BudgetLawDoc {
  dossier: string;
  title: string;
  submitted: string;
  chamber_vote?: string;
  law_date?: string;
  url: string;
  /** government in office on the submission date */
  government_id: string;
  /** that government was in caretaker mode (lopende zaken) on the submission date */
  caretaker: boolean;
}
/** One budget version: the bills that make it up and the government(s) that tabled them. */
export interface BudgetLaw {
  year: number;
  kind: "initial" | "adjusted" | "provisional";
  note?: string;
  laws: BudgetLawDoc[];
  /** provisional-twelfths laws that carried the year before this budget was tabled (information only) */
  context_laws?: BudgetLawDoc[];
  government_ids: string[];
}
/** A year without an approved budget (status drives the message on the federal page). */
export interface NoBudgetYear {
  year: number;
  status: "provisional_twelfths";
  since: string;
  laws: BudgetLawDoc[];
  government_ids: string[];
}
/** Federal governments and budget laws (content/governments.yaml, content/budget-laws.yaml). */
export function getGovernments(): { governments: Government[]; budget_laws: BudgetLaw[]; no_budget_years: NoBudgetYear[] } {
  return readJson<{ governments: Government[]; budget_laws: BudgetLaw[]; no_budget_years: NoBudgetYear[] }>("governments.json", true) ?? { governments: [], budget_laws: [], no_budget_years: [] };
}
/** Federal tax revenue (toelichting + FPS Finance) for a year, or null. */
export function getFederalRevenue(year: number): RevenueRaw | null {
  return readJson<RevenueRaw>(`federal/revenue-${year}.json`, true);
}
export function getFederalBalance(year: number): BalanceRaw | null {
  return readJson<BalanceRaw>(`federal/balance-${year}.json`, true);
}
/** Belgian population on 1 January per year (Eurostat demo_pjan), {} when the file is absent. */
export function getPopulation(): { values: Record<string, number>; source?: SourceInfo } {
  return readJson<{ values: Record<string, number>; source?: SourceInfo }>("population/BE.json", true) ?? { values: {} };
}
/** Belgian nominal GDP (ESA B1GQ), million euro per year; only a yardstick for the federal cash amounts. */
export function getGdp(): Record<string, number> {
  const f = getFiscal("BE");
  const out: Record<string, number> = {};
  for (const [y, c] of Object.entries(f?.values.S13?.B1GQ ?? {})) if (c?.mio_eur != null) out[y] = c.mio_eur;
  return out;
}
export function getSubsectors(): Subsectors | null {
  return readJson<Subsectors>("subsectors/BE.json", true);
}

type RawProposals =
  | Proposal[]
  | Partial<{
      proposals: Proposal[];
      actors: Actor[] | Record<string, Actor>;
      index: ProposalsData["index"];
    }>;

/** Tolerates `{proposals, actors, index}` or a bare array of proposals. */
export function getProposalsData(): ProposalsData {
  const raw = readJson<RawProposals>("proposals.json", true);
  const list = Array.isArray(raw) ? raw : (raw?.proposals ?? []);
  const proposals: Proposal[] = list.map((p) => ({
    ...p,
    proposers: p.proposers ?? [],
    cofog: p.cofog ?? [],
    revenue_codes: p.revenue_codes ?? [],
    estimates: p.estimates ?? [],
    sources: p.sources ?? [],
  }));
  const rawActors = Array.isArray(raw) ? [] : (raw?.actors ?? []);
  const actors: Actor[] = Array.isArray(rawActors)
    ? [...rawActors]
    : Object.entries(rawActors).map(([id, a]) => ({ ...a, id: a.id ?? id }));
  const known = new Set(actors.map((a) => a.id));
  const ensure = (id: string) => {
    if (!known.has(id)) {
      known.add(id);
      actors.push({ id, type: "unknown", name: id });
    }
  };
  for (const p of proposals) {
    p.proposers.forEach((x) => ensure(x.actor));
    p.estimates.forEach((e) => ensure(e.estimator));
  }
  const by_cofog: Record<string, string[]> = {};
  const by_actor: Record<string, string[]> = {};
  for (const p of proposals) {
    for (const c of p.cofog) (by_cofog[c] ??= []).push(p.id);
    for (const a of p.proposers) (by_actor[a.actor] ??= []).push(p.id);
  }
  return { proposals, actors, index: { by_cofog, by_actor } };
}

// ---------------------------------------------------------------- derived lists

/** All COFOG codes (L1 + L2) known for Belgium: the set of domain pages. */
export function getCofogCodes(): string[] {
  const be = getExpenditure("BE");
  return be ? be.nodes.filter((n) => n.code !== "TOTAL").map((n) => n.code) : [];
}
export function getActorIds(): string[] {
  return getProposalsData().actors.map((a) => a.id);
}
export function getProposalIds(): string[] {
  return getProposalsData().proposals.map((p) => p.id);
}
export function getSource(id: string): SourceInfo | undefined {
  return getMeta().sources.find((s) => s.id === id);
}

/**
 * Sources named by a dataset's `source` field, which may join several ids with "+"
 * ("eurostat_gov_10dd_edpt1+gov_10a_main"); later parts inherit the first part's prefix.
 */
export function getSources(joined: string): SourceInfo[] {
  const [first, ...rest] = joined.split("+").filter(Boolean);
  if (!first) return [];
  const prefix = first.slice(0, first.lastIndexOf("_gov_") + 1);
  const ids = [first, ...rest.map((r) => (getSource(r) ? r : `${prefix}${r}`))];
  return ids.map((id) => getSource(id)).filter((s): s is SourceInfo => !!s);
}

/** Home counter config from content/home.yaml (null when absent or malformed). */
export function getHomeCounter(): HomeCounter | null {
  const file = path.resolve(process.cwd(), "..", "content", "home.yaml");
  if (!fs.existsSync(file)) return null;
  const doc = yaml.load(fs.readFileSync(file, "utf8")) as { counter?: Partial<Omit<HomeCounter, "approved">> & { approved?: unknown } } | undefined;
  const c = doc?.counter;
  if (!c || typeof c.budget_year !== "number" || !c.sources?.deadline?.url) return null;
  const approved = c.approved instanceof Date ? c.approved.toISOString().slice(0, 10) : c.approved ? String(c.approved) : null;
  return { budget_year: c.budget_year, approved, sources: c.sources, status: c.status ?? {} };
}

export function clearDataCache(): void {
  cache.clear();
}
