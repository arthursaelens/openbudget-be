"""Federal budget history per department, 2017 onwards.

Inputs
* Older BOSA expenditure workbooks (bosa_history.py): budget per basic allocation 2017-2022
  (initial, adjusted, or the provisional twelfths of 2019 and 2020, when no budget was voted).
* The general account of each year (general_account.py): realised payments (liquidations) per section.
* The committed data/generated/federal/expenditure-<year>.json (bosa.py) for the budgets of 2023 onwards.
* content/federal-sections-map.yaml: how older section codes map to the sections of the history.

Outputs
* federal/budget-<year>.json (2017-2022): budget lines, section -> programme -> basic allocation, with a
  COFOG code where one could be found (same-year file, or borrowed from another year's file on the same
  allocation code; flagged).
* federal/history.json: per section and year the budget (initial / adjusted / provisional), the final
  liquidation credits and the realised payments from the general account, with sources and controls.

Debt (section 51) follows the official definition "Rijksschuld zonder herfinanciering" (as bosa.py on
#59): only repayments ("51R", economic code SEC1 91) and purchases of securities ("51S", the allocation
"Aankoop van effecten" / "Achat de titres") are excluded; everything else in section 51 (interest,
derivatives, exchange differences, fees, endowment of the debt agency, credits to public bodies) is one
included row "51". Budgets are split per line. The general account gives section 51 as one amount; its
economic summary gives the repayments (line 891) but no separate line for purchases of securities (they are
inside 881700 "other financial products", together with derivatives and exchange differences). So for the
general-account years the included row "51" cannot be separated from the purchases of securities: its actual
is left empty (null) and `debt` per year gives the bounds (section 51 minus repayments, with and without
code 881700), never an estimate.

Amounts in thousands of euro, federal state only, cash basis. Never to be combined with ESA/Eurostat data.
"""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from urllib.parse import unquote

import yaml

from . import bosa, bosa_history, general_account
import re

from .bosa import SECTION_LABELS as _BOSA_LABELS, BosaError

# Debt definition "Rijksschuld zonder herfinanciering" (kept here so the history does not depend on the
# version of bosa.py; identical rule to bosa.group_of on #59).
EXCLUDED_GROUPS = {"51R": "repayment", "51S": "securities"}
SECURITIES_LABEL = re.compile(r"^(Achat de titres|Aankoop van effecten)$", re.I)
SECTION_LABELS = {k: v for k, v in _BOSA_LABELS.items() if k not in ("51F",)} | {
    "51": ("Intresten en andere kosten van de overheidsschuld", "Intérêts et autres charges de la dette publique",
           "Interest and other public-debt costs"),
    "51R": ("Aflossingen van de overheidsschuld (herfinanciering)", "Remboursements de la dette publique (refinancement)",
            "Repayments of public debt (refinancing)"),
    "51S": ("Aankoop van effecten (herfinanciering)", "Achat de titres (refinancement)", "Purchases of securities (refinancing)"),
}


def group_of(section: str, key: str, label: dict | None = None) -> str:
    if section != "51":
        return section
    if key[6:8] == "91":
        return "51R"
    if label and (SECURITIES_LABEL.match((label.get("fr") or "").strip()) or SECURITIES_LABEL.match((label.get("nl") or "").strip())):
        return "51S"
    return "51"

FIRST_YEAR = 2017
KINDS = ("initial", "adjusted", "provisional")


class HistoryError(ValueError):
    pass


def keur(cents: int) -> int:
    """Euro cents -> thousands of euro, rounded half away from zero."""
    q, r = divmod(abs(cents), 100_000)
    v = q + (1 if r >= 50_000 else 0)
    return -v if cents < 0 else v


# ------------------------------------------------------------------------------ sections map


def load_map(content_dir: Path) -> dict:
    d = yaml.safe_load((Path(content_dir) / "federal-sections-map.yaml").read_text(encoding="utf-8")) or {}
    maps = {m["source"]: m for m in d.get("mappings", [])}
    return {"mappings": maps, "notes": d.get("notes", {})}


def canonical(code: str, smap: dict, year: int) -> str | None:
    """Source section code -> section in the history (None = dropped zero-only code)."""
    m = smap["mappings"].get(code)
    if m is None:
        if code not in SECTION_LABELS:
            raise HistoryError(f"{year}: section {code} is neither a known section nor in federal-sections-map.yaml")
        return code
    if year not in m.get("years", []):
        raise HistoryError(f"{year}: section {code} is mapped in federal-sections-map.yaml only for years {m.get('years')}")
    return m["target"]


def section_label(code: str, smap: dict) -> tuple[dict, str]:
    lab = SECTION_LABELS.get(code)
    if lab:
        return {"nl": lab[0], "fr": lab[1], "en": lab[2], "de": lab[1]}, "manual"
    m = smap["mappings"].get(code)
    if m and m.get("label"):
        return dict(m["label"]), "manual"
    return {"nl": f"Sectie {code}", "fr": f"Section {code}", "en": f"Section {code}", "de": f"Sektion {code}"}, "code"


# ------------------------------------------------------------------------------ COFOG lookup


def cofog_lookup(files_with_cofog: list[tuple[int, dict[str, str]]]) -> dict[str, list[tuple[int, str]]]:
    """[(year, {allocation code: COFOG})] -> {allocation code: [(year, COFOG), ...]}"""
    out: dict[str, list[tuple[int, str]]] = {}
    for year, m in files_with_cofog:
        for k, c in m.items():
            if c and c.strip("0"):
                out.setdefault(k, []).append((year, c))
    return out


def pick_cofog(key: str, year: int, own: str | None, lookup: dict) -> tuple[str | None, str | None, int | None]:
    """-> (cofog, basis, year taken from). basis: 'source' (same file) | 'borrowed' | None."""
    if own and own.strip("0"):
        return own, "source", year
    cands = lookup.get(key)
    if not cands:
        return None, None, None
    y, c = min(cands, key=lambda t: (abs(t[0] - year), -t[0]))
    return c, "borrowed", y


# ------------------------------------------------------------------------------ budget files 2017-2022


def _src(f: dict) -> dict:
    # 'file' = the name as published by BOSA (from the URL); 'local_file' = the name under data/raw/bosa-history/
    published = unquote(f["url"].rsplit("/", 1)[-1])
    return {"publisher": bosa.PUBLISHER, "url": f["url"], "page": f["page"], "file": published, "local_file": f["file"],
            "retrieved": f.get("retrieved"), "note": f.get("note"),
            "report_totals_checked": f["report_totals_checked"]}


def build_budget_year(year: int, files: list[dict], lookup: dict, smap: dict) -> dict:
    """Older workbooks of one year -> budget-<year>.json (lines, with COFOG where available)."""
    by_kind = {f["kind"]: f for f in files if f["year"] == year}
    if not by_kind:
        raise HistoryError(f"{year}: no budget workbook")
    kinds = [k for k in KINDS if k in by_kind]
    keys = sorted(set().union(*(set(by_kind[k]["lines"]) for k in kinds)))
    names = [by_kind[k] for k in ("adjusted", "initial", "provisional") if k in by_kind and by_kind[k]["has_names"]]

    def name_of(level, k):
        for f in names:
            lab = f["labels"][level].get(k)
            if lab and (lab["nl"] or lab["fr"]):
                return lab
        return None

    lines = []
    for k in keys:
        src = next(by_kind[kk]["lines"][k] for kk in ("adjusted", "initial", "provisional") if kk in by_kind and k in by_kind[kk]["lines"])
        target = canonical(src["section"], smap, year)
        amounts = {f"{kk}_{m}_keur": (by_kind[kk]["lines"].get(k) or {}).get(f"budget_{m}", 0)
                   for kk in kinds for m in ("cl", "ce")}
        if target is None:
            if any(amounts.values()):
                raise HistoryError(f"{year}: line {k} of dropped section {src['section']} is not zero")
            continue
        own = next((by_kind[kk]["lines"][k]["cofog"] for kk in kinds if k in by_kind[kk]["lines"] and by_kind[kk]["lines"][k]["cofog"]), None)
        c, basis, cy = pick_cofog(k, year, own, lookup)
        lines.append({"code": k, "section": src["section"], "history_section": target, "group": group_of(target, k, src["label"]),
                      "division": src["division"], "programme": src["programme"], "label": src["label"],
                      "cofog": c, "cofog_basis": basis, "cofog_year": cy, **amounts})

    measures = [f"{kk}_{m}_keur" for kk in kinds for m in ("cl", "ce")]
    # control: nothing lost between files and lines (dropped lines are zero)
    control = {"ok": True, "files": {}}
    for kk in kinds:
        got = {m: sum(x[f"{kk}_{m}_keur"] for x in lines) for m in ("cl", "ce")}
        ok = got == by_kind[kk]["sums"]
        control["ok"] &= ok
        control["files"][kk] = {"file": by_kind[kk]["file"], "lines": len(by_kind[kk]["lines"]), "sums_keur": by_kind[kk]["sums"],
                                "report_totals_checked": by_kind[kk]["report_totals_checked"], "ok": ok}
    if not control["ok"]:
        raise HistoryError(f"{year}: line totals differ from file totals: {control['files']}")

    nonzero = [x for x in lines if any(x[m] for m in measures)]
    tree: dict[str, dict[tuple, list]] = {}
    for x in nonzero:
        tree.setdefault(x["group"], {}).setdefault((x["section"], x["division"], x["programme"]), []).append(x)
    main_kind = "adjusted" if "adjusted" in kinds else kinds[0]
    big = lambda x: -abs(x[f"{main_kind}_cl_keur"])  # noqa: E731
    sections = []
    for g in sorted(tree):
        progs = []
        for (sec, do, prog), items in tree[g].items():
            items.sort(key=lambda x: (big(x), x["code"]))
            pl = name_of("programme", (sec, do, prog))
            l2 = {}
            for a in items:
                if a["cofog"]:
                    l2[a["cofog"][:3]] = l2.get(a["cofog"][:3], 0) + abs(a[f"{main_kind}_cl_keur"])
            top = max(l2, key=l2.get) if l2 else None
            progs.append({"code": f"{sec}.{do}.{prog}", "section": sec, "division": do, "programme": prog,
                          "label": pl or items[0]["label"], "label_basis": "source" if pl else "main_allocation",
                          "division_label": name_of("division", (sec, do)),
                          "cofog_l2": top, "cofog_l1": top[:2] if top else None,
                          **{m: sum(a[m] for a in items) for m in measures},
                          "allocations": [{kk: a[kk] for kk in ("code", "label", "cofog", "cofog_basis", "cofog_year", *measures)}
                                          for a in items]})
        progs.sort(key=lambda p: (big(p), p["code"]))
        label, basis = section_label(g, smap)
        src_codes = sorted({p["section"] for p in progs})
        sections.append({"code": g, "label": label, "label_basis": basis, "source_sections": src_codes,
                         "excluded": EXCLUDED_GROUPS.get(g), **{m: sum(p[m] for p in progs) for m in measures},
                         "programmes": progs})
    sections.sort(key=lambda s: (big(s), s["code"]))
    totals = {m: sum(s[m] for s in sections) for m in measures}
    if totals != {m: sum(x[m] for x in lines) for m in measures}:
        raise HistoryError(f"{year}: tree totals differ from line totals")
    included = {m: sum(s[m] for s in sections if not s["excluded"]) for m in measures}

    cl_main = f"{main_kind}_cl_keur"
    tot_abs = sum(abs(x[cl_main]) for x in nonzero) or 1
    cov = {b: round(sum(abs(x[cl_main]) for x in nonzero if x["cofog_basis"] == b) / tot_abs, 4) for b in ("source", "borrowed")}
    cov["none"] = max(0.0, round(1 - cov["source"] - cov["borrowed"], 4))
    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "scope": "federal-state", "basis": "cash", "unit": "keur", "year": year, "kinds": kinds,
        "en_label_fallback": "fr", "level": "basic_allocation",
        "measures": {"initial": "Initial budget (voted at the start of the year)",
                     "adjusted": "Adjusted budget (the last adjustment published by BOSA for the year)",
                     "provisional": "Provisional credits (twelfths) for the whole year: no budget was voted",
                     "cl": "Liquidation credits (payments)", "ce": "Commitment credits"},
        "sources": {kk: _src(by_kind[kk]) for kk in kinds},
        "cofog": {"share_of_" + main_kind + "_cl_by_basis": cov,
                  "note": "'source' = COFOG code in the same file (2019, 2020 provisional credits; rich files from 2025); 'borrowed' = taken from "
                          "another year's BOSA file on the same basic-allocation code (nearest year); none = no match."},
        "control": control,
        "totals": totals, "totals_included": included,
        "sections": sections,
    }


# ------------------------------------------------------------------------------ history


def actual_by_section(ga: dict, smap: dict) -> dict[str, dict[str, int | None]]:
    """General account of one year -> {history section: {cl_imputed, cl_credits}} in cents.

    Section 51: repayments (economic line 891, capped at the section total) go to 51R; the rest is interest and
    other costs *plus* purchases of securities, which the general account does not separate: 51 and 51S get
    None (unknown), never an estimate."""
    out: dict[str, dict[str, int | None]] = {}
    for code, s in ga["sections"].items():
        target = canonical(code, smap, ga["year"])
        if target is None:
            if any(s[c] for c in ("cl_imputed", "cl_credits", "ce_imputed", "ce_credits")):
                raise HistoryError(f"{ga['year']}: general account section {code} is mapped to nothing but not zero")
            continue
        if target == "51":
            rep = max(0, min(ga["economic"]["repayment_891"], s["cl_imputed"]))
            out["51R"] = {"cl_imputed": rep}
            out["51"] = {"cl_imputed": None}
            out["51S"] = {"cl_imputed": None}
            continue
        d = out.setdefault(target, {})
        for c in ("cl_imputed", "cl_credits"):
            d[c] = (d.get(c) or 0) + s[c]
    return out


def debt_of(ga: dict) -> dict:
    """Bounds for the included debt row of a general-account year (keur). No estimate is made."""
    e, s51 = ga["economic"], ga["sections"]["51"]["cl_imputed"]
    rest = s51 - min(e["repayment_891"], s51)
    return {
        "section51_keur": keur(s51), "repayment_891_keur": keur(e["repayment_891"]), "interest_821_keur": keur(e["interest_821"]),
        "other_financial_products_881700_keur": keur(e["other_financial_881700"]),
        "securities_separable": False,
        "included_incl_securities_keur": keur(rest),
        "included_excl_all_881700_keur": keur(max(0, rest - e["other_financial_881700"])),
        "note": "Included debt row = section 51 minus repayments (line 891) minus purchases of securities. The general account "
                "has no separate line for purchases of securities: they sit in code 881700 'other financial products' with "
                "derivatives, exchange differences and other financial products of all sections. The included row lies "
                "between the two bounds; it is not estimated.",
    }


def regroup_current(c: dict) -> dict:
    """expenditure-<year>.json (any version of bosa.py) -> {group: {initial,adjusted,realised}_cl_keur} with the
    current debt definition, regrouping the section-51 allocations by line."""
    out: dict[str, dict[str, int]] = {}
    for s in c["sections"]:
        for p in s["programmes"]:
            for a in p["allocations"]:
                g = group_of(a["section"], a["code"], a["label"])
                d = out.setdefault(g, {})
                for m in ("initial", "adjusted", "realised"):
                    d[f"{m}_cl_keur"] = d.get(f"{m}_cl_keur", 0) + a[f"{m}_cl_keur"]
    return out


def build_history(ga_years: dict[int, dict], budgets: dict[int, dict], current: dict[int, dict], smap: dict,
                  governments: list[dict] | None = None, budget_only: dict[int, dict] | None = None) -> dict:
    """ga_years: {year: parsed general account}; budgets: {year: budget-<year>.json (2017-2022)};
    current: {year: expenditure-<year>.json (bosa.py, 2023+)}; budget_only: {year: {"groups", "sources", "totals"}} for
    recent years with a BOSA budget file but no realised amounts yet."""
    budget_only = budget_only or {}
    years = sorted(set(ga_years) | set(budgets) | set(current) | set(budget_only))
    series: dict[str, dict[int, dict]] = {}
    year_info = []
    checks = []
    for y in years:
        info = {"year": y, "budget": {}, "actual": None, "gaps": []}
        # ---- budget per history section
        if y in budgets:
            b = budgets[y]
            for s in b["sections"]:
                row = series.setdefault(s["code"], {}).setdefault(y, {})
                for kk in b["kinds"]:
                    row[f"{kk}_cl_keur"] = row.get(f"{kk}_cl_keur", 0) + s[f"{kk}_cl_keur"]
            for kk in b["kinds"]:
                info["budget"][kk] = {**b["sources"][kk], "level": "basic_allocation", "total_cl_keur": b["totals"][f"{kk}_cl_keur"],
                                      "total_included_cl_keur": b["totals_included"][f"{kk}_cl_keur"]}
        elif y in current or y in budget_only:
            if y in current:
                c = current[y]
                groups, srcs = regroup_current(c), {kk: c["sources"].get(kk) for kk in ("initial", "adjusted")}
            else:
                groups, srcs = budget_only[y]["groups"], budget_only[y]["sources"]
            for g, v in groups.items():
                row = series.setdefault(g, {}).setdefault(y, {})
                for kk in ("initial", "adjusted"):
                    if srcs.get(kk):
                        row[f"{kk}_cl_keur"] = v[f"{kk}_cl_keur"]
            for kk in ("initial", "adjusted"):
                if srcs.get(kk):
                    info["budget"][kk] = {**srcs[kk], "level": "basic_allocation",
                                          "total_cl_keur": sum(v[f"{kk}_cl_keur"] for v in groups.values()),
                                          "total_included_cl_keur": sum(v[f"{kk}_cl_keur"] for g, v in groups.items() if g not in EXCLUDED_GROUPS)}
        if "provisional" in info["budget"]:
            info["gaps"].append({"measure": "initial", "reason": "no_budget_voted",
                                 "text": "No budget was voted for this year; the year ran on provisional credits (twelfths)."})
        for kk in ("initial", "adjusted"):
            if kk not in info["budget"] and "provisional" not in info["budget"]:
                info["gaps"].append({"measure": kk, "reason": "no_file",
                                     "text": f"No usable BOSA {kk}-budget file for this year."})
        # ---- actual per history section (general account)
        if y in ga_years:
            ga = ga_years[y]
            act = actual_by_section(ga, smap)
            for g, v in act.items():
                row = series.setdefault(g, {}).setdefault(y, {})
                row["actual_cl_keur"] = keur(v["cl_imputed"]) if v["cl_imputed"] is not None else None
                if v.get("cl_credits") is not None:
                    row["final_credits_cl_keur"] = keur(v["cl_credits"])
            debt = debt_of(ga)
            excl_debt = keur(sum(v["cl_imputed"] for g, v in act.items() if not g.startswith("51")))
            info["actual"] = {**ga["source"], "level": "section",
                              "total_cl_keur": keur(ga["total"]["cl_imputed"]),
                              "total_credits_cl_keur": keur(ga["total"]["cl_credits"]),
                              # unknown: the included debt row cannot be separated from purchases of securities
                              "total_included_cl_keur": None,
                              "total_excl_debt_cl_keur": excl_debt,
                              "debt": debt,
                              "control": ga["control"]}
            # cross-check with the BOSA per-line realised amounts where both exist
            if y in current:
                c = current[y]
                rg = regroup_current(c)
                diffs = {g: series[g][y]["actual_cl_keur"] - v["realised_cl_keur"] for g, v in rg.items()
                         if series.get(g, {}).get(y, {}).get("actual_cl_keur") is not None}
                checks.append({"year": y, "against": c["sources"]["realised"]["file"],
                               "total_diff_keur": keur(ga["total"]["cl_imputed"]) - c["totals"]["realised_cl"],
                               "section_diff_keur": {k: v for k, v in sorted(diffs.items()) if v},
                               "debt": {"bosa_included_51_keur": rg.get("51", {}).get("realised_cl_keur", 0),
                                        "bosa_securities_51S_keur": rg.get("51S", {}).get("realised_cl_keur", 0),
                                        "ga_included_incl_securities_keur": debt["included_incl_securities_keur"],
                                        "ga_included_excl_all_881700_keur": debt["included_excl_all_881700_keur"]}})
        else:
            info["gaps"].append({"measure": "actual", "reason": "no_general_account", "text": "General account not available."})
        year_info.append(info)

    sections = []
    for code in sorted(series, key=lambda c: (EXCLUDED_GROUPS.get(c) is not None, c)):
        label, basis = section_label(code, smap)
        sections.append({"code": code, "label": label, "label_basis": basis, "excluded": EXCLUDED_GROUPS.get(code),
                         "note": smap["notes"].get(code),
                         "years": {str(y): series[code][y] for y in sorted(series[code])}})
    # control: the history rows add up to the year totals
    for info in year_info:
        y = info["year"]
        if info["actual"]:
            got = sum(s["years"].get(str(y), {}).get("actual_cl_keur") or 0 for s in sections) \
                + info["actual"]["debt"]["included_incl_securities_keur"]
            want = info["actual"]["total_cl_keur"]
            if abs(got - want) > len(sections):  # rounding to keur per row
                raise HistoryError(f"{y}: history rows {got} != general account total {want}")
            info["actual"]["rows_sum_keur"] = got
        for kk, src in info["budget"].items():
            got = sum(s["years"].get(str(y), {}).get(f"{kk}_cl_keur", 0) for s in sections)
            if got != src["total_cl_keur"]:
                raise HistoryError(f"{y} {kk}: history rows {got} != budget total {src['total_cl_keur']}")
    gov_by_year = {}
    for g in governments or []:
        for info in year_info:
            mid = f"{info['year']}-07-01"
            if str(g["start"]) <= mid <= str(g.get("end") or "9999-12-31"):
                gov_by_year[info["year"]] = g["id"]
    for info in year_info:
        info["government_mid_year"] = gov_by_year.get(info["year"])
    return {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "scope": "federal-state", "basis": "cash", "unit": "keur", "level": "section",
        "measures": {
            "initial_cl_keur": "Initial budget, liquidation credits",
            "adjusted_cl_keur": "Adjusted budget, liquidation credits",
            "provisional_cl_keur": "Provisional credits for the whole year (2019, 2020: no budget voted)",
            "final_credits_cl_keur": "Liquidation credits at year end as printed in the general account (after all adjustments "
                                     "and redistributions); section 51 not split",
            "actual_cl_keur": "Realised payments (imputed liquidations), general account Tabel D; null for the included debt "
                              "row 51 and for 51S, which the general account does not separate (see years[].actual.debt)",
        },
        "years": year_info,
        "control": {"general_account_vs_bosa_realised": checks},
        "sections": sections,
    }


# ------------------------------------------------------------------------------ orchestration

_BOSA_DOCS = "https://bosa.belgium.be/sites/default/files/content/documents/"


def _adapt_recent(f: dict, kind: str) -> dict:
    """A workbook parsed by bosa.py (budget years 2025+) -> the file shape used by build_budget_year."""
    from urllib.parse import quote

    lines = {k: {"key": k, "section": x["section"], "division": x["division"], "programme": x["programme"],
                 "label": x["label"], "cofog": x["cofog"], "budget_cl": x["budget_cl"], "budget_ce": x["budget_ce"]}
             for k, x in f["lines"].items()}
    return {"year": f["year"], "kind": kind, "file": f["file"], "lines": lines, "labels": f["labels"],
            "sums": {"cl": f["sums"]["budget_cl"], "ce": f["sums"]["budget_ce"]},
            "report_totals_checked": f["report_totals_checked"], "has_names": f["layout"] == "legacy",
            "has_cofog": f["layout"] == "rich", "url": _BOSA_DOCS + quote(f["file"]),
            "page": bosa_history.INITIAL_PAGE if kind == "initial" else bosa_history.ADJUSTED_PAGE, "note": None,
            "retrieved": f.get("retrieved")}



def run(raw: Path, content_dir: Path, generated: Path, governments: list[dict] | None = None) -> tuple[dict, dict[int, dict]] | None:
    smap = load_map(content_dir)
    paths = bosa_history.find_workbooks(raw)
    if not paths:
        return None
    files = [bosa_history.parse_file(p) for p in paths]
    # COFOG sources: the provisional-credit files (own COFOG) and the rich BOSA files of later years
    cofog_src = [(f["year"], {k: x["cofog"] for k, x in f["lines"].items() if x["cofog"]}) for f in files if f["has_cofog"]]
    for p in bosa.find_workbooks(raw):
        try:
            d = bosa.parse_file(p)
        except BosaError:
            continue
        if d["layout"] == "rich":
            cofog_src.append((d["year"], {k: x["cofog"] for k, x in d["lines"].items() if x["cofog"]}))
    lookup = cofog_lookup(cofog_src)
    budgets = {y: build_budget_year(y, files, lookup, smap) for y in sorted({f["year"] for f in files})}
    ga_years = {}
    for y in general_account.DOCUMENTS:
        d = general_account.parse_year(raw, y)
        if d:
            ga_years[y] = d
    current = {}
    for p in sorted((generated / "federal").glob("expenditure-*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        current[d["year"]] = d
    # recent years with a BOSA budget file but no realised amounts yet (no expenditure-<year>.json): budget per line
    recent = []
    for p in bosa.find_workbooks(raw):
        try:
            recent.append(bosa.parse_file(p))
        except BosaError:
            continue
    for y in sorted({f["year"] for f in recent} - set(current) - set(budgets)):
        adapted = []
        for kk, cyc in (("initial", 0), ("adjusted", 1)):
            f = bosa._pick(recent, y, cyc)
            if f:
                adapted.append(_adapt_recent(f, kk))
        if adapted:
            budgets[y] = build_budget_year(y, adapted, lookup, smap)
    budget_only: dict[int, dict] = {}
    hist = build_history(ga_years, budgets, current, smap, governments, budget_only)
    return hist, budgets
