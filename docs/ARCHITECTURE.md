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
6. **We never estimate.** When no source gives an amount, a measure is shown by its direction
   only (an arrow), never with a figure we made up. Euros and arrows are never combined into
   one number.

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
  plans/*.yaml       packages of proposals (government agreement, budget round, programme)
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

`plans.json` — compiled plans (see "Plan content model") with per-domain aggregates. The
website does no aggregation of its own.
```json
{ "plans": [ {
    "id": "arizona-2025-regeerakkoord", "title": {...}, "summary": {...},
    "proposer": "federal-government", "kind": "government-agreement",
    "reconstructed": false, "as_of": null, "date": "2025-01-31", "status": "agreed",
    "government_level": "federal", "sources": [...],
    "coverage": { "measures": 23, "quantified": 8, "unquantified": 15 },
    "rows": [ {
        "kind": "spending",                      // spending (COFOG L1) | revenue (ESA code)
        "code": "GF02",
        "quantified": [                          // one group per (horizon_year, basis); never merged
          { "horizon_year": "2029", "basis": "static", "n": 2,
            "mio_eur": -4070, "low_mio_eur": null, "high_mio_eur": null,
            "independent": "all" } ],            // all | some | none
        "one_off": [ { "proposal": "...", "mio_eur": 2000, "horizon_year": "2026" } ],
        "unquantified": [ { "proposal": "...", "arrow": "up", "abolish": false } ] } ],
    "measures": [ { "proposal": "be-fed-2025-defensie-2-pct-bbp", "estimate": 0 } ]
} ] }
```
- `rows[].quantified[].mio_eur` uses the balance sign convention (+ improves the balance).
  For a group that contains range estimates, `mio_eur` is `null` and `low_mio_eur` /
  `high_mio_eur` hold the summed bounds (point estimates count as low = high).
- `rows[].unquantified[].arrow` describes spending or revenue in that row, **not** the
  balance: `spending-increase` and `revenue-increase` ⇒ `up`; `*-decrease` ⇒ `down`.
- Arrows are listed, never netted: a cut and an increase in the same row stay two entries.
- There is no plan-wide total. The UI may show "total of quantified measures" only per
  (horizon_year, basis) group and only next to the count of unquantified measures.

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
  # A range given by the source replaces amount_mio_eur (never both, never a midpoint):
  #   amount_low_mio_eur: 1000
  #   amount_high_mio_eur: 2000
  # No source gives an amount ⇒ `estimates: []` (direction-only measure, see below).
abolish: false                       # optional: true if the measure abolishes a scheme or service
sources:
  - id: src-fpb-2024-vooruit
    title: "..."
    url: "https://..."
    publisher: "Federaal Planbureau"
    date: "2024-04-xx"
    accessed: "2026-11-28"
    medium: pdf                      # article | video | audio | pdf | web (default web)
    paywalled: false                 # true for e.g. De Tijd; see verification rules
    quote: "..."                     # optional; required on ≥ 1 source of a direction-only measure
    source_location: "..."           # optional; page / section / timestamp context
    attribution: on-record           # on-record (the proposer said/published it) | reported (the publisher reports it, e.g. from a leaked note)
    # video/audio only:
    #   programme: "De Afspraak"
    #   broadcast_date: "2026-11-24"
    #   timestamp: "00:12:34"        # where the quote is spoken
    #   archive_url: "https://..."   # optional; broadcaster links expire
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
7. **Accessible source**: a proposal with a `paywalled: true` source must also have at least
   one source that is not paywalled.
8. **Video/audio**: sources with `medium: video | audio` need `programme`, `broadcast_date`
   and `timestamp`; the quote check (4) is `needs-manual-check`, as for paywalled sources.

Direction-only measures (`estimates: []`) skip checks 1–3, but still need: a `direction`
other than `mixed` (split a mixed measure into separate proposals), at least one `cofog` or
`revenue_codes` entry matching the direction, and at least one source with a `quote` (plus
`source_location`) stating what is proposed. Check 4 runs on that quote without the number
part; checks 5–8 apply as usual.

Titles use the name the proposer uses (e.g. "millionairstaks"), shown as attributed to them in
the UI; `summary` stays neutral and descriptive.

`content/actors/<id>.yaml`: `{ id, type: party|government|institution|politician, name, short, language_community: nl|fr|de|national, color, website, members_of?: [] }`.

## Plan content model (`content/plans/<slug>.yaml`)

A plan is a dated package of proposals with one proposer. Plans show **what they change**,
never what the whole budget would look like under the plan (no baseline layer).

```yaml
id: arizona-2025-regeerakkoord       # = filename without .yaml
title: { nl: "...", fr: "...", en: "..." }
summary: { nl: "...", fr: "...", en: "..." }    # neutral, factual
proposer: federal-government         # actor id
kind: government-agreement           # government-agreement | budget-round | election-programme | counter-proposal
reconstructed: false                 # true = assembled by us from several public statements
as_of: null                          # required when reconstructed: date of the latest statement used
date: "2025-01-31"
status: agreed                       # proposed | agreed | enacted | abandoned
government_level: federal            # same enum as proposals
measures:
  - proposal: be-fed-2025-defensie-2-pct-bbp
    estimate: 0                      # optional index into the proposal's estimates, see below
sources: [ ... ]                     # same source fields as proposals (the plan document itself, if any)
last_reviewed: "2026-12-01"
```

Rules (enforced by `content/validate.py`):
- Every `measures[].proposal` exists; a proposal may belong to several plans.
- Each measure lands in **one row**: the first `revenue_codes` entry for `revenue-*`
  directions, the first `cofog` entry (rolled up to L1) for `spending-*` directions.
- **Which estimate counts** for a measure with several estimates: if `estimate` is set, that
  one; otherwise the only independent estimate; if there is no unique choice, validation fails
  and the plan author must set `estimate` explicitly. The plan page shows which estimate was
  used and links to the others.
- `reconstructed: true` requires `as_of`. The UI labels such a plan "reconstructed from
  public statements, as of <date>", never as a document the proposer published.
- Coverage: plans with an `election-programme` kind built from the FPB 2024 costing say in
  `summary` that they only contain the measures the party submitted.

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
  - `/[locale]/plans` — plans grouped by legislature and kind, with proposer, date, status and
    coverage.
  - `/[locale]/plans/[id]` — per row: a € bar per (horizon, basis) group, plus same-size ↑/↓
    chips for unquantified measures (text labels for screen readers), coverage badge, legend
    (bar = balance impact, arrow = spending/revenue direction; independent / not independent
    / direction only), list of measures.
  - `/[locale]/compare?a=&b=` — two plans side by side per row, rendered client-side from
    `plans.json`; bars share a scale only when horizon and basis match, otherwise the row says
    "not directly comparable". No verdict language; swapping A and B changes nothing else.
  - `/[locale]/methodology` — sources, definitions, consolidation caveats, selection rules.
- Accessible (WCAG AA), works on mobile, light and dark, neutral colour scheme for budget charts
  (party colours only on party badges).
