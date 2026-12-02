# Federal Belgium per department: budgeted vs executed, linked to COFOG

Research date: 2026-12-01. Legend: **[V]** = opened/parsed in this session; **[U]** = unverified.
Question: can we show, per federal department (FOD/POD/section), budgeted vs executed
spending and link it to COFOG?

**Correction to 02-data-sources.md:** it says federal detail below COFOG is "PDF only, no clean
API" and expected manual parsing. That is wrong. BOSA publishes the voted expenditure budget per
basic allocation (basisallocatie) as XLSX since 2017, and since 2025 these files include a
**COFOG code and realised amounts (T-2) per basic allocation** [V]. BOSA also runs an open
JSON API (budget.infocenter.belgium.be) [V].

## 1. Machine-readable expenditure budget [V]

Source pages (BOSA, reachable only from a real browser; curl/WebFetch get a TSPD/captcha bot wall):
- Initial budget: https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/federale-begroting/cijfers-en-analyse/initiele-begroting
- Adjusted budget: https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/federale-begroting/cijfers-en-analyse/aangepaste-begroting

The page says the voted budget is published "in herbruikbaar xls-formaat". Files found (expenditure side):

| Year | Initial | Adjusted (begrotingscontrole) | Format |
|---|---|---|---|
| 2026 | `2026 Initial Dépenses.xlsx` | `2026 CB Dépenses.xlsx` | rich "Data_SMB" (eXL export): COFOG + realisation T-2 |
| 2025 | `2025 Initial Dépenses.xlsx` | `2025 CB Dépenses.xlsx` | initial: simple; CB: rich (COFOG + Real T-2) |
| 2017–2024 | yes (2021, 2022 links point to dead host `bosa.d8.pr.belgium.be`) | yes (2017, 2018, 2021–2024) | simple "BudgetOnline": no COFOG, no realisation |
| 2019, 2020 | provisional twelfths only (4 tranches + "synthese") | – | includes COFOG column |

Simple format (2017–2025 initial), one row per basic allocation: `Year, SPF (section) + FR/NL name,
DO (organisational division) + names, PROG + names, ACT, SEC1, SEC2 (ESR economic code), NO, LIT,
DC, Genre, CRIP, NL/FR description, <year> CE/VK (commitment credits), <year> CL/VeK (liquidation credits)`.
About 2,000–2,300 rows.

Rich format (2025 CB, 2026 initial + CB): sheet `Lexique` (field glossary) + `Data_SMB`, 3,500+ rows,
106 columns. Key fields: `AB` (full BA code), `SPF, DO, PROG, ACT, SEC1, SEC2, NO, LIT`, `COFOG`,
`Ministre`, `LIB NL/FR`, `Real T-2 _CE/_CL` (realised commitments/liquidations two years earlier),
`CB T-1_CE/_CL` (previous budget), the full negotiation trail (base, index, savings,
conclave rounds, amendments), the final `2026 CE/VK` and `2026 CL/VEK`, multi-year `T+1..T+5`, and
`payment`, `payment_min_1` (meaning unclear).
Amounts are in **thousands of euro** (Civiele Lijst = 14,822 → €14.8 m) [V].

Example row (2026 initial, Federal Police) [V]:
```
AB 135501110003#  SPF 13  DO 55  ACT 1  SEC1 11  SEC2 00  NO 03  COFOG 03100
LIB NL "Bezoldig. statutair personeel"
Real T-2 _CL 127,770   CB T-1_CL 122,681   2026 CE/VK 120,882   (k€)
```

2026 initial totals (liquidation credits): €142.8 bn across 21 sections; largest: 51 public debt
€51.8 bn, 24 FOD Sociale Zekerheid €30.7 bn, 01 Dotaties €17.7 bn, 16 Defence €10.8 bn [V].

## 2. Functional (COFOG) and economic codes [V]

- **No separate Belgian "FCL" column**: the rich files carry a `COFOG` column directly, as a
  5-digit code = COFOG group with padding (`03100` = 03.1 police services, `10700` = 10.7 social
  exclusion n.e.c., `01710` = 01.7 public debt interest). 121 distinct values in 2026 initial.
- Coverage: 121 of 3,569 rows have no COFOG, worth €579 m of €142.8 bn (0.4%) [V].
- Some codes are only L1 (`10000`, `01000`, `03000`) or unclassified (`00000`), and there are
  Belgian extensions, e.g. `01720` for debt **amortisation** ("aflossingen"), which is not
  expenditure in ESA terms.
- Economic code: `SEC1` + `SEC2` = ESR/ECL economic classification (e.g. 11.00 on the
  "Bezoldig. statutair personeel" line) [V field names; full code list not checked].
- Mapping to COFOG is therefore trivial at L2 (first 3 digits). No official ICN/NBB
  correspondence table was found or needed. **Caveat:** ICN reclassifies when compiling ESA
  accounts, so federal-budget COFOG will not equal Eurostat S1311 COFOG [U on ICN procedure].

## 3. Execution (realised liquidations) [V]

1. **In the rich XLSX:** `Real T-2 _CL` per basic allocation. The 2026 files give **2024**
   realisation; 2025 CB gives (presumably) **2023**. Cross-check against the general account
   (below): section 51 = 64,467 (XLSX) vs 64,466.5 m (Tabel E); section 18 = 8,972 vs 8,971.7 m;
   total 150,381 m vs 150,434 m (small gap, likely organic funds) [V]. So realisations per BA exist
   for 2023–2024 only; older years would need PDFs.
2. **General account (Algemene rekening) 2024**, DOC 56 1038/001 (17 Sept 2025), PDF, 33 pages:
   https://www.dekamer.be/FLWB/PDF/56/1038/56K1038001.pdf. Tabel E gives credits vs imputed
   commitments and liquidations **per section** (2024: liquidation credits €162.3 bn, liquidations
   €150.4 bn; e.g. Defence 6,189.5 m credits vs 6,054.7 m executed). Per-programme detail is
   referenced but not in this document; per-BA detail is in the Rekenhof's 182e Boek, deel I [U].
   The same table is read for 2025 from DOC 56 1736/001 (tabled 16 Sept 2026,
   https://www.dekamer.be/FLWB/PDF/56/1736/56K1736001.pdf; Dutch-left layout; liquidation credits €132.6 bn,
   liquidations €125.7 bn); line detail for 2025 only follows with the 2027 BOSA budget file.
3. **budget.infocenter.belgium.be** (BOSA "interactieve uitgavenbegroting"): open JSON API, no
   bot wall, e.g. `/api/chart?view=fps&lang=nl&budget=elaboration&inout=expenses&visibleby=organisation`
   returns commitment/liquidation per section for the current cycle (2026 adjusted);
   `visibleby=nature` gives economic split. The UI has "Uitvoering"/"Realisatie" options, but
   Uitvoering is greyed out and `budget=execution` returns HTTP 400; `budget=realisation` needs
   unknown extra parameters [V]. Not usable for execution today.
4. No monthly execution data found publicly (e-BMC monitoring is internal) [U].

## 4. Adjustments and provisional twelfths [V]

- Adjusted budgets are separate XLSX files (one per year, the last voted adjustment; e.g. 2021 had
  five adjustment laws, 2022 three, only one file each).
- Years without a budget at the start: 2019 and 2020 had only provisional credits (4 tranches +
  a "synthese" file, with COFOG, columns per tranche + `12/12` total). 2025 and 2026 started with
  provisional credits (tranche files, simple format) and later got a full budget (2025 law of
  30 June 2025; 2026 law of 23 March 2026).
- Consequence: "budgeted" for 2019/2020 = sum of twelfths; for other years use initial and/or
  adjusted. The UI must label which.

## 5. Blockers

- **Bot wall:** bosa.belgium.be (pages *and* static XLSX) returns a TSPD/captcha challenge to
  curl and WebFetch; only a real browser works. data.gov.be same (blank challenge page in
  browser too). Fetching must therefore be manual (download once per budget cycle, commit the XLSX
  or derived JSON) — no automated refresh in CI. budget.infocenter.belgium.be and dekamer.be PDFs
  are not blocked.
- **Format drift:** two layouts (BudgetOnline vs Data_SMB); header row offset; one file is a
  "Copie de ..." name with dates. Parser must be per-layout.
- **Broken links:** 2021 and 2022 initial XLSX point to a dead staging host.
- **Licence:** no licence text found on the pages opened; only "herbruikbaar formaat" [U].
  Ask BOSA or rely on Belgian PSI reuse law [U] before redistributing raw files.
- **Comparability:** cash budget, not ESA; includes debt amortisation (section 51), transfers
  to social security (24), EU contribution (52). Never mix with Eurostat figures in one chart
  (CLAUDE.md rule); show "excluding debt" by default, as BOSA's own app does ("Zonder de schuld").

## Verdict

**Feasible with modest manual work.** Budget per section/programme/BA with COFOG: yes (rich
files 2025–2026; older years without COFOG). Budget vs executed: yes per BA for 2023–2024
(via `Real T-2`), per section from the general account PDF for earlier years.

**Cheapest first step:** manually download `2026 CB Dépenses.xlsx` and `2025 CB Dépenses.xlsx`
(browser), add a small parser in `pipeline/` that writes `data/generated/federal/BE-2026.json`
(section → programme → BA, with COFOG L1/L2, 2026 credits, 2024 realised), and build one page:
"federal departments: 2026 budget vs 2024 realised", excluding section 51 by default.
