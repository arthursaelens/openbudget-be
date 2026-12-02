"""Sanity checks on data/generated/ (contract shape, labels coverage, consolidation rules)."""
from __future__ import annotations

import json
from pathlib import Path

from . import config

LANGS = ("nl", "fr", "en", "de")


def _load(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def validate_generated(out: Path = config.GENERATED) -> list[str]:
    errs: list[str] = []
    need = [out / "meta.json", out / "labels.json", out / "proposals.json", out / "subsectors" / "BE.json"]
    for d in ("expenditure", "revenue", "fiscal"):
        need += [out / d / f"{g}.json" for g in config.GEOS]
    missing = [str(p.relative_to(out)) for p in need if not p.exists()]
    if missing:
        return [f"missing files: {missing}"]
    meta, labels = _load(out / "meta.json"), _load(out / "labels.json")
    if meta["geos"] != config.GEOS:
        errs.append("meta.geos mismatch")
    for sec in ("cofog", "sector", "revenue", "na_item", "geo"):
        for code, lab in labels[sec].items():
            for lg in LANGS:
                if not lab.get(lg):
                    errs.append(f"labels.{sec}.{code}.{lg} missing")
    for g in config.GEOS:
        exp = _load(out / "expenditure" / f"{g}.json")
        nodes = {n["code"]: n for n in exp["nodes"]}
        l1 = [n for n in exp["nodes"] if n["parent"] == "TOTAL"]
        if len(l1) != 10:
            errs.append(f"{g}: {len(l1)} L1 nodes under TOTAL (expected 10)")
        for n in nodes.values():
            if n["code"] not in labels["cofog"]:
                errs.append(f"{g}: node {n['code']} has no label")
            if n["parent"] and n["parent"] not in nodes:
                errs.append(f"{g}: node {n['code']} parent missing")
        s13 = exp["values"].get("S13", {})
        if "TOTAL" not in s13:
            errs.append(f"{g}: no S13 TOTAL")
            continue
        ly = max(y for y, c in s13["TOTAL"].items() if c["mio_eur"] is not None)
        tot = sum((s13.get(n["code"], {}).get(ly) or {}).get("pc_tot") or 0 for n in l1)
        if not 98.5 <= tot <= 101.5:
            errs.append(f"{g} {ly}: L1 pc_tot sums to {tot:.1f}")
        for sec in exp["values"]:
            for cf, per in exp["values"][sec].items():
                for y, c in per.items():
                    for k, v in c.items():
                        if v == 0 and k != "mio_eur":
                            pass  # a true 0.0 % is possible for tiny items
        rev = _load(out / "revenue" / f"{g}.json")
        for it in rev["items"]:
            if it["code"] not in labels["revenue"]:
                errs.append(f"{g}: revenue {it['code']} no label")
    be = _load(out / "expenditure" / "BE.json")["values"]
    ly = max(be["S13"]["TOTAL"])
    s13 = be["S13"]["TOTAL"][ly]["mio_eur"]
    subsum = sum(be[s]["TOTAL"][ly]["mio_eur"] for s in ("S1311", "S1312", "S1313", "S1314") if s in be)
    if s13 and subsum and abs(subsum - s13) / s13 < 0.02:
        errs.append("BE subsectors appear to have been consolidated/summed into S13")
    fis = _load(out / "fiscal" / "BE.json")["values"]["S13"]
    if "B9" not in fis or "GD" not in fis:
        errs.append("BE fiscal lacks B9/GD")
    return errs
