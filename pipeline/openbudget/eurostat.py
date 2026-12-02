"""Eurostat dissemination API (JSON-stat) fetcher with on-disk cache in data/raw/eurostat/."""
from __future__ import annotations

import hashlib
import json
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Iterable, Sequence

import requests

from . import config
from .jsonstat import JsonStat, JsonStatError, decode

_session = requests.Session()
_session.headers["User-Agent"] = "openbudget-be-pipeline/0.1 (open-source budget data project)"


def build_params(filters: dict[str, Sequence[str] | str], since: int | None, lang: str = "EN") -> list[tuple[str, str]]:
    params: list[tuple[str, str]] = [("format", "JSON"), ("lang", lang)]
    for dim in sorted(filters):
        vals = filters[dim]
        for v in ([vals] if isinstance(vals, str) else vals):
            params.append((dim, v))
    if since:
        params.append(("sinceTimePeriod", str(since)))
    return params


def cache_path(dataset: str, params: list[tuple[str, str]]) -> Path:
    key = hashlib.sha1("&".join(f"{k}={v}" for k, v in params).encode()).hexdigest()[:12]
    geo = "-".join(v for k, v in params if k == "geo") or "all"
    return config.RAW / "eurostat" / f"{dataset}__{geo}__{key}.json"


def fetch_json(dataset: str, filters, since: int | None = config.START_YEAR, lang: str = "EN",
               refresh: bool = False, offline: bool = False) -> dict:
    params = build_params(filters, since, lang)
    path = cache_path(dataset, params)
    if path.exists() and not refresh:
        return json.loads(path.read_text())
    if offline:
        raise FileNotFoundError(f"offline and not cached: {path.name}")
    url = f"{config.EUROSTAT_BASE}/{dataset}"
    last: Exception | None = None
    for attempt in range(5):
        try:
            r = _session.get(url, params=params, timeout=120)
            if r.status_code == 200:
                js = r.json()
                if "error" in js:
                    raise JsonStatError(str(js["error"]))
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(json.dumps(js, separators=(",", ":")))
                return js
            last = RuntimeError(f"HTTP {r.status_code}: {r.text[:200]}")
            if r.status_code in (400, 404):
                break
        except (requests.RequestException, ValueError) as e:  # noqa: PERF203
            last = e
        time.sleep(2 ** attempt)
    raise RuntimeError(f"Eurostat fetch failed for {dataset} {filters}: {last}")


def fetch(dataset: str, filters, **kw) -> JsonStat:
    return decode(fetch_json(dataset, filters, **kw))


# ---- the query plan used by the build -------------------------------------------------

def plan(geos: Iterable[str] = config.GEOS) -> list[tuple[str, dict]]:
    """All (dataset, filters) requests of the build."""
    q: list[tuple[str, dict]] = []
    for g in geos:
        sectors_exp = config.SECTORS_BE if g == "BE" else ["S13"]
        q.append(("gov_10a_exp", dict(geo=g, sector=sectors_exp, na_item="TE", unit=["MIO_EUR", "PC_GDP", "PC_TOT"])))
        q.append(("gov_10a_exp", dict(geo=g, sector="S13", na_item=config.NATURE_ITEMS, unit="MIO_EUR")))
        q.append(("gov_10a_taxag", dict(geo=g, sector="S13", unit=["MIO_EUR", "PC_GDP"],
                                        na_item=["D2", "D211", "D214A", "D29", "D5", "D51", "D51A", "D51B", "D59",
                                                 "D61", "D611", "D613", "D91"])))
        sec = config.SECTORS_BE if g == "BE" else ["S13"]
        q.append(("gov_10a_main", dict(geo=g, sector=sec, unit=["MIO_EUR", "PC_GDP"],
                                       na_item=["TR", "TE", "D4REC", "P11_P12_P131", "D41PAY"])))
        q.append(("gov_10dd_edpt1", dict(geo=g, sector=sec, unit=["MIO_EUR", "PC_GDP"],
                                         na_item=["B9", "GD", "D41PAY"])))
        # GDP exists only for sector S1 (total economy); exposed under S13 in fiscal/{GEO}.json
        q.append(("gov_10dd_edpt1", dict(geo=g, sector="S1", unit="MIO_EUR", na_item="B1GQ")))
    return q


def fetch_all(refresh: bool = False, offline: bool = False, workers: int = 4) -> dict[tuple[str, str], list[JsonStat]]:
    """Fetch everything; returns {(dataset, geo): [JsonStat, ...]}."""
    jobs = plan()

    def run(job):
        ds, f = job
        return (ds, f["geo"]), fetch(ds, f, refresh=refresh, offline=offline)

    out: dict[tuple[str, str], list[JsonStat]] = {}
    with ThreadPoolExecutor(workers) as ex:
        for key, js in ex.map(run, jobs):
            out.setdefault(key, []).append(js)
    return out


def fetch_cofog_labels(refresh: bool = False, offline: bool = False) -> dict[str, dict[str, str]]:
    """Official COFOG labels (Eurostat) in EN, FR and DE: {lang: {code: label}}."""
    res = {}
    for lang in ("EN", "FR", "DE"):
        js = fetch_json("gov_10a_exp", dict(geo="BE", sector="S13", na_item="TE", unit="PC_GDP", time="2024"),
                        since=None, lang=lang, refresh=refresh, offline=offline)
        res[lang.lower()] = decode(js).dim_labels("cofog99")
    return res


POPULATION_FROM = 2017


def fetch_population(refresh: bool = False, offline: bool = False) -> JsonStat:
    """Belgian population on 1 January (Eurostat demo_pjan, total, both sexes), cached like the other datasets."""
    return fetch("demo_pjan", dict(geo="BE", age="TOTAL", sex="T", unit="NR"), since=POPULATION_FROM,
                 refresh=refresh, offline=offline)
