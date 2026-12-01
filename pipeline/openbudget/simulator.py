"""Compile content/simulator/ into data/generated/simulator.json (issue #48).

- baseline.yaml: the government trajectory; `derive` values are computed here:
  * debt_pc_gdp: previous year's debt (mio EUR) + the year's deficit, divided by GDP
    (no stock-flow adjustments; marked `derived` in the notes).
  * implicit_interest_rate: Eurostat interest paid (D41PAY) in start_year / debt (GD) the
    year before, from data/generated/fiscal/BE.json.
- rules/*.yaml: rule thresholds + trilingual texts.
- sources.yaml: every source id used above.
Thresholds are content, never constants in code.
"""
from __future__ import annotations

import json
from pathlib import Path

import yaml

from . import config
from .content import _load_dir, _plain, _validator

REQUIRED_PARAMS = {
    "deficit-max": ["threshold_pc_gdp"],
    "debt-max": ["threshold_pc_gdp"],
    "debt-reduction": ["above_pc_gdp", "min_avg_reduction_pp"],
    "net-expenditure": [],
    "balance-target": ["targets"],
    "escape-clause-defence": ["max_pc_gdp", "from_year", "to_year"],
    "defence-min": ["threshold_pc_gdp"],
    "peer-range": [],
    "entitlement-cut": ["domains"],
}


def _load(p: Path):
    return _plain(yaml.safe_load(p.read_text(encoding="utf-8")))


def _schema_errors(validator, ref: str, data, where: str) -> list[str]:
    if validator is None:
        return []
    from jsonschema import validators
    sub = {"$ref": f"#/$defs/{ref}", "$defs": validator.schema["$defs"]}
    v = validators.validator_for(validator.schema)(sub)
    return [f"{where}: {'/'.join(map(str, e.absolute_path))}: {e.message[:200]}" for e in v.iter_errors(data)]


def derive_debt(years: dict) -> None:
    keys = sorted(years)
    for i, y in enumerate(keys):
        if years[y]["debt_pc_gdp"] != "derive":
            continue
        if i == 0 or not isinstance(years[keys[i - 1]]["debt_pc_gdp"], (int, float)):
            raise ValueError(f"cannot derive debt for {y}: no numeric debt the year before")
        prev = years[keys[i - 1]]
        cur = years[y]
        debt_mio = prev["debt_pc_gdp"] / 100 * prev["gdp_mio_eur"] - cur["balance_pc_gdp"] / 100 * cur["gdp_mio_eur"]
        cur["debt_pc_gdp"] = round(debt_mio / cur["gdp_mio_eur"] * 100, 2)


def implicit_rate(fiscal: dict, year: str) -> float:
    s13 = fiscal["values"]["S13"]
    prev = str(int(year) - 1)
    interest = s13["D41PAY"][year]["mio_eur"]
    debt = s13["GD"][prev]["mio_eur"]
    return round(interest / debt, 5)


def compile_simulator(content_dir: Path | None = None, generated_dir: Path | None = None,
                      proposal_ids: set[str] | None = None) -> tuple[dict | None, list[str]]:
    """Returns (simulator.json dict or None when there is no simulator content, errors)."""
    cdir = (content_dir or config.CONTENT)
    sdir = cdir / "simulator"
    gdir = generated_dir or config.GENERATED
    if not (sdir / "baseline.yaml").exists():
        return None, []
    errors: list[str] = []
    v = _validator(cdir / "schema" / "simulator.schema.json")

    sources = _load(sdir / "sources.yaml") or []
    errors += _schema_errors(v, "sources", sources, "sources.yaml")
    src_ids = {s.get("id") for s in sources}
    if len(src_ids) != len(sources):
        errors.append("sources.yaml: duplicate ids")

    base = _load(sdir / "baseline.yaml")
    errors += _schema_errors(v, "baseline", base, "baseline.yaml")
    rules = []
    for p, r in _load_dir(sdir / "rules"):
        errors += _schema_errors(v, "rule", r, f"rules/{p.name}")
        if r.get("id") != p.stem:
            errors.append(f"rules/{p.name}: id does not match filename")
        for k in REQUIRED_PARAMS.get(r.get("check"), []):
            if k not in (r.get("params") or {}):
                errors.append(f"rules/{p.name}: check {r.get('check')} needs param {k}")
        for s in r.get("sources", []):
            if s not in src_ids:
                errors.append(f"rules/{p.name}: unknown source {s}")
        rules.append(r)
    if errors:
        return None, errors

    refs = [base["source"], base.get("defence_source")] + [n["source"] for n in base["notes"]] \
        + [c["source"] for c in base.get("comparisons", [])]
    errors += [f"baseline.yaml: unknown source {s}" for s in refs if s and s not in src_ids]
    if proposal_ids is not None:
        errors += [f"baseline.yaml: unknown proposal {p}" for p in base["includes_proposals"] if p not in proposal_ids]
    years = base["years"]
    keys = sorted(years)
    if keys != [str(y) for y in range(int(keys[0]), int(keys[-1]) + 1)]:
        errors.append("baseline.yaml: years must be consecutive")
    if keys[0] != base["start_year"] or keys[-1] != base["end_year"] \
            or not base["start_year"] < base["first_policy_year"] <= base["end_year"]:
        errors.append("baseline.yaml: start_year/first_policy_year/end_year inconsistent with years")
    for y in keys:
        noted = {n["field"] for n in base["notes"] if y in n["years"]}
        for f in ("balance_pc_gdp", "debt_pc_gdp", "gdp_mio_eur"):
            if f not in noted:
                errors.append(f"baseline.yaml: {f} {y} has no provenance note")
        if years[y]["debt_pc_gdp"] == "derive" and not any(
                n["field"] == "debt_pc_gdp" and y in n["years"] and n.get("derived") for n in base["notes"]):
            errors.append(f"baseline.yaml: derived debt {y} must have a note with derived: true")
    if errors:
        return None, errors

    try:
        derive_debt(years)
    except ValueError as e:
        return None, [f"baseline.yaml: {e}"]
    if base.get("implicit_interest_rate") == "derive":
        fiscal_path = gdir / "fiscal" / "BE.json"
        try:
            base["implicit_interest_rate"] = implicit_rate(json.loads(fiscal_path.read_text()), base["start_year"])
        except (OSError, KeyError, TypeError, ZeroDivisionError) as e:
            return None, [f"baseline.yaml: cannot derive implicit interest rate from {fiscal_path}: {e!r}"]

    top = {k: base.pop(k) for k in ("start_year", "first_policy_year", "end_year")}
    comparisons = base.pop("comparisons", [])
    return {
        **top,
        "baseline": base,
        "comparisons": comparisons,
        "rules": sorted(rules, key=lambda r: r["order"]),
        "sources": sources,
    }, []
