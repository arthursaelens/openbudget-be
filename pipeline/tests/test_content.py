import json
from pathlib import Path

from openbudget.content import compile_content

FIX = Path(__file__).parent / "fixtures"


def test_empty_content(tmp_path):
    compiled, errors, _ = compile_content(tmp_path / "nothing")
    assert errors == []
    assert compiled["proposals"] == [] and compiled["index"] == {"by_cofog": {}, "by_actor": {}}


def test_fixture_compiles_and_indexes():
    compiled, errors, _ = compile_content(FIX / "content", known_cofog={"GF07", "GF1002", "GF10"})
    assert errors == []
    idx = compiled["index"]
    assert idx["by_cofog"]["GF1002"] == ["test-proposal"]
    assert idx["by_cofog"]["GF10"] == ["test-proposal"]  # L2 rolls up to its L1
    assert idx["by_cofog"]["GF07"] == ["test-proposal"]
    assert idx["by_actor"] == {"vooruit": ["test-proposal"]}
    assert compiled["proposals"][0]["date"] == "2024-03-01"
    json.dumps(compiled)


def test_bad_content_reports_errors():
    _, errors, _ = compile_content(FIX / "content_bad", known_cofog={"GF07"})
    text = "\n".join(errors)
    assert "wrong-id" in text and "nobody" in text and "src-missing" in text and "GF99" in text
