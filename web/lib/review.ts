import type { Proposal, Verification, VerificationEntry, VerifyCheck } from "./data";

/** Machine-verification statuses that need a human look. */
/**
 * Review mode shows internal review tooling: the /unverified page, "under manual review" badges,
 * review_notes callouts. On in `next dev`, or when NEXT_PUBLIC_REVIEW_MODE=1 at build time
 * (Amplify `dev` branch only). Off in production. Keep in sync with next.config.ts.
 */
export function reviewMode(): boolean {
  return process.env.NEXT_PUBLIC_REVIEW_MODE === "1" || process.env.NODE_ENV === "development";
}

/**
 * Whether ALL proposals (party proposals included) are published. All proposals are still
 * `draft`, so for now only review mode shows them. Change this one function when proposals get
 * human-verified.
 */
export function proposalsPublished(): boolean {
  return reviewMode();
}

/** A measure from the federal government agreement (De Wever government): proposed by the government itself. */
export function isGovernmentMeasure(p: Pick<Proposal, "type" | "proposers">): boolean {
  return p.type === "government-agreement" && p.proposers.some((x) => x.actor === "federal-government" && x.role === "government");
}

/**
 * Production shows only the government-agreement measures (with their detail pages); party
 * proposals, party pages and /unverified/ are review-mode only. These pages are generated for
 * proposals where this is true.
 */
export function proposalVisible(p: Pick<Proposal, "type" | "proposers">): boolean {
  return proposalsPublished() || isGovernmentMeasure(p);
}

/** Party (actor) pages and the /unverified/ page only exist when all proposals are published. */
export function actorPagesPublished(): boolean {
  return proposalsPublished();
}

/** Review notes callouts: review mode, or on the government measures that production shows. */
export function showReviewNotes(p: Pick<Proposal, "type" | "proposers">): boolean {
  return reviewMode() || isGovernmentMeasure(p);
}

const FLAGGED = new Set(["needs-manual-check", "fail"]);

/**
 * A proposal "needs a manual check" when its verification status is needs-manual-check or fail,
 * or when it carries review_notes (findings from a manual review).
 */
export function needsManualCheck(
  p: Pick<Proposal, "id" | "review_notes">,
  verification: Verification | Record<string, Pick<VerificationEntry, "status">>,
): boolean {
  const status = verification[p.id]?.status;
  return (status !== undefined && FLAGGED.has(status)) || (p.review_notes?.length ?? 0) > 0;
}

/** Verification checks that did not pass (status manual or fail). */
export function nonPassChecks(entry: VerificationEntry | undefined): VerifyCheck[] {
  return (entry?.checks ?? []).filter((c) => c.status !== "pass");
}

export function flaggedProposals<T extends Pick<Proposal, "id" | "review_notes">>(proposals: T[], verification: Verification): T[] {
  return proposals.filter((p) => needsManualCheck(p, verification));
}
