import yaml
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


def test_budget_versions_attributed_to_the_government_that_tabled_them():
    from openbudget.content import compile_governments

    root = Path(__file__).resolve().parents[2] / "content"
    ids = {p.stem for p in (root / "actors").glob("*.yaml")}
    out, errors = compile_governments(root, ids)
    assert not errors
    by = {(x["year"], x["kind"]): x for x in out["budget_laws"]}
    # 2025: twelfths tabled under the caretaker De Croo government, the budget itself by De Wever I
    b25 = by[(2025, "initial")]
    assert b25["government_ids"] == ["de-wever-i"]
    assert [(l["government_id"], l["caretaker"]) for l in b25["context_laws"]][0] == ("de-croo-i", True)
    # 2020: whole-year provisional credits, bills tabled by two governments
    assert by[(2020, "provisional")]["government_ids"] == ["wilmes-i", "wilmes-ii"]
    assert by[(2019, "provisional")]["government_ids"] == ["michel-ii"]
    assert by[(2021, "initial")]["government_ids"] == ["de-croo-i"]  # tabled 2020-11-13, not the 1 July government
    assert out["no_budget_years"][0]["year"] == 2027 and out["no_budget_years"][0]["status"] == "provisional_twelfths"


def test_every_federal_year_has_a_budget_law_entry():
    """A year with generated budget/expenditure data but no budget-laws.yaml entry silently drops out of the version dropdown."""
    import re

    root = Path(__file__).resolve().parents[2]
    fed = root / "data" / "generated" / "federal"
    years = {int(m.group(1)) for p in fed.glob("*.json") if (m := re.fullmatch(r"(?:budget|expenditure)-(\d{4})\.json", p.name))}
    laws = yaml.safe_load((root / "content" / "budget-laws.yaml").read_text())
    covered = {x["year"] for x in laws.get("budget_laws", [])} | {x["year"] for x in laws.get("no_budget_years", [])}
    assert years, "no federal year files found"
    assert not years - covered, f"years with data but no budget-law entry: {sorted(years - covered)}"
