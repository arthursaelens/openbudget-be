"""NBB.Stat (SDMX 2.1, .Stat Suite) fetcher for Belgian government sub-sector / entity detail.

Flow DF_NFGOV_NET_DISS (agency BE2): dims FREQ.GOVTYPE.ITEM.UNIT. UNIT=E is millions of euro.
CSV responses are used (simple and stable); codelists come from the structure endpoint (EN/FR/NL).
"""
from __future__ import annotations

import csv
import io
import json
import time

import requests

from . import config

FLOW = "DF_NFGOV_NET_DISS"
_s = requests.Session()
_s.headers["User-Agent"] = "openbudget-be-pipeline/0.1 (open-source budget data project)"

# GOVTYPE code -> ESA sector. Aggregates (S131x) are sector totals, NOT consolidated, never summed to S13.
ENTITY_SECTOR = {
    "S1311": "S1311", "S1312": "S1312", "S1313": "S1313", "S1314": "S1314",
    "FLC": "S1312", "FRC": "S1312", "WLR": "S1312", "BCR": "S1312", "GEC": "S1312",
    "CFR": "S1312", "CFL": "S1312", "CJC": "S1312", "IU_NA": "S1312",
    "FLG": "S1313", "WLG": "S1313", "BLG": "S1313", "GLG": "S1313", "LGND": "S1313",
}


def _get(url: str, accept: str, refresh: bool, offline: bool, name: str) -> str:
    path = config.RAW / "nbb" / name
    if path.exists() and not refresh:
        return path.read_text()
    if offline:
        raise FileNotFoundError(path)
    last = None
    for attempt in range(5):
        try:
            r = _s.get(url, headers={"Accept": accept}, timeout=120)
            if r.status_code == 200:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(r.text)
                return r.text
            last = f"HTTP {r.status_code}"
        except requests.RequestException as e:
            last = str(e)
        time.sleep(2 ** attempt)
    raise RuntimeError(f"NBB fetch failed {url}: {last}")


def fetch_csv(refresh=False, offline=False) -> list[dict]:
    url = f"{config.NBB_BASE}/data/BE2,{FLOW}/A...E?startPeriod={config.START_YEAR}"
    txt = _get(url, "text/csv", refresh, offline, f"{FLOW}_A_E.csv")
    return list(csv.DictReader(io.StringIO(txt)))


def fetch_codelists(refresh=False, offline=False) -> dict[str, dict[str, dict[str, str]]]:
    """{'GOVTYPE': {code: {en,fr,nl}}, 'ITEM': {...}}"""
    url = f"{config.NBB_BASE}/dataflow/BE2/{FLOW}/latest?references=all"
    txt = _get(url, "application/vnd.sdmx.structure+json", refresh, offline, f"{FLOW}_structure.json")
    data = json.loads(txt)["data"]
    out = {}
    for cl in data["codelists"]:
        key = {"CL_NACC_GOVTYPE_DISS": "GOVTYPE", "CL_NACC_ITEM_DISS": "ITEM"}.get(cl["id"])
        if key:
            out[key] = {c["id"]: {**{k: c["names"].get(k) for k in ("nl", "fr", "en")},
                                  "de": c["names"].get("de") or c["names"].get("fr")} for c in cl["codes"]}
    return out


def build_subsectors(refresh=False, offline=False) -> dict:
    rows = fetch_csv(refresh, offline)
    cl = fetch_codelists(refresh, offline)
    values: dict[str, dict[str, dict[str, float]]] = {}
    status: dict[str, dict[str, dict[str, str]]] = {}
    for r in rows:
        ent, item = r["GOVTYPE"], r["ITEM"]
        if ent not in ENTITY_SECTOR or item not in config.NBB_ITEMS or r["OBS_VALUE"] in ("", None):
            continue
        try:
            val = float(r["OBS_VALUE"])
        except ValueError:
            continue
        if val != val:  # "NaN" = missing
            continue
        year = r["TIME_PERIOD"]
        if not year.isdigit() or int(year) < config.START_YEAR:
            continue
        values.setdefault(ent, {}).setdefault(item, {})[year] = round(val, 1)
        if r.get("OBS_STATUS") and r["OBS_STATUS"] != "A":
            status.setdefault(ent, {}).setdefault(item, {})[year] = r["OBS_STATUS"]
    entities = []
    for ent in ENTITY_SECTOR:
        if ent in values:
            lab = cl["GOVTYPE"][ent]
            entities.append({"id": ent, "sector": ENTITY_SECTOR[ent],
                             "kind": "sector" if ent.startswith("S13") else "entity",
                             "label": {k: lab[k] for k in ("nl", "fr", "en", "de")}})
    return {
        "source": "nbb_nfgov_net_diss",
        "note": "ESA 2010, millions of EUR. Sector totals (kind=sector) and entities are NOT consolidated against "
                "each other: never sum them to obtain the general-government (S13) total.",
        "entities": entities,
        "items": {i: {k: cl["ITEM"][i][k] for k in ("nl", "fr", "en", "de")} for i in config.NBB_ITEMS},
        "values": values,
        "flags": status,
    }
