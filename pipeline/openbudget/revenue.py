"""Federal tax revenue (cash basis): budgets from the 'Algemene toelichting / Exposé général' (Chamber PDFs),
actuals from the FPS Finance open data (CC0) and the same toelichting.

Pipeline: pdftotext -layout -> anchor on table titles (table numbers shift between years) -> parse Belgian number
formats -> map the rows of the three tables (gross = third parties + Middelen) to ~12 revenue types with the
hand-made mapping in `revenue_map.py`. Cash basis only; the ESA tables in the same documents are never used.
Amounts: million euro.
"""
from __future__ import annotations

import datetime as dt
import re
import subprocess
from pathlib import Path

from .revenue_map import AT_ROWS, COMPONENTS, FPS_COLUMNS, RECIPIENTS, ROWS

NUM = re.compile(r"(?<![\w,.])-?\s?(?:\d{1,3}(?:[ .]\d{3})+|\d+)(?:,\d+)?(?:\s?%)?")
HEAD = re.compile(r"^\s*(TABLEAU|TABEL)\s+(\d+)\s*([AB])?\b")
PREFIX = re.compile(r"^(?:soit|dont|waaronder|w\s?aaronder|w\s?\.\s?o\s?\.|:|-)\s*:?\s*", re.I)
WSPACE = re.compile(r"(?<=[A-Za-z])w (?=[a-z])")  # pdftotext splits some words after a w ("Gew estelijke")


class RevenueError(ValueError):
    pass


def parse_number(tok: str) -> float:
    t = tok.replace(" ", " ").strip()
    neg = t.startswith("-")
    t = t.lstrip("-").replace(" ", "")
    if "," in t:
        t = t.replace(".", "").replace(",", ".")
    elif re.fullmatch(r"\d{1,3}(\.\d{3})+", t):
        t = t.replace(".", "")
    v = float(t)
    return -v if neg else v


def pdf_text(path: Path) -> str:
    return subprocess.run(["pdftotext", "-layout", str(path), "-"], capture_output=True, text=True, check=True).stdout


def split_line(line: str) -> tuple[str, bool, list[float]] | None:
    """-> (label, nested, numbers) for a table row, percentage columns dropped."""
    m = re.match(r"^\s*(?P<label>\S.*?)\s{2,}(?P<rest>-?\s?\d.*)$", line)
    if not m:
        return None
    rest = m.group("rest")
    cut = re.search(r"[A-Za-zÀ-ÿ]", rest)
    rest = rest[: cut.start()] if cut else rest
    toks = [t for t in NUM.findall(rest) if "%" not in t]
    if not toks:
        return None
    raw = WSPACE.sub("w", m.group("label").strip())
    nested = bool(PREFIX.match(raw)) and not raw.lower().startswith(("diversen", "divers"))
    label = PREFIX.sub("", raw) if nested else raw
    return label.strip(), nested, [parse_number(t) for t in toks]


def classify(title_lines: list[str]) -> str | None:
    s = " ".join(title_lines)
    if not re.search(r"base caisse|kasbasis", s):  # cash tables only: the ESA tables are never used
        return None
    if re.search(r"Voies et Moyens|Middelen", s):
        return "net"
    if re.search(r"selon le b[ée]n[ée]ficiaire|volgens de ontvanger", s):
        return "recipients"
    if re.search(r"d[ée]tail par imp[ôo]t|detail per belasting", s):
        return None
    if re.search(r"de tiers|voor derden", s):
        return "third"
    if re.search(r"totales|Totale", s):
        return "gross"
    return None


def tables(text: str) -> dict[str, dict]:
    """kind -> {years, labels_kind, lines}. First body table of each kind wins (ESA tables have other titles)."""
    lines = text.splitlines()
    heads = [(i, HEAD.match(l)) for i, l in enumerate(lines)]
    heads = [(i, m) for i, m in heads if m]
    out: dict[str, dict] = {}
    for n, (i, m) in enumerate(heads):
        end = heads[n + 1][0] if n + 1 < len(heads) else min(len(lines), i + 150)
        body = lines[i:end]
        kind = classify(lines[i: i + 6])
        if not kind:
            continue
        kind = kind + ("_" + m.group(3) if m.group(3) else "")
        if kind in out:
            continue
        head_text = " ".join(lines[i: i + 14])
        years = []
        for y in re.findall(r"(?<![\d-])(20\d\d)(?![\d-])", head_text):
            if y not in years:
                years.append(y)
        out[kind] = {"number": int(m.group(2)), "years": years[:3],
                     "estimate_y2": bool(re.search(r"probables|Vermoedelijke", head_text)), "lines": body}
    return out


def _canon(label: str, nested: bool, parent: str | None, mapping: list[tuple[str, str | None, str]]) -> str | None:
    for key, par, rx in mapping:
        if (par is None) != nested and (par is None or par == parent) and re.search(rx, label, re.I):
            return key
    return None


def parse_rows(tbl: dict, mapping: list[tuple[str, str | None, str]], ncols: int) -> dict[str, list[float]]:
    rows: dict[str, list[float]] = {}
    parent = None
    for line in tbl["lines"]:
        sp = split_line(line)
        if not sp:
            continue
        label, nested, nums = sp
        key = _canon(label, nested, parent, mapping)
        if not nested:
            for k, par, rx in mapping:
                if par is None and re.search(rx, label, re.I):
                    parent = k
                    break
        if key and key not in rows:
            if len(nums) != ncols:
                continue  # e.g. a row with a missing column; the identities below will flag gaps
            rows[key] = nums
    return rows


# ----------------------------------------------------------------------------------------------- assembly

DOCS = {  # document -> title, budget year it is the general explanatory memorandum of, kind (cash tables + overview)
    "54K2107001": {"title": "Algemene toelichting 2017 (initial budget)", "year": 2017, "kind": "initial"},
    "54K2409001": {"title": "Algemene toelichting, 2017 budget adjustment", "year": 2017, "kind": "adjusted"},
    "54K2688001": {"title": "Algemene toelichting 2018 (initial budget)", "year": 2018, "kind": "initial"},
    "54K3035001": {"title": "Algemene toelichting, 2018 budget adjustment", "year": 2018, "kind": "adjusted"},
    # tabled for 2019 but never voted (2019 ran on provisional twelfths): used only for its realised 2017 and probable 2018 columns
    "54K3292001": {"title": "Algemene toelichting 2019 (tabled, not voted; source of realised 2017 and probable 2018)", "year": 2019, "kind": "tabled"},
    "55K1576001": {"title": "Algemene toelichting 2021 (initial budget)", "year": 2021, "kind": "initial"},
    "55K1919001": {"title": "Algemene toelichting, 2021 budget adjustment", "year": 2021, "kind": "adjusted"},
    "55K2290001": {"title": "Algemene toelichting 2022 (initial budget)", "year": 2022, "kind": "initial"},
    "55K2641001": {"title": "Algemene toelichting, 2022 budget adjustment", "year": 2022, "kind": "adjusted"},
    "55K2930001": {"title": "Algemene toelichting 2023 (initial budget)", "year": 2023, "kind": "initial"},
    "55K3271001": {"title": "Algemene toelichting, 2023 budget adjustment", "year": 2023, "kind": "adjusted"},
    "55K3645001": {"title": "Algemene toelichting 2024 (initial budget)", "year": 2024, "kind": "initial"},
    "56K0852001": {"title": "Algemene toelichting 2025 (initial budget; realised 2023 and 2024)", "year": 2025, "kind": "initial"},
    "56K1278001": {"title": "Algemene toelichting 2026 (initial budget; probable 2025)", "year": 2026, "kind": "initial"},
    "56K1468001": {"title": "Algemene toelichting, 2026 budget adjustment (probable 2025)", "year": 2026, "kind": "adjusted"},
}
# Per year: which document gives which version / actual. The toelichting of year N+2 prints the realised figures of year N
# (columns: realised N, estimate N+1, budget N+2). "actual": (document, column y1|y2, basis). "non_tax": (document, basis):
# the first column of the Middelen overview of the toelichting of year N+1 (estimate of the autumn of year N, "probable"),
# or realised when the document is the one that prints realised receipts (2024).
# 2019 and 2020: no revenue budget voted (provisional twelfths): no budget versions. 2018: no toelichting with realised
# 2018 exists (none was tabled for 2020), so the 2018 tax split is the autumn-2018 estimate of the 2019 toelichting.
YEARS: dict[int, dict] = {
    2017: {"initial": "54K2107001", "adjusted": "54K2409001", "actual": ("54K3292001", "y1", "realised"), "non_tax": ("54K2688001", "probable")},
    2018: {"initial": "54K2688001", "adjusted": "54K3035001", "actual": ("54K3292001", "y2", "probable"), "non_tax": ("54K3292001", "probable")},
    2019: {"initial": None, "adjusted": None, "actual": ("55K1576001", "y1", "realised"), "non_tax": None},
    2020: {"initial": None, "adjusted": None, "actual": ("55K2290001", "y1", "realised"), "non_tax": ("55K1576001", "probable")},
    2021: {"initial": "55K1576001", "adjusted": "55K1919001", "actual": ("55K2930001", "y1", "realised"), "non_tax": ("55K2290001", "probable")},
    2022: {"initial": "55K2290001", "adjusted": "55K2641001", "actual": ("55K3645001", "y1", "realised"), "non_tax": ("55K2930001", "probable")},
    2023: {"initial": "55K2930001", "adjusted": "55K3271001", "actual": ("56K0852001", "y1", "realised"), "non_tax": ("55K3645001", "probable")},
    2024: {"initial": "55K3645001", "adjusted": None, "actual": ("56K0852001", "y2", "realised"), "non_tax": ("56K0852001", "realised")},
    # 2025: no revenue adjustment toelichting exists (the first 2025 adjustment, DOC 56 1117, is the expenditure budget only);
    # no toelichting with realised 2025 exists yet, so tax = April-2026 estimate, non-tax = January-2026 estimate (both "probable")
    2025: {"initial": "56K0852001", "adjusted": None, "actual": ("56K1468001", "y2", "probable"), "non_tax": ("56K1278001", "probable")},
    2026: {"initial": "56K1278001", "adjusted": "56K1468001", "actual": None, "non_tax": None},
}
NO_ADJUSTED = {
    2025: "No adjusted revenue estimate exists for 2025: no Middelen adjustment or adjustment toelichting was tabled in the Chamber "
          "(the first 2025 adjustment, DOC 56 1117, concerns the general expenditure budget only).",
}
NO_BUDGET = {
    2019: "No 2019 budget was voted: the year ran on provisional twelfths, so there is no voted revenue estimate. "
          "(A 2019 budget was tabled in October 2018, DOC 54 3292, but never voted; it is used here only for its realised 2017 and probable 2018 columns.)",
    2020: "No 2020 budget was voted: the year ran on provisional twelfths, so there is no voted revenue estimate.",
}
# Budget adjustments that touch revenue only in part. What the document says is quoted, not interpreted.
ADJUSTMENT_DOCS = {
    2024: {
        "doc": "56K0449001",
        "title": "Wetsontwerp houdende de eerste aanpassing van de Middelenbegroting voor het begrotingsjaar 2024 (DOC 56 0449/001, 4 November 2024)",
        "quote": ("De artikelen 2 tot 9 van dit ontwerp bepalen voor het begrotingsjaar 2024 (verder: dit begrotingsjaar) de aangepaste "
                  "ramingen van de overdrachten van financiële middelen van de federale overheid aan de gemeenschappen, de gewesten "
                  "en de gemeenschapscommissies."),
    },
}
URL = "https://www.dekamer.be/FLWB/PDF/{leg}/{num}/{doc}.pdf"
FPS_URL = "https://finance.belgium.be/en/figures_and_analysis/figures"
FPS_FILE = "https://finance.belgium.be/sites/default/files/Statistieken_SD/open-data/federally-collected-tax-revenues.xlsx"


def doc_url(doc: str) -> str:
    return URL.format(leg=doc[:2], num=doc[3:7], doc=doc)


def _table_values(tbl: dict, mapping, ncols: int, col: int) -> dict[str, float]:
    rows = parse_rows(tbl, mapping, ncols)
    return {k: v[col] for k, v in rows.items()}


def at_year_values(doc_text: str, year_col: str) -> dict:
    """gross / third / net values per canonical AT component for one column of a document.

    year_col: "y1" | "y2" | "y3" (first, second or third year column of the tables).
    Returns {"gross": {...}, "third": {...}, "net": {...}, "recipients": {...}, "years": [...], "estimate_y2": bool}."""
    T = tables(doc_text)
    idx5 = {"y1": 0, "y2": 1, "y3": 3}[year_col]
    idx3 = {"y1": 0, "y2": 1, "y3": 2}[year_col]
    out: dict = {"years": T["gross"]["years"], "estimate_y2": T["gross"]["estimate_y2"]}
    for kind in ("gross", "third", "net"):
        vals = _table_values(T[kind], AT_ROWS, 5, idx5)
        vals = {k: vals.get(k, 0.0) for k in [a for a, _, _ in AT_ROWS] + []}
        # a missing nested pure-VAT row means "no split": pure VAT = VAT - miscellaneous duties
        if "vat_pure" not in _table_values(T[kind], AT_ROWS, 5, idx5):
            vals["vat_pure"] = vals["vat"] - vals["vat_misc"]
        out[kind] = vals
    rec: dict[str, float] = {}
    for kk in ("recipients_A", "recipients_B"):
        if kk not in T:
            continue
        rows = parse_rows(T[kk], [(k, None, rx) for k, rx in RECIPIENTS], 3)
        for k, v in rows.items():
            rec[k] = v[idx3]
    out["recipients"] = rec
    return out


def ui_rows(v: dict[str, float]) -> dict[str, float]:
    """AT components -> revenue types shown (adds the residual 'other direct taxes')."""
    other = v["direct_total"] - sum(v[k] for k in ("wage", "advance", "assess_pit", "assess_cit", "movable"))
    comp = {**v, "other_direct": other}
    return {r["id"]: round(sum(comp[c] for c in r["components"]), 1) for r in ROWS}


def fps_year(path: Path, year: int) -> dict[str, float]:
    import openpyxl

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        rows = list(wb["EN_data_M"].iter_rows(values_only=True))
    finally:
        wb.close()
    tot: dict[int, float] = {}
    months = 0
    for r in rows[3:]:
        d = r[0]
        if isinstance(d, dt.datetime):
            y, m = d.year, d.month
        elif isinstance(d, str) and re.fullmatch(r"\d{2}/\d{4}", d.strip()):
            m, y = (int(x) for x in d.strip().split("/"))
        else:
            continue
        if y != year:
            continue
        months += 1
        for k, c in FPS_COLUMNS.items():
            v = r[c]
            tot[c] = tot.get(c, 0.0) + (v if isinstance(v, (int, float)) else 0.0)
    if months != 12:
        raise RevenueError(f"FPS Finance: {months} months for {year}")
    return {k: tot.get(c, 0.0) for k, c in FPS_COLUMNS.items()}


def fps_rows(f: dict[str, float], rv_rolls: float) -> dict[str, float]:
    """FPS Finance columns -> the same revenue types. Movable income tax is aligned with the toelichting
    definition by adding the assessment rolls booked under it there (FPS lists them under other direct taxes)."""
    comp = {
        "wage": f["wage"], "assess_pit": f["assess_pit"], "advance": f["advance"], "assess_cit": f["assess_cit"],
        "movable": f["movable"] + rv_rolls,
        "other_direct": f["direct_total"] - (f["wage"] + f["advance"] + f["assess_pit"] + f["assess_cit"] + f["movable"] + rv_rolls),
        "vat_pure": f["vat_pure"], "vat_misc": f["vat_misc"], "excise": f["excise"], "customs": f["customs"],
        "registration": f["registration"],
        "misc_fines": f["indirect_total"] - (f["customs"] + f["excise"] + f["registration"] + f["vat_pure"] + f["vat_misc"]),
        "inheritance": f["inheritance"], "savings": f["savings"], "regularisation": f["regularisation"],
    }
    return {r["id"]: round(sum(comp[c] for c in r["components"]), 1) for r in ROWS}


def _split(v: dict) -> dict[str, dict[str, float]]:
    g, t, n = ui_rows(v["gross"]), ui_rows(v["third"]), ui_rows(v["net"])
    return {r["id"]: {"gross": g[r["id"]], "passed_on": t[r["id"]], "net": n[r["id"]]} for r in ROWS}


def build_year(year: int, texts: dict[str, str], fps_path: Path | None) -> dict | None:
    """revenue-<year>.json content. texts: document id -> pdftotext output."""
    cfg = YEARS.get(year)
    if not cfg:
        return None
    ini_doc, adj_doc = cfg["initial"], cfg["adjusted"]
    act_doc, col, tax_basis = cfg["actual"] or (None, None, None)
    needed = [d for d in (ini_doc, adj_doc, act_doc, (cfg["non_tax"] or (None,))[0]) if d]
    if any(d not in texts for d in needed):
        return None
    act = None
    if act_doc:
        act = at_year_values(texts[act_doc], col)
        yrs = act["years"]
        if str(year) != yrs[{"y1": 0, "y2": 1}[col]]:
            raise RevenueError(f"{act_doc}: expected year {year} in column {col}, header says {yrs}")
    versions: dict[str, dict | None] = {}
    recipients: dict[str, dict] = {"actual": act["recipients"]} if act else {}
    docs_used = {"actual": act_doc} if act else {}
    for kind, doc in (("initial", ini_doc), ("adjusted", adj_doc)):
        if doc and doc in texts:
            v = at_year_values(texts[doc], "y3")
            if str(year) != v["years"][2]:
                raise RevenueError(f"{doc}: budget column is {v['years'][2]}, expected {year}")
            versions[kind] = _split(v)
            recipients[kind] = v["recipients"]
            docs_used[kind] = doc
        else:
            versions[kind] = None
    actual_at = _split(act) if act else None

    control: dict = {"checks": [], "ok": True}

    def check(name, a, b, tol=0.35):
        ok = abs(a - b) <= tol
        control["checks"].append({"name": name, "a": round(a, 1), "b": round(b, 1), "ok": ok})
        control["ok"] &= ok

    for kind, split in (*((("actual", actual_at),) if act else ()), *((k, v) for k, v in versions.items() if v)):
        tot = {"gross": 0.0, "passed_on": 0.0, "net": 0.0}
        for rid, x in split.items():
            check(f"{kind} {rid}: gross = passed on + net", x["gross"], x["passed_on"] + x["net"])
            for m in tot:
                tot[m] += x[m]
        src = act if kind == "actual" else at_year_values(texts[docs_used[kind]], "y3")
        check(f"{kind}: sum of types = gross total in toelichting", tot["gross"], src["gross"]["total"], 0.5)
        check(f"{kind}: passed on total", tot["passed_on"], src["third"]["total"], 0.5)
        check(f"{kind}: net total", tot["net"], src["net"]["total"], 0.5)
        rec = src["recipients"]
        if rec:
            check(f"{kind}: recipients add up to passed-on total", sum(rec.get(k, 0) for k in ("eu", "regions", "communities", "social_security", "misc")), src["third"]["total"], 0.5)

    fps = None
    if act and fps_path and fps_path.exists():
        f = fps_year(fps_path, year)
        fr = fps_rows(f, act["gross"]["movable_rolls"])
        diffs = {rid: round(fr[rid] - actual_at[rid]["gross"], 1) for rid in fr}
        total_fps = f["total_before_corrections"]
        fps = {"rows": fr, "total_before_corrections": round(total_fps, 1), "diff_vs_toelichting": diffs,
               "total_diff": round(total_fps - act["gross"]["total"], 1), "max_abs_diff": max(abs(d) for d in diffs.values())}
        # the yearly total of FPS Finance can differ slightly from the toelichting (late corrections): tolerated up to 0.03 %
        ok_fps = abs(total_fps - act["gross"]["total"]) <= max(0.5, 0.0003 * act["gross"]["total"])
        chk = {"name": "FPS Finance yearly total vs toelichting gross actual", "a": round(total_fps, 1),
               "b": round(act["gross"]["total"], 1), "ok": ok_fps or tax_basis != "realised"}
        if tax_basis != "realised":  # the toelichting only has an estimate for this year: the difference is informational
            chk["informational"] = f"toelichting figure is the {tax_basis} figure, not realised; difference {total_fps - act['gross']['total']:+.1f}"
        control["checks"].append(chk)
        control["ok"] &= chk["ok"]
    # non-tax revenue and the official budget balance (receipts - expenditure) from the Middelen / liquidation-credit tables
    official: dict[str, dict | None] = {"initial": None, "adjusted": None, "actual": None}
    for kind, doc in (("initial", ini_doc), ("adjusted", adj_doc)):
        if doc and doc in texts:
            official[kind] = official_block(overview(texts[doc]), -1, -1)  # last column = the budget (older documents have no 'difference' column)
    nt_doc, actual_basis = cfg["non_tax"] if cfg["non_tax"] else (None, "none")
    if nt_doc:
        official["actual"] = official_block(overview(texts[nt_doc]), 0, 0)
        official["actual"]["published_balance"] = None  # the front page of that document is another year's budget
        if actual_basis == "probable":  # no realised receipts in the documents, only the estimate of the autumn after the year
            official["actual"]["estimate"] = True
    non_tax = {k: ({"current": v["non_tax_current"], "capital": v["non_tax_capital"], "total": v["non_tax"]} if v else None)
               for k, v in official.items()}
    for k, v in official.items():
        if v and v.get("published_balance") is not None and abs(v["published_balance"] - v["balance"]) > 1.5:
            control["checks"].append({"name": f"{k}: receipts - expenditure = published balance", "a": v["balance"], "b": v["published_balance"], "ok": False})
            control["ok"] = False
        if v and not (k == "actual" and actual_basis == "probable"):
            ours = act["net"]["total"] if k == "actual" and act else sum(x["net"] for x in (versions[k] or {}).values())
            ok = abs(v["tax_net"] - ours) <= 1.0
            control["checks"].append({"name": f"{k}: net tax in the Middelen overview = net total of the tax tables", "a": v["tax_net"], "b": round(ours, 1), "ok": ok})
            control["ok"] &= ok
    rows = []
    for r in ROWS:
        rid = r["id"]
        actual = {**actual_at[rid]} if act else None
        if fps:
            actual["gross_fps"] = fps["rows"][rid]
        rows.append({"id": rid, "label": r["label"], "approx": r["approx"], "components": r["components"],
                     "initial": versions["initial"][rid] if versions["initial"] else None,
                     "adjusted": versions["adjusted"][rid] if versions["adjusted"] else None,
                     "actual": actual})

    def tot_of(split):
        return None if split is None else {m: round(sum(x[m] for x in split.values()), 1) for m in ("gross", "passed_on", "net")}

    notes: dict = {}
    if versions["adjusted"] is None and year in NO_ADJUSTED:
        notes["adjusted"] = NO_ADJUSTED[year]
    elif versions["adjusted"] is None and year not in NO_BUDGET:
        notes["adjusted"] = ("No full revenue re-estimate was found for the adjusted budget of this year "
                             "(only a targeted adjustment): no adjusted revenue figures are shown.")
        adj = ADJUSTMENT_DOCS.get(year)
        if adj:
            notes["adjusted_doc"] = {**adj, "url": doc_url(adj["doc"])}
    if nt_doc and nt_doc != act_doc:
        docs_used["actual_non_tax"] = nt_doc
    if not act:
        notes["actual"] = f"No actual figures for {year} yet."
    if year in NO_BUDGET:
        notes["no_budget"] = NO_BUDGET[year]
    sources = {k: {"doc": d, "title": DOCS[d]["title"], "url": doc_url(d)} for k, d in docs_used.items()}
    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "scope": "federal-collected-taxes", "basis": "cash", "unit": "mio_eur", "year": year,
        "definitions": {"gross": "Total fiscal receipts collected by FPS Finance (cash)",
                        "passed_on": "Passed on / attributed to third parties (EU, regions, communities, social security, other)",
                        "net": "Fiscal 'Middelen' (Voies et Moyens): what stays in the federal Middelenbegroting"},
        "sources": {**sources, "fps_finance": {"title": "FPS Finance open data: federally collected tax revenues (CC0)", "url": FPS_URL, "file": FPS_FILE}},
        "rows": rows,
        "totals": {"initial": tot_of(versions["initial"]), "adjusted": tot_of(versions["adjusted"]), "actual": tot_of(actual_at) if act else None},
        "recipients": recipients,
        "actual_tax_basis": tax_basis,
        "non_tax": {**non_tax, "actual_basis": actual_basis,
                    "note": (f"No realised {year} receipts in the documents: the {year} figure is the autumn-{year} estimate (probable)."
                             if actual_basis == "probable" else
                             (f"No {year} non-tax figure: the toelichting that would carry it was never tabled." if actual_basis == "none" else None))},
        "official": official,
        "fps_finance": fps,
        "notes": notes,
        "control": control,
    }


def find_inputs(raw: Path) -> tuple[dict[str, Path], Path | None]:
    pdfs = {p.stem: p for p in sorted((raw / "dekamer").glob("*.pdf"))} if (raw / "dekamer").is_dir() else {}
    fps = raw / "finance" / "federally-collected-tax-revenues.xlsx"
    return {d: pdfs[d] for d in DOCS if d in pdfs}, fps if fps.exists() else None


# ------------------------------------------------------------- non-tax revenue and the official budget balance

OVERVIEW_ROWS = {
    "fiscal": r"^(Total des recettes fiscales|Totaal van de fiscale ontvangsten)$",
    "non_tax_current": r"^(Courantes|Lopende)$",
    "non_tax_capital": r"^(Capital|Kapitaal)$",
    "non_tax": r"^(Total des recettes non fiscales|Totaal van de niet-fiscale ontvangsten)$",
    "receipts": r"^(TOTAL DES RECETTES|TOTAAL VAN DE ONTVANGSTEN)$",
}
EXPENDITURE_ROWS = {
    "primary": r"^(Dépenses primaires|Primaire uitgaven)$",
    "debt": r"^(Dette publique \(hors refinancement\)|Rijksschuld \(zonder herfinanciering\))$",
    "expenditure": r"^(Dépenses totales|Totaal uitgaven)$",
    "amortisations": r"^(Amortissements et achats de titres|Aflossingen en aankoop van effecten)$",
}
BALANCE_ROW = r"^(III\s?\.?\s*-?\s*)?(Solde net du budget|Nettosaldo van de begroting)"


def _first_table(text: str, title_rx: str, must_contain: str) -> list[str] | None:
    lines = text.splitlines()
    heads = [i for i, l in enumerate(lines) if HEAD.match(l)]
    for n, i in enumerate(heads):
        end = heads[n + 1] if n + 1 < len(heads) else min(len(lines), i + 150)
        if re.search(title_rx, " ".join(lines[i: i + 6])) and re.search(must_contain, "\n".join(lines[i:end])):
            return lines[i:end]
    return None


def _rows(lines: list[str], spec: dict[str, str]) -> dict[str, list[float]]:
    out: dict[str, list[float]] = {}
    for line in lines:
        sp = split_line(line)
        if not sp:
            continue
        label, _nested, nums = sp
        for k, rx in spec.items():
            if k not in out and re.search(rx, label.strip()):
                out[k] = nums
    return out


def overview(text: str) -> dict:
    """Middelen (table 1) and expenditure (table 2, liquidation credits) overview of a toelichting, as the numbers
    printed in the table columns, plus the published 'solde net du budget' of the front page when there is one."""
    t1 = _first_table(text, r"Voies et Moyens|Middelen", r"recettes non fiscales|niet-fiscale ontvangsten")
    t2 = _first_table(text, r"Cr[ée]dits de liquidation|Vereffeningskredieten", r"Dépenses totales|Totaal uitgaven")
    if not t1 or not t2:
        raise RevenueError("Middelen / liquidation-credit overview tables not found")
    front = text[: text.find("TOTAL GÉNÉRAL") if False else 40000]
    published = None
    for line in front.splitlines():
        sp = split_line(line)
        if sp and re.search(BALANCE_ROW, sp[0]):
            published = sp[2][0]
            break
    return {"receipts": _rows(t1, OVERVIEW_ROWS), "expenditure": _rows(t2, EXPENDITURE_ROWS), "published_balance": published}


def _pick(rows: dict[str, list[float]], idx: int) -> dict[str, float]:
    return {k: v[idx] for k, v in rows.items() if len(v) > (idx if idx >= 0 else -idx - 1)}


def official_block(ov: dict, idx_r: int, idx_e: int) -> dict:
    r, e = _pick(ov["receipts"], idx_r), _pick(ov["expenditure"], idx_e)
    for k in ("fiscal", "non_tax", "receipts"):
        if k not in r:
            raise RevenueError(f"overview: missing receipts row {k}")
    if "expenditure" not in e:
        raise RevenueError("overview: missing total expenditure row")
    bal = round(r["receipts"] - e["expenditure"], 1)
    return {
        "tax_net": r["fiscal"], "non_tax": r["non_tax"], "non_tax_current": r.get("non_tax_current"),
        "non_tax_capital": r.get("non_tax_capital"), "receipts": r["receipts"],
        "expenditure": e["expenditure"], "primary": e.get("primary"), "debt_excl_refinancing": e.get("debt"),
        "balance": bal, "published_balance": ov["published_balance"],
    }
