"""Orchestration: fetch + transform + compile, and validation of the generated output."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

from . import config, content, eurostat, nbb, simulator
from .labels import build_labels
from .transform import (add_interest_to_nature, build_expenditure, build_fiscal, build_revenue, latest_year)

SOURCES = [
    ("eurostat_gov_10a_exp", "Eurostat - General government expenditure by function (COFOG), gov_10a_exp",
     "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table"),
    ("eurostat_gov_10a_taxag", "Eurostat - Main national accounts tax aggregates, gov_10a_taxag",
     "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_taxag/default/table"),
    ("eurostat_gov_10a_main", "Eurostat - Main national accounts aggregates of general government, gov_10a_main",
     "https://ec.europa.eu/eurostat/databrowser/view/gov_10a_main/default/table"),
    ("eurostat_gov_10dd_edpt1", "Eurostat - Government deficit/surplus, debt and associated data, gov_10dd_edpt1",
     "https://ec.europa.eu/eurostat/databrowser/view/gov_10dd_edpt1/default/table"),
    ("nbb_nfgov_net_diss", "National Bank of Belgium (NBB.Stat) - Government deficit/surplus overview, DF_NFGOV_NET_DISS",
     "https://stat.nbb.be"),
]
EUROSTAT_LICENCE = "Eurostat reuse policy (Commission Decision 2011/833/EU): free reuse with attribution"
NBB_LICENCE = "NBB statistics: free reuse with source citation"


def dump(path: Path, obj, pretty=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    if pretty:
        path.write_text(json.dumps(obj, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")
    else:
        path.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False), encoding="utf-8")


def dump_stable(path: Path, obj, pretty=False):
    """Keep the old generated_at when nothing else changed (avoids no-op PRs in CI)."""
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
        if {k: v for k, v in old.items() if k != "generated_at"} == {k: v for k, v in obj.items() if k != "generated_at"}:
            obj["generated_at"] = old["generated_at"]
    except (OSError, ValueError, KeyError, AttributeError):
        pass
    dump(path, obj, pretty)


def _updated(stats, default=None):
    ups = [s.updated[:10] for s in stats if s and s.updated]
    return max(ups) if ups else default


def do_fetch(refresh=False, offline=False):
    fetched = eurostat.fetch_all(refresh=refresh, offline=offline)
    labels = build_labels(refresh=refresh, offline=offline)
    sub = nbb.build_subsectors(refresh=refresh, offline=offline)
    return fetched, labels, sub


def do_transform(fetched, labels, sub, out: Path = config.GENERATED) -> dict:
    cofog = {c: v["en"] for c, v in labels["cofog"].items()}
    latest_by_geo = {}
    for geo in config.GEOS:
        exp = build_expenditure(geo, fetched[("gov_10a_exp", geo)], cofog)
        add_interest_to_nature(exp, fetched[("gov_10a_main", geo)])
        rev = build_revenue(geo, fetched[("gov_10a_taxag", geo)], fetched[("gov_10a_main", geo)])
        fis = build_fiscal(geo, fetched[("gov_10dd_edpt1", geo)], fetched[("gov_10a_main", geo)])
        dump(out / "expenditure" / f"{geo}.json", exp)
        dump(out / "revenue" / f"{geo}.json", rev)
        dump(out / "fiscal" / f"{geo}.json", fis)
        latest_by_geo[geo] = latest_year(exp)
    dump(out / "subsectors" / "BE.json", sub)
    dump(out / "labels.json", labels, pretty=True)
    ds_stats = {}
    for (ds, _), lst in fetched.items():
        ds_stats.setdefault(ds, []).extend(lst)
    sources = []
    for sid, name, url in SOURCES:
        ds = sid.removeprefix("eurostat_")
        upd = _updated(ds_stats.get(ds, []), dt.date.today().isoformat())
        sources.append({"id": sid, "name": name, "url": url, "updated": upd,
                        "licence": NBB_LICENCE if sid.startswith("nbb") else EUROSTAT_LICENCE})
    meta = {
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "latest_year": latest_by_geo["BE"],
        "latest_year_by_geo": latest_by_geo,
        "geos": config.GEOS,
        "sources": sources,
    }
    dump_stable(out / "meta.json", meta, pretty=True)
    return meta


def do_compile_content(out: Path = config.GENERATED, content_dir: Path | None = None, strict=True):
    lab = out / "labels.json"
    known_cofog = known_rev = None
    if lab.exists():
        L = json.loads(lab.read_text())
        known_cofog, known_rev = set(L["cofog"]), set(L["revenue"])
    compiled, errors, warnings = content.compile_content(content_dir, known_cofog, known_rev)
    for w in warnings:
        print("warning:", w)
    if errors:
        for e in errors:
            print("error:", e)
        if strict:
            raise content.ContentError(errors)
    vf = out / "verification.json"
    ver = json.loads(vf.read_text()) if vf.exists() else {}
    for p in compiled["proposals"]:
        r = ver.get(p.get("id"))
        p["verification"] = {"status": r["status"], "checks": [c for c in r["checks"] if c["status"] != "pass"]} if r \
            else {"status": "unverified", "checks": []}
    dump_stable(out / "proposals.json", compiled)
    sim, sim_errors = simulator.compile_simulator(content_dir, out, {p["id"] for p in compiled["proposals"]})
    for e in sim_errors:
        print("error:", e)
    if sim_errors and strict:
        raise content.ContentError(sim_errors)
    if sim is not None:
        dump_stable(out / "simulator.json", sim)
    return compiled


def do_build(refresh=False, offline=False):
    fetched, labels, sub = do_fetch(refresh, offline)
    meta = do_transform(fetched, labels, sub)
    do_compile_content()
    return meta
