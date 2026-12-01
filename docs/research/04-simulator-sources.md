# 04 - Sourced figures for the budget simulator

Researched 2026-12-01. Only documents that were actually opened are cited. "NOT FOUND" means I could not open a primary source. Quotes in English unless the source is Dutch.

Verification notes:
- Items marked (PDF-text) were read from the PDF text layer via `pdftotext`. Items marked (page reader) came from a summarising fetch tool, so a final human check of the exact wording on EUR-Lex is advisable.
- begroting.be, data.gov.be, news.belgium.be and lachambre.be (direct) block bots; the Rekenhof/Chamber doc was obtained through the fetch cache.

---

## 1. Government trajectory (baseline)

### 1a. Belgium's medium-term fiscal-structural plan (MTFSP), submitted 18 March 2025

Scope: general government (S13, ESA 2010), all levels together. The plan itself was not opened; its figures were read in the Commission assessment.

| Year | Balance (% GDP) | Gross debt (% GDP) |
|---|---|---|
| 2024 (plan) | -4.6 | 103.4 |
| 2025 | -4.7 | 105.1 |
| 2026 | -4.6 | 107.0 |
| 2027 | -4.1 | 107.3 |
| 2028 | -3.5 | 107.3 |
| 2029 | -3.0 | 106.7 |
| 2030 | -2.5 | 105.6 |
| 2031 | -2.0 | 104.0 |

- Source: European Commission, "Recommendation for a Council Recommendation endorsing the national medium-term fiscal-structural plan of Belgium", COM(2025) 263 final, 21 May 2025. Table 3 "General government debt and balance developments in Belgium's plan", source line "Medium-term fiscal-structural plan of Belgium". URL: https://data.consilium.europa.eu/doc/document/ST-9335-2025-INIT/en/pdf (PDF-text, Council doc ST 9335/25, 23 May 2025).
- Footnotes in the same table: "Eurostat validated data for 2024: debt 104.7%, balance -4.5%." and "Eurostat EDP notification: planned balance -5.2% in 2025."
- Quote (para 21): "the general government deficit would stand at 4.6% of GDP in 2024 and progressively decline to 3.0% in 2029 and to 2.0% at the end of the adjustment period (2031)."
- Nominal GDP: not in this source. Use the FPB series in item 2.

**Caveat: the March 2025 plan is outdated.** Actual and later projections are well above this path (see 1b and 2). The plan's headline path was not a binding target; the binding commitment is the net expenditure path (item 3). The plan path is for general government, not entity I only.

### 1b. Government's own latest multi-year estimates (Rekenhof table)

The Belgian Court of Audit (Rekenhof) compares the plan with the 2026 Annual Progress Report (30 April 2026) and with the "algemene toelichting" (explanatory memorandum) to the 2026 adjusted federal budget. Balance of all Belgian governments (general government) in % of GDP:

| | 2024 | 2025 | 2026 | 2027 | 2028 | 2029 |
|---|---|---|---|---|---|---|
| MTFSP (18 Mar 2025) | -4.6 | -4.7 | -4.6 | -4.1 | -3.5 | -3.0 |
| Voortgangsverslag (progress report, 30 Apr 2026) | -4.4 | -5.2 | -4.9 | not included | | |
| Algemene toelichting (adjusted 2026 federal budget) | -4.4 | -5.2 | -4.9 | -5.0 | -5.1 | -5.5 |

- Source: Rekenhof, "Commentaar en opmerkingen bij de ontwerpen van aanpassing van staatsbegroting voor het begrotingsjaar 2026", DOC 56 1469/002, 22 May 2026, section 1.4 "Vorderingensaldo 2025-2029 van België" (printed p. 21; secondary source reproducing the government documents). URL: https://www.lachambre.be/FLWB/Pdf/56/1469/56K1469002.pdf (PDF-text).
- Quote (NL): "Het voortgangsverslag bevat ramingen tot en met 2026, maar geen meerjarenraming. De algemene toelichting daarentegen bevat wel ramingen tot en met 2029".
- Debt (same doc, section 2): "(4,9 % tegenover 5,2 % in de loop van vorig jaar) ... de toename van de overheidsschuld ... zou oplopen van 103,9 % van het bbp in 2024 tot 110,3 % in 2026".
- The government's own multi-year figures stop at 2029 and give no debt path beyond 2026. Entity I (federal + social security) is reported separately: -3.7 % of GDP in 2026 (same doc, section 1.2).
- Same doc, nominal GDP growth (Rekenhof table, 4.2, based on Monitoringcomité/FPB-type data): 2025 3.73 %, 2026 3.32 %, 2027 2.92 %, 2028 3.22 %, 2029 3.12 %, 2030 3.23 %, 2031 3.02 %.
- The primary documents (2026 Annual Progress Report, Draft Budgetary Plan Oct 2025, begroting.be "algemene toelichting") were **NOT opened**. Draft Budgetary Plan 2026 (Oct 2025): **NOT FOUND**. Recommend a manual download from the Commission DBP page or from BOSA.

### Discrepancy flags
- 2025 deficit: 5.2 % (government/Eurostat-notified, Rekenhof table) vs 5.1 % (FPB June 2026) vs 5.3 % (Commission autumn 2025 table as quoted in press; Rekenhof cites IMF 5.3 %). Pick one source and label it.
- Government plan debt 2026 (107.0 %) vs progress report (110.3 %) vs FPB (109.9 %) vs Commission autumn 2026 (111.2 %).

---

## 2. Independent baseline

### 2a. Federaal Planbureau, "Economische vooruitzichten 2026-2031" (published 12 June 2026)

General government (S13, ESA), % of GDP, from Table 6 and Table 7 of the report; nominal GDP from Table A.2 (mio EUR, current prices).

| Year | Balance (% GDP) | Gross debt (% GDP) | Nominal GDP (mio EUR) | Real GDP growth (%) |
|---|---|---|---|---|
| 2024 | -4.4 | 103.9 | 620,272 | 1.1 |
| 2025 | -5.1 | 107.9 | 642,012 | 1.0 |
| 2026 | -5.1 | 109.9 | 663,326 | 0.7 |
| 2027 | -5.2 | 111.8 | 687,370 | 1.0 |
| 2028 | -5.4 | 114.0 | 710,640 | 1.2 |
| 2029 | -6.0 | 116.5 | 733,587 | 1.4 |
| 2030 | -6.2 | 119.2 | 756,470 | 1.3 |
| 2031 | -6.4 | 122.3 | 778,846 | 1.2 |

- Entity I / entity II split of the balance (Table 6): 2026 -3.8 / -1.3; 2029 -5.5 / -0.6; 2031 -5.9 / -0.5.
- Receipts 2026 49.5 % of GDP, expenditure 54.5 %, interest 2.5 % (2031: 3.5 %).
- PDF (NL): https://www.plan.be/sites/default/files/documents/FOR_MIDTERM_2631_13322_NL.pdf (also FR: .../FOR_MIDTERM_2631_13322_FR.pdf). Landing page: https://www.plan.be/en/publications/economic-budget-2026-2027-economic-outlook-2028 (published 12/06/2026). Statistical annex (xlsx): https://www.plan.be/sites/default/files/documents/DATA_FOR_MLT_NL.xlsx. (PDF-text)
- Quotes (NL): "Een tendens tot vermindering van het tekort en tot stabilisering van de schuld, die de houdbaarheid van de Belgische overheidsfinanciën zou waarborgen, is dus nog steeds niet in zicht." and "De Belgische overheidsschuld, die in 2025 op 108% van het bbp wordt geraamd, zou stijgen tot 116% in [2029]". Table 7 row: "Geconsolideerde bruto-schuld 103,9 107,9 109,9 111,8 114,0 116,5 119,2 122,3".
- The projection is "no-policy-change" in the sense of decided measures only: it includes the federal multi-year budget agreement of end November 2025 and decided tax cuts for 2029 and 2030, and notes that "de bijkomende geplande besparingen slechts tot 2029 lopen" (Section 4.3, p. 30).
- Note: an earlier FPB Feb 2026 projection reportedly had -6.3 % in 2031 (search snippet only; not opened).

### 2b. European Commission Autumn 2026 forecast (17 November 2026)

| Year | Real GDP growth (%) | Balance (% GDP) | Gross debt (% GDP) |
|---|---|---|---|
| 2026 | 0.7 | -5.2 | 111.2 |
| 2027 | 0.8 | -5.5 | 113.4 |
| 2028 | 1.2 | -5.7 | 115.8 |

- Source: European Commission DG ECFIN, country page "Economic forecast for Belgium", https://economy-finance.ec.europa.eu/economic-surveillance-eu-member-states/country-pages-including-country-reports/belgium/economic-forecast-belgium_en (page reader; dated 17 November 2026). Nominal GDP is not shown on the page: NOT FOUND (use FPB).
- Quotes: "The general government deficit is expected to remain stable at 5.2% of GDP in 2026." / "General government gross debt is expected to reach 111.2% of GDP at the end of 2026."
- Corroboration: VRT NWS, 17 Nov 2026, https://www.vrt.be/vrtnws/en/2026/11/17/european-commission-sounds-alert-over-belgiums-budget-deficit-an/ (deficit 5.5 % next year, 5.7 % in 2028; debt 113.4 % in 2027, 115.8 % in 2028).
- Commission Spring 2026 (country report 2026, SWD, 3 June 2026): deficit 5.2 % in 2025 and 2026, debt 107.9 % in 2025 to 112.8 % in 2027. Source: Commission 2026 country report for Belgium, p. 2, https://data.consilium.europa.eu/doc/document/ST-10116-2026-ADD-1/en/pdf (PDF-text). Quote: "The general government's deficit jumped to 5.2% of GDP in 2025 and is projected to stabilise at 5.2% of GDP in 2026 before rising again in 2027. Public debt is forecast to continue to increase from 107.9% of GDP in 2025 to 112.8% in 2027."
- Commission Autumn 2025 forecast: only seen via search snippets (5.5 % 2026, 5.9 % 2027): not opened, do not cite.

---

## 3. Net expenditure path (Council recommendation endorsing the plan)

- Act: Council Recommendation of 20 June 2025 endorsing the national medium-term fiscal-structural plan of Belgium, OJ C, C/2025/3698, 20.8.2025, CELEX 32025H03698. URL: https://eur-lex.europa.eu/eli/C/2025/3698/oj (page reader).
- Plan submitted 18 March 2025; covers 2025-2029; adjustment period **7 years** (2025-2031), extended from the standard 4.

Maximum nominal growth of net expenditure (Annex I; base year 2024):

| | 2025 | 2026 | 2027 | 2028 | 2029 |
|---|---|---|---|---|---|
| Annual (%) | 3.6 | 2.5 | 2.5 | 2.1 | 2.1 |
| Cumulative (%) | 3.6 | 6.1 | 8.8 | 11.1 | 13.4 |

- Cross-checked in two PDFs I read in full: Commission COM(2025) 264 Annex I (https://data.consilium.europa.eu/doc/document/ST-9336-2025-INIT/en/pdf) and Council doc 10158/26, recital 7 (https://data.consilium.europa.eu/doc/document/ST-10158-2026-INIT/en/pdf). Quote (ST-10158/26, 22 June 2026): "The plan covers the period from 2025 until 2029 and presents a fiscal adjustment spread over seven years. The Council recommended the following maximum growth rates of net expenditure: 3.6% in 2025, 2.5% in 2026, 2.5% in 2027, 2.1% in 2028 and 2.1% in 2029".
- Definition of net expenditure (Reg. 2024/1263 Art. 2(2), quoted in COM(2025) 264 fn 5): expenditure "net of interest expenditure, discretionary revenue measures, expenditure on programmes of the Union fully matched by revenue from Union funds, national expenditure on co-financing ..., cyclical elements of unemployment benefit expenditure, and one-offs and other temporary measures."
- Implication quoted in COM(2025) 264 recital 10: the 2025 path implies a structural adjustment of 0.25 % of GDP, "compensated by an adjustment exceeding 0.5% of GDP in the following years".
- Note for the simulator: the path is in net expenditure growth, not in deficit terms. The Commission's own projection under this path (COM(2025) 264 recitals 11-12): deficit 5.4 % (2025) to 2.9 % (2030); debt 104.7 % (2024) to 109.6 % (2029).

---

## 4. Excessive deficit procedure (EDP)

| Step | Date | Content | Source |
|---|---|---|---|
| Council decision, Art. 126(6) TFEU | 26 July 2024 | Excessive deficit exists in Belgium (deficit criterion). OJ L, 1.8.2024, https://eur-lex.europa.eu/eli/dec/2024/2125 (ELI as given in the footnote; decision text not opened by me) | COM(2025) 264 recital 4 and fn 4 |
| Council recommendation, Art. 126(7) | 21 January 2025 | First recommendation to correct (4-year path; per Council web page snippet, end by 2027: not opened) | COM(2025) 264 recital 6; consilium.europa.eu page returned 403 |
| Revised recommendation, Art. 126(7) | 20 June 2025 | New corrective path = the net expenditure path above; "Belgium should thus put an end to the excessive deficit situation by 2029." | Draft text COM(2025) 264 (ST-9336-2025); adoption date 20 June 2025 per ST-10158/26 fn 8 |
| Effective action assessment | 3 June 2026 | EDP held in abeyance | ST-10158/26 recital 7 |

- Quote (COM(2025) 264, HEREBY RECOMMENDS (1)-(2)): "Belgium should ensure that the nominal growth rate of net expenditure does not exceed the maxima established in Annex I. Belgium should thus put an end to the excessive deficit situation by 2029." Note: the Commission proposal set a first effective-action deadline of 15 October 2025; the adopted EUR-Lex recital 10 says a deadline of 30 April 2025 was set earlier, by the 2024 recommendation. Treat dates other than 26 July 2024 / 20 June 2025 / 3 June 2026 as unverified.
- Current status (2026): "Based on the Commission's assessment on effective action of 3 June 2026, the excessive deficit procedure for Belgium is held in abeyance." (Council ST 10158/26, 22 June 2026, recital 7, draft CSR text "as revised and agreed by relevant Council committees"; final adoption not verified.) Also in the Commission country report 2026, Table A1.1: "Cumulated deviation in 2025 amounted to 0.1% of GDP but is fully explained by the NEC flexibility (0.5 pps. of GDP). / Cumulated deviation in 2026 projected at -0.2% of GDP. / The EDP is held in abeyance" (ST-10116-2026-ADD-1, annex 1).
- EDP page of the Commission (Belgium documents): https://economy-finance.ec.europa.eu/economic-governance-framework/stability-and-growth-pact/corrective-arm-excessive-deficit-procedure/excessive-deficit-procedures-overview/belgium_en (link only; not opened).
- Abrogation condition, Reg. 1467/97 Art. 8(3) as cited in COM(2025) 264 recital 14: abrogation "only ... where the deficit has been brought below the reference value and is projected by the Commission to remain so in the current and following year."

---

## 5. National escape clause (defence)

- Act: Council Recommendation of 8 July 2025 allowing Belgium to deviate from the maximum growth rates of net expenditure (activation of the national escape clause), OJ C, C/2025/3960, 20.8.2025, CELEX 32025H03960. URL: https://eur-lex.europa.eu/eli/C/2025/3960 (page reader). Commission recommendation on activation: 4 June 2025 (listed on the Commission's Belgium fiscal surveillance page).
- Legal basis: Reg. 2024/1263 Art. 26(1): "the Council may ... adopt a recommendation allowing a Member State to deviate from its net expenditure path as set by the Council where exceptional circumstances outside the control of the Member State have a major impact on the public finances ... The Council shall specify a time limit for such deviation." (EUR-Lex, opened.)

| Item | Value |
|---|---|
| Maximum deviation | 1.5 % of GDP (cumulative excess over the path, and capped at the rise in defence spending as share of GDP since 2021) |
| Period | 2025-2028; after 2028 only for equipment deliveries contracted before end-2028, within the overall cap |
| Belgian defence spending (Table 1 of the act) | 0.9 % of GDP in 2021 to 2.0 % in 2025 (Belgium's projection); increase 2021-2025 "in the order of 1,1 percentage points" |

- Quotes (page reader): point 1(ii): "the deviation in excess of the maximum growth rates of net expenditure does not exceed 1,5 percent of GDP." Point 1: "During the period 2025-2028, Belgium is allowed to deviate from and exceed the maximum growth rates".
- Use in 2025-26: Commission country report 2026 Table A1.1 shows the 2025 cumulated deviation of 0.1 % fully explained by the clause (0.5 pp of GDP used in 2025) and an expected -0.2 % in 2026. The Rekenhof estimates the cumulated favourable effect of the clause at about 0.7 % of GDP (DOC 56 1469/002, section 2).
- Defence expenditure per the Commission country report 2026: 1.6 % of GDP in 2026 and 1.8 % in 2027 (government figures; note this differs from the NATO measure below).

---

## 6. EU rule thresholds

All EUR-Lex texts opened and read in HTML.

| Rule | Value | Where | Quote |
|---|---|---|---|
| Deficit reference value | 3 % of GDP | Protocol (No 12) on the EDP, Art. 1 (OJ C 326, 26.10.2012) https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:12012E/PRO/12 | "3 % for the ratio of the planned or actual government deficit to gross domestic product at market prices" |
| Debt reference value | 60 % of GDP | same, Art. 1 | "60 % for the ratio of government debt to gross domestic product at market prices" |
| Debt sustainability safeguard | -1 pp of GDP/yr on average while debt > 90 %; -0.5 pp while 60-90 % | Reg. (EU) 2024/1263, Art. 7(1) https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ:L_202401263 | "decreases by a minimum annual average amount of: (a) 1 percentage point of GDP as long as the general government debt-to-GDP ratio exceeds 90 %; (b) 0,5 percentage points of GDP as long as the general government debt-to-GDP ratio remains between 60 % and 90 %." Art. 7(2): computed from the year before the start of the reference trajectory (or the year the EDP is projected to be abrogated, whichever is later) to the end of the adjustment period. |
| Deficit resilience safeguard | Structural deficit margin of 1.5 % of GDP below the 3 % reference (i.e. structural deficit of 1.5 %); structural primary balance improvement 0.4 pp/yr, 0.25 pp/yr if adjustment period extended | Reg. 2024/1263, Art. 8 | "a common resilience margin in structural terms of 1,5 % of GDP relative to the deficit reference value of 3 % of GDP. 2. The annual improvement in the structural primary balance to achieve the required margin shall be 0,4 percentage points of GDP, which shall be reduced to 0,25 percentage points of GDP in the case of an extension of the adjustment period referred to in Article 14." |
| Minimum structural adjustment under deficit-based EDP | at least 0.5 % of GDP per year (benchmark) in years when deficit > 3 % | Reg. (EC) 1467/97 Art. 3(4) as amended by Reg. (EU) 2024/1264 (consolidated text https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:01997R1467-20240430) | "the corrective net expenditure path shall be consistent with a minimum annual structural adjustment of at least 0,5 % of GDP as a benchmark." Recital 23 of Reg. 2024/1264: the Commission may adjust the benchmark for interest expenditure in a transition period 2025, 2026, 2027. |
| Fine (financial sanction) under EDP | up to 0.05 % of previous year's GDP per six-month period | Reg. 1467/97 Art. 12(1) as amended by Reg. 2024/1264 (Art. 1) | "The amount of the fine shall amount to up to 0,05 % of the latest estimate of the previous year's GDP for a six-month period and be paid every six months until the Council assesses that the Member State concerned has taken effective action in response to the notice issued under Article 126(9) TFEU." |
| Deficit "close to balance" | deficit not exceeding 0.5 % of GDP | Reg. 2024/1264, recital 14 | "The budgetary position shall be considered close to balance if the general government deficit does not exceed 0,5 % of GDP." |
| Control account thresholds | annual 0.3 pp of GDP; cumulative 0.6 pp of GDP | Reg. 1467/97 Art. 2(2) (as amended) | "(a) either 0,3 percentage points of GDP annually, (b) or 0,6 percentag[e points cumulatively]" (text cut by my extraction; read the full article before use) |
| National escape clause | Council may allow deviation, with a time limit; extensions up to one year each | Reg. 2024/1263 Art. 26(1)-(2) | quote in item 5 |

Notes: article 6(c)-style linear reference-trajectory rules and the 4 to 7 year extension (Art. 14) are in the same regulation; not extracted here. The "Art. 3(4)" number for the 0.5 % benchmark is taken from COM(2025) 264 recital 5 ("Article 3(4) of Council Regulation (EC) No 1467/97"), the wording from the consolidated Regulation.

---

## 7. NATO

### 7a. Declarations

| Commitment | Source | Quote |
|---|---|---|
| 2 % of GDP guideline, Wales 2014 | Wales Summit Declaration, 5 Sept 2014, para 14, https://www.nato.int/cps/en/natohq/official_texts_112964.htm (page reader) | "spend a minimum of 2% of their Gross Domestic Product (GDP) on defence." (Allies already at the level should continue; those below should halt declines and aim to move towards 2 % within a decade.) |
| 2 % as a minimum, Vilnius 2023 | Vilnius Summit Communique, 11 July 2023, para 27, https://www.nato.int/cps/en/natohq/official_texts_217320.htm (page reader) | "we make an enduring commitment to invest at least 2% of our Gross Domestic Product (GDP) annually on defence." |
| 5 % by 2035: 3.5 % core + 1.5 % related, The Hague 2025 | Hague Summit Declaration, 25 June 2025, paras 2-3, https://www.nato.int/cps/en/natohq/official_texts_236705.htm (page reader) | "Allies commit to invest 5% of GDP annually on core defence requirements" (the 5 % being 3.5 % core plus up to 1.5 % defence- and security-related). "Allies will allocate at least 3.5% of GDP annually based on the agreed definition of NATO defence expenditure by 2035." "Allies will account for up to 1.5% of GDP annually to inter alia protect our critical infrastructure." "The trajectory and balance of spending under this plan will be reviewed in 2029." |

(Quotes were shortened by the page reader; verify exact paragraph wording against the NATO page before publishing.)

### 7b. NATO estimates for Belgium

Core defence expenditure as a share of real GDP (based on 2021 prices), Table 3.

| Release | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|
| "Defence Investment of NATO Countries (2014-2026)", press release, cut-off 3 July 2026 (PDF created 7 July 2026), Table 3 p. 7 | 1.16 | 1.27 | 2.00 (e) | 2.00 (e) |
| "Defence Expenditure of NATO Countries (2014-2025)", cut-off 3 June 2025, Table 3 | 1.18 | 1.29 (e) | 2.00 (e) | n/a |

- 2026 release URL: https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-2026-en.pdf (image-only PDF, read visually). Belgium Table 4: core defence expenditure 5,261 mio USD (2014) to 13,027 mio USD (2026e), constant 2021 prices; 147.63 % real change 2014-2026e. Belgium Table 1 (current prices, mio EUR): 2024 7,901; 2025e 12,845; 2026e 13,296 (small print, read from low-resolution image; re-check).
- 2025 release URL: https://www.nato.int/content/dam/nato/webready/documents/finance/def-exp-2025-en.pdf (text). Belgium row: "Belgium 0.97 0.91 0.90 0.89 0.89 0.89 1.01 1.04 1.16 1.18 1.29 2.00" (share of real GDP, 2014-2025e); current-price total 2025e 12,758 mio EUR (Table 1 row, 2024e 7,900).
- NATO disclaimer (both): "the figures shown in this report may considerably diverge from those that are referenced by media, published by national authorities or given in national budgets." NATO's definition differs from the ESA/COFOG defence figure (compare: Belgian government 1.6 % of GDP in 2026 vs NATO 2.00 %; the NATO figure includes pensions and items outside ESA central-government defence).
- Context: Belgium meets the 2 % guideline only from 2025 (NATO 2025e 2.00 %). The Hague 3.5 % core target for Belgium in 2035 means roughly +1.5 pp of GDP vs 2026, i.e. about 10,000-11,000 mio EUR at 2026 FPB nominal GDP (663,326 mio EUR); that arithmetic is mine, not a sourced figure.
- The 2026 release says "5 Allies are projected to meet the overall 5% guideline already in 2026" and that Slovenia's figures were reprogrammed after a new government (page 5 note); Belgium is not flagged.

---

## 8. EU budget contribution

Belgium's "national contributions" and total own resources in the adopted general budget of the EU (budgeted amounts, not outturn). Table 6 "Summary of financing of the general budget by category of own resource and by Member State".

| Budget year | Traditional own resources (net customs 75 %) | VAT-based | Plastics-based | GNI-based | GNI lump-sum reductions and financing | Total "national contributions" | Total own resources | Share |
|---|---|---|---|---|---|---|---|---|
| 2026 | 2,521,100,000 | 748,425,600 | 137,051,120 | 4,584,420,751 | 324,196,621 | **5,794,094,092 EUR (about 5,794 mio)** | 8,315,194,092 EUR | 3.51 % |
| 2025 | 2,264,094,293 | 749,495,400 | 154,024,080 | 3,405,764,433 | 317,475,655 | 4,626,759,568 EUR | 6,890,853,861 EUR | 3.56 % |

- Sources: EU General budget 2026, General Revenue, OJ L, 26.2.2026 (ELI http://data.europa.eu/eli/budget/2026/72/oj), https://eur-lex.europa.eu/budget/data/General/2026/en/GenRev.pdf (PDF-text, Table 6); EU general budget 2025 General Revenue, https://eur-lex.europa.eu/budget/data/General/2025/en/GenRev.pdf (PDF-text, Table 6).
- Belgium's GNI-based "own resource" is about 4,584 mio EUR in 2026; the customs duties (about 2,521 mio EUR net) are collected by Belgium (ports) and are counted as an EU own resource (Belgium keeps 25 % collection costs, shown "p.m.").
- Caveat: these are budgeted figures, set in the annual budget, and amending budgets change them. They are gross payments to the EU; Belgium also receives EU funds, so the net balance is different (NOT FOUND, not researched). The 2026 own-resources decision's headline "total" excludes the 25 % collection costs.

---

## Summary of issues to resolve before using in the simulator

1. Government baseline: the only government multi-year path that I could open is the March 2025 MTFSP (-4.7 % in 2025 to -3.0 % in 2029) and the April/May 2026 figures through the Rekenhof (to 2029: -5.5 %). The primary progress report and Draft Budgetary Plan were not opened.
2. Independent baseline (FPB, Commission) deficits are above the government path in every year: for 2029, MTFSP -3.0 %, government algemene toelichting -5.5 %, FPB -6.0 %.
3. Net expenditure path is the real binding rule; deficit values are derived. Offer the simulator the net-expenditure-growth framing alongside the deficit.
4. EDP is "held in abeyance" (June 2026); abrogation requires the deficit below 3 % and projected to stay so. Belgium's own plan reaches 3.0 % only in 2029.
5. Escape clause: max 1.5 % of GDP, 2025-2028, tied to defence expenditure rise since 2021 (0.9 to 2.0 % of GDP); the Commission shows usage of 0.5 pp in 2025.
6. NATO share (2.00 %) and Belgian/Commission defence share (1.6 % in 2026) differ by definition; label which one.
