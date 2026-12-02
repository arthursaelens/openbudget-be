"""Older federal budgets (bosa_history), general accounts (general_account) and the history join (history)."""
from pathlib import Path

import pytest

from openbudget import bosa_history, general_account as ga, history
from openbudget.bosa import BosaError

FIX = Path(__file__).parent / "fixtures" / "general_account"
CONTENT = Path(__file__).resolve().parents[2] / "content"


# ---------------------------------------------------------------- general account (real excerpts)

@pytest.mark.parametrize("year,sections,liq_cents,interest,repayment", [
    # 2017: total row printed in a glyph font, amounts in cents, 21 sections (03/04/05 still separate)
    (2017, 21, 10450278543686, 942174983935, 3378921746857),
    # 2021: dots as thousands separators
    (2021, 20, 9922205276152, 732676406978, 1734077068770),
    # 2023: whole euros (rounded cells) and section 01's code printed on a line of its own
    (2023, 20, 11278987241400, 855604721274, 2340257371543),
    # 2025: table printed Dutch-left (economic lines 821/881700/891 labelled in Dutch first), whole euros
    (2025, 20, 12572288784100, 1094259541300, 2340525238200),
])
def test_general_account_excerpts(year, sections, liq_cents, interest, repayment):
    d = ga.parse_text((FIX / f"ga-{year}-excerpt.txt").read_text(encoding="utf-8"), year)
    assert len(d["sections"]) == sections
    assert d["total"]["cl_imputed"] == liq_cents
    assert sum(s["cl_imputed"] for s in d["sections"].values()) == pytest.approx(liq_cents, abs=100 * sections)
    assert d["economic"]["interest_821"] == interest
    assert d["economic"]["repayment_891"] == repayment
    assert "01" in d["sections"] and "51" in d["sections"]
    assert d["control"]["rows_sum_to_total"]


def test_general_account_2025_totals():
    d = ga.parse_text((FIX / "ga-2025-excerpt.txt").read_text(encoding="utf-8"), 2025)
    # printed totals (DOC 56 1736/001, Tabel D): credits 132 585 042 042, imputed 125 722 887 841, difference 6 862 154 201
    assert d["total"]["cl_credits"] == 13258504204200
    assert d["total"]["cl_difference"] == 686215420100
    assert d["economic"]["other_financial_881700"] == 396914510300
    assert d["economic"]["class8_total"] == 12448631630700
    assert d["sections"]["16"]["cl_imputed"] == 1048579685700
    assert d["control"]["printed_in"] == "euro" and d["control"]["max_rounding_deviation_eur"] <= 20


def test_general_account_2017_sections():
    d = ga.parse_text((FIX / "ga-2017-excerpt.txt").read_text(encoding="utf-8"), 2017)
    assert {"03", "04", "05"} <= set(d["sections"])
    assert d["sections"]["16"]["cl_imputed"] == 255244365241  # 2 552 443 652,41
    assert d["economic"]["other_financial_881700"] == 858685886265  # 8 586 858 862,65
    assert d["control"]["printed_in"] == "cent"


def test_general_account_wrong_year():
    with pytest.raises(ga.GeneralAccountError, match="expected budget year"):
        ga.parse_text((FIX / "ga-2021-excerpt.txt").read_text(encoding="utf-8"), 2022)


TABLE = """UITVOERINGSREKENING VAN DE BEGROTING 2030 UITGAVEN : Samenvatting per FOD
 12   SPF JUSTICE                  1 000,00          900,00          100,00          1 200,00          800,00          400,00    FOD JUSTITIE
 51   SPF FINANCES, POUR           5 000,00        4 000,00        1 000,00          5 000,00        4 000,00        1 000,00    FOD FINANCIEN
                       Total       6 000,00        4 900,00        1 100,00          6 200,00        {liq}        1 400,00    Totaal
821    Intérêts de la dette publique          1 000,00 Renten op overheidsschuld      821
891    Remboursement de la dette publique consolidée          2 500,00 Aflossingen      891
 881700 Autres produits financiers          600,00 Andere financiële producten      881700
     CLASSE 8          5 000,00 KLASSE 8
"""


def test_general_account_synthetic_controls():
    d = ga.parse_text(TABLE.format(liq="4 800,00"), 2030)
    assert d["sections"]["12"]["cl_imputed"] == 80000
    assert d["sections"]["51"]["label_right"].startswith("FOD FINANCIEN")
    with pytest.raises(ga.GeneralAccountError, match="do not add up"):
        ga.parse_text(TABLE.format(liq="4 900,00"), 2030)


def test_general_account_row_difference_check():
    bad = TABLE.format(liq="4 800,00").replace("1 200,00          800,00          400,00", "1 200,00          800,00          300,00")
    with pytest.raises(ga.GeneralAccountError, match="cl_credits - cl_imputed"):
        ga.parse_text(bad, 2030)


def test_number_chunks():
    assert ga._numbers("8 714 528 310,07 Totaal") == [871452831007]
    assert ga._numbers("ENERGIE 70 691 227") == [7069122700]
    assert ga._numbers("13.961.037.000,00    -1.892.713,18") == [1396103700000, -189271318]
    assert ga._deglyph("ϭϭϮ\x03ϯ͕ϵϬ") == "112 3,90"


# ---------------------------------------------------------------- older BOSA workbooks (synthetic rows)

def test_budgetonline_layout_with_cycle():
    head = ("Year", "RefDate", "Fod-SPF", "SPF/FOD FR", "SPF/FOD NL", "OA-DO", "DO FR", "DO NL", "PROG", "PROG FR", "PROG NL",
            "ACT", "ESR-SEC1", "ESR-SEC2", "NO", "LIT", "Omschrijving", "Libellé", "2017 CE/VK", "2017 CL/VeK")
    rows = [(), ("Budget Online",), ("Criterias are : BudgetYear [2017], BudgetCycle [1], BudgetType [0]",), (), head,
            ("2017", None, "12", "JUSTICE", "JUSTITIE", "40", "DIV FR", "DIV NL", "1", "Prog fr", "Prog nl", "0", "11", "00", "03", "#",
             "Personeel", "Personnel", 120, 100),
            ("2017", None, "51", "DETTE", "SCHULD", "45", "D", "D", "1", "P", "P", "0", "21", "10", "01", "#", "Intrest", "Intérêt", 50, 50)]
    d = bosa_history.parse_rows(rows, "x.xlsx", expect_year=2017)
    assert d["cycle"] == 1 and d["has_names"]
    assert list(d["lines"]) == ["124010110003#", "514510211001#"]
    assert d["sums"] == {"cl": 150, "ce": 170}
    assert d["labels"]["programme"][("12", "40", "1")]["nl"] == "Prog nl"


def test_expense_layout_with_printed_totals():
    head = ("Year", "DEP", "SPF/FOD FR", "SPF/FOD NL", "OA/DO", "DO FR", "DO NL", "PROG", "PROG FR", "PROG NL", "ACT",
            "ESR1/ SEC1", "ESR2 / SEC2", "ON /NO", "DC", "Omschrijving", "Libellé", "2021 CE/VK", "2021 CL/VeK")
    line = ("2021", "12", "JUSTICE", "JUSTITIE", "40", "F", "N", "1", "P", "P", "0", "11", "00", "03", "30", "Pers", "Pers", 10, 7)
    ok = [("Budget Online - Online Begroting 2021",), (10, 7), head, line]
    d = bosa_history.parse_rows(ok, "e.xlsx", expect_year=2021)
    assert d["report_totals_checked"] and d["cycle"] is None
    bad = [("Budget Online - Online Begroting 2021",), (10, 8), head, line]
    with pytest.raises(BosaError, match="printed totals"):
        bosa_history.parse_rows(bad, "e.xlsx", expect_year=2021)


def test_synthesis_layout_cofog_and_code_check():
    head = ("BA / AB", "Dep", "OA/ DO", "PROG", "ACT", "ESR / SEC1", "ESR /SEC2", "ON /NO", "DC", "COFOG", "LIB NL", "LIB FR",
            "2019 12/12 vast eng", "2019 12/12 veref liq")
    rows = [(None,) * 12 + (5, 4), head,
            ("124010110003#", "12", "40", "1", "0", "11", "00", "03", "30", "03300", "Pers", "Pers", 5, 4)]
    d = bosa_history.parse_rows(rows, "s.xlsx", expect_year=2019)
    assert d["has_cofog"] and d["lines"]["124010110003#"]["cofog"] == "03300"
    rows[2] = ("999999999999#",) + rows[2][1:]
    with pytest.raises(BosaError, match="does not match"):
        bosa_history.parse_rows(rows, "s.xlsx", expect_year=2019)


def test_ib_bi_layout_without_year_column_names():
    head = ("Year", "SPF", "DO", "PROG", "ACT", "SEC1", "SEC2", "NO", "DC", "LIB NL", "LIB FR", "2017 CE/VK", "2017 CL/VeK")
    rows = [head, (2017, "01", "30", "1", "0", "41", "70", "01", "30", "Civiele Lijst", "Liste civile", 11786, 11786)]
    d = bosa_history.parse_rows(rows, "i.xlsx", expect_year=2017)
    assert not d["has_names"] and d["lines"]["013010417001#"]["budget_cl"] == 11786
    with pytest.raises(BosaError, match="expected year"):
        bosa_history.parse_rows(rows, "i.xlsx", expect_year=2018)


def test_manifest_covers_known_files():
    assert all(k in ("initial", "adjusted", "provisional") for _, k, *_ in bosa_history.FILES.values())
    assert bosa_history.UNUSED <= set(bosa_history.FILES)


# ---------------------------------------------------------------- history join

def smap():
    return history.load_map(CONTENT)


def test_sections_map():
    m = smap()
    assert history.canonical("03", m, 2017) == "06"
    assert history.canonical("12", m, 2022) == "12"
    assert history.canonical("21", m, 2017) is None
    with pytest.raises(history.HistoryError, match="only for years"):
        history.canonical("03", m, 2019)
    with pytest.raises(history.HistoryError, match="neither"):
        history.canonical("99", m, 2019)


def test_debt_definition_without_refinancing():
    assert history.group_of("51", "514511911001#", {"nl": "Afloss."}) == "51R"
    assert history.group_of("51", "514511817015#", {"nl": "Aankoop van effecten", "fr": "Achat de titres"}) == "51S"
    assert history.group_of("51", "514511817012#", {"nl": "Uitgaven m.b.t. afgeleide producten"}) == "51"
    assert history.group_of("12", "124010110003#", None) == "12"
    assert history.EXCLUDED_GROUPS == {"51R": "repayment", "51S": "securities"}


def test_keur_rounding():
    assert history.keur(150_000) == 2 and history.keur(149_999) == 1 and history.keur(-150_000) == -2


def _file(year, kind, lines, cofog=False):
    ls = {}
    for key, cl in lines:
        ls[key] = {"key": key, "section": key[:2], "division": key[2:4], "programme": key[4], "sec1": key[6:8],
                   "label": {"nl": key, "fr": key}, "cofog": "03300" if cofog else None, "budget_cl": cl, "budget_ce": cl}
    s = sum(cl for _, cl in lines)
    return {"year": year, "kind": kind, "file": f"{year}-{kind}.xlsx", "url": "https://example.invalid/x", "page": "p", "note": None,
            "lines": ls, "labels": {"section": {}, "division": {}, "programme": {}}, "sums": {"cl": s, "ce": s},
            "report_totals_checked": False, "has_names": False, "has_cofog": cofog}


def test_build_budget_year_and_history():
    m = smap()
    files = [_file(2017, "initial", [("034010110003#", 10), ("124010110003#", 100), ("514510211001#", 50), ("514510911001#", 500),
                                     ("514511817015#", 30)]),
             _file(2017, "adjusted", [("034010110003#", 12), ("124010110003#", 110), ("514510211001#", 55), ("514510911001#", 500),
                                      ("514511817015#", 30)])]
    for f in files:
        f["lines"]["514511817015#"]["label"] = {"nl": "Aankoop van effecten", "fr": "Achat de titres"}
    lookup = history.cofog_lookup([(2025, {"124010110003#": "03300"})])
    b = history.build_budget_year(2017, files, lookup, m)
    codes = {s["code"]: s for s in b["sections"]}
    assert set(codes) == {"06", "12", "51", "51R", "51S"}
    assert codes["06"]["source_sections"] == ["03"]
    assert codes["51R"]["excluded"] == "repayment"
    assert codes["51S"]["excluded"] == "securities"
    assert b["totals"]["adjusted_cl_keur"] == 707 and b["totals_included"]["adjusted_cl_keur"] == 177
    alloc = codes["12"]["programmes"][0]["allocations"][0]
    assert (alloc["cofog"], alloc["cofog_basis"], alloc["cofog_year"]) == ("03300", "borrowed", 2025)

    gax = {"year": 2017, "source": {"document": "DOC X", "url": "https://example.invalid"},
           "control": {"rows_sum_to_total": True},
           "sections": {"03": {"cl_imputed": 1_000_000, "cl_credits": 1_200_000, "ce_imputed": 0, "ce_credits": 0},
                        "12": {"cl_imputed": 9_000_000, "cl_credits": 11_000_000, "ce_imputed": 0, "ce_credits": 0},
                        "51": {"cl_imputed": 50_000_000, "cl_credits": 55_000_000, "ce_imputed": 0, "ce_credits": 0}},
           "total": {"cl_imputed": 60_000_000, "cl_credits": 67_200_000},
           "economic": {"interest_821": 5_000_000, "repayment_891": 40_000_000, "other_financial_881700": 6_000_000, "class8_total": 0}}
    h = history.build_history({2017: gax}, {2017: b}, {}, m, [{"id": "g", "start": "2014-10-11", "end": "2018-12-09"}])
    rows = {s["code"]: s["years"]["2017"] for s in h["sections"]}
    assert rows["06"]["actual_cl_keur"] == 10 and rows["06"]["adjusted_cl_keur"] == 12
    # the general account cannot separate interest/other costs from purchases of securities: unknown, not estimated
    assert (rows["51"]["actual_cl_keur"], rows["51R"]["actual_cl_keur"], rows["51S"]["actual_cl_keur"]) == (None, 400, None)
    y = h["years"][0]
    assert y["government_mid_year"] == "g"
    assert y["actual"]["total_cl_keur"] == 600 and y["actual"]["total_included_cl_keur"] is None
    assert y["actual"]["total_excl_debt_cl_keur"] == 100
    d = y["actual"]["debt"]
    assert (d["included_incl_securities_keur"], d["included_excl_all_881700_keur"], d["securities_separable"]) == (100, 40, False)
    assert not y["gaps"]
