import json
import shutil
from pathlib import Path

import yaml

from openbudget import config
from openbudget.simulator import compile_simulator, derive_debt, implicit_rate

ROOT = Path(__file__).resolve().parents[2]


def _copy(tmp_path):
    shutil.copytree(ROOT / "content" / "simulator", tmp_path / "simulator")
    shutil.copytree(ROOT / "content" / "schema", tmp_path / "schema")
    return tmp_path


def test_real_content_compiles():
    proposal_ids = {p.stem for p in (ROOT / "content" / "proposals").glob("*.yaml")}
    sim, errors = compile_simulator(ROOT / "content", config.GENERATED, proposal_ids)
    assert errors == []
    years = sim["baseline"]["years"]
    assert all(isinstance(v["debt_pc_gdp"], float | int) for v in years.values())
    assert 0 < sim["baseline"]["implicit_interest_rate"] < 0.1
    assert sim["start_year"] == "2025" and "start_year" not in sim["baseline"]
    assert [r["order"] for r in sim["rules"]] == sorted(r["order"] for r in sim["rules"])
    json.dumps(sim)


def test_no_content_is_not_an_error(tmp_path):
    assert compile_simulator(tmp_path, tmp_path) == (None, [])


def test_derive_debt_is_stock_flow():
    years = {
        "2026": {"balance_pc_gdp": -5, "debt_pc_gdp": 100, "gdp_mio_eur": 1000},
        "2027": {"balance_pc_gdp": -5, "debt_pc_gdp": "derive", "gdp_mio_eur": 1100},
    }
    derive_debt(years)
    assert years["2027"]["debt_pc_gdp"] == round((1000 + 55) / 1100 * 100, 2)


def test_implicit_rate():
    fiscal = {"values": {"S13": {"D41PAY": {"2025": {"mio_eur": 20}}, "GD": {"2024": {"mio_eur": 1000}}}}}
    assert implicit_rate(fiscal, "2025") == 0.02


def test_errors_unknown_source_missing_note_and_proposal(tmp_path):
    c = _copy(tmp_path)
    rule = c / "simulator" / "rules" / "eu-deficit-3.yaml"
    r = yaml.safe_load(rule.read_text())
    r["sources"] = ["src-nope"]
    rule.write_text(yaml.safe_dump(r, allow_unicode=True))
    _, errors = compile_simulator(c, config.GENERATED)
    assert any("unknown source src-nope" in e for e in errors)

    c2 = _copy(tmp_path / "b")
    bl = c2 / "simulator" / "baseline.yaml"
    b = yaml.safe_load(bl.read_text())
    b["notes"] = [n for n in b["notes"] if n["field"] != "gdp_mio_eur"]
    bl.write_text(yaml.safe_dump(b, allow_unicode=True))
    _, errors = compile_simulator(c2, config.GENERATED, {"x"})
    assert any("gdp_mio_eur 2025 has no provenance note" in e for e in errors)


def test_rule_needs_params(tmp_path):
    c = _copy(tmp_path)
    rule = c / "simulator" / "rules" / "eu-plan-path.yaml"
    r = yaml.safe_load(rule.read_text())
    r["params"] = {}
    rule.write_text(yaml.safe_dump(r, allow_unicode=True))
    _, errors = compile_simulator(c, config.GENERATED)
    assert any("needs param targets" in e for e in errors)
