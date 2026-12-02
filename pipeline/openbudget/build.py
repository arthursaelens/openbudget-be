"""Orchestration: fetch + transform + compile, and validation of the generated output."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

from . import balance, bosa, config, content, eurostat, history, nbb, revenue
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
    gov, gerrors = content.compile_governments(content_dir or config.CONTENT, {a.get("id") for a in compiled["actors"]})
    for e in gerrors:
        print("error:", e)
    if gerrors and strict:
        raise content.ContentError(gerrors)
    if gov is not None:
        gov["generated_at"] = compiled["generated_at"]
        dump_stable(out / "governments.json", gov)
    return compiled


def do_bosa(raw: Path = config.RAW, out: Path = config.GENERATED) -> list[dict]:
    """Parse the BOSA budget workbooks in data/raw/bosa/ -> federal/expenditure-<year>.json.

    One file per year for which the budget (initial and/or adjusted) and the realised amounts are both
    available. Skips quietly when no workbook is present (the committed JSON is kept)."""
    paths = bosa.find_workbooks(raw)
    if not paths:
        print(f"bosa: no workbook in {raw / 'bosa'}, keeping committed federal/ JSON")
        return []
    files = [bosa.parse_file(p) for p in paths]
    results = bosa.build_all(files)
    for d in results:
        dump_stable(out / "federal" / f"expenditure-{d['year']}.json", d)
        t, x = d["totals"], d["totals_included"]
        bn = lambda v: f"{v / 1e6:.2f}"  # noqa: E731
        print(f"bosa {d['year']}: CL bn initial {bn(t['initial_cl'])} adjusted {bn(t['adjusted_cl'])} realised {bn(t['realised_cl'])}"
              f" (counted {bn(x['initial_cl'])} / {bn(x['adjusted_cl'])} / {bn(x['realised_cl'])}); control totals ok")
        for k, m in d["match"].items():
            print(f"  match {k}: budget {m['budget_abs_share_matched']:.2%}, realised {m['realised_abs_share_matched']:.2%}")
    skipped = sorted({f["year"] for f in files} - {d["year"] for d in results})
    if skipped:
        print(f"bosa: no output for budget years {skipped} (realised amounts not available yet or no budget file)")
    return results


def do_history(raw: Path = config.RAW, out: Path = config.GENERATED, cdir: Path = config.CONTENT) -> dict | None:
    """Older federal budgets (data/raw/bosa-history/) + general accounts (data/raw/dekamer/) ->
    federal/budget-<year>.json and federal/history.json. Skips quietly when the raw files are absent."""
    govs = (json.loads((out / "governments.json").read_text(encoding="utf-8")).get("governments", [])
            if (out / "governments.json").exists() else [])
    res = history.run(raw, cdir, out, govs)
    if res is None:
        print(f"history: no workbook in {raw / 'bosa-history'}, keeping committed federal/ JSON")
        return None
    hist, budgets = res
    for y, d in budgets.items():
        dump_stable(out / "federal" / f"budget-{y}.json", d)
    dump_stable(out / "federal" / "history.json", hist)
    for y in hist["years"]:
        a = y["actual"]
        b = ", ".join(f"{k} {v['total_cl_keur'] / 1e6:.2f}" for k, v in y["budget"].items())
        print(f"history {y['year']}: budget bn {b or '-'}; actual bn {a['total_cl_keur'] / 1e6:.2f} ({a['document']}, control ok)"
              if a else f"history {y['year']}: budget bn {b or '-'}; no general account")
    return hist


def do_population(refresh=False, offline=False, out: Path = config.GENERATED) -> dict | None:
    """Belgian population on 1 January -> population/BE.json (yardstick for per-inhabitant amounts).
    Keeps the committed file when Eurostat is unreachable or the cache is missing offline."""
    try:
        js = eurostat.fetch_population(refresh=refresh, offline=offline)
    except (FileNotFoundError, RuntimeError) as e:
        print(f"population: not updated ({e}); keeping the committed population/BE.json")
        return None
    values = {str(r["time"]): int(r["value"]) for r in js.rows() if r.get("age") == "TOTAL" and r.get("sex") == "T"}
    if not values:
        print("population: Eurostat returned no values; keeping the committed file")
        return None
    obj = {
        "geo": "BE", "unit": "persons on 1 January", "values": dict(sorted(values.items())),
        "source": {"id": "eurostat_demo_pjan", "name": "Eurostat - Population on 1 January by age and sex, demo_pjan (total)",
                   "url": "https://ec.europa.eu/eurostat/databrowser/view/demo_pjan/default/table",
                   "updated": (js.updated or "")[:10] or None, "licence": EUROSTAT_LICENCE},
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    dump_stable(out / "population" / "BE.json", obj)
    print(f"population: {min(values)}-{max(values)} written ({len(values)} years)")
    return obj


def do_revenue(raw: Path = config.RAW, out: Path = config.GENERATED) -> list[dict]:
    """Parse the toelichting PDFs (data/raw/dekamer/) and FPS Finance open data (data/raw/finance/) into
    federal/revenue-<year>.json. Skips quietly when the inputs or pdftotext are missing (committed JSON kept)."""
    import shutil

    pdfs, fps = revenue.find_inputs(raw)
    if not pdfs or "56K0852001" not in pdfs or shutil.which("pdftotext") is None:
        print(f"revenue: inputs missing in {raw} (dekamer PDFs, pdftotext), keeping committed federal/revenue-*.json")
        return []
    texts = {d: revenue.pdf_text(p) for d, p in pdfs.items()}
    results = []
    for year in sorted(revenue.YEARS):
        d = revenue.build_year(year, texts, fps)
        if not d:
            print(f"revenue {year}: documents missing, skipped")
            continue
        if not d["control"]["ok"]:
            raise revenue.RevenueError(f"revenue {year}: control checks failed: {[c for c in d['control']['checks'] if not c['ok']]}")
        dump_stable(out / "federal" / f"revenue-{year}.json", d)
        results.append(d)
        t = d["totals"]
        # expenditure as counted in the federal expenditure view: the full BOSA year file, else the older-years budget file
        exp_path = next((p for p in (out / "federal" / f"expenditure-{year}.json", out / "federal" / f"budget-{year}.json") if p.exists()), None)
        if exp_path:
            bal = balance.build_balance(d, json.loads(exp_path.read_text(encoding="utf-8")))
            dump_stable(out / "federal" / f"balance-{year}.json", bal)
            for k, v in bal["kinds"].items():
                if v and v["official"]:
                    o = v["official"]
                    print(f"  balance {year} {k}: computed {v['balance']:.0f}, official {o['balance']:.0f}, gap {o['gap']:.0f} "
                          f"(receipts {o['gap_receipts']:.0f}, expenditure {o['gap_expenditure']:.0f})")
                elif k in bal["unavailable"]:
                    print(f"  balance {year} {k}: not available ({bal['unavailable'][k]['code']})")
        fmt = lambda x: f"{x['gross'] / 1e3:.1f}" if x else "-"
        print(f"revenue {year}: gross bn actual {fmt(t['actual'])} (net {(t['actual'] or {'net': 0})['net'] / 1e3:.1f}); initial {fmt(t['initial'])}; adjusted {fmt(t['adjusted'])}; "
              + "; ".join(f"FPS diff {c['a'] - c['b']:+.1f}" for c in d["control"]["checks"] if c["name"].startswith("FPS"))
              + "; control ok")
    return results


def do_build(refresh=False, offline=False):
    fetched, labels, sub = do_fetch(refresh, offline)
    meta = do_transform(fetched, labels, sub)
    do_compile_content()
    do_bosa()
    do_history()
    do_revenue()
    do_population(refresh, offline)
    return meta
