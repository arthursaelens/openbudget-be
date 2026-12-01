# Methodology

This document applies to every proposal in `content/proposals/`, for every party and government alike.

## 1. Which proposals are included

A proposal is included if all of the following hold:

1. **Budget relevance.** It changes public revenue or expenditure. Where a source gives an amount, it is recorded as a yearly amount in EUR million; where no source does, the measure is still included, with its direction only (see section 5).
2. **Attributable.** It has a named proposer (a party, a government, or an institution) and a primary or official source that describes it.
3. **Documented independently.** It is described by at least two sources from distinct publishers (for example the Federaal Planbureau fiche plus a newspaper, or a Court of Audit report plus a newspaper). Entries that still have only one source are kept but flagged in the repository's review list until a second source is added. At least one of the sources must be freely accessible, so that readers can check it (see section 6).
4. **Same entry rule for all parties.**
   - Election-programme proposals: every measure that the Federaal Planbureau (FPB) costed in its 2024 exercise is eligible, because the FPB applied one procedure to all twelve parties of the Chamber.
   - Where the seed set cannot hold all of them, each party gets the same number of entries (target: three per party), chosen by two rules fixed in advance and applied identically: (a) a mix of revenue and spending measures where the party submitted both, and (b) preference for measures that were also reported in the press, so that a second source exists. Within those rules the choice must not depend on how favourable the measure is to a party.
   - Government measures: the main budget measures of a government agreement, taken from the official budget documents and the Court of Audit's comments on them.
5. **No judgement.** Titles reproduce the name the proposer uses for the measure (shown as attributed to them); summaries describe what is proposed and nothing else.

Coverage per party is reported in the repository so that imbalance is visible. A party with fewer entries is listed as such rather than padded.

## 2. Definitions

**Independent estimate.** An estimate by a body with no stake in the proposal: Federaal Planbureau (FPB), Hoge Raad van Financiën (HRF), Rekenhof (Court of Audit), Nationale Bank van België (NBB), European Commission, IMF, OECD, or academics without a party link. Estimates by the proposer, by a government for its own measures, or by a think tank tied to a party are `independent: false`. An independent body reporting a number that was originally computed by someone else is only labelled independent if it validated or recomputed it, and the note says so.

**FPB 2024 costing.** In the 2024 exercise each party submitted measures; the party estimated the budgetary impact and the FPB validated the estimate; unvalidated measures were excluded. Such an estimate is labelled FPB-validated, not FPB-originated.

**Static vs dynamic.** `static`: the direct, mechanical effect of the measure on the budget, with no change in behaviour or in the economy (the FPB "budgetary impulse" is of this type, before macroeconomic feedback). `dynamic`: includes behavioural or macroeconomic feedback (for example "payback effects" from higher employment). `unknown` if the source does not say.

**Sign convention.** `amount_mio_eur` is the yearly effect on the budget balance in EUR million. Savings and extra revenue are positive. Extra spending and tax cuts are negative. The `direction` field must match the sign.

**Horizon and one-off.** `horizon_year` is the year to which the amount refers (usually 2029, the end of the legislature). `one_off: true` marks a non-recurring amount (for example the sale of state holdings), which must not be read as a yearly effect. Share sales are also financial transactions that may not improve the ESA balance; this is noted in the entry.

**ESA vs cash budget.** ESA (European System of Accounts, as used by Eurostat) accounts on an accrual basis and on a consolidated general-government perimeter; a federal cash budget counts payments and receipts of one entity. Figures from the two are never combined in one chart. Proposal estimates are quoted as published and are not converted between the two bases; the note says which basis a source uses when it is stated.

**Consolidation.** Subsectors of general government (federal, communities and regions, local, social security) transfer money to each other. Their totals include those transfers, so adding them up double-counts. The platform never sums subsectors to obtain the general-government total; it uses the consolidated figure.

## 3. How estimates are shown

- Every estimate is shown with its estimator, an "independent" or "not independent" label, the amount with its sign, the horizon year, the basis (static, dynamic, unknown), a confidence level and a link to the source.
- Several estimates for one proposal are shown side by side. They are never averaged or summed, and the platform never replaces a source's figure with its own.
- If there is no independent estimate, the page says "no independent estimate". An empty list is preferred to a guess.
- Party claims (public statements about a proposal's effect, for example job creation) go in `claims`, attributed to the party, and are not shown as estimates.
- Confidence: `high` = independent body, the wording of the proposal matches, official horizon; `medium` = independent body but scope adapted, or a government figure checked by the Court of Audit; `low` = the figure is not checked, is contested by an independent body, or is a one-off or financial transaction.

## 4. Plans

A **plan** is a dated package of proposals with one proposer: a government agreement, a budget round, an election programme or a counter-proposal. A plan page shows, per budget domain, what the plan changes. It does not show what the whole budget would look like under the plan: that would require a baseline projection whose choice is itself contested.

- **Reconstructed plans.** Some plans are never published as one document, for example a prime minister's budget proposal during negotiations. We then assemble the plan from public statements and press reports. Such a plan is labelled "reconstructed from public statements, as of <date>", each measure keeps its own date and sources, and the plan is updated or marked superseded when statements change.
- **Same method for all.** When we reconstruct one actor's plan from interviews and press, we apply the same method, in the same period and to the same programmes and newspapers, to counter-proposals by other actors.
- **Coverage.** Each plan shows how many of its measures have an amount ("8 of 23 measures quantified"). A plan with few quantified measures is not "cheaper"; it is less documented.
- **Which estimate counts.** If a measure has several estimates, the plan uses the independent one; where that is not unique, the plan names the estimate it uses and the page links to the others.
- **Party positions** on plans (who supports or opposes them) are not shown yet. They will only be added with strict rules: on-record statements only, dated, quoted and sourced.

## 5. Measures without a figure

Many measures are announced without an amount. We never fill in a figure ourselves: an estimate made by this site would be a claim of our own.

- **Three levels of evidence**, always visible: an independent figure; a figure that is not independent (from the proposer, a government for its own measure, or a press report); and **direction only**, when no source gives an amount.
- A direction-only measure is shown as an arrow: ↑ or ↓ for spending or revenue in that domain. Arrows all have the same size; they do not say how large a measure is. A measure that abolishes a scheme is a labelled ↓, not a bigger arrow.
- Arrows are not netted: a cut and an increase in the same domain are shown as ↓ and ↑ side by side.
- Euros and arrows are never combined into one number. A plan has no grand total; at most the page shows "total of quantified measures: X" next to the number of measures without a figure, and only for figures with the same horizon and basis.
- A range from a source ("between 1 and 2 billion") is recorded as a range, not as its midpoint.
- Arrows describe spending or revenue (up or down); € bars describe the effect on the budget balance (see the sign convention). The legend on each page explains both.
- A measure that raises one thing and cuts another is split into two entries, each with its own direction.
- A direction-only measure still needs two sources and a verbatim quote stating what is proposed. Which domain it belongs to is our judgement and is checked in human review.

## 6. Sources

- **On the record vs reported.** A statement by the proposer (a published document, a speech, an interview) is attributed to the proposer. Content that a newspaper reports from documents or anonymous sources is attributed to the newspaper ("according to De Tijd") and marked as reported.
- **Paywalled sources** (for example De Tijd) may be used, with short quotes only, but every measure also needs a source that readers can open for free.
- **Television and radio** (for example De Afspraak, De Zevende Dag) are cited with programme, broadcast date, the time in the broadcast and a verbatim transcript of the quote. Broadcaster links expire, so the programme and date must identify the fragment on their own; an archive link is added where possible. Spoken amounts are recorded exactly as said ("around two billion"), as a range if the speaker gave one, and are never independent.
- Contributors only cite sources they have opened or watched themselves.

## 7. Verification rules

Each estimate carries `quote` (a verbatim excerpt of the source containing the figure), `source_location` (page, table or section), `amount_in_source` (the number and unit exactly as written) and `one_off`. The verify command (`python -m openbudget verify`) checks that:

1. the sign matches `direction`;
2. `amount_in_source` parses to `amount_mio_eur` within rounding (mld, miljard, milliard, bn, mio, miljoen, million; NL, FR and EN decimal separators);
3. the magnitude is plausible (flagged above 5% of total Belgian expenditure, or above 50% of the linked COFOG domain);
4. the `quote` appears in the fetched page or PDF and contains the number (unreachable or bot-blocked sources are marked "needs manual check");
5. the proposal has at least two sources from distinct publishers;
6. `last_reviewed` is not older than six months (warning);
7. a proposal with a paywalled source also has a freely accessible one;
8. video and audio sources have a programme, broadcast date and timestamp.

Paywalled, video and audio sources cannot be fetched automatically; their quotes are marked "needs manual check". For direction-only measures checks 1–3 do not apply and check 4 looks for the quote without a number.

`review_status` is `draft` (written by a person or tool, not yet checked), `machine-verified` (all automatic checks pass) or `human-verified` (a second person compared each figure with its source). All seed entries are `draft`.

## 8. Corrections policy

- Anyone can report an error through an issue or a pull request (see `CONTRIBUTING.md`). A factual correction backed by a source is merged after a check by a maintainer other than the author.
- When a source is revised or withdrawn, the estimate is updated or removed and `last_reviewed` changed. Superseded figures are kept in git history; a visible note is added to the entry if the change is material.
- Requests from a party to change wording are treated like any other: they are accepted when they correct a misdescription of what is proposed, and not when they ask for a different framing or for a figure to be removed that is correctly sourced. The party's own figures can be added as a claim or, if it is the only figure, as a non-independent estimate.
- Errors found by maintainers are corrected in the same way and mentioned in the commit message.

## 9. Known limitations

- **Party-chosen measures.** The FPB 2024 costing only covers measures the parties chose to submit (at most 30 each), within eight policy categories; measures outside these (for example foreign policy, education or security in general) are not costed, and some submitted measures could not be modelled. Coverage differs by party and says nothing about the rest of a programme.
- **One election cycle.** The costings are from the 2024 programmes; the coalition agreement of 2025 superseded most of them.
- **Not comparable one-to-one.** Wording, scope, start dates and horizon differ across measures; the FPB measured healthcare growth norms against its own projection rather than the current norm. Amounts for different measures must not be added up: they overlap and interact.
- **Government figures are not independent.** The Court of Audit has stated that some government estimates (for example payback effects of higher employment) are insufficiently substantiated. Such estimates are shown as the government's own, next to the Court's remarks, and a Court recalculation is added as a separate estimate only if one is published.
- **Secondary reporting.** Some independent figures (for example an FPB result of March 2025 for the unemployment-benefit limit) are known to us only through the Court of Audit's report; they are labelled accordingly.
- **Dates.** For election-programme measures `date` is the publication date of the FPB results (7 May 2024), not the date the party first made the proposal. For the 2025 government agreement it is the date of the final agreement reported by the press (31 January 2025).
- **Press sources.** For election programmes and the 2025 government agreement, press articles were used as secondary sources and for cross-checking, not quoted in `estimates`. In reconstructed plans a press report or interview can be the only source of an amount; such estimates are never independent and are labelled with their source.
- **Reconstructed plans are snapshots.** They reflect public statements up to their `as of` date, may miss measures that were not reported, and can be overtaken by negotiations.
- **No breakdown by level of government.** We looked at showing spending per level of government (federal, communities and regions, local, social security). We don't, because the available data is insufficient for a reliable breakdown: Eurostat's figures per subsector (S1311–S1314) are not consolidated, so they include transfers between levels and don't add up to the total (Belgium 2024: €477 bn summed vs €335 bn consolidated), and the National Bank's breakdown by government entity (NBB.Stat DF_NFGOV_NET_DISS) has no split by function. All budget figures therefore cover general government as a whole (S13, consolidated).
- **Volunteer maintenance.** Entries can be out of date; each carries `last_reviewed`.
