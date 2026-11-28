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
