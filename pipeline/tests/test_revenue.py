import pytest

from openbudget import revenue as R
from openbudget.revenue_map import AT_ROWS

NL_TABLE = """
   TABEL 7                                                  TABLEAU 7
   Totale fiscale ontvangsten op kasbasis                   Recettes fiscales totales en base caisse
                          2023         2024      Verschil    Jaarlijkse         2025     Verschil   Jaarlijkse
        Roerende voorheffing            5.394,0      7.618,4       2.224,4       41,2 %       7.589,4       -29,0       -0,4 %      Précompte mobilier
          waaronder : Kohieren           -23,8        115,7         139,5     -585,8 %         121,2         5,5        4,7 %
        Voorafbetalingen              21.574,1     23.812,4       2.238,3       10,4 %      24.842,7     1.030,3       4,3 %
        Kohieren                      -2.883,7       -911,4       1.972,3      -68,4 %          -5,7       905,7     -99,4 %
          waaronder : Kohieren vennootschappen   2.854,1   3.436,9   582,8   20,4 %   4.067,7   630,8   18,4 %
                    : Kohieren natuurlijke personen  -5.815,2  -4.446,4  1.368,8  -23,5 %  -4.183,4  263,0  -5,9 %
        Bedrijfsvoorheffing           57.386,1     58.715,6       1.329,5       2,3 %      61.338,4     2.622,8       4,5 %
          waaronder : Kohieren           111,7         99,6         -12,1      -10,8 %         412,8       313,2     314,5 %
        Totaal directe belastingen     81.867,9     89.428,1       7.560,2       9,2 %      93.955,9     4.527,9       5,1 %
"""
FR_LINE = "   Précompte mobilier                                           3 933,3              4 933,7        1 000,4                 25,4 %             4 719,5            - 214,2"


def test_belgian_number_formats():
    assert R.parse_number("5.394,0") == 5394.0
    assert R.parse_number("3 933,3") == 3933.3
    assert R.parse_number("- 214,2") == -214.2
    assert R.parse_number("-23,8") == -23.8
    assert R.parse_number("56.587") == 56587.0


def test_split_line_drops_percentages_and_flags_nested():
    label, nested, nums = R.split_line("  Roerende voorheffing   5.394,0   7.618,4   2.224,4   41,2 %   7.589,4   -29,0   -0,4 %   Précompte mobilier")
    assert (label, nested, nums) == ("Roerende voorheffing", False, [5394.0, 7618.4, 2224.4, 7589.4, -29.0])
    label, nested, nums = R.split_line("   waaronder : Kohieren natuurlijke personen   -5.815,2   -4.446,4   1.368,8   -23,5 %   -4.183,4   263,0   -5,9 %")
    assert (label, nested) == ("Kohieren natuurlijke personen", True)
    assert R.split_line(FR_LINE)[2][:2] == [3933.3, 4933.7] and R.split_line(FR_LINE)[2][-1] == -214.2


def test_rows_use_parent_context_not_just_labels():
    T = R.tables(NL_TABLE)
    assert T["gross"]["years"][:2] == ["2023", "2024"]
    rows = R.parse_rows(T["gross"], AT_ROWS, 5)
    assert rows["movable"][1] == 7618.4 and rows["movable_rolls"][1] == 115.7  # nested "Kohieren" under movable income
    assert rows["assess_cit"][1] == 3436.9 and rows["assess_pit"][1] == -4446.4
    assert rows["wage"][1] == 58715.6 and rows["direct_total"][3] == 93955.9
    assert "assess" in rows and rows["assess"][0] == -2883.7  # top-level rolls, not the nested ones


def test_esa_tables_are_ignored():
    text = "   TABEL 6\n   Totale fiscale ontvangsten op ESR-basis\n   Roerende voorheffing   1,0   2,0   3,0   4,0   5,0\n" + "\n" * 8 + NL_TABLE
    assert R.tables(text)["gross"]["number"] == 7


def test_ui_rows_residual_other_direct():
    v = {k: 0.0 for k in ("wage", "advance", "assess_pit", "assess_cit", "movable", "direct_total", "vat_pure", "vat_misc",
                          "excise", "customs", "registration", "misc_fines", "inheritance", "savings", "regularisation")}
    v.update(wage=100.0, advance=40.0, assess_pit=-10.0, assess_cit=5.0, movable=20.0, direct_total=160.0, savings=2.0, regularisation=1.0)
    r = R.ui_rows(v)
    assert r["pit"] == 90.0 and r["cit"] == 45.0 and r["other_direct"] == 5.0 and r["savings"] == 3.0


def test_do_revenue_skips_without_inputs(tmp_path):
    from openbudget import build
    assert build.do_revenue(tmp_path, tmp_path / "out") == []
    assert not (tmp_path / "out").exists()




OVERVIEW = """
   TABEL 1                                                  TABLEAU 1
   Middelen                                                 Voies et Moyens
                                    2024         2025
   Totaal van de fiscale ontvangsten        63.699        65.337     Total des recettes fiscales
     Lopende                                  5.215         5.094     Courantes
     Kapitaal                                 1.888         1.299     Capital
   Totaal van de niet-fiscale ontvangsten    7.103         6.393     Total des recettes non fiscales
   TOTAAL VAN DE ONTVANGSTEN                70.802        71.731     TOTAL DES RECETTES

   TABEL 2                                                  TABLEAU 2
   Vereffeningskredieten                                    Crédits de liquidation
   Primaire uitgaven                        85.968        92.531     Dépenses primaires
   Rijksschuld (zonder herfinanciering)     11.218        11.641     Dette publique (hors refinancement)
   Totaal uitgaven                          97.186       104.173     Dépenses totales
"""


def test_overview_and_official_block():
    ov = R.overview(OVERVIEW)
    o = R.official_block(ov, 0, 0)
    assert (o["tax_net"], o["non_tax"], o["receipts"], o["expenditure"]) == (63699.0, 7103.0, 70802.0, 97186.0)
    assert o["balance"] == -26384.0 and o["debt_excl_refinancing"] == 11218.0


def test_balance_reconciliation():
    from openbudget import balance as B

    exp = {"year": 2024, "totals_included": {"initial_cl": 0, "adjusted_cl": 0, "realised_cl": 95_812_000},
           "sections": [{"code": "51S", "programmes": [{"allocations": [
               {"label": {"fr": "Achat de titres", "nl": ""}, "realised_cl_keur": 815_000}]}]},
           {"code": "51", "realised_cl_keur": 11_218_000, "programmes": []}]}
    off = {"receipts": 70802.0, "expenditure": 97186.0, "balance": -26384.0, "published_balance": None}
    rev = {"year": 2024, "totals": {"initial": None, "adjusted": None, "actual": {"net": 63699.0}},
           "non_tax": {"initial": None, "adjusted": None, "actual": {"current": 5215.0, "capital": 1888.0, "total": 7103.0},
                       "actual_basis": "realised", "note": None},
           "official": {"initial": None, "adjusted": None, "actual": off}, "sources": {}}
    b = B.build_balance(rev, exp)["kinds"]
    assert b["initial"] is None
    a = b["actual"]
    assert a["balance"] == -25010.0 and a["official"]["gap"] == 1374.0
    assert a["official"]["gap_expenditure"] == 1374.0 and a["official"]["debt_costs_counted"] == 11218.0


def test_population_keeps_committed_file_when_offline(tmp_path, monkeypatch):
    from openbudget import build, config, eurostat

    monkeypatch.setattr(config, "RAW", tmp_path)
    assert build.do_population(offline=True, out=tmp_path / "out") is None  # not cached -> nothing written
    assert not (tmp_path / "out").exists()
