# 03 - Where to get structured data on Belgian budget-relevant proposals

Date: 2026-11-28. Method: web search + a few page fetches; several official sites returned 404 to the fetch tool or could not be opened, so many items are **[UNVERIFIED]** (from memory or secondary sources). Verify before building on them.

## 1. Summary

- No official, clean open-data feed of federal bills exists that I could confirm. The federal route is scraping dekamer.be / lachambre.be (HTML + PDF "DOC" documents). An existing scraper (zijwerkenvooru) proves feasibility.
- The only independent per-measure costing source is the Federaal Planbureau (FPB) 2024 exercise (max 30 measures per party, ~300 total). It is a one-off, election-time, and covers only party-chosen measures. It is the best "independent estimate" source for opposition/party proposals.
- For the Arizona agreement, independent comments come from the Rekenhof (Court of Audit) and Hoge Raad van Financien (HRF) / Monitoring Committee; they comment on aggregates and selected measures, not each measure.
- Most proposals cannot be given an independent cost. The data model must therefore treat the estimate as optional and carry source type + confidence.

## 2. Parliaments

| Source | URL | Format | Licence / reuse | Granularity | Difficulty |
|---|---|---|---|---|---|
| Chamber of Representatives | https://www.dekamer.be (FR: lachambre.be); documents under `/FLWB/PDF/56/NNNN/56KNNNN001.pdf` (seen in search results: e.g. 56K0853, 56K1469) | HTML dossier pages + PDF documents (text, authors, financial-impact note, "Impact assessment") | No open-data licence found. Parliamentary documents are public; reuse terms **[UNVERIFIED]**. Belgian law on reuse of public sector info (2007/2015 transposition) probably applies | Per dossier (DOC number), per document; authors listed in the PDF header and dossier page; status via dossier page ("Stand van zaken") | Medium-hard. No API found. Open-data page not found (my guessed URL 404). Scraping HTML is fragile, PDF parsing needed for cost notes |
| zijwerkenvooru (scraper) | https://github.com/alexanderameye/zijwerkenvooru (README mirrored at hn.jakechampion.name; direct fetch gave 404, so repo path may differ) | Scrapes dekamer.be HTML -> parquet -> static site (zijwerkenvooru.be); GitHub Actions | Licence **[UNVERIFIED]** | Votes, questions, dossiers; whether it extracts proposal authors/text **[UNVERIFIED]** | Reusable as a reference/starting point; check the repo and licence |
| Parliament-in-Data | https://github.com/Parliament-in-Data | Community org on Belgian parliament data (R/Python) | **[UNVERIFIED]** | MPs, attendance, commissions (e.g. isaacverm.github.io blog on attendances) | Useful prior art; check for bill scrapers |
| Senate | https://www.senate.be (FR: senat.be) | HTML/PDF | **[UNVERIFIED]** | Bills ("wetsvoorstellen") per dossier; since 2014 the Senate has few initiated bills, the Chamber is the main source | Low value; skip initially |
| Flemish Parliament | https://www.vlaamsparlement.be, open data API (Swagger docs; "API can be subject to change"; R package `flempar` built against API v2.7.29) | JSON REST; mirrors the website data | Stated as open and free; exact licence **[UNVERIFIED]** | Parliamentary initiatives (voorstellen van decreet), authors, status. A blogger found linking MPs to their work awkward | Easy-medium. Best-structured source |
| Walloon Parliament | https://www.parlement-wallonie.be | HTML/PDF; no API found | **[UNVERIFIED]** | Per "doc" | Hard (scrape) |
| Brussels Parliament | https://www.parlement.brussels (and French-speaking COCOF, Vlaamse Gemeenschapscommissie) | HTML/PDF | **[UNVERIFIED]** | | Hard (scrape) |
| Parliament of the French Community (FWB) / German-speaking Community | various | HTML/PDF | **[UNVERIFIED]** | | Out of scope v1 |

Notes and weak points:
- Bills are not the same as "proposals affecting the budget". Most party proposals (e.g. a wealth tax) are election-programme items, not bills; opposition bills are often filed but never voted. Bills ("wetsontwerpen" from government, "wetsvoorstellen" from MPs) give clean provenance but a biased subset.
- Federal bills carry a legally required "financial impact" and "regulatory impact" analysis for government bills; quality varies **[UNVERIFIED]**.
- Government budget measures are largely implemented through programme laws (programmawet) and budget laws, which are the real legal vehicle for Arizona's measures.

## 3. Federaal Planbureau costing of 2024 party programmes

- Publisher: Federaal Planbureau (plan.be), results on **dc2024.be** (per VRT; the site's present state is **[UNVERIFIED]**; I could not open plan.be pages).
- Scope (confirmed by VRT / Brussels Times): each party submitted at most 30 priority measures; FPB checked whether each could be modelled. About 300 measures in total in 2024. Open VLD, for example, had 90 measures in its programme, only 30 costed. Parties that took part include N-VA, Vooruit, CD&V, Open VLD, Groen, PVDA-PTB, Vlaams Belang and the francophone parties (full list **[UNVERIFIED]**).
- Output per party (VRT): purchasing power for an average household in 2029, effect on the deficit in 2029, per-measure annual cost/revenue in 2029 (direct budgetary impact; macro effects modelled separately), party reaction. Example reported figures: PVDA millionaire tax EUR 3.9 bn; Groen about EUR 16 bn from largest fortunes; Vooruit nearly EUR 10 bn from financial wealth, tax cuts above EUR 14 bn. These are press-reported, not checked against the source.
- Format: web application plus PDF report; whether per-measure CSV/Excel exists is **[UNVERIFIED]** (no evidence found). If only HTML/PDF, extraction is manual or semi-automatic (table parsing).
- Licence: FPB publications are generally public; explicit reuse licence **[UNVERIFIED]** (ask FPB; likely fine with attribution).
- Reuse later: FPB reused ~30 party measures, with direct budget impact, in a later budget-options exercise (a "2027" exercise per search snippet; **[UNVERIFIED]**, and about 230 other measures from research bodies). That document could be a second source of independent per-measure numbers.
- Difficulty: medium (manual curation of ~300 rows is feasible). Key limitations: one election cycle only (2024), party-selected measures (selection bias), 2029 horizon, parties' wording != FPB's wording, programmes were then superseded by the coalition deal.
- Comparison: Dutch CPB "Keuzes in Kaart" costs whole programmes with Excel inputs; Belgian version is thinner (CPB also has about double resources according to the FPB commissioner).

## 4. Federal government agreement 2025 (Arizona) and budget oversight

- Agreement text: published by the federal government/PM's office (premier.be / belgium.be) as PDF, Feb 2025 (URL **[UNVERIFIED]**; verify). Format: narrative PDF, hundreds of pages, measures by theme, mostly without per-measure cost. Granularity: paragraph-level. Parsing: manual/LLM-assisted extraction, then human check.
- Budget numbers: the agreement has an annex with the multi-year budget path and a table of measures with aggregated effects (savings, new revenue, "terugverdieneffecten") **[UNVERIFIED structure]**. Press covered the 10% capital gains tax on financial assets, the securities account tax review, etc. (KBC, Belfius, CMS, Lexgo summaries; secondary).
- Rekenhof (Court of Audit, https://www.ccrek.be / rekenhof.be): commented on the 2025 budget (VRT 16 May 2025: government overstates payback effects) and on the 2026 budget (via forum-for-the-future/OECCBB blog: e.g. gas excise yield overstated by EUR 195 m vs FOD Financien's own calculation; EUR 236 m withholding tax yield highly uncertain; DBI deduction yield doubted). Feb 2026: "public finances in unfavourable state; sustainability not guaranteed" (VRT 19 Feb 2026). Format: PDF reports, text; reuse: public, licence **[UNVERIFIED]**. Granularity: measure-level only for a subset. Best "independent" verification source for government measures.
- Hoge Raad van Financien (HRF) / Section "Public Sector Borrowing Requirement" and Monitoring Committee (https://www.hrfcsf.be): opinions on budget paths and the Stability Programme. My searches found nothing on their opinions on the Arizona budget, so content is **[UNVERIFIED]**. Format: PDF. Aggregate level.
- Other: Federaal Planbureau/NBB economic budgets; FOD BOSA/Budget "Algemene uitgavenbegroting" and "Economische begroting"; Federal Public Service Finance (tax expenditures inventory); Belgian national reform and Stability programme submitted to the European Commission (including EU fiscal-structural plan 2025-2029 with the net-expenditure path).
- Also forthcoming: the federal budget documents themselves (DOC 56) on dekamer.be: "Algemene toelichting", "Beleidsnota's" per minister; searchable as PDFs.

## 5. Party programmes (primary sources)

All published by parties on their own sites as PDF/HTML; copyright is with each party; reuse of short quotes with attribution is realistic, wholesale republishing is **[UNVERIFIED]** legally. URLs below are the party home pages; the exact programme URLs must be found and archived (use the Wayback Machine/perma-link for stability).

| Party | Site (programme 2024 federal/regional election) |
|---|---|
| N-VA | https://www.n-va.be |
| Vooruit | https://www.vooruit.org |
| CD&V | https://www.cdenv.be |
| Open VLD | https://www.openvld.be |
| Groen | https://www.groen.be |
| PVDA-PTB | https://www.pvda.be / https://www.ptb.be |
| Vlaams Belang | https://www.vlaamsbelang.org |
| MR | https://www.mr.be |
| Les Engagés | https://lesengages.be |
| PS | https://www.ps.be |
| Ecolo | https://www.ecolo.be |

Another aggregation source: Manifesto-type datasets. The Comparative Manifesto Project (manifesto-project.wzb.eu) codes Belgian programmes (licence requires registration, CC BY-NC-like **[UNVERIFIED]**); coding is by policy domain, not budget measures. The 2024 FPB submissions are also effectively a curated list of each party's top 30 measures.

## 6. Existing datasets and projects

- zijwerkenvooru.be (see above). Votes, questions, dossiers.
- Parliament-in-Data GitHub org. 
- Flemish Parliament open data API + `flempar` R package (Univ. of Antwerp paper).
- Open Knowledge Belgium (https://openknowledge.be): runs civic-tech events; whether it hosts a parliament dataset: not found **[UNVERIFIED]**.
- Open data portals: data.gov.be (federal), opendata.vlaanderen.be, Wallonia/Brussels portals. They carry budget execution data (useful for COFOG baselines) but not proposals.
- Eurostat `gov_10a_exp` for COFOG spending aggregates (CC BY 4.0), useful to show the size of a proposal relative to the domain.
- "Parlement.Watch"-type project: I found no Belgian equivalent in this search; Germany's abgeordnetenwatch.de has an API (CC0 for much of its data **[UNVERIFIED]**) and could inspire the schema. NL Tweede Kamer has an OData API (reference model).
- OpenSanctions lists the Flemish Parliament members (politicians list, useful for identifying persons).
- Not found: any GitHub scraper specifically for bills ("wetsvoorstellen") on dekamer.be. Needs a follow-up search (code search for `FLWB`, `showpage.cfm`).

## 7. Proposed data model

Entities: `proposal`, `actor`, `source`, `estimate`, plus join tables. Use PostgreSQL (or SQLite/JSON files in git for a first version, which helps open-source review).

```
proposal
  id                 slug / uuid
  title              short neutral title (nl/fr/en)
  summary            neutral 1-3 sentences (nl/fr/en), no judgement
  proposal_type      bill | government_measure | programme_measure | motion | amendment | statement
  proposers[]        -> proposal_actor(role: author | co-author | sponsor | minister)
  party[]            (derived from proposers, kept explicit; many-to-many)
  government_level   federal | flemish | walloon | brussels | fwb | german_community | provincial | local
  government_status  governing_party | opposition | government (as of date_proposed)
  date_proposed      date; date_precision (day | month | year)
  date_updated       date
  status             programme_pledge | announced | agreement_text | bill_filed | in_committee
                     | adopted_chamber | enacted | implemented | rejected | withdrawn | lapsed
  status_history[]   (status, date, source_id)
  legal_vehicle      bill DOC number (e.g. 56K0853), programmawet, royal decree...
  cofog_l1, cofog_l2 COFOG division/group (01-10 / 01.1...); also `cofog_secondary[]`
  revenue_or_spending  spending | revenue | both ; direction: increase | decrease
  tags[]             free tags (wealth tax, pensions...)
  sources[]          -> source

estimate  (0..n per proposal; never overwrite, keep all)
  proposal_id
  amount_eur_year    signed (+ improves budget balance / - worsens it); sign convention documented
  year_or_horizon    e.g. 2029 or "steady state"; also optional path by year
  kind               gross | net_of_behavioural | with_macro_feedback
  basis              static | dynamic
  estimator          FPB | Rekenhof | HRF | FOD Financien | Government (agreement) | Party | Think tank | Academic | Newsroom | Own calculation
  estimator_independence  independent | official_government | proposer_self | third_party
  method_note        text
  confidence         high | medium | low | none (rule-based, see below)
  source_id, retrieved_at, page/anchor
  caveats            e.g. "FPB costed party's wording, scope differs"

actor     id, name, type (party | politician | government | minister | coalition), party_id, level, wikidata_id, valid_from/to
source    id, url, archived_url, title, publisher, type (parliament_doc | fpb | rekenhof | agreement | programme | press), licence, retrieved_at, hash
```

Confidence rule (to avoid hand-waving): high = independent body, proposal wording matches, official horizon; medium = independent body, but scope adapted, or official government figure checked by Rekenhof; low = proposer's own number or press; none = no estimate. Display "no independent estimate" explicitly instead of blank.

Design points: keep proposals and estimates separate (one proposal can have FPB and party estimates that differ); keep a canonical "same idea" link between proposals from several parties (`related_to`, `supersedes`); store dates/status history to track Arizona measures from agreement to law.

## 8. Recommended approach

1. Hybrid, human-in-the-loop. Automation for discovery and status tracking, manual curation for the cost and for what counts as a proposal.
2. Phase 1 (curated seed, ~100-300 items): (a) FPB 2024 per-party measures (manual or table-extraction; independent costs, symmetrical across parties); (b) measures in the Arizona agreement/annex with the Rekenhof's remarks where available; (c) a handful of headline items (e.g. Vooruit wealth tax) as test cases. Each entry needs source URL + archived copy + second-reviewer check (git pull requests are a natural review mechanism).
3. Phase 2 (automation): scrape Chamber dossiers (authors, status, DOC numbers) with a polite scraper, keep raw HTML/PDF snapshots; Flemish Parliament via API. LLM-assisted summarisation and COFOG suggestion, always flagged as machine-generated and reviewed before publishing.
4. Phase 3: other parliaments, new FPB/Rekenhof publications; community contributions via PRs with a contribution guide.
5. Licensing of the app's own data: CC BY 4.0 or ODbL for the compiled database, keeping links to originals rather than redistributing party/parliament PDFs.

## 9. Main risks

- **Selection bias**: what is included drives the narrative. FPB lists are party-chosen (max 30), governing parties have more bills/measures with legal vehicles, opposition has more headline bills never voted. Mitigate with explicit inclusion rules (e.g. all FPB-costed measures + all Arizona measures with annexed cost + all bills with financial note above a threshold), published and versioned; show coverage stats per party.
- **Unverifiable/incomparable costs**: static vs dynamic, 2029 vs steady state, gross vs net, party-wording drift. Never sum across sources; display source and confidence; do not publish own cost estimates without method.
- **Government figures are not independent**: the Rekenhof has flagged overstated yields (gas excise, DBI, payback effects), so label "government estimate" distinctly from "independent".
- **Legal/ToS risk**: scraping terms of dekamer.be and reuse licences not confirmed; ask the Chamber and FPB, cache politely.
- **Data fragility**: HTML layout changes, PDF-only content, API changes (Flemish API warns it can change).
- **Staleness and maintenance burden**: a volunteer project can fall behind the news cycle; define a narrow scope and a "last verified" date on each record.
- **Neutrality and defamation**: summaries must be neutral; machine-generated text needs review; attribution to a party must be exact (author vs co-signatory vs supporter).
- **Gaps in my research**: could not open dekamer.be, plan.be, dc2024.be, rekenhof, HRF or the agreement text; I did not find an Arizona-specific HRF opinion. All "[UNVERIFIED]" items need checking first, in particular (1) existence of dc2024.be data downloads, (2) Chamber open-data/reuse terms, (3) licence of zijwerkenvooru, (4) the Flemish API endpoint list.

## Sources actually consulted (secondary)

- VRT, 7 May 2024, Planbureau overview: https://www.vrt.be/vrtnws/nl/2024/05/07/federaal-planbureau-doorrekening-verkiezingsprogramma-overzicht/
- Brussels Times, what Belgian parties' proposals cost: https://www.brusselstimes.com/belgian-elections-2024/1037077/balancing-the-budget-and-a-millionaires-tax-what-belgian-parties-election-proposals-cost
- VRT, 16 May 2025, Rekenhof on payback effects: https://www.vrt.be/vrtnws/nl/2025/05/16/begroting-terugverdieneffecten-regering-de-wever-rekenhof/
- Forum for the Future, Rekenhof on 2026 budget: https://blog.forumforthefuture.be/nl/article/federale-begroting-2026-wat-het-rekenhof-in-twijfel-trekt-in-de-kopie-van-arizona/30218
- VRT, 19 Feb 2026, Rekenhof: https://www.vrt.be/vrtnws/nl/2026/02/19/rekenhof/
- zijwerkenvooru README mirror: https://hn.jakechampion.name/reader/https://github.com/alexanderameye/zijwerkenvooru
- Flemish open data / flempar: https://repository.uantwerpen.be/docstore/d:irua:19418 ; https://data.europa.eu/en/publications/use-cases/api-vlaanderen
- Parliament-in-Data: https://github.com/Parliament-in-Data
