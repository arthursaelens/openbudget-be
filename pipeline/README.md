# openbudget pipeline

Python 3.11+, managed with `uv`. Run from `pipeline/`:

```
uv sync
uv run python -m openbudget build            # fetch + transform + compile content -> data/generated/
uv run python -m openbudget build --refresh  # ignore the cache in data/raw/
uv run python -m openbudget fetch            # only download/cache raw API responses
uv run python -m openbudget compile-content  # content/*.yaml -> data/generated/proposals.json
uv run python -m openbudget validate         # check generated data + content (non-zero exit on problems)
uv run pytest -q
```
(`make build`, `make test`, ... do the same.) Set `OPENBUDGET_ROOT` to use another repo root.

## Sources
- Eurostat JSON-stat: `gov_10a_exp` (COFOG L1+L2, MIO_EUR / PC_GDP / PC_TOT, TE and economic nature D1, D62,
  D632, D4, P51G), `gov_10a_taxag` + `gov_10a_main` (revenue), `gov_10dd_edpt1` (B9, GD, interest, GDP).
  Requests are partitioned per geo and cached in `data/raw/eurostat/`.
- NBB.Stat SDMX (`DF_NFGOV_NET_DISS`, CSV): Belgian sector totals and entities (Flemish/French/German Community,
  Walloon/Brussels Region, commissions, local governments by region, social security) -> `subsectors/BE.json`.
  `DF_NFGOVDETAIL_DISS` is not used.

## Notes / deviations from the contract
- COFOG data (gov_10a_exp) ends in 2024 for all geos; deficit/debt/revenue go to 2025. `meta.latest_year`
  is the latest COFOG year of BE; `meta.latest_year_by_geo` is an extra key.
- `by_nature` keys: D1, D62, D632, D4 (property income, mostly interest), D41PAY, P51G. Eurostat has no
  interest by function, so D41PAY is only filled on `TOTAL`, null elsewhere. Cells that have no data are omitted.
- Revenue tree: TR -> D2, D5, D61, D91, D4REC, P11_P12_P131, OTHER_REV (computed residual TR - others; may include
  items not listed). Sub-items (D211, D214A, ...) do not sum to their parent. No pc_tot for revenue.
- `fiscal/{GEO}.json`: B1GQ only has mio_eur (pc_gdp null). Eurostat publishes it for sector S1; it is exposed under S13.
- Subsector expenditure (S1311-S1314) is in expenditure/BE.json (BE only). Subsectors are not additive:
  they overlap through transfers and are never summed into S13.
- `labels.json` has extra section `nbb_item`. COFOG EN/FR are Eurostat's official labels; NL is maintained in
  `openbudget/labels_data.py`.
- `proposals.json` = `{generated_at, actors[], proposals[], index:{by_cofog, by_actor}}`. A proposal with an L2 COFOG
  code is also indexed under its L1 code. If content/schema/*.schema.json are missing, schema validation is skipped
  (reference checks still run).

## Verification (`python -m openbudget verify`)
Implements "Verification rules" of docs/ARCHITECTURE.md: sign, units (`openbudget/units.py`), magnitude vs
data/generated/expenditure/BE.json, source quote matching (HTML/PDF fetched with httpx/pypdf, cached in
data/raw/sources/; fuzzy >= 0.9), >= 2 distinct publishers, staleness. Writes data/generated/verification.json and
re-compiles proposals.json (each proposal gets `verification: {status, checks}`). Flags: `--offline`, `--refresh`,
`--only ID`, `--write-status` (sets `review_status: machine-verified` for passing proposals, never touches
human-verified). Unreachable/bot-blocked sources, unparseable amounts and magnitude flags give `needs-manual-check`;
exit code is non-zero only on `fail`. Missing `quote`/`amount_in_source` on an estimate is a `fail`.
