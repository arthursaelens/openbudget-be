import json
from pathlib import Path

from openbudget.jsonstat import decode

FIX = Path(__file__).parent / "fixtures"


def load(name):
    return decode(json.loads((FIX / name).read_text()))


def test_be_2025_deficit_and_debt():
    rows = {(r["na_item"], r["time"]): r["value"] for r in load("edpt1_BE_B9_GD.json").rows()}
    assert rows[("B9", "2025")] == -5.2
    assert rows[("GD", "2025")] == 108.1


def test_health_gf07_2024_pc_gdp():
    rows = {r["geo"]: r["value"] for r in load("exp_GF07_2024.json").rows()}
    assert rows["BE"] == 8.0
    assert rows["NL"] == 7.3
    assert rows["AT"] == 9.5
    assert rows["EU27_2020"] == 7.3


def test_row_major_with_sparse_values_and_list_index():
    js = {"class": "dataset", "id": ["a", "b"], "size": [2, 3],
          "dimension": {"a": {"category": {"index": ["x", "y"], "label": {}}},
                        "b": {"category": {"index": {"p": 0, "q": 1, "r": 2}, "label": {}}}},
          "value": {"1": 10.0, "5": 20.0}, "status": {"5": "p"}}
    rows = list(decode(js).rows())
    assert rows == [{"a": "x", "b": "q", "value": 10.0, "status": None},
                    {"a": "y", "b": "r", "value": 20.0, "status": "p"}]


def test_dense_list_with_nulls():
    js = {"class": "dataset", "id": ["a"], "size": [3],
          "dimension": {"a": {"category": {"index": {"x": 0, "y": 1, "z": 2}, "label": {}}}},
          "value": [1, None, 3]}
    assert [(r["a"], r["value"]) for r in decode(js).rows()] == [("x", 1), ("z", 3)]
