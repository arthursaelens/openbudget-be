import pytest

from openbudget import bosa

# ---- tiny fixtures in both layouts ---------------------------------------------------------

LEG_HEAD = ["Year", "RefDate", "SPF", "SPF/FOD FR", "SPF/FOD NL", "DO", "DO FR", "DO NL", "PROG", "PROG FR", "PROG NL",
            "ACT", "SEC1", "SEC2", "NO", "LIT", "Omschrijving", "Libellé", "{y} CE/VK", "{y} CL/VeK"]


def leg_line(year, spf, do, prog, act, nl, fr, ce, cl, sec1="11"):
    return [str(year), None, spf, "JUSTICE", "JUSTITIE", do, "DIV FR", "DIV NL", prog, "Prog fr", "Prog nl",
            act, sec1, "01", "01", "#", nl, fr, ce, cl]


def legacy(year, cycle, lines):
    head = [h.format(y=year) for h in LEG_HEAD]
    return [(), ("Budget Online",), (f"Criterias are : BudgetYear [{year}], BudgetCycle [{cycle}], BudgetType [0 - Expenses]",),
            ("#VALUE!",), (), tuple(head)] + [tuple(r) for r in lines]


RICH_HEAD = ["AB", "Year", "SPF", "DO", "PROG", "COFOG", "LIB NL", "LIB FR", "Real T-2 _CE", "Real T-2 _CL",
             "TOTAL_ERRATA_CE", "TOTAL_ERRATA_CL"]


def rich_line(year, spf, do, prog, act, cofog, nl, fr, rce, rcl, bce, bcl, sec1="11"):
    ab = f"{spf}{do}{prog}{act}{sec1}" + "01" + "01" + "#"
    return [ab, str(year), spf, do, prog, cofog, nl, fr, rce, rcl, bce, bcl]


def rich(year, cycle, lines, totals="auto"):
    body = [list(x) for x in lines]
    if totals == "auto":
        totals = [sum(r[i] for r in body) for i in range(8, 12)]
    tot = [None] * 8 + totals if totals else [None] * 12
    top = [(), ("Data_SMB report",), (f"Criterias are : BudgetYear [{year}], BudgetCycle [{cycle}]",),
           ("Reference date : 03/06/2026 11:59",)]
    return top + [tuple(tot), tuple(RICH_HEAD)] + [tuple(r) for r in body]


# budget 2024 lines (legacy); realised 2024 comes from the rich 2026 file
INI = [leg_line(2024, "12", "21", "1", "1", "Wedden", "Traitements", 100, 100),
       leg_line(2024, "12", "21", "1", "2", "Werking", "Fonct.", 50, 50),
       leg_line(2024, "51", "10", "1", "1", "Rente", "Intérêts", 900, 900, sec1="21"),
       leg_line(2024, "51", "10", "1", "3", "Aflossing", "Amort.", 5000, 5000, sec1="91"),
       leg_line(2024, "51", "10", "1", "4", "Aankoop van effecten", "Achat de titres", 700, 700, sec1="81"),
       leg_line(2024, "51", "10", "1", "5", "Derivaten", "Dérivés", 60, 60, sec1="81"),
       leg_line(2024, "25", "22", "1", "1", "Vaccins", "Vaccins", 40, 40),   # budget only
       leg_line(2024, "25", "22", "1", "2", "Nul", "Zéro", 0, 0)]
ADJ = [leg_line(2024, "12", "21", "1", "1", "Wedden", "Traitements", 110, 110),
       leg_line(2024, "12", "21", "1", "2", "Werking", "Fonct.", 50, 50),
       leg_line(2024, "51", "10", "1", "1", "Rente", "Intérêts", 950, 950, sec1="21"),
       leg_line(2024, "51", "10", "1", "3", "Aflossing", "Amort.", 5000, 5000, sec1="91"),
       leg_line(2024, "25", "22", "1", "1", "Vaccins", "Vaccins", 30, 30),
       leg_line(2024, "25", "22", "1", "2", "Nul", "Zéro", 0, 0)]
REAL = [rich_line(2026, "12", "21", "1", "1", "03300", "Wedden", "Traitements", 95, 90, 999, 999),
        rich_line(2026, "12", "21", "1", "2", "03300", "Werking", "Fonct.", 60, 55, 999, 999),
        rich_line(2026, "51", "10", "1", "1", "01710", "Rente", "Intérêts", 800, 800, 999, 999, sec1="21"),
        rich_line(2026, "51", "10", "1", "3", "01720", "Aflossing", "Amort.", 4800, 4800, 999, 999, sec1="91"),
        rich_line(2026, "25", "99", "1", "1", "07400", "Zorgpersoneel", "Blouse blanche", 20, 20, 5, 5)]  # realised only


def files(**kw):
    return [bosa.parse_rows(legacy(2024, 0, INI), "ini.xlsx"), bosa.parse_rows(legacy(2024, 1, ADJ), "adj.xlsx"),
            bosa.parse_rows(rich(2026, 1, REAL), "real.xlsx")]


def test_layouts_and_cycles_detected():
    ini, adj, real = files()
    assert (ini["layout"], ini["cycle"], ini["year"]) == ("legacy", 0, 2024)
    assert (adj["layout"], adj["cycle"]) == ("legacy", 1)
    assert (real["layout"], real["year"], real["report_totals_checked"]) == ("rich", 2026, True)
    assert ini["sums"] == {"budget_cl": 6850, "budget_ce": 6850}
    assert real["sums"]["realised_cl"] == 5765


def test_join_totals_and_match():
    d = bosa.build_year(2024, files())
    assert d["totals"] == {"initial_cl": 6850, "initial_ce": 6850, "adjusted_cl": 6140, "adjusted_ce": 6140,
                           "realised_cl": 5765, "realised_ce": 5775}
    # interest (51) is counted, repayment (51R) is left out of the included totals
    assert d["totals_included"]["initial_cl"] == 1150 and d["totals_included"]["realised_cl"] == 965
    assert d["control"]["ok"]
    secs = {s["code"]: s for s in d["sections"]}
    assert secs["51"]["excluded"] is None and secs["51R"]["excluded"] == "repayment" and secs["12"]["excluded"] is None
    assert secs["51"]["label"]["en"] == "Interest and other public-debt costs"
    assert secs["51S"]["excluded"] == "securities" and secs["51S"]["initial_cl_keur"] == 700
    comps = {c["kind"]: c for c in secs["51"]["components"] if c["kind"] == "interest"}
    assert comps["interest"]["initial_cl_keur"] == 900
    assert [c["label"]["fr"] for c in secs["51"]["components"] if c["kind"] == "other"] == ["Dérivés"]
    assert secs["51R"]["adjusted_cl_keur"] == 5000 and secs["51R"]["realised_cl_keur"] == 4800
    p = secs["12"]["programmes"][0]
    assert p["code"] == "12.21.1" and p["label"]["nl"] == "Prog nl" and p["label_basis"] == "source"
    assert (p["adjusted_cl_keur"], p["realised_cl_keur"]) == (160, 145)
    a = {x["label"]["nl"]: x for x in p["allocations"]}
    assert a["Wedden"]["match"] == "both" and a["Wedden"]["cofog_l2"] == "033"
    assert a["Wedden"]["initial_cl_keur"] == 100 and a["Wedden"]["adjusted_cl_keur"] == 110
    # unmatched lines are kept and visible
    assert secs["25"]["unmatched"]["budget_only_adjusted_cl_keur"] == 30
    assert secs["25"]["unmatched"]["realised_only_cl_keur"] == 20
    assert {u["match"] for u in d["unmatched_lines"]} == {"budget_only", "realised_only"}
    m = d["match"]["adjusted"]
    assert m["budget_abs_share_matched"] == round(6110 / 6140, 5)
    assert m["realised_abs_share_matched"] == round(5745 / 5765, 5)


def test_missing_budget_or_realised_gives_none():
    ini, adj, real = files()
    assert bosa.build_year(2024, [ini, adj]) is None
    assert bosa.build_year(2024, [real]) is None
    only_adj = bosa.build_year(2024, [adj, real])
    assert only_adj["sources"]["initial"] is None and "initial" not in only_adj["match"]
    assert [d["year"] for d in bosa.build_all([ini, adj, real])] == [2024]


def test_report_total_mismatch_raises():
    with pytest.raises(bosa.BosaError):
        bosa.parse_rows(rich(2026, 1, REAL, totals=[1, 2, 3, 4]))


def test_missing_column_raises():
    r = legacy(2024, 1, ADJ)
    bad = [tuple(c for i, c in enumerate(x) if i != LEG_HEAD.index("DO NL")) if j >= 5 else x for j, x in enumerate(r)]
    with pytest.raises(bosa.BosaError):
        bosa.parse_rows(bad)


def test_do_bosa_skips_without_workbook(tmp_path):
    from openbudget import build
    assert build.do_bosa(tmp_path, tmp_path / "out") == []
    assert not (tmp_path / "out").exists()
