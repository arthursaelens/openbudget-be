# openbudget-be

Open-source (MIT), strictly non-partisan webapp about Belgian public finances:
1. the budget top-down (revenue / expenditure / balance → COFOG domain → sub-domain),
   compared with peer countries (NL, DK, AT, DE, SE, EU-27);
2. political proposals that affect the budget: what they are, who proposed them, and what
   they cost according to whom.

Motivation: politicians make claims (e.g. about taxing millionaires, the budget deficit) that
citizens can't check. The site brings the data together; it does not make claims itself.
Credibility depends on visible neutrality: equal treatment of all parties, a source for every
number.

Repo: git@github.com:arthursaelens/openbudget-be.git (branch `main`).

## Decisions (made 2026-11-28)

- UI in **NL + FR + EN** (both communities; NL-only would look Flemish-biased).
- **Next.js static site + Python data pipeline** that writes JSON; no database, no runtime API calls.
- **Proposals are curated YAML files** in `content/`, added and corrected via pull requests.
- **Licence: MIT** (LICENSE file still to be added).
- "The real thing, not an MVP". Build work is delegated to Sonnet/Haiku subagents; the main
  session plans, reviews and integrates.
- Proposal titles use the proposer's own name for the measure (e.g. "millionairstaks"),
  attributed to them; summaries stay neutral.
- Sign convention: `amount_mio_eur` = impact on the budget balance. Savings and extra revenue
  are **positive**; extra spending and tax cuts are **negative**.
- Each proposal needs ≥ 2 sources from distinct publishers.

## Layout

```
pipeline/   Python package `openbudget` (uv): Eurostat + NBB fetchers, JSON-stat decoder,
            transform, content compiler, verifier (verify.py, units.py, sources.py)
data/raw/          cached API responses and fetched sources (gitignored)
data/generated/    JSON consumed by the website (committed): meta, labels, expenditure/,
                   revenue/, fiscal/, subsectors/BE.json, proposals.json, verification.json
content/    proposals/*.yaml (40), actors/*.yaml (22), schema/*.json, validate.py
web/        Next.js 16, React 19, Tailwind 4, Recharts 3, TS strict, static export → web/out
docs/       ARCHITECTURE.md (binding spec + data contracts), METHODOLOGY.md, CONTRIBUTING.md,
            research/01-existing-platforms.md, 02-data-sources.md, 03-proposals-data.md
.github/workflows/  data.yml (monthly data refresh → PR), verify.yml (verify on PRs)
```

## Commands

```bash
cd pipeline
uv run python -m openbudget build            # fetch (cached) + transform + compile content
uv run python -m openbudget build --refresh  # ignore cache
uv run python -m openbudget build --offline
uv run python -m openbudget verify [--offline] [--only ID] [--write-status]
uv run python -m openbudget validate
uv run pytest -q                             # 41 tests

python3 content/validate.py                  # schema + references + sign check

cd web
npm run dev          # localhost:3000
npm run build        # static export to web/out (≈438 pages)
npm run lint && npm test && npm run typecheck
OPENBUDGET_FORCE_FIXTURES=1 npm run build    # build against web/fixtures (fictional data)
```

Serve the build locally: `python3 -m http.server 4173 --directory web/out`.

## Data sources (where the numbers come from)

- **Eurostat** (no API key, JSON-stat): `gov_10a_exp` (COFOG L1+L2, by sector), `gov_10a_main`,
  `gov_10a_taxag`, `gov_10dd_edpt1`. Budget, peers, deficit, debt.
  COFOG data ends **2024**; fiscal/revenue data run to **2025**. The UI must label both years.
- **NBB.Stat** SDMX (`DF_NFGOV_NET_DISS`): Belgian split by government entity (Flemish Community,
  Walloon Region, Brussels, French/German Community, local by region...). Loaded in
  subsectors/BE.json, not yet used by any page.
- **Federaal Planbureau** 2024 costing of party programmes (dc2024.be per-party PDFs): source of
  33 proposal estimates. Parties estimate their measures, the FPB *validates*; mostly the 2029
  "budgettaire impuls", static. Parties chose which measures (max 30) to submit → selection bias.
- **Rekenhof** report on the 2025 federal budget (DOC 56 0853/004, dekamer.be): government
  figures for the 6 government-agreement measures, sometimes with a Rekenhof recalculation.
- Second sources: party programmes, VRT, La Libre, Brussels Times (confirm the measure exists,
  not the amount).
- Federal/regional budget documents are PDF only (no API); data.gov.be and begroting.be block bots.

## Data pitfalls

- **Never sum subsectors** S1311–S1314 to get the total; S13 is consolidated, they are not
  (BE 2024: subsectors sum 477k vs S13 335k MIO_EUR).
- S1312 = communities + regions combined. S1314 social security is outside the federal budget.
- Never mix ESA (Eurostat) figures with cash-budget figures in one chart.
- Interest (D41PAY) exists only on TOTAL, not per COFOG domain.
- Known test values: BE 2025 deficit B9 = −5.2 % GDP, debt GD = 108.1 %; GF07 2024: BE 8.0, NL 7.3, AT 9.5.

## Proposal content model and verification

Spec: docs/ARCHITECTURE.md. Key points:
- Estimates are separate from proposals (0..n per proposal), each with estimator, `independent`,
  `amount_mio_eur`, horizon, basis (static/dynamic), confidence, `quote` (verbatim from the
  source), `source_location`, `amount_in_source` (as written, e.g. "1,2 mld euro"), `one_off`.
- `review_status`: draft | machine-verified | human-verified. Only *-verified should be published.
  All 40 proposals are currently `draft`. `--write-status` sets machine-verified, never human-verified.
- `review_notes`: findings from manual checks (check: magnitude | figure-choice | classification |
  independence | source-support; trilingual text), shown on the proposal page as a callout.
- `verify` checks: sign vs direction, unit parsing of `amount_in_source`, magnitude vs COFOG
  spending (> 5% of total or > 50% of domain → manual), quote present in fetched source (HTML/PDF,
  fuzzy ≥ 0.9) and containing the number, ≥ 2 distinct publishers, staleness (> 6 months → warning).
  Bot-blocked sources → needs-manual-check.

Current result: 40 proposals, 37 pass, 3 needs-manual-check, 0 fail.

### Limits of verification (important)

The verifier checks that a number really appears in the source, not that it is the right or most
representative number, nor that a source describes the proposal. Human review stays necessary.
Examples found in this session:
- **Defence 2% GDP** (be-fed-2025-defensie-2-pct-bbp): shows gross −4,070 m; government says the
  net 2029 effect is only 27 m after financing. Should get a separate net estimate.
- **Employment payback effects** (be-fed-2025-terugverdieneffecten-werkgelegenheid): 7,886.2 m
  (government) / 7,074 m (Rekenhof); filed under GF1005 unemployment, which is only partly right.
- **Groen energy-efficient housing** (groen-2024-energiezuinige-woningen): −1,400 m/yr = 58% of GF06;
  party estimate validated by FPB, so "independent" is too generous.
- Second source doesn't confirm the specific figure for le-2024-creches-places (no "35.000 places"),
  ecolo-2024-allocations-110-pct-seuil-pauvrete (no "110%"), mr-2024-defense-2-pct-10-ans (no "10 years").

## Open items

- [ ] Commit and push (nothing committed yet). Add MIT LICENSE.
- [ ] Rule "record every figure the source gives" (gross/net, every horizon, static/dynamic) as
      separate estimates instead of picking one. Proposed, not yet decided.
- [ ] Finer independence label: "calculated by FPB" vs "validated by FPB" vs "government figure".
- [ ] Human review of all 40 proposals (≈ 5–10 min each), ideally also by someone from another
      political side; start with the 6 above.
- [ ] Native-speaker review of the NL COFOG labels (written by an agent) and FR/NL wording parity.
- [ ] Dates: FPB proposals use 2024-05-07 (FPB publication date); Arizona agreement date
      2025-01-31 came from a search snippet; MR/Les Engagés programme dates guessed from upload paths.
- [ ] Web: /budget page is ≈ 1.3 MB HTML per locale (data embedded); subsectors/BE.json unused;
      proposal filters not in URL; no 404 page or favicon; dark mode and keyboard navigation untested.
- [ ] Federal budget lines below COFOG L2: only from PDFs, manual mapping (not started).
- [ ] Brand/site name: "openbudget" is common in civic tech (OpenBudgets.eu, OpenBudgets.brussels).

## Working conventions

- Every figure in the UI links to its source and shows the data year; provisional values marked.
- Same treatment for every party; don't let one party have far more or fewer proposals.
- Watch for language bias: francophone parties ended up with weaker sourcing at first because
  agents found mostly Dutch-language press; search FR press (Le Soir, RTBF, L'Echo, La Libre) too.
- Agents must only cite pages they actually opened; never invent figures or URLs. If an amount
  can't be verified, use `estimates: []` (UI shows "no independent estimate").
- Neutral colours in budget charts; party colours only on party badges.
- Don't commit or push without explicit approval.
- Note: the site renders fine at narrow widths; a "cut-off" page seen earlier was the
  Playwright-controlled browser (fixed viewport), not a layout bug.
