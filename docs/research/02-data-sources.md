# Data sources for a Belgian public-budget webapp

Research date: 2026-11-28. Legend: **[V]** = verified by a live call in this session; **[U]** = unverified (from web search snippets, memory, or page not reachable). Search-snippet claims about 2026 events are all [U].

## 0. Summary of the recommendation

| View | Source | Why |
|---|---|---|
| Total / domains / sub-items, BE + peers, consolidated | Eurostat `gov_10a_exp` (COFOG, level 1 + 2, S13) | Same methodology for all 7 comparators, latest year 2025 [V] |
| Revenue by type | Eurostat `gov_10a_taxag` + `gov_10a_main` | Same |
| Deficit / debt | Eurostat `gov_10dd_edpt1`, quarterly debt `gov_10q_ggdebt` | Official EDP figures |
| BE split by subsector (federal / regions+communities / local / social security) | Eurostat `sector` dimension (S1311..S1314) and NBB.Stat `DF_NFGOV_*` | NBB adds regional detail (Flemish, Walloon, Brussels, communities) |
| Federal sub-items (departments, programmes) | Federal budget PDFs (dekamer.be), BOSA subsidy register | No clean API; manual/semi-manual |
| Forecasts | FPB (plan.be), EC forecast, HRF, Stability/EDP docs | Mostly PDF + some Excel |
| Fallback peers / extra detail | OECD SDMX `DF_TABLE11` | Same COFOG data as Eurostat, less up to date |

## 1. Eurostat (primary backbone) [V]

- Base (JSON-stat 2.0, no key, no auth): `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/{dataset}?format=JSON&lang=EN&{dim}={code}...`
- Licence: Eurostat reuse policy (Commission Decision 2011/833/EU): free reuse, including commercial, with attribution; no registration. [U on exact wording, standard CC BY 4.0-equivalent]
- Rate limits: not documented in what I tested; no problems with ~20 calls. Responses are fast for filtered queries. Unfiltered big queries are asynchronous/size-limited (an unfiltered request returns an error telling you to filter) [U on exact limit].
- Update: annual main release in **April** (t-1 notification, EDP) and **October** (COFOG, detail); e.g. `gov_10a_exp` last updated 2026-10-21 [V]. `gov_10q_ggdebt` quarterly, last 2026-Q2 [V].

### 1.1 `gov_10a_exp` – expenditure by COFOG
- Dimensions (in order) [V]: `freq, unit, sector, cofog99, na_item, geo, time`.
- `unit`: `MIO_EUR`, `PC_GDP`, `PC_TOT` (percentage of total expenditure) [PC_TOT presence U; MIO_EUR and PC_GDP V].
- `sector`: `S13` general government, `S1311` central, `S1312` state (BE: communities + regions), `S1313` local, `S1314` social security [V]. Note: subsector figures are NOT consolidated against each other (BE 2024 TE: S13 335,288; S1311 172,202; S1312 124,997; S1313 44,397; S1314 135,438 MIO_EUR; sum 477k vs 335k) [V].
- `cofog99`: 80 codes = TOTAL + 10 divisions (GF01..GF10) + groups (GF0101...). That is **COFOG level 1 and level 2 only; no level 3** [V].
- `na_item`: `TE` total expenditure, `P2`, `P3`, `P31` (individual) / `P32` (collective consumption), `P5`, `P51G`, `D1`, `D3`, `D4`, `D62`, `D632`, `D7`, `D9`, `D92`... [V]. Economic-nature split by function is available.
- Latest year: **2025** for Belgium [V].
- Examples:
  - BE 2024, all COFOG, MIO_EUR: `.../gov_10a_exp?format=JSON&geo=BE&unit=MIO_EUR&sector=S13&na_item=TE&time=2024`
  - Peers, GF07 (health) % GDP, 2024: `.../gov_10a_exp?format=JSON&geo=BE&geo=NL&geo=DK&geo=AT&geo=DE&geo=SE&geo=EU27_2020&unit=PC_GDP&sector=S13&na_item=TE&cofog99=GF07&time=2024` -> EU27 7.3, BE 8.0, DK 8.3, DE 7.6, NL 7.3, AT 9.5, SE 7.4 (map positions via `dimension.geo.category.index`; geo order returned is EU27, BE, DK, DE, NL, AT, SE) [V]
  - Latest only: add `&lastTimePeriod=1`.
- Peer geo codes: `BE, NL, DK, AT, DE, SE, EU27_2020` [V].
- JSON-stat gotcha: `value` is a flat array/dict indexed by row-major position; use a JSON-stat library (`jsonstat-toolkit`, `jsonstat-suite`) or compute indices from `size`/`id`.

### 1.2 `gov_10a_taxag` / `gov_10a_main` – revenue
- `gov_10a_taxag` dims: `freq, unit, sector, na_item, geo, time`; 93 `na_item` codes (D2, D211 VAT, D214A excise, D5, D51, D59, D61 social contributions, D91...; plus aggregates "Total receipts from taxes and social contributions" in several variants) [V]. Also supports sector S1311-S1314 and S212 (EU institutions) [U exactly which].
- `gov_10a_main` dims: same; 121 `na_item` incl. TR (total revenue), TE, B9, D41PAY, etc. [V]. BE 2025 TR = 49.2% GDP [V].
- Example: `.../gov_10a_main?format=JSON&geo=BE&unit=PC_GDP&sector=S13&na_item=TR&time=2025`.
- `gov_10a_taxag` last updated 2026-11-05 [V].

### 1.3 `gov_10dd_edpt1` – deficit and debt (EDP)
- Dims: `freq, unit, sector, na_item, geo, time` [V]. `na_item`: `B9` net lending/borrowing, `GD` gross debt (+ by instrument F2/F3/F4), `D41PAY` interest, `P51G`, `B1GQ` GDP [V]. `sector` S1/S13/S1311-S1314 [V].
- Belgium 2025 (PC_GDP, S13) [V]: B9 = -5.2, GD = 108.1, interest = 2.7 (this matches NBB: 2023 -4.1, 2024 -4.4, 2025 -5.2 provisional).
- Example: `.../gov_10dd_edpt1?format=JSON&geo=BE&unit=PC_GDP&sector=S13&na_item=B9&na_item=GD`.
- Quarterly debt: `gov_10q_ggdebt` (latest 2026-Q2) [V].

### 1.4 SDMX alternatives
- SDMX 2.1 data: `https://ec.europa.eu/eurostat/api/dissemination/sdmx/2.1/data/gov_10a_exp/A.MIO_EUR.S13.GF01.TE.BE?startPeriod=2023` [V, returns XML GenericData; key order = `freq.unit.sector.cofog99.na_item.geo`; my first attempt with a wrong order returned HTTP 400].
- Structure (SDMX 3.0): `.../sdmx/3.0/structure/dataflow/ESTAT/gov_10a_exp/1.0` -> 200 [V].
- Bulk TSV (gz): `.../sdmx/2.1/data/gov_10a_exp?format=TSV&compressed=true&startPeriod=2024` -> 200 [V]. Useful for build-time snapshots.
- Difficulty: low (JSON-stat) to medium (flat index decoding). Best choice for a static-site build: fetch at build time, store tidy JSON in repo.

### 1.5 Other Eurostat/EC bits
- Forecasts: EC Autumn forecast page `https://economy-finance.ec.europa.eu/economic-forecast-and-surveys/economic-forecasts/` (301 [V]); data are in Excel/AMECO (`https://economy-finance.ec.europa.eu/economic-research-and-databases/economic-databases/ameco-database_en`) [U format details]. AMECO gives BE/peer balance, debt, expenditure, up to t+2 with no stable JSON API [U].
- EDP notifications (country tables, Belgium): `https://ec.europa.eu/eurostat/web/government-finance-statistics/excessive-deficit/edp-notification-tables` [U] and the Council EDP page `https://www.consilium.europa.eu/en/policies/excessive-deficit-procedure/` (page reachable via search [V], contents [U]).
- EDP status for Belgium (from search snippets only, **[U]**): Council recommendation 21 Jan 2025 (end by 2027), revised 20 June 2025 (end by 2029, per snippet), Commission assessment of 3 June 2026 holding the procedure "in abeyance". Verify before publishing.

## 2. NBB.Stat (National Bank of Belgium) [V]

- Portal: `https://stat.nbb.be` ; the dissemination endpoint is an SDMX 2.1/Stat-Suite (.Stat Suite) REST API at `https://nsidisseminate-stat.nbb.be/rest/` agency `BE2`.
- Relevant dataflows (listed via `.../rest/dataflow/all/all/latest` with `Accept: application/vnd.sdmx.structure+json`) [V]:
  - `DF_NFGOV_NET_DISS` Government deficit/surplus overview. Dims `FREQ.GOVTYPE.ITEM.UNIT`; GOVTYPE includes S1300 (general gov), S1311 (central), S1312 (state: communities + regions), S1313 (local), S1314 (social security) and also WLR (Walloon Region), FLG (Flemish local), WLG (Walloon local), GEC (German Community), CJC, STD (stat. discrepancy) [V]. Items include TOR (receipts), ITX, INT_C (interest), DEF [V].
  - `DF_NFGOV_DISS` non-financial account overview; `DF_NFGOVDETAIL_DISS` detailed government accounts (307 account items, sectors S1300/S1311/S1312/S1313/S1314, latest year 2024) [V]; `DF_NFGOVQ_DISS` quarterly.
  - `DF_CGD`, `DF_CGDHCM`, `DF_CGDCONS`, `DF_CGDS1313` consolidated gross debt incl. consolidating elements and local breakdown; `DF_FINGOV*` financial accounts [V].
- Example (CSV): `https://nsidisseminate-stat.nbb.be/rest/data/BE2,DF_NFGOV_NET_DISS/A.S1300.DEF.P?startPeriod=2023` with header `Accept: text/csv` -> 2023 -4.1, 2024 -4.4, 2025 -5.2 [V].
- JSON: header `Accept: application/vnd.sdmx.data+json;version=1.0.0-wd` [V]. (The default `vnd.sdmx.data+json` returned a different structure layout and the `test: true` meta flag; harmless but check parsing.)
- Licence: NBB statistics are free to reuse with source citation [U, check `https://www.nbb.be/en/legal-notice` or similar]. Update: aligned with the April/October EDP notifications and quarterly accounts [U exact dates].
- Granularity: fine economic-nature breakdown by subsector in ESA 2010 (not COFOG; no functional split in what I saw [U]). Regions/communities as separate entities only in some flows (the deficit flow has WLR etc.; Flemish Region/Community separately [U]).
- Difficulty: medium (SDMX, codes opaque, must map ids).

## 3. Federal budget

Overall: **no well-structured machine-readable federal budget found.** [partly U]

- Parliament documents: dekamer.be "Doc 56 xxxx" (legislature 56): Algemene Uitgavenbegroting, Rijksmiddelenbegroting, "Algemene toelichting", "Beleidsnota's". PDFs, URL pattern e.g. `https://www.dekamer.be/FLWB/pdf/56/0852/56K0852001.pdf` (surfaced in search, not parsed) [U]. Licence: public documents, no explicit open licence [U].
- FOD BOSA / FPS Policy & Support – Budget and Management Control: `https://bosa.belgium.be` (200 [V]); `https://begroting.be` redirects to a protected site (bot challenge, 301/200 HTML [V reachable, content U]). The "Begrotingsmonitor" content not verified (U). There is a public "Budget in Brief"-type material [U].
- Federal open-data portal: `https://data.gov.be` (CKAN/DCAT-AP; behind a bot challenge: both the web UI and `/api/3/action/package_list` returned an HTML challenge page to curl [V]). So API use from scripts may require a browser-like session or whitelisting; **unverified whether budget datasets exist** [U]. BOSA page: `https://bosa.belgium.be/en/applications/federal-open-data-portal` [U content from search snippet].
- Federal subsidy register ("toelagenregister"): per a VRT article (July 2026, via search) hosted on BOSA's site, 8,993 items, EUR 179.9bn of federal grants for 2025 [U; unverified figure, format unknown]. Potentially useful for sub-items below COFOG (who gets the money) but is a transfers list, not a budget.
- Practical consequence: for federal detail below COFOG you will likely need to (a) parse the "Algemene Uitgavenbegroting" tables (PDF/XLS, per département/programme/basisallocatie) semi-manually once per year, or (b) rely on COFOG L2 from Eurostat for S1311.
- Other: Rekenhof/Cour des comptes reports on the federal budget (PDF; `https://www.rekenhof.be`) [U].
- ESA vs. cash: the federal budget is in "kasbasis"/commitment credits (vastleggingskredieten / ordonnanceringskredieten), the EDP figures in ESA 2010 accrual. Do not mix without a bridge table.

## 4. Regional / community

| Entity | Source | Status |
|---|---|---|
| Flanders | `https://www.vlaanderen.be/begroting` (301 -> page [V]); budget PDFs on `publicaties.vlaanderen.be` / `themis.vlaanderen.be` [U]; "Uitgaven Vlaamse overheid" realised-spending statistics at `https://www.vlaanderen.be/statistiek-vlaanderen/overheidsfinancien/uitgaven-vlaamse-overheid` (with metadata page) [U: seen in search, data format not checked]; DataRegister of Begrotings- en Consolidatietool (BCT) is internal, not open [U]. `data.vlaanderen.be` is a vocabulary/standards site, no budget dataset found [U]. | PDFs; statistics page maybe tabular |
| Wallonia | `https://finances.wallonie.be` budget PDFs per year (exposé général, dépenses by programme, e.g. `.../files/Budget 2025/Budget 2025/depenses/do10.pdf`) [U, from search]; open-data portal `https://opendata.wallonie.be` (ODS-style API; request timed out from here [V failed]) | PDFs; budget dataset not confirmed |
| Brussels | `https://opendata.brussels.be` (OpenDataSoft API works, `.../api/explore/v2.1/catalog/datasets?...` returned valid JSON [V]; a search for "budget" in titles returned 0 datasets [V]). Budget at `https://finance.brussels` / BISA [U]. | No budget dataset found |
| FWB (French Community) | `https://budget-finances.cfwb.be` (TYPO3 site, 200 [V]) with a "Public Policies Data" page; says Wallonia-Brussels Federation and the Walloon Region share one open-data portal [U, from search] | Possibly tabular data; unverified |
| German-speaking Community, COCOM, VGC, COCON | PDFs [U] | Not investigated |

Takeaway: regional-level consolidated figures should come from Eurostat S1312 (all communities+regions together) or NBB (WLR etc.), not from regional budget PDFs. Regional budget documents are in **budget (credit) terms**, not ESA.

## 5. Forecasts and assessments

- **Federal Planning Bureau (FPB)** `https://www.plan.be` (200 [V]). Medium-term outlook "Economic outlook 2026-2031" (published Feb 2026; updated June 2026; regional outlook 16 July 2026 with BISA/Statistiek Vlaanderen/IWEPS) [U, search snippets]. Data: Excel/PDF; the old database pages returned 404 at my guessed URL [V]; find the right path from the site. Licence: [U] (public body, probably free reuse with source).
- **Hoge Raad van Financiën (HRF/CSF)**, Afdeling Financieringsbehoeften van de Overheid (Public Borrowing Requirements section) and Afdeling Overheidsfinanciën: advice on trajectories and federal/regional distribution; PDF. `https://www.hrf-csf.be` did not respond [V failed]; correct domain `https://www.hrfcsf.be`? also did not respond [V failed] -> address unverified. 
- **European Commission**: European Semester country report Belgium + Autumn/Spring forecast; Commission staff "Debt Sustainability Monitor"; Council EDP documents at `data.consilium.europa.eu` (PDF) [U].
- **EU fiscal rules**: Belgium's medium-term fiscal-structural plan (net expenditure path) submitted 2024/25; EDP corrective path [U details; the net expenditure ceilings quoted in one snippet (2.4% 2025, 1.9% 2026, 2.0% 2027) are not confirmed].
- **Statbel** `https://statbel.fgov.be/en/open-data` (200 [V]) for GDP/regional accounts, not budget.
- Difficulty: high for machine use (PDF). Use Eurostat/AMECO for forecast numbers in a uniform format; use FPB/HRF as linked qualitative context.

## 6. OECD (alternative) [V]

- SDMX base: `https://sdmx.oecd.org/public/rest/` (no key). Dataflow list: `https://sdmx.oecd.org/public/rest/dataflow/all/all/latest` (Accept `application/vnd.sdmx.structure+json`) [V].
- COFOG dataflow: `OECD.SDD.NAD,DSD_NASEC10@DF_TABLE11` "Annual government expenditure by function (COFOG)" [V exists]. 13 key dimensions + time: `FREQ, REF_AREA, SECTOR, COUNTERPART_SECTOR, ACCOUNTING_ENTRY, TRANSACTION, INSTR_ASSET, EXPENDITURE, UNIT_MEASURE, VALUATION, PRICE_BASE, TRANSFORMATION, TABLE_IDENTIFIER` [V]. My example keys had the wrong number of segments (error: "expecting 13 got 10/11"), so a working data query is **not confirmed**; correct form: `https://sdmx.oecd.org/public/rest/data/OECD.SDD.NAD,DSD_NASEC10@DF_TABLE11/A.BEL+NLD.S13............?startPeriod=2022` (12 dots after S13 so 13 segments) [U].
- Also: `DSD_GOV@DF_GOV_2025` Government at a glance 2025 (indicators, many on spending/revenue) [V exists]; `DSD_SNG_WOFI@DF_COFOG` subnational COFOG [V exists] (relevant for regional/local split in federal states).
- Licence: OECD Terms and Conditions: free reuse with attribution for non-commercial and commercial, CC BY 4.0 for most data [U exact wording].
- Why secondary: same ESA/COFOG source for EU members (reported via Eurostat), lags, and has fewer EU-specific series. OECD adds non-EU peers and Government-at-a-glance indicators.

## 7. Recommended pipeline

1. **Build-time ingest script** (Node or Python) fetching JSON-stat from Eurostat for: `gov_10a_exp` (S13 + S1311-S1314, TE, MIO_EUR + PC_GDP, BE/NL/DK/AT/DE/SE/EU27_2020, 2005-latest), `gov_10a_taxag`, `gov_10a_main`, `gov_10dd_edpt1`. Normalise to tidy files (`geo, sector, cofog, na_item, unit, year, value`) committed as static JSON/Parquet. Re-run twice a year (April, October) plus a monthly CI check on the `updated` field.
2. **Top-down view (total -> COFOG L1 -> L2)**: `gov_10a_exp`, S13, `na_item=TE`. Show economic-nature breakdown (wages, social benefits, interest, investment) via `na_item`.
3. **Peer comparison**: same dataset, PC_GDP and PC_TOT, same year for all (use latest year where all have data; check availability).
4. **Belgium by government level**: Eurostat S1311/S1312/S1313/S1314 as a "who spends" view, with explicit consolidation warning; NBB `DF_NFGOV_*` for regions and communities separately and for the transfer matrix (`D4_S131x`, `D7_S131x`, `D9_S131x` in `gov_10a_exp` give "of which payable to subsector").
5. **Sub-items below COFOG L2**: only for federal level, via annual hand-curated mapping from the Algemene Uitgavenbegroting (and optionally the toelagenregister). Flag as "budget, not ESA".
6. **Forecasts**: EC AMECO/forecast for peers; FPB for Belgium (and BE levels); HRF as text links. Mark as projections.
7. **Alt/cross-check**: OECD DF_TABLE11 against Eurostat values; NBB deficit vs Eurostat B9 (matches for 2025: -5.2) [V].

## 8. Known pitfalls

- **Consolidation**: the S13 figure is consolidated (transfers between subsectors netted); subsector figures S1311-S1314 are not, and they sum to far more than S13 (BE 2024 sum 477k vs 335k MIO_EUR) [V]. Never add subsectors to get the total; use `D7_S131x`/`D9_S131x` or the NBB consolidating-elements flows to explain the difference. Also federal -> regions transfers (financing law: ~EUR tens of bn of VAT/PIT shares) and federal -> social security grants cause double counting if you add federal budget lines to regional budgets.
- **Eurostat `S1312` = "state government"** which in Belgium covers all communities and regions combined (not "state" as in federal); `S1311` = federal ("central") incl. some bodies. NBB renames: S1311 "Federal government", S1312 "Communities and regions" [V].
- **ESA 2010 vs cash/budget**: federal/regional budgets use cash/credit bases, with different perimeters (e.g. ESA includes public enterprises/entities reclassified into S13; capital injections, Fin. of rail etc.). Gaps of billions between "begroting" and EDP figures are normal. Use ESA data for comparisons; show budget figures separately.
- **Social security (S1314)** is outside the federal budget but one-third of the BE total; lots of federal -> S1314 grant (alternative financing: VAT shares) double counts when adding budgets.
- **COFOG only to level 2**: L3 not on Eurostat; no BE-specific L3 reporting found [U]. Also COFOG is not available by subsector for all peers equally [U].
- **Revisions and base-year changes**: COFOG data lag t+10 months; ESA 2010 benchmarks (and ESA 2010 -> ESA 2020 transition due 2029 [U]) change history. Pull full time series each run.
- **Provisional flags**: 2025 values for BE are flagged `P` (provisional) in NBB [V].
- **Units and denominators**: PC_GDP depends on GDP revisions; compare % of total expenditure (`PC_TOT`) for composition.
- **JSON-stat decoding** errors are the commonest bug; test round-trip against a known value (BE 2025 deficit -5.2, debt 108.1 [V]).
- **Bot protection** on `data.gov.be` and `begroting.be` blocks plain curl [V]; do not make the app depend on them at runtime.
- **Eurostat `time` filter**: use `sinceTimePeriod`/`lastTimePeriod`; unfiltered queries fail due to size [U exact limit].
- **Peers**: EU27 average is a weighted average (`EU27_2020`); confirm it is not a simple mean when labelling [U].
- **Licences**: Eurostat/NBB/OECD are fine with attribution; federal/regional PDFs have no explicit open licence, so republish only derived figures with citation [U].
