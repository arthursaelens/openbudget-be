"""Parser for the older BOSA expenditure workbooks (budget years 2017-2022), budget per basic allocation.

These files predate the layouts read by bosa.py and come in four variants; columns are found by
(normalised) header name, never by position:

* "BudgetOnline" exports (2017 adjusted, 2018, 2021 and 2022 adjusted): a "Criterias are : ...
  BudgetCycle [n]" line, names for section / division / programme, "<year> CE/VK" and "<year> CL/VeK".
* "expense <year>" (2021 and 2022 initial): same columns without the criteria line, with a totals row
  (CE, CL) printed just above the header.
* "IB-BI 2017" (2017 initial): codes and NL/FR labels of the allocation only, no names.
* Provisional twelfths synthesis (2019, 2020: no voted budget in those years): the full basic-allocation
  code, a COFOG code, the commitment/liquidation credits per tranche and the 12/12 year total; a totals
  row above the header.

The files are kept in data/raw/bosa-history/ under the names of FILES below (renamed on download; the
original URL is recorded). They cannot be fetched by script (BOSA's bot wall), so this step only runs
when the files are present.

Amounts: thousands of euro, federal state only, cash basis (CL) with commitments (CE) alongside.
"""
from __future__ import annotations

import datetime as dt
import re
from pathlib import Path

from .bosa import BosaError, _int, _nice, _s

INITIAL_PAGE = ("https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/federale-begroting/"
                "cijfers-en-analyse/initiele-begroting")
ADJUSTED_PAGE = ("https://bosa.belgium.be/nl/themas/begroting-en-boek-houding/federale-begroting/"
                 "cijfers-en-analyse/aangepaste-begroting")
_DOCS = "https://bosa.belgium.be/sites/default/files/documents/"

# local file -> (year, kind, url the file was downloaded from, page that links it, note)
# kind: initial | adjusted | provisional (sum of the provisional twelfths, 12/12)
FILES = {
    "bosa-2017-ini-expenses.xlsx": (2017, "initial", _DOCS + "copy_of_publication_du_budget_general_des_depenses_bi_2017_1_1.xlsx",
                                    INITIAL_PAGE, None),
    "bosa-2017-adj-expenses.xlsx": (2017, "adjusted", _DOCS + "08-2017_ebudget-expenses_cycle_cb_2017.xlsx", ADJUSTED_PAGE,
                                    "The page links a staging host (staging-bosa-3441b2d334ad.deltablue.io); the same path "
                                    "on bosa.belgium.be serves the file."),
    "bosa-2018-adj-expenses.xlsx": (2018, "adjusted", _DOCS + "publication_du_budget_general_des_depenses_ajuste_2018.xlsx",
                                    ADJUSTED_PAGE,
                                    "The page links a staging host; the same path on bosa.belgium.be serves the file."),
    "bosa-2018-ini-expenses.xlsx": (2018, "initial", _DOCS + "copy_of_ebudget-expenses_cycle_ini_2018.xlsx", INITIAL_PAGE,
                                    "Same data as the adjusted 2018 file (criteria line says BudgetCycle [1]); not used."),
    "bosa-2019-provisional-synthesis.xlsx": (2019, "provisional", _DOCS + "voorlopige_kredieten_-_credits_provisoires_2019.xlsx",
                                             INITIAL_PAGE, None),
    "bosa-2020-provisional-synthesis.xlsx": (2020, "provisional", _DOCS + "synthese_credits_provisoires_2020.xlsx",
                                             INITIAL_PAGE, None),
    "bosa-2021-ini-expenses.xlsx": (2021, "initial", _DOCS + "2021_expense_initiele_begroting_-_budget_initial-amende.xlsx",
                                    INITIAL_PAGE,
                                    "The page links a dead host (bosa.d8.pr.belgium.be); the same path on "
                                    "bosa.belgium.be serves the file."),
    "bosa-2021-adj-expenses.xlsx": (2021, "adjusted", "https://bosa.belgium.be/sites/default/files/content/documents/"
                                    "2021 CB D%C3%A9penses.xlsx", ADJUSTED_PAGE, None),
    "bosa-2022-ini-expenses.xlsx": (2022, "initial", _DOCS + "01_2022_copy_of_ebudget-expenses_cycle_ini_2022 (1).xlsx",
                                    INITIAL_PAGE,
                                    "The page links a dead host (bosa.d8.pr.belgium.be); the same path on "
                                    "bosa.belgium.be serves the file."),
    "bosa-2022-adj-expenses.xlsx": (2022, "adjusted", "https://bosa.belgium.be/sites/default/files/content/documents/"
                                    "2022 CB D%C3%A9penses.xlsx", ADJUSTED_PAGE, None),
}
# Files that are downloaded and documented but deliberately not used (duplicates).
UNUSED = {"bosa-2018-ini-expenses.xlsx"}

_ALIASES = {
    "section": {"SPF", "FOD-SPF", "DEP"},
    "division": {"DO", "OA-DO", "DO/OA", "OA/DO"},
    "programme": {"PROG"},
    "activity": {"ACT"},
    "sec1": {"SEC1", "ESR-SEC1", "SEC1-ESR1", "ESR1/SEC1", "ESR/SEC1"},
    "sec2": {"SEC2", "ESR-SEC2", "SEC2-ESR2", "ESR2/SEC2", "ESR/SEC2", "ERS/SEC2"},
    "no": {"NO", "ON/NO"},
    "lit": {"LIT"},
    "ab": {"BA/AB", "BAAB"},
    "cofog": {"COFOG"},
    "year": {"YEAR"},
    "label_nl": {"OMSCHRIJVING", "LIBNL"},
    "label_fr": {"LIBELLÉ", "LIBFR"},
    "section_nl": {"SPF/FODNL"}, "section_fr": {"SPF/FODFR"},
    "division_nl": {"DONL"}, "division_fr": {"DOFR"},
    "programme_nl": {"PROGNL"}, "programme_fr": {"PROGFR"},
}
_AMOUNTS = {"ce": re.compile(r"\d{4}(CE/VK|12/12VASTENG)"), "cl": re.compile(r"\d{4}(CL/VEK|12/12VEREFLIQ)")}
REQUIRED = ["section", "division", "programme", "activity", "sec1", "sec2", "no", "label_nl", "label_fr"]


def _norm(h) -> str:
    return re.sub(r"\s+", "", _s(h)).upper()


def _map_header(row) -> dict | None:
    hdr = [_norm(c) for c in row]
    col = {}
    for field, names in _ALIASES.items():
        for i, h in enumerate(hdr):
            if h in names and field not in col:
                col[field] = i
    for k, rx in _AMOUNTS.items():
        for i, h in enumerate(hdr):
            if rx.fullmatch(h):
                col[k] = i
    if all(f in col for f in REQUIRED) and "ce" in col and "cl" in col:
        return col
    return None


def parse_rows(rows: list[tuple], file_name: str = "", expect_year: int | None = None) -> dict:
    hi = col = None
    for i, r in enumerate(rows[:40]):
        col = _map_header(r)
        if col:
            hi = i
            break
    if col is None:
        raise BosaError(f"{file_name}: header row not found")
    cycle = None
    for r in rows[:hi]:
        m = re.search(r"BudgetCycle \[(\d)\]", _s(r[0]) if r else "")
        if m:
            cycle = int(m.group(1))
    # printed totals right above the header (CE, CL) in the 'expense' and synthesis variants
    report_totals = None
    if hi > 0:
        prev = rows[hi - 1]
        ce_v = prev[col["ce"]] if len(prev) > col["ce"] else None
        cl_v = prev[col["cl"]] if len(prev) > col["cl"] else None
        if isinstance(ce_v, (int, float)) and isinstance(cl_v, (int, float)):
            report_totals = {"ce": _int(ce_v), "cl": _int(cl_v)}
        else:
            nums = [c for c in prev if isinstance(c, (int, float))]
            if len(nums) == 2:  # 'expense <year>': two numbers, not aligned with the amount columns
                report_totals = {"ce": _int(nums[0]), "cl": _int(nums[1])}

    lines: dict[str, dict] = {}
    labels = {"section": {}, "division": {}, "programme": {}}
    year = None
    for r in rows[hi + 1:]:
        if not any(c is not None for c in r):
            continue

        def get(f, r=r):
            i = col.get(f)
            return r[i] if i is not None and i < len(r) else None

        sec = _s(get("section"))
        if not sec:
            continue
        y = _s(get("year")) if "year" in col else (str(expect_year) if expect_year else "")
        year = year or y
        if y != year:
            raise BosaError(f"{file_name}: mixed years {year}/{y}")
        sec = sec.zfill(2)
        do, prog, act = _s(get("division")), _s(get("programme")), _s(get("activity"))
        sec1, sec2, no = _s(get("sec1")).zfill(2), _s(get("sec2")).zfill(2), _s(get("no")).zfill(2)
        lit = _s(get("lit")) or "#"
        key = f"{sec}{do}{prog}{act}{sec1}{sec2}{no}{lit}"
        ab = _s(get("ab"))
        if ab and ab != key:
            raise BosaError(f"{file_name}: allocation code {ab} does not match its parts {key}")
        if "section_nl" in col:
            labels["section"][sec] = {"nl": _nice(get("section_nl")), "fr": _nice(get("section_fr"))}
            labels["division"][(sec, do)] = {"nl": _nice(get("division_nl")), "fr": _nice(get("division_fr"))}
            labels["programme"][(sec, do, prog)] = {"nl": _nice(get("programme_nl")), "fr": _nice(get("programme_fr"))}
        nl, fr = _s(get("label_nl")), _s(get("label_fr"))
        line = {"key": key, "section": sec, "division": do, "programme": prog, "sec1": sec1,
                "label": {"nl": nl or fr, "fr": fr or nl}, "cofog": _s(get("cofog")) or None,
                "budget_cl": _int(get("cl")), "budget_ce": _int(get("ce"))}
        if key in lines:
            raise BosaError(f"{file_name}: allocation {key} listed twice")
        lines[key] = line
    if not year or not year.isdigit():
        raise BosaError(f"{file_name}: year not found")
    if expect_year and int(year) != expect_year:
        raise BosaError(f"{file_name}: expected year {expect_year}, file says {year}")
    sums = {"cl": sum(x["budget_cl"] for x in lines.values()), "ce": sum(x["budget_ce"] for x in lines.values())}
    if report_totals is not None and report_totals != sums:
        raise BosaError(f"{file_name}: lines {sums} do not add up to the printed totals {report_totals}")
    return {"year": int(year), "cycle": cycle, "file": file_name, "lines": lines, "labels": labels, "sums": sums,
            "report_totals_checked": report_totals is not None, "has_names": "section_nl" in col,
            "has_cofog": "cofog" in col}


def parse_file(path: Path) -> dict:
    import openpyxl

    path = Path(path)
    year, kind, url, page, note = FILES[path.name]
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        rows = list(wb[wb.sheetnames[-1]].iter_rows(values_only=True))
    finally:
        wb.close()
    d = parse_rows(rows, path.name, expect_year=year)
    want = {"initial": 0, "adjusted": 1}.get(kind)
    if d["cycle"] is not None and want is not None and d["cycle"] != want and path.name not in UNUSED:
        raise BosaError(f"{path.name}: criteria line says BudgetCycle [{d['cycle']}], manifest says {kind}")
    d.update({"kind": kind, "url": url, "page": page, "note": note,
              "retrieved": dt.date.fromtimestamp(path.stat().st_mtime).isoformat()})
    return d


def find_workbooks(raw: Path) -> list[Path]:
    d = Path(raw) / "bosa-history"
    if not d.is_dir():
        return []
    unknown = [p.name for p in d.glob("*.xlsx") if p.name not in FILES]
    if unknown:
        raise BosaError(f"unknown workbook(s) in {d}: {unknown} (add them to bosa_history.FILES)")
    return sorted(p for p in d.glob("*.xlsx") if p.name not in UNUSED)
