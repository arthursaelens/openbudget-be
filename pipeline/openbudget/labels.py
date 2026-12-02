from __future__ import annotations

from . import config, eurostat, nbb
from .labels_data import COFOG_NL, GEO, NA_ITEM, REVENUE, SECTOR


def cofog_tree(en_labels: dict[str, str]) -> list[dict]:
    """Static COFOG tree (TOTAL, L1 GFnn, L2 GFnnmm) from the Eurostat code list."""
    nodes = []
    for code in en_labels:
        if code == "TOTAL":
            nodes.append({"code": code, "parent": None, "level": 0})
        elif len(code) == 4:
            nodes.append({"code": code, "parent": "TOTAL", "level": 1})
        elif len(code) == 6:
            nodes.append({"code": code, "parent": code[:4], "level": 2})
    return nodes


def build_labels(refresh=False, offline=False) -> dict:
    eu = eurostat.fetch_cofog_labels(refresh, offline)
    cofog = {}
    for code, en in eu["en"].items():
        if code not in COFOG_NL:
            raise KeyError(f"missing NL label for COFOG {code}")
        cofog[code] = {"nl": COFOG_NL[code], "fr": eu["fr"].get(code, en), "en": en,
                       "de": eu["de"].get(code, en)}
    nbb_cl = nbb.fetch_codelists(refresh, offline)
    return {
        "cofog": cofog,
        "sector": SECTOR,
        "revenue": {c: lab for c, (_, lab) in REVENUE.items()},
        "na_item": NA_ITEM,
        "geo": GEO,
        "nbb_item": {i: nbb_cl["ITEM"][i] for i in config.NBB_ITEMS},
    }
