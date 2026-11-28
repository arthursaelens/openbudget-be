import json

import pytest

from openbudget import config
from openbudget.validate import validate_generated

G = config.GENERATED
pytestmark = pytest.mark.skipif(not (G / "meta.json").exists(), reason="data/generated not built")


def load(*p):
    return json.loads(G.joinpath(*p).read_text())


def test_tree_has_10_l1_under_total():
    for geo in config.GEOS:
        nodes = load("expenditure", f"{geo}.json")["nodes"]
        l1 = [n["code"] for n in nodes if n["parent"] == "TOTAL"]
        assert l1 == [f"GF{i:02d}" for i in range(1, 11)]


def test_known_values_in_generated():
    fis = load("fiscal", "BE.json")["values"]["S13"]
    assert fis["B9"]["2025"]["pc_gdp"] == -5.2
    assert fis["GD"]["2025"]["pc_gdp"] == 108.1
    for geo, exp in (("BE", 8.0), ("NL", 7.3), ("AT", 9.5)):
        v = load("expenditure", f"{geo}.json")["values"]["S13"]["GF07"]["2024"]["pc_gdp"]
        assert v == exp


def test_subsectors_not_summed_into_s13():
    v = load("expenditure", "BE.json")["values"]
    y = "2024"
    s13 = v["S13"]["TOTAL"][y]["mio_eur"]
    subs = sum(v[s]["TOTAL"][y]["mio_eur"] for s in ("S1311", "S1312", "S1313", "S1314"))
    assert subs > s13 * 1.2  # they overlap through intergovernmental transfers
    # the pipeline never writes S13 as a sum of subsectors: S13 comes straight from Eurostat
    assert abs(s13 - 335288) < 5000
    sub = load("subsectors", "BE.json")
    assert "S13" not in sub["values"] and "S1300" not in sub["values"]
    assert "never sum" in sub["note"]


def test_pc_tot_present_and_l1_sums_to_100():
    v = load("expenditure", "BE.json")["values"]["S13"]
    assert sum(v[f"GF{i:02d}"]["2024"]["pc_tot"] for i in range(1, 11)) == pytest.approx(100, abs=1.0)


def test_no_nan_and_missing_is_null():
    for p in G.rglob("*.json"):
        json.loads(p.read_text(), parse_constant=lambda c: pytest.fail(f"{c} in {p}"))


def test_full_validation_clean():
    assert validate_generated() == []
