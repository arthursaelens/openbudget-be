"""Parsers for the BOSA federal expenditure workbooks and the budget-vs-realised join.

Two workbook layouts are read (columns are located by header name, never by position):

* "rich" (budget years 2025 onwards, e.g. "2026 CB Dépenses.xlsx", sheet Data_SMB): one line per
  basic allocation with COFOG code, NL/FR labels, the credits of the budget year (TOTAL_ERRATA_CE/CL)
  and the *realised* amounts of year-2 ("Real T-2 _CE/_CL").
* "legacy" (budget years 2023 and 2024, sheet BudgetOnline): budget credits only ("<year> CE/VK",
  "<year> CL/VeK"), no COFOG, no realised amounts, but names for section / division / programme.

The budget cycle (0 = initial, 1 = adjusted) is read from the "Criterias are" line of each file.
For a year Y we output the initial and adjusted budget of Y next to the realised amounts of Y taken
from the rich file of year Y+2, joined on the basic-allocation code
(section + division + programme + activity + SEC1 + SEC2 + order number + littera = the "AB" key).
Lines that find no partner are kept and flagged ("budget_only" / "realised_only").

All amounts: thousands of euro (as in the sources), federal state only, cash basis (liquidation
credits, CL; commitment credits, CE, kept alongside). Not comparable with ESA/Eurostat figures.
"""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path

BOSA_URL = ("https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/federale-begroting/"
            "cijfers-en-analyse/aangepaste-begroting")
PUBLISHER = "FOD BOSA / SPF BOSA"
UNIT = "keur"

# Section 51 (public debt) follows the official definition "Rijksschuld zonder herfinanciering" of the toelichting:
#   group "51"  = everything except the two groups below: interest (SEC1 21) and every other cost (derivatives, exchange
#                 differences, fees, endowment to the debt agency, credit to public bodies, ...); counted as spending
#   group "51R" = repayment of maturing debt: SEC1 91 (characters 7-8 of the line code); excluded from the totals
#   group "51S" = purchases of securities: the allocation labelled "Achat de titres" / "Aankoop van effecten"; excluded
EXCLUDED_GROUPS = {"51R": "repayment", "51S": "securities"}
SECURITIES_LABEL = re.compile(r"^(Achat de titres|Aankoop van effecten)$", re.I)


def group_of(section: str, key: str, label: dict | None = None) -> str:
    if section != "51":
        return section
    if key[6:8] == "91":
        return "51R"
    if label and (SECURITIES_LABEL.match(label.get("fr", "")) or SECURITIES_LABEL.match(label.get("nl", ""))):
        return "51S"
    return "51"


MEASURES = ["initial_cl", "initial_ce", "adjusted_cl", "adjusted_ce", "realised_cl", "realised_ce"]
KEY_FIELDS = ["SPF", "DO", "PROG", "ACT", "SEC1", "SEC2", "NO", "LIT"]
# last column of the budget build-up present in the file (errata exist only in adjusted-budget files)
RICH_BUDGET_COLS = [("TOTAL_ERRATA_CL", "TOTAL_ERRATA_CE"), ("TOTAL_AMEND_CL", "TOTAL_AMEND_CE")]
RICH_COLS = {"realised_cl": "Real T-2 _CL", "realised_ce": "Real T-2 _CE"}

# Section names, written by hand (flagged label_basis "manual"): the sources only carry terse,
# upper-case abbreviations, which are kept as `source_label`.
SECTION_LABELS = {
    "01": ("Overdrachten aan gemeenschappen en gewesten (+ dotaties)",
           "Transferts aux communautés et régions (+ dotations)",
           "Transfers to communities and regions (+ endowments)"),
    "02": ("FOD Kanselarij van de Eerste Minister", "SPF Chancellerie du Premier Ministre",
           "FPS Chancellery of the Prime Minister"),
    "06": ("FOD Beleid en Ondersteuning (BOSA) en interdepartementale provisies",
           "SPF Stratégie et Appui (BOSA) et provisions interdépartementales",
           "FPS Policy and Support (BOSA) and interdepartmental provisions"),
    "07": ("Onafhankelijke organen (o.a. gelijkheidsinstituten)", "Organes indépendants (dont instituts pour l'égalité)",
           "Independent bodies (incl. equality institutes)"),
    "12": ("FOD Justitie", "SPF Justice", "FPS Justice"),
    "13": ("FOD Binnenlandse Zaken", "SPF Intérieur", "FPS Interior"),
    "14": ("FOD Buitenlandse Zaken", "SPF Affaires étrangères", "FPS Foreign Affairs"),
    "16": ("Defensie", "Défense", "Defence"),
    "17": ("Federale Politie", "Police fédérale", "Federal Police"),
    "18": ("FOD Financiën", "SPF Finances", "FPS Finance"),
    "19": ("Regie der Gebouwen", "Régie des Bâtiments", "Buildings Agency"),
    "23": ("FOD Werkgelegenheid, Arbeid en Sociaal Overleg", "SPF Emploi, Travail et Concertation sociale",
           "FPS Employment, Labour and Social Dialogue"),
    "24": ("FOD Sociale Zekerheid (o.a. pensioenen en dotaties aan de sociale zekerheid)",
           "SPF Sécurité sociale (dont pensions et dotations à la sécurité sociale)",
           "FPS Social Security (incl. pensions and grants to social security)"),
    "25": ("FOD Volksgezondheid, Veiligheid van de Voedselketen en Leefmilieu",
           "SPF Santé publique, Sécurité de la Chaîne alimentaire et Environnement",
           "FPS Public Health, Food Chain Safety and Environment"),
    "32": ("FOD Economie, KMO, Middenstand en Energie", "SPF Économie, PME, Classes moyennes et Énergie",
           "FPS Economy, SMEs, Self-employed and Energy"),
    "33": ("FOD Mobiliteit en Vervoer", "SPF Mobilité et Transports", "FPS Mobility and Transport"),
    "44": ("POD Maatschappelijke Integratie", "SPP Intégration sociale", "PPS Social Integration"),
    "46": ("POD Wetenschapsbeleid", "SPP Politique scientifique", "PPS Science Policy"),
    "51": ("Intresten en andere kosten van de overheidsschuld", "Intérêts et autres charges de la dette publique",
           "Interest and other public-debt costs"),
    "51R": ("Aflossingen van de overheidsschuld (herfinanciering)", "Remboursements de la dette publique (refinancement)",
            "Repayments of public debt (refinancing)"),
    "51S": ("Aankoop van effecten (herfinanciering)", "Achat de titres (refinancement)", "Purchases of securities (refinancing)"),
    "52": ("Financiering van de Europese Unie", "Financement de l'Union européenne", "Financing of the European Union"),
    "62": ("Provisies", "Provisions", "Provisions"),
}


class BosaError(ValueError):
    pass


def _s(v) -> str:
    return "" if v is None else str(v).strip()


def _int(v) -> int:
    if v is None or v == "":
        return 0
    if isinstance(v, float) and not v.is_integer():
        raise BosaError(f"non-integer amount {v!r}")
    return int(v)


def _nice(s: str) -> str:
    """The sources shout in capitals: 'LISTE CIVILE' -> 'Liste civile'."""
    s = _s(s)
    return s.capitalize() if s.isupper() else s


def _read_rows(path: Path) -> list[tuple]:
    import openpyxl

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        names = [n for n in wb.sheetnames if n != "Lexique"]
        return list(wb[names[-1]].iter_rows(values_only=True))
    finally:
        wb.close()


def _find_header(rows: list[tuple]) -> tuple[int, str]:
    for i, r in enumerate(rows[:40]):
        cells = {_s(c) for c in r}
        if "AB" in cells and "LIB NL" in cells and "Real T-2 _CL" in cells:
            return i, "rich"
        if "SPF" in cells and "Year" in cells and any(re.fullmatch(r"\d{4} CL/VeK", c) for c in cells):
            return i, "legacy"
    raise BosaError("header row not found (neither rich nor legacy layout)")


def _meta(rows: list[tuple], hi: int) -> dict:
    ref = cycle = None
    for r in rows[:hi]:
        text = _s(r[0]) if r else ""
        m = re.search(r"Reference date\s*:\s*(\d{2})/(\d{2})/(\d{4})", text)
        if m:
            ref = f"{m.group(3)}-{m.group(2)}-{m.group(1)}"
        m = re.search(r"BudgetCycle \[(\d)\]", text)
        if m:
            cycle = int(m.group(1))
    return {"reference_date": ref, "cycle": cycle}


def parse_rows(rows: list[tuple], file_name: str = "") -> dict:
    """One workbook -> {layout, year, cycle, lines{AB: line}, report_totals, ...}."""
    hi, layout = _find_header(rows)
    header = [_s(c) for c in rows[hi]]
    meta = _meta(rows, hi)
    if layout == "rich":
        pair = next(((a, b) for a, b in RICH_BUDGET_COLS if a in header and b in header), None)
        if pair is None:
            raise BosaError(f"{file_name}: no final budget column (TOTAL_ERRATA/TOTAL_AMEND)")
        need = ["AB", "SPF", "DO", "PROG", "COFOG", "LIB NL", "LIB FR", "Year", *RICH_COLS.values()]
    else:
        need = ["SPF", "DO", "PROG", "ACT", "SEC1", "SEC2", "NO", "LIT", "Year", "Omschrijving", "Libellé",
                "SPF/FOD FR", "SPF/FOD NL", "DO FR", "DO NL", "PROG FR", "PROG NL"]
    missing = [c for c in need if c not in header]
    if missing:
        raise BosaError(f"{file_name}: missing columns {missing}")
    col = {n: header.index(n) for n in header if n}
    if layout == "legacy":
        cl = next(n for n in header if re.fullmatch(r"\d{4} CL/VeK", n))
        ce = next((n for n in header if re.fullmatch(r"\d{4} CE/VK", n)), None)
        if ce is None:
            raise BosaError(f"{file_name}: no CE column")
        amount_cols = {"budget_cl": cl, "budget_ce": ce}
    else:
        amount_cols = {"budget_cl": pair[0], "budget_ce": pair[1], **RICH_COLS}

    report_totals = None
    if layout == "rich" and hi > 0:
        prev = rows[hi - 1]
        if all(isinstance(prev[col[c]], (int, float)) for c in amount_cols.values()):
            report_totals = {k: _int(prev[col[c]]) for k, c in amount_cols.items()}

    year = None
    lines: dict[str, dict] = {}
    labels = {"section": {}, "division": {}, "programme": {}}
    for r in rows[hi + 1:]:
        if not any(c is not None for c in r):
            continue
        get = lambda n: r[col[n]] if len(r) > col[n] else None  # noqa: E731
        y = _s(get("Year"))
        if not y:
            continue
        year = year or y
        if y != year:
            raise BosaError(f"{file_name}: mixed years {year}/{y}")
        sec, do, prog = _s(get("SPF")), _s(get("DO")), _s(get("PROG"))
        if not (sec and do and prog):
            raise BosaError(f"{file_name}: line without section/division/programme")
        key = _s(get("AB")) if layout == "rich" else "".join(_s(get(k)) for k in KEY_FIELDS)
        if layout == "rich":
            nl, fr = _s(get("LIB NL")), _s(get("LIB FR"))
        else:
            nl, fr = _s(get("Omschrijving")), _s(get("Libellé"))
            labels["section"][sec] = {"nl": _nice(get("SPF/FOD NL")), "fr": _nice(get("SPF/FOD FR"))}
            labels["division"][(sec, do)] = {"nl": _nice(get("DO NL")), "fr": _nice(get("DO FR"))}
            labels["programme"][(sec, do, prog)] = {"nl": _nice(get("PROG NL")), "fr": _nice(get("PROG FR"))}
        cofog = (_s(get("COFOG")) or None) if layout == "rich" else None
        line = {"key": key, "section": sec, "division": do, "programme": prog,
                "label": {"nl": nl or fr, "fr": fr or nl}, "cofog": cofog,
                **{k: _int(get(c)) for k, c in amount_cols.items()}}
        if key in lines:  # duplicate code in one file: add up (does not occur in the known files)
            for k in amount_cols:
                lines[key][k] += line[k]
        else:
            lines[key] = line
    if not year or not year.isdigit():
        raise BosaError(f"{file_name}: year not found")
    sums = {k: sum(x[k] for x in lines.values()) for k in amount_cols}
    if report_totals is not None and report_totals != sums:
        raise BosaError(f"{file_name}: lines {sums} do not add up to the report totals {report_totals}")
    return {"layout": layout, "year": int(year), "cycle": meta["cycle"], "reference_date": meta["reference_date"],
            "file": file_name, "lines": lines, "labels": labels, "sums": sums,
            "report_totals_checked": report_totals is not None}


def parse_file(path: Path) -> dict:
    path = Path(path)
    d = parse_rows(_read_rows(path), path.name)
    d["retrieved"] = dt.date.fromtimestamp(path.stat().st_mtime).isoformat()
    return d


def find_workbooks(raw: Path) -> list[Path]:
    d = raw / "bosa"
    return sorted(d.glob("*.xlsx")) if d.is_dir() else []


# ---------------------------------------------------------------------------------------- join


def _pick(files: list[dict], year: int, cycle: int) -> dict | None:
    c = [f for f in files if f["year"] == year and f["cycle"] == cycle]
    # prefer the file that actually carries the budget layout of that year; later reference date wins
    return sorted(c, key=lambda f: f["reference_date"] or "")[-1] if c else None


def _src(f: dict | None) -> dict | None:
    if not f:
        return None
    return {"publisher": PUBLISHER, "url": BOSA_URL, "file": f["file"], "retrieved": f.get("retrieved"),
            "reference_date": f["reference_date"], "layout": f["layout"]}


def build_year(year: int, files: list[dict]) -> dict | None:
    """Join the budget of `year` (initial + adjusted) to the realised amounts of `year`.

    Returns None when the realised amounts of that year are not available yet."""
    ini, adj = _pick(files, year, 0), _pick(files, year, 1)
    rfiles = [f for f in files if f["year"] == year + 2 and f["layout"] == "rich"]
    if not rfiles or not (ini or adj):
        return None
    real = sorted(rfiles, key=lambda f: (f["cycle"] == 1, f["reference_date"] or ""))[-1]

    # cross-check: all rich files of year+2 must agree on the realised amounts
    cross = []
    for o in rfiles:
        if o is real:
            continue
        diffs = sum(1 for k in set(o["lines"]) | set(real["lines"])
                    if (o["lines"].get(k, {}).get("realised_cl", 0), o["lines"].get(k, {}).get("realised_ce", 0))
                    != (real["lines"].get(k, {}).get("realised_cl", 0), real["lines"].get(k, {}).get("realised_ce", 0)))
        cross.append({"file": o["file"], "lines_differing": diffs,
                      "realised_cl_total": o["sums"]["realised_cl"]})

    def budget_of(f, kind):
        if not f:
            return {}
        out = {}
        for k, x in f["lines"].items():
            out[k] = (x["budget_cl"], x["budget_ce"])
        return out

    bi, ba = budget_of(ini, "initial"), budget_of(adj, "adjusted")
    keys = set(bi) | set(ba) | set(real["lines"])
    labelsrc = [f for f in (adj, ini) if f and f["layout"] == "legacy"]

    def label_of(level, k):
        for f in labelsrc:
            if k in f["labels"][level]:
                return f["labels"][level][k]
        return None

    base: dict[str, dict] = {}
    for k in keys:
        src = real["lines"].get(k) or (adj or ini)["lines"].get(k) or (ini or adj)["lines"][k]
        # labels/section codes: take the realised line when present (rich labels), else a budget line
        bl = (adj["lines"].get(k) if adj else None) or (ini["lines"].get(k) if ini else None)
        rl = real["lines"].get(k)
        line = {
            "code": k,
            "section": src["section"], "division": src["division"], "programme": src["programme"],
            "label": (bl or rl)["label"],
            "cofog": rl["cofog"] if rl else None,
        }
        line["cofog_l1"] = line["cofog"][:2] if line["cofog"] else None
        line["cofog_l2"] = line["cofog"][:3] if line["cofog"] else None
        line["initial_cl_keur"], line["initial_ce_keur"] = bi.get(k, (0, 0))
        line["adjusted_cl_keur"], line["adjusted_ce_keur"] = ba.get(k, (0, 0))
        line["realised_cl_keur"] = rl["realised_cl"] if rl else 0
        line["realised_ce_keur"] = rl["realised_ce"] if rl else 0
        has_budget = k in bi or k in ba
        line["group"] = group_of(src["section"], k, line["label"])
        line["match"] = "both" if (has_budget and rl) else ("budget_only" if has_budget else "realised_only")
        base[k] = line

    def sums(items):
        return {m: sum(x[f"{m}_keur"] for x in items) for m in MEASURES}

    all_lines = list(base.values())
    # control: nothing lost between the source files and the joined lines
    control = {"files": {}, "ok": True}
    for tag, f, keys_ in (("initial", ini, ("budget_cl", "budget_ce")), ("adjusted", adj, ("budget_cl", "budget_ce")),
                          ("realised", real, ("realised_cl", "realised_ce"))):
        if not f:
            continue
        got = {kk: sum(x[f"{tag}_{kk.split('_')[1]}_keur"] for x in all_lines) for kk in keys_}
        ok = got == {kk: f["sums"][kk] for kk in keys_}
        control["ok"] &= ok
        control["files"][tag] = {"file": f["file"], "lines": len(f["lines"]), "sums": f["sums"],
                                 "joined_sums": got, "report_totals_checked": f["report_totals_checked"], "ok": ok}
    control["realised_crosscheck"] = cross
    if not control["ok"]:
        raise BosaError(f"year {year}: joined totals differ from file totals: {control['files']}")

    # match rates (share of absolute amount on lines that find a partner)
    def rate(budget_m):
        ba_tot = sum(abs(x[f"{budget_m}_cl_keur"]) for x in all_lines)
        ba_m = sum(abs(x[f"{budget_m}_cl_keur"]) for x in all_lines if x["match"] == "both")
        # realised amount that finds a line in this budget file
        has = (bi if budget_m == "initial" else ba)
        ra_all = sum(abs(x["realised_cl_keur"]) for x in all_lines)
        ra_m = sum(abs(x["realised_cl_keur"]) for x in all_lines if x["code"] in has)
        return {"budget_abs_share_matched": round(ba_m / ba_tot, 5) if ba_tot else None,
                "realised_abs_share_matched": round(ra_m / ra_all, 5) if ra_all else None,
                "budget_only_lines_nonzero": sum(1 for x in all_lines if x["code"] in has and x["match"] == "budget_only"
                                                 and (x[f"{budget_m}_cl_keur"] or x[f"{budget_m}_ce_keur"])),
                "budget_only_cl_keur": sum(x[f"{budget_m}_cl_keur"] for x in all_lines if x["match"] == "budget_only"),
                "realised_only_lines_nonzero": sum(1 for x in all_lines if x["code"] not in has and x["realised_cl_keur"]),
                "realised_only_cl_keur": sum(x["realised_cl_keur"] for x in all_lines if x["code"] not in has)}

    match = {}
    if ini:
        match["initial"] = rate("initial")
    if adj:
        match["adjusted"] = rate("adjusted")

    # drop lines that are zero everywhere (kept in the control sums above), then build the tree
    nonzero = [x for x in all_lines if any(x[f"{m}_keur"] for m in MEASURES)]
    tree: dict[str, dict[tuple, list]] = {}
    for x in nonzero:
        tree.setdefault(x["group"], {}).setdefault((x["division"], x["programme"]), []).append(x)

    def unmatched(items):
        return {
            "budget_only_adjusted_cl_keur": sum(x["adjusted_cl_keur"] for x in items if x["match"] == "budget_only"),
            "budget_only_initial_cl_keur": sum(x["initial_cl_keur"] for x in items if x["match"] == "budget_only"),
            "realised_only_cl_keur": sum(x["realised_cl_keur"] for x in items if x["match"] == "realised_only"),
        }

    out_sections = []
    for scode in sorted(tree):
        progs = []
        for (do, prog), items in sorted(tree[scode].items()):
            items.sort(key=lambda a: (-max(abs(a["adjusted_cl_keur"]), abs(a["realised_cl_keur"])), a["code"]))
            osec = items[0]["section"]
            pl = label_of("programme", (osec, do, prog))
            dl = label_of("division", (osec, do))
            main = items[0]["label"]
            by_l2: dict[str, int] = {}
            for a in items:
                if a["cofog_l2"]:
                    by_l2[a["cofog_l2"]] = by_l2.get(a["cofog_l2"], 0) + abs(a["adjusted_cl_keur"]) + abs(a["realised_cl_keur"])
            l2 = max(by_l2, key=by_l2.get) if by_l2 else None
            progs.append({
                "code": f"{scode}.{do}.{prog}", "division": do, "programme": prog,
                "label": pl or main, "label_basis": "source" if pl else "main_allocation",
                "division_label": dl,
                "main_allocation": main,
                "cofog_l1": l2[:2] if l2 else None, "cofog_l2": l2,
                **{f"{m}_keur": v for m, v in ((m, sum(a[f"{m}_keur"] for a in items)) for m in MEASURES)},
                "unmatched": unmatched(items),
                "allocations": items,
            })
        progs.sort(key=lambda p: -max(abs(p["adjusted_cl_keur"]), abs(p["realised_cl_keur"])))
        lab = SECTION_LABELS.get(scode)
        src_lab = label_of("section", scode[:2])
        if lab:
            label, basis = {"nl": lab[0], "fr": lab[1], "en": lab[2], "de": lab[1]}, "manual"
        elif src_lab:
            label, basis = {**src_lab, "en": src_lab["fr"], "de": src_lab["fr"]}, "source"
        else:
            label, basis = {"nl": f"Sectie {scode}", "fr": f"Section {scode}", "en": f"Section {scode}", "de": f"Sektion {scode}"}, "code"
        sec_items = [a for p in progs for a in p["allocations"]]
        out_sections.append({
            "code": scode, "label": label, "label_basis": basis, "source_label": src_lab,
            "excluded": EXCLUDED_GROUPS.get(scode),  # null = counted; "repayment"/"financial" = left out of totals
            **{f"{m}_keur": v for m, v in sums(sec_items).items()},
            "unmatched": unmatched(sec_items),
            **({"components": _debt_components(sec_items)} if scode == "51" else {}),
            "programmes": progs,
        })
    out_sections.sort(key=lambda s: -max(abs(s["adjusted_cl_keur"]), abs(s["realised_cl_keur"])))

    flat = [a for s in out_sections for p in s["programmes"] for a in p["allocations"]]
    totals = sums(flat)
    totals_included = sums([a for s in out_sections if not s["excluded"] for p in s["programmes"] for a in p["allocations"]])
    if totals != sums(all_lines):
        raise BosaError("tree totals differ from line totals")
    for s in out_sections:  # hierarchy control: section = sum of programmes = sum of allocations
        for m in MEASURES:
            a = sum(p[f"{m}_keur"] for p in s["programmes"])
            b = sum(x[f"{m}_keur"] for p in s["programmes"] for x in p["allocations"])
            if not (a == b == s[f"{m}_keur"]):
                raise BosaError(f"section {s['code']} {m}: programmes {a} / allocations {b} / section {s[f'{m}_keur']}")

    top_unmatched = sorted((x for x in all_lines if x["match"] != "both"
                            and max(abs(x["adjusted_cl_keur"]), abs(x["initial_cl_keur"]), abs(x["realised_cl_keur"]))),
                           key=lambda x: -max(abs(x["adjusted_cl_keur"]), abs(x["initial_cl_keur"]), abs(x["realised_cl_keur"])))

    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "scope": "federal-state", "basis": "cash", "unit": UNIT, "year": year,
        "en_label_fallback": "fr",
        "measures": {
            "initial": "Initial budget of the year (cycle 0)", "adjusted": "Adjusted budget of the year (cycle 1)",
            "realised": "Realised amounts of the same year (from the 'Real T-2' columns of the budget file two years later)",
            "cl": "Liquidation credits / realised liquidations = cash payments", "ce": "Commitment credits / realised commitments",
        },
        "sources": {"initial": _src(ini), "adjusted": _src(adj), "realised": _src(real)},
        "totals": totals, "totals_included": totals_included,
        "match": match, "control": control,
        "unmatched_lines": [{"code": x["code"], "section": x["section"], "match": x["match"], "label": x["label"],
                             **{f"{m}_cl_keur": x[f"{m}_cl_keur"] for m in ("initial", "adjusted", "realised")}}
                            for x in top_unmatched[:40]],
        "sections": out_sections,
    }


def _debt_components(items: list[dict]) -> list[dict]:
    """What the counted public-debt row is made of: interest (SEC1 21) as one component, every other line by itself."""
    comps: dict[str, dict] = {}
    for a in items:
        interest = a["code"][6:8] == "21"
        key = "interest" if interest else a["label"]["fr"] + "|" + a["label"]["nl"]
        c = comps.setdefault(key, {"kind": "interest" if interest else "other",
                                   "label": {"nl": "Intresten", "fr": "Intérêts", "en": "Interest", "de": "Zinsen"} if interest else dict(a["label"]),
                                   **{f"{m}_keur": 0 for m in MEASURES}})
        for m in MEASURES:
            c[f"{m}_keur"] += a[f"{m}_keur"]
    out = [c for c in comps.values() if any(c[f"{m}_keur"] for m in MEASURES)]
    out.sort(key=lambda c: (c["kind"] != "interest", -max(abs(c["adjusted_cl_keur"]), abs(c["realised_cl_keur"]))))
    return out


def build_all(files: list[dict]) -> list[dict]:
    years = sorted({f["year"] for f in files if f["layout"] == "legacy" or f["cycle"] is not None})
    out = []
    for y in years:
        d = build_year(y, files)
        if d:
            out.append(d)
    return out
