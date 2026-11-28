# 01 - Existing platforms overlapping with the Belgian budget/proposals webapp

Research date: 2026-11-28. Method: web search + page fetches. Status labels: **Verified** (read on the page), **Partly verified** (from search snippets/secondary pages), **Unverified** (not found/could not open). Licence information is often missing from pages; "not stated" means not stated on the page I read, not that none exists.

Our idea: (1) top-down budget visual (total > domains > sub-items) vs peers (NL, DK, AT, DE, SE, EU avg); (2) list of political proposals touching the budget; (3) who proposed what, with independent cost estimates.

---

## A. Belgium

### A1. Federaal Planbureau (FPB) - costing of election programmes ("Doorrekening / Chiffrage", DC2024)
- URL: https://www.plan.be/nl/onze-themas/doorrekening-verkiezingsprogrammas ; results site https://www.dc2024.be (site not opened directly; named on the FPB page).
- What: FPB costs the *priority* measures of parties represented in the Chamber (eight socio-economic policy areas; measures must be within a Belgian government level's competence and legal). Budget impact first, then model-based effects on growth, jobs, public finances, purchasing power, labour supply, transport, electricity. 2024 results published 7 May 2024 for 12 parties; earlier edition for the 2019 elections. Start note 6 Feb 2024. (Verified on FPB page.)
- Limits: max 30 proposals per party (not full programmes); figures given for 2029; FPB says it only gives "objective and neutral figures" and does not judge. Press coverage (VRT, 7 May 2024: https://www.vrt.be/vrtnws/nl/2024/05/07/federaal-planbureau-doorrekening-verkiezingsprogramma-overzicht/) reports parties disputing results (Vlaams Belang called it "completely useless"; CD&V and PVDA said some plans could not be costed). Comparison with Dutch CPB: CPB costs full programmes with more resources (VRT/NOS; Partly verified). A later government-requested exercise for the 2027 budget reused ~30 of these measures (Partly verified, search summary).
- Active: Exercise is election-cycle based (next expected before 2029 federal elections; not verified). Data site likely remains online.
- Openness/licence: **Not stated** on FPB page (footer: (c) Federaal Planbureau). A DC2024 data page exists (`/nl/data/dc2024-doorrekening-chiffrage-2024`) - contents not inspected, so machine-readability is unverified.
- Gap: static, per-election, 30 measures per party, not tied to a current-budget baseline visual; no cross-party "proposal catalogue" that persists after the election; no regional (Flemish/Walloon/Brussels) costing.
- Relevance: the single most important source of independent cost estimates for part (3). Must check reuse terms and data format before building on it.

### A2. FOD BOSA - federal budget infographic "Federale begroting in een oogopslag"
- URL: https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/federale-begroting-een-oogopslag (Partly verified via Forum for the Future blog https://blog.forumforthefuture.be/nl/article/de-federale-begroting-was-nog-nooit-zo-begrijpelijk/20877).
- What: interactive infographic of federal income and expenditure, 2024 budget (first interactive version, Nov 2023; static versions since late 2021).
- Gap: federal only (excludes regions/communities, local, social-security detail unclear); no peer-country comparison; no proposals; no COFOG-style functional view.

### A3. Federaal toelagenregister / register of financial transfers (BOSA)
- URL: https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/toelagen/federaal-register-van-financiele-overdrachten (Partly verified via VRT: https://www.vrt.be/vrtnws/nl/2026/07/17/toelagenregister-federale-regering-vincent-van-peteghem-politiek/).
- What: launched 17 July (2026, inferred from 2025 data) by Minister Van Peteghem; 8,993 items totalling EUR 179.9bn of 2025 transfers (to regions, social spending, federal institutions, companies/vzw's). Not all federal spending. Government plans to expand it and use it in subsidy reviews.
- Licence/format: not stated; download option unverified.
- Gap: recipient-level transfers, not a policy-domain overview; no proposals; no comparison. Potential data source for sub-item drill-down (federal level).

### A4. Federal open data portal (data.gov.be) and budget data
- URL: https://data.gov.be (FPS BOSA). >10,000 datasets (Partly verified: https://data.europa.eu/en/news-events/news/open-data-portals-around-europe-unveiling-belgiums-open-data-landscape). New portal version launched (2025 EU factsheet, https://data.europa.eu/sites/default/files/2025-12/2025_odm_factsheet_belgium.pdf).
- Budget: older Open Data Index entries (2014: 45% open; 2015: 70%) show federal budget published as Excel/PDF; federal open-data strategy recommended CC0 (https://2015.index.okfn.org/place/belgium/budget/ ; https://discuss.okfn.org/t/entry-for-government-budget-belgium/5021). Current machine-readable federal budget dataset and licence: **Unverified** (needs checking on data.gov.be).
- Gap: datasets, not a citizen-facing product; classification (budget "programmes") differs from COFOG, so peer comparison needs mapping.

### A5. Hoge Raad van Financiën (HRF / Conseil supérieur des Finances)
- URL: http://www.hogeraadvanfinancien.be (Partly verified; 2016 notice). 
- What: advises on budget trajectories (Section "Financieringsbehoeften van de Overheid"; opinions preparing the Stability Programme; reviews of budget outcomes). On 12 Dec 2025 the Council of Ministers approved a draft royal decree reorganising and strengthening the section's secretariat, proposing to move it to the Federal Planning Bureau (Partly verified; still needed advice of federal entities and Council of State).
- Output: PDF reports; no open data/visuals found. Gap: expert documents, not citizen-facing; no proposal-level costing.

### A6. Rekenhof / Cour des comptes (federal) and Vlaams Rekenhof
- Federal Rekenhof: report on the 2026 federal budget approved 18 Feb 2026, parliamentary hearing 24 Feb 2026; finding: budget position "weinig gunstig" but not in breach of EU requirements; yield of many measures too uncertain; in May 2026 it said at least EUR 15-20bn needed to bring the deficit to ~3% of GDP (Partly verified via VRT: https://www.vrt.be/vrtnws/nl/2026/02/19/rekenhof/ , https://www.vrt.be/vrtnws/nl/2026/05/26/rekehonf-waarschuwt-15-tot-20-miljard-nodig-om-tekort-terug-te/ ; also https://www.vrt.be/vrtnws/nl/2025/05/16/begroting-terugverdieneffecten-regering-de-wever-rekenhof/ on self-financing effects).
- Flemish Rekenhof reviewed the 2026 Flemish budget (Nov 2025; Partly verified).
- Gap: authoritative audit of *government* measures (a good independent source for the "reliability of cost estimates" layer), PDFs only; not a catalogue; not for party proposals.

### A7. Nationale Bank van België (NBB)
- Publishes macro projections, public-finance statistics, and (to my knowledge) commentary on budget paths; I did **not** verify any NBB election costing or budget-visualisation product in this research. **Unverified.**

### A8. Regional budget portals
- **Flanders:** budget documents on vlaanderen.be and themis.vlaanderen.be / publicaties.vlaanderen.be (PDFs); "Statistiek Vlaanderen" pages on revenues/expenditure of the Flemish government with metadata (https://www.vlaanderen.be/statistiek-vlaanderen/overheidsfinancien/uitgaven-vlaamse-overheid/metadata-uitgaven-vlaamse-overheid); Flemish open data portal; the BCT DataRegister is restricted to authorised users (https://www.vlaanderen.be/financien-en-begroting/toepassingen/begrotings-en-consolidatietool-bct/dataregister). A citizen-facing interactive Flemish budget visual: **not found**.
- **Wallonia:** SPW Finances publishes budget decrees/expenditure tables as PDFs (https://finances.wallonie.be ; https://wallonie.be/fr/demarches/sinformer-sur-le-budget-wallon). Interactive citizen tool: **not found**. The Fédération Wallonie-Bruxelles has a "Budget et Finances" data site (https://budget-finances.cfwb.be/about-us/public-policies-data; Partly verified).
- **Brussels:** OpenBudgets.brussels (https://openbudgets.be.brussels) lets users visualise/analyse/compare budgets for public contracts and subsidies of Brussels administrations (https://be.brussels/en/about-region/openbudgetsbrussels; also https://cirbportal.irisnet.be/news-860-the-brussels-region-promotes-transparency-with-openbudgetsbrussels-data). Licence and update frequency: not stated; whether still maintained: unverified. Note: contracts/subsidies only, not the whole regional budget.
- Gap: three regions, three formats, no consolidated "Belgium all levels" view; PDF-first publication.

### A9. Media data visuals and fact-checks
- **VRT NWS:** Costing coverage (https://www.vrt.be/vrtnws/nl/2024/05/06/doorrekening-verkiezingsprogramma-s-federaal-planbureau-kosten-i/), a party-positions-on-budget piece (https://www.vrt.be/vrtnws/nl/2024/05/29/verkiezingen-standpunten-partijen-begroting-begrotingstekort-sta/), budget explainers (https://www.vrt.be/vrtnws/nl/2025/10/10/begroting-uitleg-4-vragen/), and the 2024 fact-check marathon (https://www.vrt.be/vrtnws/nl/2024/06/08/overzicht-factcheckmarathon/) with Knack, Factcheck.Vlaanderen, deCheckers, RTBF, AD, Pointer, Nieuwscheckers. Example check on budget claims: "Neen, Vivaldi heeft geen 11 miljard bespaard" (https://www.vrt.be/vrtnws/nl/2024/06/07/neen-vivaldi-heeft-geen-11-miljard-bespaard/). Gap: one-off articles, no structured, queryable database; content copyrighted.
- **VRT Stemtest 2024** (https://www.vrt.be/vrtnws/nl/2024/04/09/de-stemtest-2024-wat-is-het-hoe-werkt-het-en-wat-kan-ik-eruit/): voting advice application; >6 million completions reported; Univ. of Antwerp used its statements to map party positions (https://www.vrt.be/vrtnws/nl/2024/05/16/partijposities-partijen-links-rechts-verschuiving-cultureel-econ/); methodology PDF published. Gap: positions, not euros; not budget-linked; election-time only.
- **De Tijd:** "Waar vloeien uw belastingcenten naartoe?" interactive, 6 Oct 2021 (Partly verified via aggregator; original may be paywalled/offline). Still-online status: unverified.
- **Knack, De Standaard, Le Soir, RTBF:** not individually verified for budget visuals. **Unverified.**
- **Factcheck.Vlaanderen:** appears as a partner of the 2024 marathon; I found no dedicated Flemish-budget series (searched once). Their output is individual fact-checks, no database of proposals.
- **Arizona-coalition promise tracker:** searched; none found (only analyses by unions/NGOs, e.g. https://www.greenpeace.org/belgium/nl/blog-nl/59386/het-arizona-akkoord-door-greenpeace-gefileerd/). No Belgian equivalent of a promise-meter located. Gap confirmed (with search-depth caveat).

### A10. Civic-tech projects
- **Be Budget (oSoc19):** https://github.com/oSoc19/bebudget - MIT licence; quiz + interactive view of how Belgian (federal) spending is allocated, built for annual data updates. Based on 2017 figures (EUR 229bn spending). No live URL listed; last commit date not visible; likely dormant (inference). (Verified README.) Gap: one year, no comparison, no proposals.
- **Je Gemeente Telt (Leuven):** municipal finances of Flemish local governments as open data (https://directory.civictech.guide/listing/je-gemeente-telt). Local level only; current status unverified.
- **OpenBudgets.eu toolbox:** https://civictech.guide/listing/openbudgets - EU-funded open-source tool for budget visualisation/participatory budgeting; Belgium-specific use not found.
- **hack4gov.be repo** (https://github.com/halilertekin/hack4govbe) - appeared in results, not inspected. **Unverified.**
- **Open Knowledge Belgium** (https://be.okfn.org): advocacy for the federal open-data strategy (https://be.okfn.org/2015/07/24/green-light-for-the-belgian-federal-open-data-strategy); no active budget visualiser found.
- **Antwerp budget quiz** built on city open data (Partly verified; URL not captured).
- Conclusion: no maintained "where does my money go" site for Belgium covering all government levels was found.

---

## B. International

### B1. OpenSpending (Open Knowledge Foundation / Datopian)
- https://www.openspending.org . "Free, open and global platform to search, visualise and analyse fiscal data"; page showed 85 datasets / 179 files / 32 countries; maintained by Datopian, built with PortalJS (Verified). Licence not stated on landing page; datasets use Data Packages. No Belgian federal budget found. Gap: a platform/aggregator, little editorial storytelling, no proposals. Copy: Data Package + fiscal data schema for sharing.

### B2. Where Does My Money Go? (UK)
- https://www.wheredoesmymoneygo.org ; repo https://github.com/openspending/wheredoesmymoneygo.org . Prototype launched Dec 2009 on HM Treasury data (OKFN). Described as a UK-focused sub-project under OpenSpending; current maintenance **unverified** (sources are mostly 2009-2010). Copy: the "your tax bill split by function" personal framing.

### B3. USAspending.gov (US)
- https://www.usaspending.gov ; API https://api.usaspending.gov/api/v2 (docs https://api.usaspending.gov/docs/endpoints). Run by Treasury Bureau of the Fiscal Service under the DATA Act (2014). Free API, no authentication; code open on GitHub (https://github.com/fedspendingtransparency/usaspending-api). Active in 2026 but GAO reports persistent data-quality gaps (https://files.gao.gov/reports/GAO-26-107466/index.html). Copy: documented public API, downloadable bulk files, "agency > program > award" drill-down. Not directly about proposals.

### B4. Netherlands: rijksfinancien.nl (Rijksbegroting in beeld) and CPB
- https://rijksfinancien.nl merges rijksbegroting.nl (official documents) with the former rijksfinancien.nl (open data + visualisations; Verified via search). Budget tables published on data.overheid.nl under CC0 (e.g. https://data.overheid.nl/en/dataset/budgettaire-tabellen-rijksbegroting-2025). Site says central-government financial open data is reusable, incl. API (https://www.rijksfinancien.nl/open-data/overzicht-datasets). Licence of the visualisations themselves: unverified. Active (2025 tables published).
- **CPB Keuzes in Kaart / doorrekening verkiezingsprogramma's:** https://www.cpb.nl (Keuzes in Kaart 2025-2028 PDFs: https://www.cpb.nl/sites/default/files/omnidownload/Keuzes-in-Kaart-2025-2028.pdf). Costing of full party programmes since 1986 (the 2021 round was the 8th per PBL; Partly verified, https://www.pbl.nl/node/1593) plus PBL for environment effects; also a catalogue of policy options with costs. Gap vs our idea: PDF/Excel per election, not a persistent proposal database; Dutch only. Copy: standardised comparison table per party and a menu of costed policy options.

### B5. CBO (US)
- https://www.cbo.gov - cost estimates for bills, long-term budget outlook, "options for reducing the deficit" catalogue. (Fetch returned 403; description from background knowledge: **not verified in this research**.) US federal government work is generally not copyrighted; confirm before reuse. Copy: standard cost-estimate format per bill, ranges and uncertainty, and options volume.

### B6. Peer-country comparison data
- **Eurostat COFOG** (table gov_10a_exp): general government expenditure by function for EU countries, current prices, % of GDP and EUR; 2023 EU total 49.0% of GDP (https://ec.europa.eu/eurostat/statistics-explained/index.php/Government_expenditure_by_function_–_COFOG ; metadata https://ec.europa.eu/eurostat/cache/metadata/en/gov_10a_exp_esms.htm). Covers all our peers (NL, DK, AT, DE, SE) and EU average. Reuse terms: Commission reuse policy (generally free reuse with attribution; **not verified here**). This is the natural backbone for part (1). Caveat: COFOG data lag ~1-2 years; consolidated general government (all levels), which differs from the federal-only BOSA view.
- OECD Government at a Glance: **unverified** in this research.

### B7. Promise trackers
- **PolitiFact Obameter:** https://www.politifact.com/truth-o-meter/promises/obameter/ - final tally 533 promises: 255 kept, 146 compromise, 125 broken; retired with Obama's term (Poynter, 2016: https://poynter.org/?p=435900). Rating scale: Not yet rated / In the works / Stalled / Compromise / Kept / Broken. Inactive archive.
- **Polimeter (Vox Pop Labs, CAPP, CLESSN / Univ. Laval):** https://polimeter.org - tracks promises of Canadian/Quebec governments; April 2026 study covers 440 Liberal (Carney) promises (https://pressroom.ulaval.ca/2026/04/27/carney-polimeter-tracking-440-liberal-election-promises-279494da-ac98-4aa1-90f7-ad32eee8c8e5). Active. Academic-run, platform adaptable to other countries (https://voxpoplabs.com/news/promise-tracking-reimagined-with-the-polimeter-platform).
- **Trudeau Mandate Letter Tracker / Build Canada Outcomes Tracker:** Build Canada launched an open-source, arms-length outcomes tracker for the Carney government (https://buildcanada.substack.com/p/promises-to-keep; Partly verified). The original "Trudeau-meter" status: unverified.
- **Macronometre:** searched, no result; status **unverified**.
- Gap: none of these attach a euro cost to each promise; that is our differentiator.

### B8. Voting advice applications
- **Wahl-O-Mat (Germany, bpb):** 38 theses; parties answer; proximity computed; derived from Dutch StemWijzer (IPP). Copyright bpb, reproduction not permitted; since 2021 bpb publishes the underlying data sets (https://www.bpb.de/themen/wahl-o-mat/556865/datensaetze-des-wahl-o-mat/ ; https://www.bpb.de/politik/wahlen/wahl-o-mat/45292/die-entstehung-eines-wahl-o-mat). Open-source clones exist. 
- **VRT Stemtest:** see A9. **StemWijzer, Kieskompas:** not verified here.
- Gap: all based on *positions*, not budget effects; none link answers to costs.

---

## C. Gaps and opportunities

1. **No integrated Belgian product.** Official sources (BOSA, regions) give PDFs or single-level visuals; no all-levels (federal + 3 regions + communities + local + social security) top-down view, and no consistent functional (COFOG) classification for Belgium vs peers in a citizen interface.
2. **Cost estimates exist but are episodic and locked in election cycles.** FPB costs max 30 measures per party every 5 years; CPB does full programmes; nothing keeps a *live* catalogue of proposals (including those made between elections, by regional parties, or by individual politicians) with costs attached.
3. **No Belgian promise tracker found** (searched once with Arizona-coalition terms; weak negative). Fact-checks (VRT, Knack, Factcheck.Vlaanderen) are one-off articles, not structured data.
4. **Linking is the missing piece:** proposal -> budget line (COFOG function) -> proposer -> cost source -> verification status. None of the surveyed tools does this end-to-end.
5. **Data openness is uneven:** licences are mostly *not stated* (FPB, Brussels); NL (CC0) and Eurostat are the best-behaved. Reuse permissions for FPB results must be clarified with the FPB before building on them.
6. **Risks / weak points of our idea:** (a) independent costs only exist for a small subset of proposals, so most entries will show "no estimate"; (b) FPB/Rekenhof stress uncertainty - single numbers can mislead; (c) peer comparison via COFOG ignores differing institutions (e.g. pension systems, regional competences); (d) neutrality/legal risk when attributing positions to named politicians; (e) maintenance burden is what killed prior civic-tech efforts (Be Budget appears dormant; OSoc hackathon project, inference).

## D. Design ideas worth copying

1. **Personal tax-bill split** (Where Does My Money Go) plus a total > function > item treemap/sunburst with stable URLs per node, so media can link to any slice (BOSA infographic, rijksfinancien.nl).
2. **Costed-proposal card in a fixed format** (CPB/FPB/CBO style): budget impact for a fixed year, ranges, source document, estimator (FPB, CPB, Rekenhof, party's own, think tank), and an explicit "not costed" state; show who estimated, not just the number.
3. **Promise-status scale** (Obameter/Polimeter): Proposed > In coalition agreement > Bill filed > Enacted/Dropped, with dated evidence links; keeps the tracker useful after elections.
4. **Open data by default:** publish a CSV/JSON + Data Package (OpenSpending) and a documented API (USAspending), CC0/CC-BY for our own compilation; source Eurostat COFOG for peers and data.gov.be / regional portals for Belgian detail.
5. **Method transparency like Wahl-O-Mat:** publish the party answers/data sets and methodology, let parties comment on how they are represented, and keep an editorial rule on neutrality.

## E. Not verified / to follow up
- dc2024.be contents (data format, reuse terms); FPB 2019 data availability.
- Current federal budget machine-readable datasets and licence on data.gov.be.
- NBB products; OECD Government at a Glance; Eurostat reuse licence wording.
- Whether OpenBudgets.brussels, Je Gemeente Telt, De Tijd's 2021 interactive, Where Does My Money Go, Macronometre are still live.
- CBO terms (403 on fetch); StemWijzer/Kieskompas; Knack/De Standaard/Le Soir visuals; hack4gov.be repo contents.
