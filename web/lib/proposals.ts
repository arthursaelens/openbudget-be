import type { Actor, Locale, Proposal } from "./data";
import { pick } from "./format";

export interface ProposalItem {
  id: string;
  title: string;
  summary: string;
  actors: { id: string; name: string; color?: string; role: string }[];
  level: string;
  status: string;
  type: string;
  date?: string;
  cofog: string[];
  direction?: string;
  hasIndependent: boolean;
  estimateCount: number;
  needsReview: boolean;
}

export function actorName(a: Actor | undefined, id: string, locale: Locale, short = false): string {
  if (!a) return id;
  return pick(short ? (a.short ?? a.name) : a.name, locale) || id;
}

export function toProposalItem(p: Proposal, actors: Map<string, Actor>, locale: Locale, needsReview = false): ProposalItem {
  return {
    id: p.id,
    title: pick(p.title, locale),
    summary: pick(p.summary, locale),
    actors: p.proposers.map((x) => ({
      id: x.actor,
      name: actorName(actors.get(x.actor), x.actor, locale, true),
      color: actors.get(x.actor)?.color,
      role: x.role,
    })),
    level: p.government_level,
    status: p.status,
    type: p.type,
    date: p.date,
    cofog: p.cofog,
    direction: p.direction,
    hasIndependent: p.estimates.some((e) => e.independent),
    estimateCount: p.estimates.length,
    needsReview,
  };
}

export const STATUSES = ["proposed", "in-government-agreement", "tabled", "adopted", "implemented", "rejected", "withdrawn"];
export const LEVELS = ["federal", "flemish", "walloon", "brussels", "french-community", "german-community", "local", "eu"];

/** Proposals linked to a COFOG code (a code also matches its children, e.g. GF07 -> GF0701). */
export function linkedToCofog(p: { cofog: string[] }, code: string): boolean {
  return p.cofog.some((c) => c === code || c.startsWith(code));
}
