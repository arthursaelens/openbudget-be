/**
 * Party overlap: which parties' measures are in the user's plan. Deliberately no score,
 * no ranking: counts per party, alphabetical (see tracking issue #47).
 */
import type { PartyOverlap, Plan, ProposalLike } from "./types";

const AUTHOR_ROLES = new Set(["author", "co-author"]);

/** Proposal ids that are part of the plan: added ones + in-baseline ones not scrapped. */
export function plannedIds(plan: Plan, includesProposals: string[]): Set<string> {
  const scrapped = new Set(plan.scrap);
  return new Set([...Object.keys(plan.add), ...includesProposals.filter((id) => !scrapped.has(id))]);
}

export function partyOverlap<A extends { id: string; type: string }>(
  plan: Plan,
  includesProposals: string[],
  proposals: Pick<ProposalLike, "id" | "proposers">[],
  actors: A[],
  nameOf: (a: A) => string,
): PartyOverlap[] {
  const planned = plannedIds(plan, includesProposals);
  const scrapped = new Set(plan.scrap);
  const parties = actors.filter((a) => a.type === "party");
  return parties
    .map((a) => {
      const authored = proposals.filter((p) => p.proposers.some((x) => x.actor === a.id && AUTHOR_ROLES.has(x.role)));
      const supported = proposals.filter((p) => p.proposers.some((x) => x.actor === a.id && x.role === "supporter"));
      return {
        actor: a.id,
        authored: {
          total: authored.length,
          inPlan: authored.filter((p) => planned.has(p.id)).map((p) => p.id),
          notInPlan: authored.filter((p) => !planned.has(p.id)).map((p) => p.id),
        },
        supported: {
          total: supported.length,
          inPlan: supported.filter((p) => planned.has(p.id)).map((p) => p.id),
          scrapped: supported.filter((p) => scrapped.has(p.id)).map((p) => p.id),
        },
        _name: nameOf(a),
      };
    })
    .filter((o) => o.authored.total + o.supported.total > 0)
    .sort((x, y) => x._name.localeCompare(y._name))
    .map((o) => ({ actor: o.actor, authored: o.authored, supported: o.supported }));
}
