# openbudget-be — Architecture

Open-source webapp that shows the Belgian public budget top-down, compares it with peer
countries, and tracks political proposals: what they are, who proposed them, and what
they cost according to whom. UI in NL, FR, EN. Research: `docs/research/`.

## Principles

1. **Every number has a source.** No figure in the UI without a link to where it came from.
2. **Same treatment for every party.** Selection rules for proposals are written down in
   `docs/METHODOLOGY.md` and applied to all parties equally.
3. **Estimates are separate from proposals.** A proposal can have 0..n cost estimates, each
   labelled by who made it and whether that source is independent. "No independent estimate"
   is shown explicitly, never hidden.
4. **ESA (Eurostat) figures and cash-budget figures are never mixed** in one chart.
5. **Never sum subsectors** (S1311..S1314) to get the total; S13 is consolidated, they are not.

## Repo layout

```
pipeline/            Python 3.11+ data pipeline (uv / pyproject.toml)
  openbudget/        package: fetch (Eurostat, NBB), transform, validate, build
  tests/
data/
  raw/               cached API responses (gitignored)
  generated/         build output: JSON consumed by the website (committed)
content/
  proposals/*.yaml   one curated proposal per file
  actors/*.yaml      parties, governments, politicians
  schema/            JSON Schemas for content files
web/                 Next.js (App Router, TypeScript, static export)
docs/                ARCHITECTURE, METHODOLOGY, CONTRIBUTING, research
```

## Top-down structure ("per criterion")

```
Level 0  Belgium, general government (S13), year Y
         ├─ Revenue  (total, by type: PIT, VAT, social contributions, corporate, excise, ...)
         ├─ Expenditure (total)
         │    └─ COFOG L1 (10 domains: GF01..GF10)
         │         └─ COFOG L2 (groups, e.g. GF1002 old age)
         │              └─ linked proposals (by cofog code)
         └─ Balance: deficit (B9), debt (GD), interest (D41PAY)
Cross-cutting views on every node:
  - peers: BE vs NL, DK, AT, DE, SE, EU27_2020 (% GDP and % of total expenditure)
  - time series (2005..latest)
  - by government level: S1311 federal, S1312 communities+regions, S1313 local,
    S1314 social security (with the "not additive" warning)
  - economic nature: wages (D1), social benefits (D62/D632), interest (D41), investment (P51G)
```

## Data contracts (`data/generated/`)

All amounts: `mio_eur` (millions of EUR, nominal), `pc_gdp` (% of GDP), `pc_tot` (% of total
expenditure). Years are strings. Missing values are `null`, never 0.

`meta.json`
```json
{ "generated_at": "2026-11-28T12:00:00Z", "latest_year": "2025",
  "geos": ["BE","NL","DK","AT","DE","SE","EU27_2020"],
  "sources": [{ "id": "eurostat_gov_10a_exp", "name": "...", "url": "...", "updated": "2026-10-21", "licence": "..." }] }
```

`labels.json` — translations for codes
```json
{ "cofog": { "GF07": { "nl": "Gezondheid", "fr": "Santé", "en": "Health" } },
  "sector": { "S1311": { "nl": "Federale overheid", "fr": "...", "en": "..." } },
  "revenue": { "D211": {...} }, "na_item": { "D1": {...} },
  "geo": { "BE": {...} } }
```

`expenditure/{GEO}.json` — COFOG tree with values per sector and year
```json
{ "geo": "BE", "source": "eurostat_gov_10a_exp",
  "nodes": [ { "code": "TOTAL", "parent": null, "level": 0 },
             { "code": "GF07", "parent": "TOTAL", "level": 1 },
             { "code": "GF0701", "parent": "GF07", "level": 2 } ],
  "values": { "S13": { "GF07": { "2025": { "mio_eur": 1.0, "pc_gdp": 8.0, "pc_tot": 15.1 } } } },
  "by_nature": { "S13": { "GF07": { "2025": { "D1": 1.0, "D62": 1.0, "D41PAY": null, "P51G": 1.0 } } } },
  "flags": { "S13": { "GF07": { "2025": "p" } } } }
```

`revenue/{GEO}.json` — `{ geo, source, items: [{code, parent}], values: { S13: { code: { year: { mio_eur, pc_gdp } } } } }`

`fiscal/{GEO}.json` — `{ geo, source, values: { S13: { B9|GD|D41PAY|TE|TR|B1GQ: { year: { mio_eur, pc_gdp } } } } }`

`subsectors/BE.json` — NBB detail per government entity (Flemish Community, Walloon Region,
Brussels-Capital Region, French Community, German Community, ...) where available:
`{ source, entities: [{ id, sector, label: {nl,fr,en} }], values: { entity_id: { item: { year: mio_eur } } } }`

`proposals.json` — compiled, validated version of `content/` (see below), plus
`index.by_cofog`, `index.by_actor`.

## Proposal content model (`content/proposals/<slug>.yaml`)

```yaml
id: vooruit-2024-wealth-tax           # = filename without .yaml
title: { nl: "...", fr: "...", en: "..." }
summary: { nl: "...", fr: "...", en: "..." }   # neutral, factual, ≤ 400 chars
proposers:                           # ids from content/actors
  - actor: vooruit
    role: author                     # author | co-author | supporter | government
government_level: federal            # federal | flemish | walloon | brussels | french-community | german-community | local | eu
type: election-programme             # election-programme | government-agreement | bill | budget-measure | statement
date: "2024-03-01"
status: proposed                     # proposed | in-government-agreement | tabled | adopted | implemented | rejected | withdrawn
cofog: [GF01]                        # expenditure domains affected (may be empty for pure revenue)
revenue_codes: [D51]                 # revenue categories affected (may be empty)
direction: revenue-increase          # revenue-increase | revenue-decrease | spending-increase | spending-decrease | mixed
estimates:
  - estimator: fpb                   # actor id
    independent: true                # true only for FPB, HRF, Rekenhof, NBB, EC, IMF, OECD, academics without party link
    amount_mio_eur: 1000             # yearly budget impact, + improves balance, - worsens it
    horizon_year: "2029"
    basis: static                    # static | dynamic | unknown
    confidence: medium               # high | medium | low
    source: src-fpb-2024-vooruit
    note: { en: "..." }
sources:
  - id: src-fpb-2024-vooruit
    title: "..."
    url: "https://..."
    publisher: "Federaal Planbureau"
    date: "2024-04-xx"
    accessed: "2026-11-28"
claims:                              # optional: public statements about this proposal
  - by: vooruit
    text: { nl: "..." }
    source: src-...
last_reviewed: "2026-11-28"
review_status: draft                 # draft | machine-verified | human-verified (only *-verified is published)
```

### Verification rules (enforced by `python -m openbudget verify`, also in CI)

Each estimate additionally carries:

```yaml
    quote: "verbatim excerpt from the source that contains the figure"
    source_location: "p. 42, table 3"     # page / table / section
    amount_in_source: "1,2 mld euro"      # number + unit exactly as written
    one_off: false                        # one-off vs structural
```

Checks (any failure blocks `machine-verified`):
1. **Sign**: amounts are budget-balance impact. Savings and extra revenue are positive;
   extra spending and tax cuts are negative. `direction` must match the sign
   (spending-increase / revenue-decrease ⇒ < 0; spending-decrease / revenue-increase ⇒ > 0).
2. **Units**: `amount_in_source` is parsed (mld/miljard/milliard/bn, mio/miljoen/million,
   NL/FR/EN decimal separators) and must equal `amount_mio_eur` within rounding.
3. **Magnitude**: flagged if |amount| > 5% of total BE expenditure, or > 50% of the linked
   COFOG domain's spending.
4. **Quote present**: the source URL (HTML or PDF) is fetched and cached, and the `quote`
   must occur in its text (whitespace/case normalised, fuzzy ≥ 0.9), and the quote must contain
   the number in `amount_in_source`. Unreachable / bot-blocked sources ⇒ `needs-manual-check`.
5. **Two sources**: each proposal has ≥ 2 sources from distinct publishers that describe it.
6. **Staleness**: `last_reviewed` older than 6 months ⇒ warning.

Titles use the name the proposer uses (e.g. "millionairstaks"), shown as attributed to them in
the UI; `summary` stays neutral and descriptive.

`content/actors/<id>.yaml`: `{ id, type: party|government|institution|politician, name, short, language_community: nl|fr|de|national, color, website, members_of?: [] }`.

## Simulator (`/[locale]/simulator/`, issues #47–#50)

Visitors build a 2025–2029 budget as a counter-proposal to the current federal government.
Engine: `web/lib/simulator/` (pure TypeScript, unit-tested); data: `simulator.json`.

Content (`content/simulator/`, schema `content/schema/simulator.schema.json`, #48):
- `baseline.yaml`: the government's latest own multi-year estimate (decision 2026-12-01),
  with `start_year`/`first_policy_year`/`end_year`, `includes_proposals`, `comparisons`
  (FPB, European Commission, the March 2025 plan to the EU) and a provenance `note` for every
  balance/debt/GDP value. `derive` values are computed by `pipeline/openbudget/simulator.py`
  (debt: stock-flow from the deficit; implicit interest rate: Eurostat D41PAY / GD of the
  year before) and must have a note with `derived: true`.
- `rules/*.yaml`: one rule per file; `sources.yaml`: every source id used.
- Validated by `content/validate.py` and the pipeline; compiled into `simulator.json`.

`simulator.json` (fictional copy in `web/fixtures/`)
```json
{ "start_year": "2025", "first_policy_year": "2026", "end_year": "2029",
  "baseline": { "id": "...", "label": {"nl":"..."}, "publisher": "...", "source": "<source id>",
    "includes_proposals": ["be-fed-2025-..."], "implicit_interest_rate": null,
    "years": { "2025": { "balance_pc_gdp": -5.2, "debt_pc_gdp": 108.1, "gdp_mio_eur": 0,
                         "interest_pc_gdp": null, "defence_pc_gdp": null } } },
  "comparisons": [ { "...": "same shape as baseline, without includes_proposals" } ],
  "rules": [ { "id": "deficit-3", "level": "eu-law", "check": "deficit-max",
               "params": { "threshold_pc_gdp": 3 }, "title": {}, "explanation": {},
               "consequence": {}, "legal_basis": {}, "sources": ["<source id>"] } ],
  "sources": [ { "id": "...", "title": "...", "url": "...", "publisher": "...", "date": "..." } ] }
```
Rule levels: `eu-law` | `eu-exception` | `political-commitment` | `realism`. Checks and their
params: `deficit-max` (threshold_pc_gdp), `debt-max` (threshold_pc_gdp), `debt-reduction`
(above_pc_gdp, min_avg_reduction_pp), `net-expenditure` (tolerance_pc_gdp), `balance-target` (targets: {year: % GDP}),
`escape-clause-defence` (max_pc_gdp, from_year, to_year), `defence-min` (threshold_pc_gdp,
target_year?), `peer-range`, `entitlement-cut` (domains). Thresholds are content with sources,
never constants in code.

Model (shown to the user):
- Baseline = the government's own trajectory; `includes_proposals` are already in it and can
  only be *scrapped* (effect reversed). Other proposals can be *added*.
- A measure's amount is converted to % of GDP of its horizon year and phased in linearly from
  `first_policy_year` to the horizon (or applied in full).
- Own assumptions (`GF..` = spending, + is more; revenue codes, + is more revenue) apply from
  `first_policy_year` as a constant share of GDP. Always labelled "your assumption, no source"
  and totalled separately from sourced measures.
- Extra debt carries interest at the baseline implicit rate (interest_t / debt_t-1). Static:
  no macroeconomic feedback.
- The binding EU net expenditure path can't be recomputed from our data. The content uses
  `balance-target` against the deficit path of the plan Belgium sent to the EU (March 2025),
  labelled as an approximation, with extra defence spending exempted up to the escape-clause
  cap. The baseline itself already misses that path; the UI says so.
- Values are compared at one decimal.
- Party overlap: per party, authored/supported measures in the plan (k of n), alphabetical,
  no score.
- Plan state lives in the URL (`?v=1&a=id:idx&s=id&x=GF07:-500&p=i`).

## Website (`web/`)

- Next.js App Router, TypeScript, `output: "export"` (static), locale routes `/nl`, `/fr`, `/en`.
- Reads `data/generated/*.json` at build time only. No runtime API calls.
- Pages:
  - `/[locale]` — key numbers (deficit, debt, spending % GDP vs peers) and the entry points.
  - `/[locale]/budget` — top-down explorer: revenue / expenditure / balance, drill down COFOG
    L1 → L2, toggles for year, unit (% GDP, € bn, % of total), government level, peer overlay.
  - `/[locale]/budget/[code]` — one domain: trend, peers, by government level, economic
    nature, linked proposals.
  - `/[locale]/proposals` — filterable list (actor, domain, level, status, has independent estimate).
  - `/[locale]/proposals/[id]` — what, who, status, estimates with independence label, sources.
  - `/[locale]/actors/[id]` — all proposals by a party / government.
  - `/[locale]/methodology` — sources, definitions, consolidation caveats, selection rules.
- Accessible (WCAG AA), works on mobile, light and dark, neutral colour scheme for budget charts
  (party colours only on party badges).
