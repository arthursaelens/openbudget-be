"""Turn decoded Eurostat JSON-stat into the data contracts of docs/ARCHITECTURE.md."""
from __future__ import annotations

from collections import defaultdict
from typing import Iterable

from . import config
from .jsonstat import JsonStat
from .labels import cofog_tree
from .labels_data import REVENUE

UNIT_KEY = {"MIO_EUR": "mio_eur", "PC_GDP": "pc_gdp", "PC_TOT": "pc_tot"}


def r1(x):
    return None if x is None else round(float(x), 1)


def _rows(stats: Iterable[JsonStat]):
    for js in stats:
        yield from js.rows()


def _cell(table, *path):
    d = table
    for p in path[:-1]:
        d = d.setdefault(p, {})
    return d.setdefault(path[-1], {})


def build_expenditure(geo: str, stats_exp: list[JsonStat], cofog_codes: dict[str, str]) -> dict:
    values: dict = {}
    flags: dict = {}
    by_nature: dict = {}
    for r in _rows(stats_exp):
        if int(r["time"]) < config.START_YEAR:
            continue
        sec, cf, yr = r["sector"], r["cofog99"], r["time"]
        if r["na_item"] == "TE":
            cell = _cell(values, sec, cf, yr)
            cell[UNIT_KEY[r["unit"]]] = r1(r["value"])
            if r["status"] and r["unit"] == "MIO_EUR":
                _cell(flags, sec, cf)[yr] = r["status"]
        elif r["unit"] == "MIO_EUR":
            _cell(by_nature, sec, cf, yr)[r["na_item"]] = r1(r["value"])
    # complete cells + compute pc_tot if Eurostat did not provide it
    for sec, per_cf in values.items():
        for cf, per_year in per_cf.items():
            for yr, cell in per_year.items():
                for k in ("mio_eur", "pc_gdp", "pc_tot"):
                    cell.setdefault(k, None)
                if cell["pc_tot"] is None and cell["mio_eur"] is not None:
                    tot = values[sec].get("TOTAL", {}).get(yr, {}).get("mio_eur")
                    if tot:
                        cell["pc_tot"] = r1(cell["mio_eur"] / tot * 100)
    # flags: keep non-trivial only
    for sec in list(flags):
        for cf in list(flags[sec]):
            if not flags[sec][cf]:
                del flags[sec][cf]
    # by_nature: complete keys, null where missing
    keys = config.NATURE_ITEMS
    for sec, per_cf in by_nature.items():
        for cf, per_year in per_cf.items():
            for yr, cell in per_year.items():
                for k in keys:
                    cell.setdefault(k, None)
    return {
        "geo": geo,
        "source": "eurostat_gov_10a_exp",
        "nodes": cofog_tree(cofog_codes),
        "values": values,
        "by_nature": by_nature,
        "flags": flags,
    }


def add_interest_to_nature(exp: dict, main_stats: list[JsonStat]) -> None:
    """Interest paid (D41PAY) is only available as a total (not by function): set it on TOTAL."""
    bn = exp["by_nature"]
    for r in _rows(main_stats):
        if r["na_item"] == "D41PAY" and r["unit"] == "MIO_EUR" and r["sector"] == "S13" and int(r["time"]) >= config.START_YEAR:
            cell = _cell(bn, "S13", "TOTAL", r["time"])
            for k in config.NATURE_ITEMS:
                cell.setdefault(k, None)
            cell["D41PAY"] = r1(r["value"])
    # make D41PAY key explicit (null) everywhere else
    for per_cf in bn.values():
        for per_year in per_cf.values():
            for cell in per_year.values():
                cell.setdefault("D41PAY", None)


def build_revenue(geo: str, taxag: list[JsonStat], main: list[JsonStat]) -> dict:
    values: dict = {}
    for r in _rows(list(taxag) + list(main)):
        if r["sector"] != "S13" or int(r["time"]) < config.START_YEAR:
            continue
        code = r["na_item"]
        if code not in REVENUE or code == "OTHER_REV":
            continue
        _cell(values, "S13", code, r["time"])[UNIT_KEY[r["unit"]]] = r1(r["value"])
    # residual: total revenue minus its top-level children
    top = [c for c, (p, _) in REVENUE.items() if p == "TR" and c != "OTHER_REV"]
    s13 = values.setdefault("S13", {})
    for yr in s13.get("TR", {}):
        for k in ("mio_eur", "pc_gdp"):
            tr = s13["TR"][yr].get(k)
            parts = [s13.get(c, {}).get(yr, {}).get(k) for c in top]
            if tr is not None and all(p is not None for p in parts):
                _cell(s13, "OTHER_REV", yr)[k] = r1(tr - sum(parts))
    for code, per_year in s13.items():
        for cell in per_year.values():
            cell.setdefault("mio_eur", None)
            cell.setdefault("pc_gdp", None)
    items = [{"code": c, "parent": p} for c, (p, _) in REVENUE.items()]
    return {"geo": geo, "source": "eurostat_gov_10a_taxag+gov_10a_main", "items": items, "values": values}


def build_fiscal(geo: str, edpt: list[JsonStat], main: list[JsonStat]) -> dict:
    values: dict = {}
    for r in _rows(list(edpt) + list(main)):
        code = r["na_item"]
        if code not in ("B9", "GD", "D41PAY", "TE", "TR", "B1GQ") or int(r["time"]) < config.START_YEAR:
            continue
        sec = "S13" if (code == "B1GQ" and r["sector"] == "S1") else r["sector"]
        _cell(values, sec, code, r["time"])[UNIT_KEY[r["unit"]]] = r1(r["value"])
    for per_item in values.values():
        for per_year in per_item.values():
            for cell in per_year.values():
                cell.setdefault("mio_eur", None)
                cell.setdefault("pc_gdp", None)
    return {"geo": geo, "source": "eurostat_gov_10dd_edpt1+gov_10a_main", "values": values}


def latest_year(exp: dict) -> str | None:
    yrs = [y for y, c in exp["values"].get("S13", {}).get("TOTAL", {}).items() if c.get("mio_eur") is not None]
    return max(yrs) if yrs else None
