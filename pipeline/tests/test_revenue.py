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
    # small gap (0.05 % of the official expenditure): shipped with the reconciliation
    exp["totals_included"]["realised_cl"] = 97_137_000
    out = B.build_balance(rev, exp)
    assert out["kinds"]["initial"] is None and out["unavailable"]["initial"]["code"] == "no_budget"
    a = out["kinds"]["actual"]
    assert a["official"]["gap"] == 49.0 or abs(a["official"]["gap"] - 49.0) < 1e-6
    assert a["official"]["debt_costs_counted"] == 11218.0
    # the original 1.4 bn gap (1.4 %) is withheld, with the figures kept for the "i"
    exp["totals_included"]["realised_cl"] = 95_812_000
    out = B.build_balance(rev, exp)
    assert out["kinds"]["actual"] is None
    u = out["unavailable"]["actual"]
    assert u["code"] == "gap" and u["gap"] == 1374.0 and u["balance"] == -26384.0
    # no counted expenditure for the kind (older years, realised): not available, not an error
    exp["totals_included"].pop("realised_cl")
    assert B.build_balance(rev, exp)["unavailable"]["actual"]["code"] == "no_expenditure"


OLD_LAYOUT = """
   TABEL 8                                                  TABLEAU 8
   Totale fiscale ontvangsten op kasbasis                   Recettes fiscales totales en base caisse
                          2017       2018       Verschil   Jaarlijkse     2019     Verschil   Jaarlijkse
   Roerende voorheffing        4 246,6      4 328,8       82,2       1,9 %       4 520,3      191,4       4,4 % Précompte mobilier
    w .o. : RV dividenden      2 426,6      2 630,6      204,0       8,4 %       2 808,9      178,3       6,8 %     soit : Pr.M. dividendes
           : Kohieren          - 84,6       - 88,8       - 4,2       5,0 %       - 93,3       - 4,4       5,0 % : Rôles
   Voorafbetalingen           13 190,6     15 357,5     2 167,0     16,4 %      16 850,8    1 493,3       9,7 % Versements anticipés
   Kohieren                    2 489,8      1 423,4    -1 066,4    -42,8 %       108,0     -1 315,4    -92,4 % Rôles
    w .o. : Kohieren vennootschappen    6 865,3  5 522,4  -1 343,0  -19,6 %  4 572,8  - 949,6  -17,2 % soit : Rôles sociétés
           : Kohieren natuurlijke personen   -4 629,5   -4 413,7   215,8   -4,7 %   -4 746,4   - 332,7   7,5 % : Rôles personnes physiques
   Btw                         32 800,4     34 325,0     1 524,6      4,6 %      35 439,9    1 115,0       3,2 % TVA
    w .o. : zuivere btw        30 022,4     31 102,9     1 080,5      3,6 %      32 124,6    1 021,7       3,3 % soit : TVA pure
   Fiscale regularisatie ter     107,9        300,0       192,1    178,0 %        300,0          0,0       0,0 % Régularisation fiscale
   w aaronder : Kohieren           1,0          2,0         1,0   2324,3 %          3,0          1,0       5,0 %
"""


def test_old_layout_prefixes_split_words_and_four_digit_percentages():
    assert R.split_line("   w .o. : RV dividenden   2 426,6   2 630,6   204,0   8,4 %   2 808,9   178,3   6,8 %")[:2] == ("RV dividenden", True)
    assert R.split_line("   w aaronder : Kohieren   1,0   2,0   1,0   2324,3 %   3,0   1,0   5,0 %")[2] == [1.0, 2.0, 1.0, 3.0, 1.0]
    assert R.split_line("   Gew estelijke registratierechten   1 843,3   1 922,2   78,8   4,3 %   1 963,3   41,1   2,1 %")[0] == "Gewestelijke registratierechten"
    rows = R.parse_rows(R.tables(OLD_LAYOUT)["gross"], AT_ROWS, 5)
    assert rows["movable"][0] == 4246.6 and rows["movable_rolls"][0] == -84.6
    assert rows["assess_cit"][3] == 4572.8 and rows["assess_pit"][1] == -4413.7
    assert rows["vat_pure"][0] == 30022.4 and rows["regularisation"][3] == 300.0


def test_year_configuration():
    assert sorted(R.YEARS) == list(range(2017, 2027))
    for y, cfg in R.YEARS.items():
        for d in (cfg["initial"], cfg["adjusted"], (cfg["actual"] or (None,))[0], (cfg["non_tax"] or (None,))[0]):
            assert d is None or d in R.DOCS
    # 2019 / 2020 ran on provisional twelfths: no revenue budget; 2026 has no actuals; 2018 tax actual is only an estimate
    assert R.YEARS[2019]["initial"] is None and R.YEARS[2020]["adjusted"] is None
    assert R.YEARS[2026]["actual"] is None
    assert R.YEARS[2018]["actual"][2] == "probable" and R.YEARS[2017]["actual"][2] == "realised"
    assert 2019 in R.NO_BUDGET and 2020 in R.NO_BUDGET and 2025 in R.NO_ADJUSTED


def test_population_keeps_committed_file_when_offline(tmp_path, monkeypatch):
    from openbudget import build, config, eurostat

    monkeypatch.setattr(config, "RAW", tmp_path)
    assert build.do_population(offline=True, out=tmp_path / "out") is None  # not cached -> nothing written
    assert not (tmp_path / "out").exists()
