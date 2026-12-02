# Spec: data test pipeline

Goal: every number in `data/generated/` is automatically traced to its source and checked
for consistency. (Checking what the website displays is phase 2, see the end.) A human only
reviews what this pipeline flags, plus the items in "Out of scope (human)".

Binding context: `docs/ARCHITECTURE.md` (data contracts), `docs/METHODOLOGY.md` (definitions).
Do not change data, definitions or UI while building this; only add tests and tooling.
If a test exposes a real data bug, record it in the report (step 7), do not fix it silently.

## What already exists (do not rebuild)

- `openbudget verify`: proposals (sign, units, magnitude, quote, two sources, staleness).
- `content/validate.py`: YAML schema, references, sign.
- `pipeline/tests/`: parser unit tests (BOSA, revenue, history, JSON-stat) and a few
  hardcoded known values in `test_generated.py`.

Gap: generated statistical data (`data/generated/expenditure|revenue|fiscal|subsectors|federal`)
is only spot-checked on ~6 values.

## Layers to build

### 1. Provenance: every value has a source record
- Each generated value (or series) carries `{dataset_id, source_url, fetched_at, unit}`.
  Add this to the generated JSON if not there yet (extend the contract in ARCHITECTURE.md).
- Test: no value in `data/generated/**` without provenance.

### 2. Re-derivation from raw (independent recompute)
- Write a **second, minimal** implementation per source that reads `data/raw/` directly and
  recomputes a random sample (≥ 50 values per file, fixed seed + all totals) of the
  generated values. It must not import the transform code it checks.
- Sources: Eurostat (gov_10a_exp, gov_10dd_edpt1 etc.), NBB, BOSA workbooks, general account
  PDFs/excerpts.
- Tolerance: exact for counts/codes, ≤ 0.05 pp for %, ≤ 1 mio EUR for amounts (rounding).

### 3. Golden values from official publications
- `pipeline/tests/golden.yaml`: ~30 headline figures from official publications (Eurostat
  news release, BOSA/Kamer budget documents, NBB annual report). This catches errors that
  layer 2 can't (both implementations misreading the same raw file).
- The **agent** finds the candidates; a **human** confirms each one. To make that fast, each
  entry must carry everything needed to check it without searching:
  - `url`: direct link to the document (with `#page=N` for PDFs) or the Eurostat data
    browser view filtered to the exact cell;
  - `location`: page + table/paragraph, or dataset + dimensions (geo, year, unit, sector);
  - `quote`: the exact sentence or table row as printed, copied verbatim;
  - `value_in_source` (as printed, e.g. "-5,2 %") and `value_parsed` (e.g. -5.2);
  - `our_value`: the generated value and its JSON path;
  - `confirmed_by` / `confirmed_on`: empty until a human signs off.
- The agent verifies programmatically that `quote` really occurs in the fetched document
  (same fuzzy match as `verify.py`) before proposing it.
- Output a review page `docs/golden-review.md`: one row per figure with link, quote,
  parsed value, our value, match yes/no. The human reads quote vs value, clicks the
  link only when in doubt, and ticks confirmed. Target: ~30 figures in < 30 min.
- Unconfirmed entries run as **warn**, confirmed ones as **fail** on mismatch.

### 4. Internal consistency
- Children sum to parent in each tree (COFOG L1 → TOTAL, L2 → L1; revenue tree; BOSA
  departments → total), tolerance for rounding.
- `pc_tot` sums to 100 ± 1; `pc_gdp` = mio_eur / GDP within 0.1 pp.
- Federal: initial → adjusted → realised are all present or explicitly null; uncertainty
  ranges contain the point value.
- Cross-source, **warn only**: where BOSA (cash) and Eurostat (ESA) overlap, the ratio stays
  in a documented band. Never assert equality (METHODOLOGY: they are not comparable).
- Never sum subsectors into S13 (exists; keep).

### 5. Time-series and refresh sanity
- Year-on-year change > 25 % on any L1 series → warn with the values.
- On `build --refresh`: diff old vs new generated JSON; any revised historical value
  > 1 % goes into the report (Eurostat revisions are normal, but must be visible in the PR).
- Gaps: missing years are null, never 0 or interpolated.

### 6. Report + CI
- `uv run python -m openbudget test-data` runs layers 1 to 5 and writes
  `data/generated/data-tests.json` plus a short markdown summary: pass / warn / fail per
  layer, with the values involved.
- CI (`verify.yml`): **phase 1 (first 4 weeks): report only**, post results as a PR comment,
  never block; tune out false alarms. **Phase 2**: fail blocks merging, warns are posted. Monthly `data.yml` refresh PR
  includes the revision diff (layer 5).

## Acceptance criteria
- All layers run offline from `data/raw/` cache in < 2 min.
- Mutation check: the agent deliberately corrupts 10 values (wrong sign, ×1000 unit, swapped
  years, wrong country, broken child sum) and shows each is caught. Include this as
  a test.
- No change to any generated value or to the website.

## Out of scope (human)
These cannot be automated; the pipeline should list them for review, not decide them:
- **Golden values**: confirming the ~30 reference figures via `docs/golden-review.md` (< 30 min).
- **Definition choices**: is COFOG the right lens, cash vs ESA, which GDP vintage.
- **Framing**: whether a comparison or a sentence is neutral and not misleading.
- **New sources**: whether a new publisher or dataset is trustworthy.
- **Warnings**: deciding if a flagged jump or revision is real or a bug.

## Later (phase 2, separate PR): rendering check
Not part of this work. Check that the site displays what the JSON says: add a
`data-src="<json-path>"` attribute to every displayed number, parse `web/out` for all 4
locales, compare after locale formatting (nl/fr/de `1.234,5`, en `1,234.5`), flag numbers
without `data-src`, and check numbers in `web/messages/*.json` and `content/home.yaml` are
identical across languages.

## Decisions (2026-12-02)
- Rendering check postponed to phase 2.
- Golden values: agent proposes with source link + verbatim quote, human confirms via review page.
- CI: report only for the first 4 weeks, then blocking.
- Tolerances as above.
